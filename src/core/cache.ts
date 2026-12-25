import type { RangeId } from './time';
import type { CapabilityState, ProviderId, ProviderSnapshot } from './types';

export interface StorageBackend {
  get(key: string): unknown;
  set(key: string, value: unknown): unknown;
}

export interface SnapshotCacheOptions {
  /** How old a cached snapshot may be before it reads as out of date. */
  readonly maxAgeMs?: number;
  /** The clock, injected so a test can place a snapshot in the past. */
  readonly now?: () => number;
}

const KEY_PREFIX = 'quotaDeck.snapshot';

/**
 * How old a cached snapshot may be before it reads as out of date.
 *
 * The default refresh interval is 30 seconds, so ten minutes is twenty
 * refresh cycles: a healthy install never reaches it, while a snapshot from
 * an earlier session — minutes, hours or weeks old — is never painted as
 * current. The ceiling is absolute rather than a multiple of the refresh
 * interval, because a user who raises the interval to an hour would
 * otherwise watch every snapshot turn stale; the wiring in `extension.ts`
 * lifts the ceiling to twice the interval for those users.
 */
export const DEFAULT_SNAPSHOT_MAX_AGE_MS = 10 * 60_000;

/**
 * The reason a snapshot that is simply too old carries.
 *
 * It is the message key for "the data is out of date", so every surface
 * words it the way it words a value a failed refresh left behind. It is not
 * the expired-sign-in reason, so the surfaces keep their generic wording
 * and no surface suggests a re-login for a snapshot that is merely old.
 */
const EXPIRED_REASON = 'state.stale';
const SENSITIVE_KEY =
  /^(?:authorization|cookie|set-cookie|api[-_]?key|access[-_]?token|refresh[-_]?token|session[-_]?token|token[-_]?plan[-_]?key|web[-_]?cookie|password|secret|csrf[-_]?token)$/i;
const RETIRED_DEEPSEEK_CAPABILITIES = new Set([
  'deepseek.usageAmount',
  'deepseek.usageCost',
  'deepseek.accountSummary',
]);
const RETIRED_MINIMAX_CAPABILITIES = new Set(['minimax.points']);

function isSnapshot(value: unknown, providerId: ProviderId): value is ProviderSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<ProviderSnapshot>;
  return (
    candidate.providerId === providerId &&
    typeof candidate.fetchedAt === 'string' &&
    typeof candidate.capabilities === 'object' &&
    candidate.capabilities !== null &&
    !Array.isArray(candidate.capabilities)
  );
}

/**
 * Whether a stored capability state still has the shape the surfaces read.
 * A hand-edited or corrupted globalState entry may carry a null, a primitive
 * or an unknown kind; dropping it keeps `withExpiry` and every reader from
 * crashing on `state.kind`.
 */
function isValidCapabilityState(value: unknown): value is CapabilityState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const state = value as Record<string, unknown>;
  switch (state.kind) {
    case 'ok':
    case 'stale':
      return typeof state.fetchedAt === 'string';
    case 'failed': {
      const error = state.error;
      return (
        typeof error === 'object' &&
        error !== null &&
        typeof (error as { message?: unknown }).message === 'string'
      );
    }
    case 'unconfigured':
    case 'unsupported':
      return true;
    default:
      return false;
  }
}

function withoutInvalidCapabilities(snapshot: ProviderSnapshot): ProviderSnapshot {
  const entries = Object.entries(snapshot.capabilities).filter(([, state]) =>
    isValidCapabilityState(state),
  );
  return entries.length === Object.keys(snapshot.capabilities).length
    ? snapshot
    : { ...snapshot, capabilities: Object.fromEntries(entries) as Record<string, CapabilityState> };
}

function stripSensitive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSensitive);
  if (typeof value !== 'object' || value === null) return value;
  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (!SENSITIVE_KEY.test(key)) output[key] = stripSensitive(child);
  }
  return output;
}

function withoutRetiredCapabilities(snapshot: ProviderSnapshot): ProviderSnapshot {
  const retired =
    snapshot.providerId === 'deepseek'
      ? RETIRED_DEEPSEEK_CAPABILITIES
      : snapshot.providerId === 'minimax-cn' || snapshot.providerId === 'minimax-global'
        ? RETIRED_MINIMAX_CAPABILITIES
        : undefined;
  if (retired === undefined) return snapshot;
  const entries = Object.entries(snapshot.capabilities).filter(
    ([capability]) => !retired.has(capability),
  );
  return entries.length === Object.keys(snapshot.capabilities).length
    ? snapshot
    : { ...snapshot, capabilities: Object.fromEntries(entries) };
}

/**
 * The MiniMax plan used to be parsed with `current_interval_usage_count` read
 * as "already spent", so a plan cached under that rule renders the video
 * allowance inverted. The current window shape carries no `total` key, so a
 * cached plan that still has one predates the fix and must not be shown.
 *
 * From v0.4.10 the weekly percentage is the server's share of the weekly
 * total. A plan cached before that fix holds a percentage scaled by
 * `weekly_boost_permille` — 126 % of a week — and lacks the
 * `weeklyPercentBasis: 'total'` marker, so it must not be painted at startup
 * either.
 */
