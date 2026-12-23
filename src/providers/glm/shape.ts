import { clampPercent } from '../../core/capability';
import { asRecord, numberOrNull, ShapeError } from '../shape';

/**
 * One quota window of the GLM Coding Plan.
 *
 * `remainingPercent` is the share that is **left**. The server reports the
 * share already used in `percentage`, and the parser inverts it — copying a
 * parser from another provider without inverting would render a 20%-used pool
 * as "20% remaining", which looks entirely plausible.
 */
export interface GlmWindow {
  readonly window: 'fiveHour' | 'weekly' | 'toolMonthly';
  readonly remainingPercent: number | null;
  readonly remainingPercentSource: 'computed' | 'field' | null;
  readonly resetAt: number | null;
  readonly total: number | null;
  readonly used: number | null;
  readonly remaining: number | null;
}

export interface GlmPlan {
  readonly level: string | null;
  readonly windows: GlmWindow[];
}

/**
 * The response envelope, which carries the outcome inside an HTTP 200.
 *
 * `1000` and `1001` are the authentication answers, `500` is the "this
 * account has no Coding Plan" answer, and `200` is the success.
 */
export type GlmEnvelope =
  | { readonly kind: 'ok' }
  | { readonly kind: 'auth' }
  | { readonly kind: 'unsupported' };

export function readGlmEnvelope(body: unknown): GlmEnvelope {
  const record = asRecord(body, 'glm');
  const code = numberOrNull(record['code']);
  if (code === 200) return { kind: 'ok' };
  if (code === 1000 || code === 1001) return { kind: 'auth' };
  if (code === 500) return { kind: 'unsupported' };
  throw new ShapeError('glm.code');
}

/**
 * The windows, identified by `unit` and `number`.
 *
 * `type` is not a usable discriminator: `CREDIT_LIMIT` and `TOKENS_LIMIT`
 * describe the same credit pool under different plan generations, and the
 * tool allowance comes back as either. The `unit`/`number` pair is stable.
 */
const WINDOW_BY_UNIT_AND_NUMBER: Record<string, GlmWindow['window']> = {
  '3/5': 'fiveHour',
  '6/1': 'weekly',
  // Z.ai and newer credit plans report the weekly window as 6/7 (seven days)
  // where BigModel reports 6/1 (one week).
  '6/7': 'weekly',
  '5/1': 'toolMonthly',
};

/**
 * When several markers describe the same window, the newer one wins
 * regardless of the order the server sent them in. `6/7` is the newer weekly
 * marker; two rows with the same marker keep the first.
 */
const WINDOW_MARKER_PRIORITY: Record<string, number> = {
  '3/5': 0,
  '6/7': 1,
  '6/1': 2,
  '5/1': 3,
};

interface WindowMarker {
  readonly key: string;
  readonly window: GlmWindow['window'];
}

function windowMarker(record: Record<string, unknown>): WindowMarker | undefined {
  const unit = numberOrNull(record['unit']);
  const number = numberOrNull(record['number']);
  if (unit === null || number === null) return undefined;
  const key = `${unit}/${number}`;
  const window = WINDOW_BY_UNIT_AND_NUMBER[key];
  return window === undefined ? undefined : { key, window };
}

/**
 * A timestamp, in seconds or in milliseconds.
 *
 * A value below ten billion is read as seconds and scaled, so a server that
 * switches units produces a date in 1970 rather than a plausible-looking one.
 */
function asTimestamp(value: unknown): number | null {
  const numeric = numberOrNull(value);
  if (numeric === null) return null;
  return numeric < 10_000_000_000 ? numeric * 1000 : numeric;
}

function readWindow(record: Record<string, unknown>, window: GlmWindow['window']): GlmWindow {
  const total = numberOrNull(record['usage']);
  const used = numberOrNull(record['currentValue']);
  const remaining = numberOrNull(record['remaining']);
  const resetAt = asTimestamp(record['nextResetTime']);
  // `percentage` is the share already used. Presence is what decides the
  // source, so read it unbounded and clamp the *inverted* share: an out-of-
  // scale value such as 140 means "over the whole pool" and must clamp to 0,
  // not fall through to the counts as if the server had omitted the field.
  const usedPercent = numberOrNull(record['percentage']);
  if (usedPercent !== null) {
    return {
      window,
      remainingPercent: clampPercent(100 - usedPercent),
      remainingPercentSource: 'field',
      resetAt,
      total,
      used,
      remaining,
    };
  }
  if (total !== null && total > 0 && remaining !== null) {
    return {
      window,
      remainingPercent: clampPercent((remaining / total) * 100),
      remainingPercentSource: 'computed',
      resetAt,
      total,
      used,
      remaining,
    };
  }
  return {
    window,
    remainingPercent: null,
    remainingPercentSource: null,
    resetAt,
    total,
    used,
    remaining,
  };
}

/**
 * The order the windows are reported in.
 *
 * The server sends `data.limits[]` in whatever order it likes, and the status
 * bar reads the windows as a list: the first one leads the segment and the
 * ones behind it carry their own names. A server that reorders the list would
 * then put the weekly pool in front and change what the segment answers, so
 * the order is fixed here instead.
 */
const WINDOW_ORDER: readonly GlmWindow['window'][] = ['fiveHour', 'weekly', 'toolMonthly'];

export function readGlmPlan(body: unknown): GlmPlan {
  const envelope = asRecord(body, 'glm');
  const data = asRecord(envelope['data'], 'glm.data');
  const limits = data['limits'];
  if (!Array.isArray(limits)) throw new ShapeError('glm.data.limits');
  const rawLevel = data['level'];
  const level = typeof rawLevel === 'string' ? rawLevel : null;
  const byWindow = new Map<GlmWindow['window'], { priority: number; window: GlmWindow }>();
  for (const entry of limits) {
    const record = asRecord(entry, 'glm.data.limits[]');
    const marker = windowMarker(record);
    if (marker === undefined) continue;
    const priority = WINDOW_MARKER_PRIORITY[marker.key] ?? Number.MAX_SAFE_INTEGER;
    const existing = byWindow.get(marker.window);
    if (existing === undefined || priority < existing.priority) {
      byWindow.set(marker.window, {
        priority,
        window: readWindow(record, marker.window),
      });
    }
  }
  const windows = [...byWindow.values()].map((entry) => entry.window);
  // A non-empty limits array in which nothing was recognised means the window
  // table does not match the server's plan shape. Silently painting an empty
  // quota card would be a wrong answer with no way to act on it.
  if (windows.length === 0 && limits.length > 0) throw new ShapeError('glm.data.limits');
  windows.sort(
    (a, b) => WINDOW_ORDER.indexOf(a.window) - WINDOW_ORDER.indexOf(b.window),
  );
  return { level, windows };
}
