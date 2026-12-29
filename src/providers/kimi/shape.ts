import { asRecord, numberOrNull, ShapeError } from '../shape';
import { clampPercent } from '../../core/capability';

export type KimiWindowId = 'fiveHour' | 'weekly' | 'monthlyTotal' | 'monthlyCode';

export interface KimiWindow {
  readonly window: KimiWindowId;
  /** Remaining share 0..100 — the payload reports the used share, inverted here. */
  readonly remainingPercent: number;
  /** Refill instant in epoch milliseconds, or null when the payload omitted it. */
  readonly resetAt: number | null;
}

export interface KimiBooster {
  /** Remaining booster allowance in major currency units (amountLeft / 1_000_000). */
  readonly remaining: number;
  readonly currency: string;
}

export interface KimiUsage {
  readonly windows: KimiWindow[];
  readonly booster: KimiBooster | null;
}

export type KimiExhaustedKind = 'fiveHour' | 'monthly' | 'credit';

const ORDER: readonly KimiWindowId[] = ['fiveHour', 'weekly', 'monthlyTotal', 'monthlyCode'];

/** The snake_case generation's keys, in display order. */
const SNAKE_KEYS: readonly (readonly [string, KimiWindowId])[] = [
  ['limit_5h', 'fiveHour'],
  ['limit_7d', 'weekly'],
  ['limit_month_total', 'monthlyTotal'],
  ['limit_month_code', 'monthlyCode'],
];

const RESET_KEYS = ['reset_time', 'resetTime', 'reset_at'] as const;

const BOOSTER_FIXED_POINT = 1_000_000;

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

function firstPresent(record: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined) return record[key];
  }
  return undefined;
}

/**
 * The refill instant from the spellings the two generations use.
 *
 * A non-empty string is ISO 8601; a finite number below 1e12 is epoch
 * seconds and anything larger is epoch milliseconds. Anything else is an
 * unknown instant (null), never NaN or 1970.
 */
function readResetAt(value: unknown): number | null {
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  return null;
}

/** The remaining share of a legacy `{limit, remaining}` pair, or null. */
function legacyRemainingPercent(record: Record<string, unknown>): number | null {
  const limit = numberOrNull(record.limit);
  const remaining = numberOrNull(record.remaining);
  if (limit === null || limit <= 0 || remaining === null) return null;
  return clampPercent((remaining / limit) * 100);
}

function readBooster(
  root: Record<string, unknown>,
  fallbackCurrency: string,
): KimiBooster | null {
  const wallet = asObject(root.booster_wallet ?? root.boosterWallet);
  if (wallet === undefined) return null;
  // A wallet the server disabled is not an empty one: rendering its zero
  // would read as spent when it cannot be charged at all.
  if (wallet.status === 'STATUS_DISABLED') return null;
  const balance = asObject(wallet.balance);
  if (balance === undefined) return null;
  const left = numberOrNull(balance.amountLeft ?? balance.amount_left);
  if (left === null) return null;
  const limit = asObject(wallet.monthlyChargeLimit ?? wallet.monthly_charge_limit);
  const currency =
    typeof limit?.currency === 'string' && limit.currency.length > 0
      ? limit.currency
      : fallbackCurrency;
  return { remaining: left / BOOSTER_FIXED_POINT, currency };
}

/**
 * Parse the Kimi coding-plan usage payload.
 *
 * Two payload generations coexist (grayscale rollout): the current
 * snake_case `usages` object (`used_ratio` is a used share in 0..1) and the
 * legacy camelCase `usage` + `limits[]` pair. Windows are returned in the
 * fixed order fiveHour, weekly, monthlyTotal, monthlyCode, only those present.
 * The fallback currency labels a booster wallet whose payload omits
 * `monthlyChargeLimit.currency` — the provider passes its own region's label.
 */
export function readKimiUsage(response: unknown, fallbackCurrency = 'CNY'): KimiUsage {
  const root = asRecord(response, 'root');
  const usages = asObject(root.usages);
  const usage = asObject(root.usage);
  const limits = Array.isArray(root.limits) ? root.limits : undefined;
  if (usages === undefined && usage === undefined && limits === undefined) {
    throw new ShapeError('root.usages');
  }

  const collected = new Map<KimiWindowId, KimiWindow>();
  const push = (window: KimiWindow): void => {
    if (!collected.has(window.window)) collected.set(window.window, window);
  };

  if (usages !== undefined) {
    for (const [key, id] of SNAKE_KEYS) {
      const entry = asObject(usages[key]);
      if (entry === undefined) continue;
      const ratio = numberOrNull(entry.used_ratio);
      if (ratio === null) continue;
      push({
        window: id,
        remainingPercent: clampPercent((1 - ratio) * 100),
        resetAt: readResetAt(firstPresent(entry, RESET_KEYS)),
      });
    }
  }

  if (usage !== undefined) {
    const percent = legacyRemainingPercent(usage);
    if (percent !== null) {
      push({
        window: 'weekly',
        remainingPercent: percent,
        resetAt: readResetAt(firstPresent(usage, RESET_KEYS)),
      });
    }
  }

  if (limits !== undefined) {
    for (const item of limits) {
      const entry = asObject(item);
      const window = asObject(entry?.window);
      if (entry === undefined || window === undefined) continue;
      const duration = numberOrNull(window.duration);
      const id: KimiWindowId | undefined =
        duration === 300 ? 'fiveHour' : duration === 10080 ? 'weekly' : undefined;
      if (id === undefined) continue;
      const detail = asObject(entry.detail);
      if (detail === undefined) continue;
      const percent = legacyRemainingPercent(detail);
      if (percent === null) continue;
      push({
        window: id,
        remainingPercent: percent,
        resetAt: readResetAt(firstPresent(detail, RESET_KEYS)),
      });
    }
  }

  return {
    windows: ORDER.flatMap((id) => {
      const window = collected.get(id);
      return window === undefined ? [] : [window];
    }),
    booster: readBooster(root, fallbackCurrency),
  };
}

/**
 * The official quota-exhausted copy, classified into the pool that ran out.
 *
 * Ordered: a 5-hour message is checked before the generic balance wording, so
 * the inference API's "Account balance is insufficient" becomes credit while a
 * 403/429 quota copy from the coding endpoint names its window. An
 * "insufficient" copy is credit before the generic quota wording can claim it
 * — "Token quota is insufficient" asks for a top-up, not a window wait.
 */
const EXHAUSTED_PATTERNS: readonly (readonly [RegExp, KimiExhaustedKind])[] = [
  [/5\s*[- ]?\s*hours?|five[- ]?hour|5\s*小时/i, 'fiveHour'],
  [/month|billing cycle|月度|每月/i, 'monthly'],
  [/insufficient|不足/i, 'credit'],
  [/credit|balance|extra usage|top[- ]?up|余额|充值/i, 'credit'],
  [/usage limit|额度|上限/i, 'fiveHour'],
];

/** Classify a failing response body's copy, or undefined when it is no exhaustion message. */
export function quotaExhaustedKind(body: unknown): KimiExhaustedKind | undefined {
  const record = asObject(body);
  if (record === undefined) return undefined;
  const error = asObject(record.error);
  const parts = [error?.message, record.message, error?.type].filter(
    (part): part is string => typeof part === 'string' && part.length > 0,
  );
  if (parts.length === 0) return undefined;
  const text = parts.join(' ').toLowerCase();
  for (const [pattern, kind] of EXHAUSTED_PATTERNS) {
    if (pattern.test(text)) return kind;
  }
  return undefined;
}