function isLegacyMiniMaxPlan(state: CapabilityState | undefined): boolean {
  if (state === undefined || state === null || (state.kind !== 'ok' && state.kind !== 'stale')) {
    return false;
  }
  const data: unknown = state.data;
  if (typeof data !== 'object' || data === null) return false;
  const plan = data as {
    windows?: unknown;
    weeklyBoostPermille?: unknown;
    weeklyPercentBasis?: unknown;
  };
  if (!Array.isArray(plan.windows)) return false;
  const boosts = typeof plan.weeklyBoostPermille === 'number' &&
    plan.weeklyBoostPermille !== 1000;
  const boostedBasis = boosts && plan.weeklyPercentBasis !== 'total';
  return (
    boostedBasis ||
    plan.windows.some(
      (window) => typeof window === 'object' && window !== null && 'total' in window,
    )
  );
}

function withoutLegacyMiniMaxPlan(snapshot: ProviderSnapshot): ProviderSnapshot {
  if (snapshot.providerId !== 'minimax-cn' && snapshot.providerId !== 'minimax-global') {
    return snapshot;
  }
  const entries = Object.entries(snapshot.capabilities).filter(
    ([capability, state]) =>
      capability !== 'minimax.plan' || !isLegacyMiniMaxPlan(state),
  );
  return entries.length === Object.keys(snapshot.capabilities).length
    ? snapshot
    : { ...snapshot, capabilities: Object.fromEntries(entries) };
}

export class SnapshotCache {
  private maxAgeMs: number;
  private readonly now: () => number;

  constructor(
    private readonly storage: StorageBackend,
    options: SnapshotCacheOptions = {},
  ) {
    this.maxAgeMs = options.maxAgeMs ?? DEFAULT_SNAPSHOT_MAX_AGE_MS;
    this.now = options.now ?? Date.now;
  }

  /**
   * Raise or lower the age limit after a settings change. The limit is tied
   * to the refresh interval: slowing the refresh down must also keep the
   * snapshot it produced from reading as expired before the next tick.
   */
  setMaxAgeMs(maxAgeMs: number): void {
    this.maxAgeMs = maxAgeMs;
  }

  async load(providerId: ProviderId, range: RangeId): Promise<ProviderSnapshot | undefined> {
    const raw = this.storage.get(this.key(providerId, range));
    if (!isSnapshot(raw, providerId)) return undefined;
    const cleaned = withoutInvalidCapabilities(withoutRetiredCapabilities(raw));
    const snapshot = withoutLegacyMiniMaxPlan(cleaned);
    return this.withExpiry(snapshot, this.now());
  }

  async save(snapshot: ProviderSnapshot, range: RangeId): Promise<void> {
    const sanitized = stripSensitive(snapshot) as ProviderSnapshot;
    await this.storage.set(this.key(snapshot.providerId, range), sanitized);
  }

  /**
   * Mark the capabilities of a snapshot that is too old as out of date.
   *
   * The value stays: an out-of-date reading is still the last thing the
   * provider said, and the surfaces show it with the stale marker rather
   * than hiding it. Only the state changes, so a snapshot that is weeks old
   * can never be painted as current.
   *
   * The age is derived when the snapshot is *read*, not when it is parsed,
   * so a cache written by an older version of the extension reads correctly
   * too. A state that is already stale keeps its own reason — a failed
   * refresh names the failure, which is more specific than "too old".
   */
  private withExpiry(snapshot: ProviderSnapshot, now: number): ProviderSnapshot {
    let changed = false;
    const capabilities: Record<string, CapabilityState> = {};
    for (const [id, state] of Object.entries(snapshot.capabilities)) {
      if (state.kind !== 'ok' || !this.isExpired(state.fetchedAt, snapshot.fetchedAt, now)) {
        capabilities[id] = state;
        continue;
      }
      capabilities[id] = {
        kind: 'stale',
        fetchedAt: state.fetchedAt,
        data: state.data,
        reason: EXPIRED_REASON,
      };
      changed = true;
    }
    return changed ? { ...snapshot, capabilities } : snapshot;
  }

  /**
   * Whether a capability was fetched long enough ago to be out of date.
   *
   * The capability's own timestamp wins; the snapshot's is the fallback for
   * a payload that does not carry one. A timestamp that cannot be read at
   * all cannot show the data as current, so it counts as expired.
   */
  private isExpired(fetchedAt: string, fallbackFetchedAt: string, now: number): boolean {
    const parsed = Date.parse(fetchedAt);
    const stamp = Number.isFinite(parsed) ? parsed : Date.parse(fallbackFetchedAt);
    if (!Number.isFinite(stamp)) return true;
    return now - stamp > this.maxAgeMs;
  }

  private key(providerId: ProviderId, range: RangeId): string {
    return `${KEY_PREFIX}.${providerId}.${range}`;
  }
}
