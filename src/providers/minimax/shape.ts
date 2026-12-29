import { rangeFor, SHANGHAI, type RangeId } from '../../core/time';
import { asRecord, numberOrNull, requireNumber } from '../shape';

export interface MiniMaxWindow {
  readonly window: 'fiveHour' | 'weekly';
  readonly remainingPercent: number | null;
  readonly remainingPercentSource: 'computed' | 'field' | null;
  readonly resetAt: number | null;
  readonly unlimited: boolean;
  /**
   * The weekly window has no quota left, so this window's balance cannot be
   * used yet. MiniMax needs both windows to have remaining quota for text and
   * voice models, and refreshing the 5-hour window does not restore the
   * week's usage.
   */
  readonly blocked: boolean;
}

export interface MiniMaxModel {
  readonly model: string;
  readonly total: number | null;
  readonly remaining: number | null;
  readonly used: number | null;
  readonly remainingPercent: number | null;
  readonly resetAt: number | null;
  readonly weeklyTotal: number | null;
  readonly weeklyRemaining: number | null;
  readonly weeklyUsed: number | null;
  readonly weeklyRemainingPercent: number | null;
  readonly weeklyResetAt: number | null;
  /**
   * This model's own weekly pool is empty, so its current-window count cannot
   * be used yet: image and video models are limited by the weekly window.
   */
  readonly blocked: boolean;
}

export interface MiniMaxPlan {
  readonly windows: MiniMaxWindow[];
  readonly models: MiniMaxModel[];
  /**
   * `weekly_boost_permille` (1500 = 1.5×) is the extra weekly allowance the
   * account was granted. It is information only: the server's weekly
   * percentage already is the share of the (boosted) weekly total, so scaling
   * it again produced impossible values such as 131 % of a week.
   */
  readonly weeklyBoostPermille: number | null;
  /** The weekly window has no quota left. */
  readonly weeklyExhausted: boolean;
  /**
   * States that every weekly percentage is a share of the weekly total. A
   * cached plan written before v0.4.10 carries a boosted percentage and lacks
   * the marker, so `src/core/cache.ts` drops it instead of painting 131 %.
   */
  readonly weeklyPercentBasis: 'total' | 'legacy';
  /**
   * The weekly total the server itself declares (`current_weekly_total_percent`,
   * remains_percent path) — present for M Plan accounts whose boost field is
   * empty. null on the legacy path, where the total derives from the boost.
   */
  readonly weeklyTotalPercent: number | null;
  /**
   * A 5-hour-window boost, reported by community tools but never seen in a
   * captured payload; the display row ships dark until one carries it.
   */
  readonly intervalBoostPermille: number | null;
}

export interface MiniMaxSubscription {
  readonly expiresAt: number | null;
  readonly planName: string | null;
  readonly voiceSlotTotal: number | null;
  readonly voiceSlotUsed: number | null;
  /** `current_combo_card.price_data.renew_price_tag`, in the provider currency. */
  readonly renewalPrice: number | null;
}

export interface MiniMaxTokenUsage {
  readonly rangeId: RangeId;
  /**
   * The token count consumed in the range, or `null` when a record in the
   * range carried no usable count. A missing number is contract drift, not a
   * zero: a zero would read as "nothing was consumed".
   */
  readonly tokens: number | null;
  /**
   * Cash consumed by non-purchase records in the selected range, or `null`
   * when a record in the range carried no usable amount. Cash is an amount,
   * so a missing one must never reach the UI as `¥0.00`.
   */
  readonly cash: number | null;
  readonly currency: string | null;
  readonly hasUsageRecords: boolean;
  /**
   * True when any non-purchase record with a readable timestamp exists in the
   * fetched pages, wherever it falls relative to the selected range. The
   * dashboard hides its history section only while this is false. Snapshots
   * cached before the field existed carry only `hasUsageRecords`.
   */
  readonly hasAnyUsageRecord: boolean;
}

function asTimestamp(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    // 0 is the sentinel for "no subscription" / "no reset", not 1970-01-01.
    if (value <= 0) return null;
    return value < 10_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    if (/^\d+$/.test(value)) return asTimestamp(Number(value));
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

interface Quota {
  readonly total: number | null;
  readonly remaining: number | null;
  readonly used: number | null;
  readonly remainingPercent: number | null;
  readonly remainingPercentSource: 'computed' | 'field' | null;
}

/**
 * MiniMax reports `current_interval_usage_count` as the count still *left*, not
 * the count already spent — the same record carries
 * `current_interval_remaining_percent` next to it, so a video allowance of 3
 * with a usage count of 3 means 3 remaining, not 3 spent. A Token Plan key
 * exposes no counts at all: `current_interval_total_count` is 0 and only the
 * percentage fields carry the quota.
 */
function readQuota(
  total: number | null,
  remainingCount: number | null,
  remainingPercent: number | null,
): Quota {
  if (total !== null && total > 0 && remainingCount !== null) {
    const remaining = Math.max(0, Math.min(total, remainingCount));
    return {
      total,
      remaining,
      used: total - remaining,
      remainingPercent: (remaining / total) * 100,
      remainingPercentSource: 'computed',
    };
  }
  return {
    total,
    remaining: null,
    used: null,
    remainingPercent:
      remainingPercent === null ? null : Math.max(0, Math.min(100, remainingPercent)),
    remainingPercentSource: remainingPercent === null ? null : 'field',
  };
}

export function readMiniMaxPlan(response: unknown): MiniMaxPlan {
  const root = asRecord(response, 'root');
  const rows = root.model_remains;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('unknown response shape: model_remains');
  }

  const records = rows.map((row) => asRecord(row, 'model_remains[]'));
  // `model_name` tells the coding plan (`general`) apart from the media
  // allowance (`video`). Falling back to the first row would show the video
  // counts as the coding plan's — a plausible-looking number for the wrong
  // window — so a renamed or missing model is a contract error instead.
  const general = records.find((row) => String(row.model_name ?? '') === 'general');
  if (general === undefined) {
    throw new Error('unknown response shape: model_remains has no general row');
  }
  const interval = readQuota(
    numberOrNull(general.current_interval_total_count),
    numberOrNull(general.current_interval_usage_count),
    numberOrNull(general.current_interval_remaining_percent),
  );
  const weekly = readQuota(
    numberOrNull(general.current_weekly_total_count),
    numberOrNull(general.current_weekly_usage_count),
    numberOrNull(general.current_weekly_remaining_percent),
  );

  // Status 3 means unlimited. When both totals are zero and both statuses are
  // 3, the API is instead describing a model that is not in the plan.
  const intervalStatus = numberOrNull(general.current_interval_status);
  const weeklyStatus = numberOrNull(general.current_weekly_status);
  const unavailablePlan =
    numberOrNull(general.current_interval_total_count) === 0 &&
    numberOrNull(general.current_weekly_total_count) === 0 &&
    intervalStatus === 3 &&
    weeklyStatus === 3;
  const fiveHourUnlimited = !unavailablePlan && intervalStatus === 3;
  const weeklyUnlimited =
    !unavailablePlan && (weeklyStatus === 3 || general.weekly_unlimited === true);

  // The server percentage is already the remaining share of the weekly total,
  // so the boost multiplier is not applied to it (see `weeklyBoostPermille`).
  const weeklyPercent = weeklyUnlimited ? null : weekly.remainingPercent;

  const windows: (Omit<MiniMaxWindow, 'blocked'>)[] = [
    {
      window: 'fiveHour',
      remainingPercent: fiveHourUnlimited ? null : interval.remainingPercent,
      remainingPercentSource: fiveHourUnlimited ? null : interval.remainingPercentSource,
      resetAt: asTimestamp(general.end_time),
      unlimited: fiveHourUnlimited,
    },
  ];

  if (weekly.total !== null || weekly.remainingPercent !== null || weeklyUnlimited) {
    windows.push({
      window: 'weekly',
      remainingPercent: weeklyPercent,
      remainingPercentSource: weeklyUnlimited ? null : weekly.remainingPercentSource,
      resetAt: asTimestamp(general.weekly_end_time),
      unlimited: weeklyUnlimited,
    });
  }

  const models: (Omit<MiniMaxModel, 'blocked'>)[] = records.map((record) => {
    const quota = readQuota(
      numberOrNull(record.current_interval_total_count),
      numberOrNull(record.current_interval_usage_count),
      numberOrNull(record.current_interval_remaining_percent),
    );
    const weeklyQuota = readQuota(
      numberOrNull(record.current_weekly_total_count),
      numberOrNull(record.current_weekly_usage_count),
      numberOrNull(record.current_weekly_remaining_percent),
    );
    return {
      model: String(record.model_name ?? ''),
      total: quota.total,
      remaining: quota.remaining,
      used: quota.used,
      remainingPercent: quota.remainingPercent,
      resetAt: asTimestamp(record.end_time),
      weeklyTotal: weeklyQuota.total,
      weeklyRemaining: weeklyQuota.remaining,
      weeklyUsed: weeklyQuota.used,
      weeklyRemainingPercent: weeklyQuota.remainingPercent,
      weeklyResetAt: asTimestamp(record.weekly_end_time),
    };
  });

  return withAvailability({
    windows,
    models,
    weeklyBoostPermille: numberOrNull(general.weekly_boost_permille),
    weeklyPercentBasis: 'total',
  });
}

/**
 * A percent the remains_percent endpoint ships as a `"41%"` string (or a bare
 * number). Anything else is absent.
 */
function percentValue(value: unknown): number | null {
  if (typeof value === 'string' && /^-?\d+(\.\d+)?%$/.test(value.trim())) {
    return Number(value.trim().slice(0, -1));
  }
  return numberOrNull(value);
}

/**
 * The remaining share from the server's used/total percent pair.
 *
 * The relation is `remaining = (total − used) / total` — live-cross-checked
 * against the old endpoint (used 41 % of a 150 % total ↔ 72 % remaining), so
 * subtracting the used share from 100 would read 59 % and be wrong by 13
 * points. A row without a usable positive total has no share at all.
 */
function remainingFromPercentPair(
  record: Record<string, unknown>,
  kind: 'interval' | 'weekly',
): number | null {
  const used = percentValue(record[`current_${kind}_used_percent`]);
  const total = percentValue(record[`current_${kind}_total_percent`]);
  if (total === null || total <= 0 || used === null) return null;
  return Math.max(0, Math.min(100, ((total - used) / total) * 100));
}

/**
 * The explicit `total / used / remains` triple of the remains_percent path.
 *
 * Count-free rows carry `-1` sentinels; both counts are only usable when the
 * total is positive, and `remains_count` is the remaining count outright —
 * the old endpoint's `usage_count`-is-remaining ambiguity does not exist here.
 */
function countsQuota(
  record: Record<string, unknown>,
  kind: 'interval' | 'weekly',
): Quota {
  const total = numberOrNull(record[`current_${kind}_total_count`]);
  const remains = numberOrNull(record[`current_${kind}_remains_count`]);
  return readQuota(
    total !== null && total > 0 ? total : null,
    remains !== null && remains > 0 ? remains : null,
    null,
  );
}

/**
 * Parse the `remains_percent` payload — the authoritative percent endpoint of
 * the M Plan generation, which answers Token Plan keys as well.
 *
 * The window shares come from the server's used/total percent pairs (see
 * `remainingFromPercentPair` for the inversion), counts from the explicit
 * triple, and the weekly total the server declares feeds the 周额度上限 row
 * for accounts whose boost field is empty.
 */
export function readMiniMaxRemainsPercent(response: unknown): MiniMaxPlan {
  const root = asRecord(response, 'root');
  const rows = root.model_remains;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('unknown response shape: model_remains');
  }

  const records = rows.map((row) => asRecord(row, 'model_remains[]'));
  const general = records.find((row) => String(row.model_name ?? '') === 'general');
  if (general === undefined) {
    throw new Error('unknown response shape: model_remains has no general row');
  }

  const intervalStatus = numberOrNull(general.current_interval_status);
  const weeklyStatus = numberOrNull(general.current_weekly_status);
  const unavailablePlan =
    numberOrNull(general.current_interval_total_count) === 0 &&
    numberOrNull(general.current_weekly_total_count) === 0 &&
    intervalStatus === 3 &&
    weeklyStatus === 3;
  const fiveHourUnlimited = !unavailablePlan && intervalStatus === 3;
  const weeklyUnlimited =
    !unavailablePlan && (weeklyStatus === 3 || general.weekly_unlimited === true);

  const intervalPercent = fiveHourUnlimited ? null : remainingFromPercentPair(general, 'interval');
  const weeklyPercent = weeklyUnlimited ? null : remainingFromPercentPair(general, 'weekly');

  const windows: (Omit<MiniMaxWindow, 'blocked'>)[] = [
    {
      window: 'fiveHour',
      remainingPercent: intervalPercent,
      remainingPercentSource: intervalPercent === null ? null : 'field',
      resetAt: asTimestamp(general.end_time),
      unlimited: fiveHourUnlimited,
    },
  ];
  const weeklyTotal = numberOrNull(general.current_weekly_total_count);
  if (weeklyTotal !== null || weeklyPercent !== null || weeklyUnlimited) {
    windows.push({
      window: 'weekly',
      remainingPercent: weeklyPercent,
      remainingPercentSource: weeklyPercent === null ? null : 'field',
      resetAt: asTimestamp(general.weekly_end_time),
      unlimited: weeklyUnlimited,
    });
  }

  const models: (Omit<MiniMaxModel, 'blocked'>)[] = records.map((record) => {
    const quota = countsQuota(record, 'interval');
    const weeklyQuota = countsQuota(record, 'weekly');
    return {
      model: String(record.model_name ?? ''),
      total: quota.total,
      remaining: quota.remaining,
      used: quota.used,
      remainingPercent: quota.remainingPercent,
      resetAt: asTimestamp(record.end_time),
      weeklyTotal: weeklyQuota.total,
      weeklyRemaining: weeklyQuota.remaining,
      weeklyUsed: weeklyQuota.used,
      weeklyRemainingPercent: weeklyQuota.remainingPercent,
      weeklyResetAt: asTimestamp(record.weekly_end_time),
    };
  });

  return withAvailability({
    windows,
    models,
    weeklyBoostPermille: numberOrNull(general.weekly_boost_permille),
    weeklyPercentBasis: 'total',
    weeklyTotalPercent: percentValue(general.current_weekly_total_percent),
    intervalBoostPermille: numberOrNull(
      general.current_interval_boost_permille ??
        root.interval_boost_permille ??
        root.interval_boost_permill,
    ),
  });
}

/**
 * The plan before the availability flags are derived. The parts are optional
 * because a cached snapshot written by an older build may not carry them.
 */
export interface MiniMaxPlanDraft {
  readonly windows?: readonly (Omit<MiniMaxWindow, 'blocked'>)[];
  readonly models?: readonly (Omit<MiniMaxModel, 'blocked'>)[];
  readonly weeklyBoostPermille?: number | null;
  readonly weeklyPercentBasis?: 'total' | 'legacy';
  readonly weeklyTotalPercent?: number | null;
  readonly intervalBoostPermille?: number | null;
}

/**
 * Derive the availability flags from the plan's own percentages.
 *
 * The flags are derived, so a snapshot cached before this rule existed must
 * not keep a stale answer: the cache is painted at startup, before the first
 * refresh replaces it. Applying the rule at read time keeps an older cache
 * honest without a cache rule that would drop the whole plan capability.
 */
function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function withAvailability(plan: MiniMaxPlanDraft): MiniMaxPlan {
  // A cached plan can carry any shape, so a missing or non-array list reads
  // as empty and each entry is normalised before a surface dereferences it.
  const windows: Omit<MiniMaxWindow, 'blocked'>[] = [];
  for (const candidate of Array.isArray(plan.windows) ? plan.windows : []) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const window = candidate as Record<string, unknown>;
    if (window.window !== 'fiveHour' && window.window !== 'weekly') continue;
    const remainingPercentSource =
      window.remainingPercentSource === 'computed' || window.remainingPercentSource === 'field'
        ? window.remainingPercentSource
        : null;
    windows.push({
      window: window.window,
      remainingPercent: finiteOrNull(window.remainingPercent),
      remainingPercentSource,
      resetAt: finiteOrNull(window.resetAt),
      unlimited: window.unlimited === true,
    });
  }
  const models: Omit<MiniMaxModel, 'blocked'>[] = [];
  for (const candidate of Array.isArray(plan.models) ? plan.models : []) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const model = candidate as Record<string, unknown>;
    if (typeof model.model !== 'string' || model.model.length === 0) continue;
    models.push({
      model: model.model,
      total: finiteOrNull(model.total),
      remaining: finiteOrNull(model.remaining),
      used: finiteOrNull(model.used),
      remainingPercent: finiteOrNull(model.remainingPercent),
      resetAt: finiteOrNull(model.resetAt),
      weeklyTotal: finiteOrNull(model.weeklyTotal),
      weeklyRemaining: finiteOrNull(model.weeklyRemaining),
      weeklyUsed: finiteOrNull(model.weeklyUsed),
      weeklyRemainingPercent: finiteOrNull(model.weeklyRemainingPercent),
      weeklyResetAt: finiteOrNull(model.weeklyResetAt),
    });
  }
  const weekly = windows.find((window) => window.window === 'weekly');
  const weeklyExhausted =
    weekly !== undefined &&
    !weekly.unlimited &&
    weekly.remainingPercent !== null &&
    weekly.remainingPercent <= 0;
  return {
    weeklyBoostPermille: plan.weeklyBoostPermille ?? null,
    weeklyPercentBasis: plan.weeklyPercentBasis === 'total' ? 'total' : 'legacy',
    weeklyTotalPercent: finiteOrNull(plan.weeklyTotalPercent),
    intervalBoostPermille: finiteOrNull(plan.intervalBoostPermille),
    weeklyExhausted,
    windows: windows.map((window) => ({
      ...window,
      blocked:
        window.window === 'weekly' ? false : weeklyExhausted && !window.unlimited,
    })),
    models: models.map((model) => ({
      ...model,
      blocked:
        model.weeklyRemainingPercent !== null && model.weeklyRemainingPercent <= 0,
    })),
  };
}

export interface MiniMaxAccountBalance {
  readonly availableAmount: number;
  readonly cashBalance: number;
  readonly voucherBalance: number;
  readonly creditBalance: number;
  readonly owedAmount: number;
  /** The endpoint has no currency field; the provider supplies its region's currency. */
  readonly currency: string;
}

export function readMiniMaxAccountBalance(
  response: unknown,
  currency: string,
): MiniMaxAccountBalance {
  const root = asRecord(response, 'root');
  const baseResp = asRecord(root.base_resp, 'base_resp');
  if (baseResp.status_code !== 0) throw new Error('the balance query failed');
  return {
    availableAmount: requireNumber(root.available_amount, 'available_amount'),
    cashBalance: requireNumber(root.cash_balance, 'cash_balance'),
    voucherBalance: requireNumber(root.voucher_balance, 'voucher_balance'),
    creditBalance: requireNumber(root.credit_balance, 'credit_balance'),
    owedAmount: requireNumber(root.owed_amount, 'owed_amount'),
    currency,
  };
}

export function readMiniMaxSubscription(response: unknown): MiniMaxSubscription {
  const root = asRecord(response, 'root');
  const current =
    typeof root.current_subscribe === 'object' && root.current_subscribe !== null
      ? (root.current_subscribe as Record<string, unknown>)
      : root;
  const planName =
    current.current_subscribe_title ??
    current.combo_name ??
    current.plan_name;
  // `current_subscribe_end_time` is a locale date string such as "07/06/2027";
  // parsing it yields local midnight, so the epoch field wins when present.
  const expiresAt =
    asTimestamp(current.current_subscribe_end_time_ts) ??
    asTimestamp(current.current_subscribe_end_time ?? current.end_time);
  const voiceInfo = root.voice_slot_info;
  const voice =
    typeof voiceInfo === 'object' && voiceInfo !== null && !Array.isArray(voiceInfo)
      ? (voiceInfo as Record<string, unknown>)
      : undefined;
  const comboCard = root.current_combo_card;
  const priceData =
    typeof comboCard === 'object' && comboCard !== null && !Array.isArray(comboCard)
      ? (comboCard as Record<string, unknown>).price_data
      : undefined;
  const renewalPrice =
    typeof priceData === 'object' && priceData !== null && !Array.isArray(priceData)
      ? numberOrNull(
          (priceData as Record<string, unknown>).renew_price_tag ??
            (priceData as Record<string, unknown>).price_tag,
        )
      : null;
  return {
    expiresAt,
    planName: typeof planName === 'string' ? planName : null,
    voiceSlotTotal: voice === undefined ? null : numberOrNull(voice.voice_slot_total),
    voiceSlotUsed: voice === undefined ? null : numberOrNull(voice.voice_slot_used),
    renewalPrice,
  };
}

function recordTime(value: unknown): number | null {
  const timestamp = asTimestamp(value);
  return timestamp;
}

/**
 * `/account/amount` lists charge records newest first (verified against the
 * live endpoint and the captured fixture), so a page whose oldest record
 * already predates the requested range means every later page is older still.
 */
export function oldestBillingRecordAt(records: readonly unknown[]): number | null {
  let oldest: number | null = null;
  for (const raw of records) {
    if (typeof raw !== 'object' || raw === null) continue;
    const timestamp = recordTime((raw as Record<string, unknown>).created_at);
    if (timestamp === null) continue;
    if (oldest === null || timestamp < oldest) oldest = timestamp;
  }
  return oldest;
}

export function readMiniMaxTokenUsage(
  response: unknown,
  rangeId: RangeId = 'last7',
  now = Date.now(),
  timeZone: string = SHANGHAI,
  currency: string | null = null,
): MiniMaxTokenUsage {
  const root = asRecord(response, 'root');
  const records = Array.isArray(root.charge_records) ? root.charge_records : [];
  const range = rangeFor(rangeId, now, timeZone);
  let tokens = 0;
  let cash = 0;
  // Every record in the range contributes its own consumption, so a record
  // without a usable number leaves the whole total unknown: adding the
  // others would silently drop that record's share, and a missing number is
  // not a zero.
  let tokensUnknown = false;
  let cashUnknown = false;
  let hasUsageRecords = false;
  let hasAnyUsageRecord = false;

  for (const raw of records) {
    if (typeof raw !== 'object' || raw === null) continue;
    const record = raw as Record<string, unknown>;
    // `/account/amount` also lists plan and credit purchases. Those events are
    // not model usage and must not make an all-zero usage range look populated.
    if (
      typeof record.method === 'string' &&
      record.method.endsWith('_purchase')
    ) {
      continue;
    }
    const timestamp = recordTime(record.created_at);
    if (timestamp === null) continue;
    // A record outside the selected range (or one whose timestamp cannot be
    // read) is not usage in this range. Marking the range populated before
    // this check made a single old record render an empty 0-token tile.
    if (timestamp < range.start || timestamp > range.end) {
      hasAnyUsageRecord = true;
      continue;
    }
    hasUsageRecords = true;
    hasAnyUsageRecord = true;
    const consumedTokens = numberOrNull(record.consume_token);
    if (consumedTokens === null) tokensUnknown = true;
    else tokens += consumedTokens;
    const consumedCash = numberOrNull(record.consume_cash);
    if (consumedCash === null) cashUnknown = true;
    else cash += consumedCash;
  }

  return {
    rangeId,
    tokens: tokensUnknown ? null : tokens,
    cash: cashUnknown ? null : cash,
    currency:
      typeof root.currency === 'string'
        ? root.currency
        : currency,
    hasUsageRecords,
    hasAnyUsageRecord,
  };
}
