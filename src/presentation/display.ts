import type { CapabilityState, ProviderId, ProviderSnapshot } from '../core/types';
import { capabilityValue, clampPercent } from '../core/capability';
import { zonedParts } from '../core/time';
import type { MiniMaxPlan } from '../providers/minimax/shape';
import { withAvailability } from '../providers/minimax/shape';
import type { QwenTokenPlan, QwenTokenPlanCycle } from '../providers/qwen/shape';
import type { GlmPlan, GlmWindow } from '../providers/glm/shape';
import type { KimiUsage, KimiWindow } from '../providers/kimi/shape';
import type { MessageKey } from '../localization/messages';
import type { Translator } from '../localization';
import type { QuotaWindowView } from './quotaWindow';

/** Currencies shown first when the account holds more than one. */
const CURRENCY_PRIORITY = ['CNY', 'USD', 'EUR'];

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escape the five characters that can break out of HTML text.
 *
 * Both the hover card and the dashboard panel render vendor-supplied strings
 * into markup, so they share one implementation — a second copy is a second
 * set of characters to keep in sync.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

export function formatMoney(amount: number, currency: string): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  if (typeof currency !== 'string' || currency.length === 0) return '—';
  if (currency === 'CNY') return `¥${amount.toFixed(2)}`;
  if (currency === 'USD') return `$${amount.toFixed(2)}`;
  return `${currency} ${amount.toFixed(2)}`;
}

/** Whether a value is an instant the Date machinery can actually format. */
export function isFiniteTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= 8_640_000_000_000_000
  );
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export interface DeepSeekBalanceEntryView {
  readonly currency: string;
  readonly total: number;
  readonly granted: number | null;
  readonly toppedUp: number | null;
}

/**
 * The usable DeepSeek balance rows. A cached payload may be partial, so the
 * entries array and each row are checked before a surface reads `currency`
 * or `total`; a row without a usable currency and amount is dropped instead
 * of painting `undefined` or throwing.
 */
export function deepSeekBalanceEntries(balance: unknown): DeepSeekBalanceEntryView[] {
  if (typeof balance !== 'object' || balance === null || Array.isArray(balance)) return [];
  const raw = (balance as { entries?: unknown }).entries;
  if (!Array.isArray(raw)) return [];
  const entries: DeepSeekBalanceEntryView[] = [];
  for (const candidate of raw) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const entry = candidate as Record<string, unknown>;
    if (typeof entry.currency !== 'string' || entry.currency.length === 0) continue;
    if (typeof entry.total !== 'number' || !Number.isFinite(entry.total)) continue;
    entries.push({
      currency: entry.currency,
      total: entry.total,
      granted: typeof entry.granted === 'number' && Number.isFinite(entry.granted)
        ? entry.granted
        : null,
      toppedUp: typeof entry.toppedUp === 'number' && Number.isFinite(entry.toppedUp)
        ? entry.toppedUp
        : null,
    });
  }
  return entries;
}

/** Pick the currency to display. Never sums across currencies. */
export function selectPrimaryCurrency(currencies: readonly string[]): string | undefined {
  for (const code of CURRENCY_PRIORITY) {
    if (currencies.includes(code)) return code;
  }
  return currencies.length > 0 ? [...currencies].sort()[0] : undefined;
}

const PROVIDER_DISPLAY_NAMES: Record<ProviderId, string> = {
  'minimax-cn': 'MiniMax CN',
  'minimax-global': 'MiniMax Global',
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
  'qwen-global': 'QwenCloud',
  glm: 'GLM',
  'glm-global': 'GLM (Z.ai)',
  kimi: 'Kimi',
  'kimi-global': 'Kimi Global',
  moonshot: 'Moonshot',
  'moonshot-global': 'Moonshot Global',
};

export function providerDisplayName(id: ProviderId): string {
  return PROVIDER_DISPLAY_NAMES[id];
}

function formatZonedDateTime(
  instant: number,
  timeZone: string,
  withSeconds: boolean,
): string {
  const parts = zonedParts(instant, timeZone);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const clock = `${pad(parts.hour)}:${pad(parts.minute)}` +
    (withSeconds ? `:${pad(parts.second)}` : '');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${clock}`;
}

/** Format an instant as `YYYY-MM-DD HH:mm` in the given time zone. */
export function formatDateTime(instant: number, timeZone: string): string {
  return formatZonedDateTime(instant, timeZone, false);
}

/**
 * Format an instant as `YYYY-MM-DD HH:mm:ss` in the given time zone. Used for
 * refresh times, whose precision must survive the sub-minute refresh interval.
 */
export function formatDateTimeWithSeconds(instant: number, timeZone: string): string {
  return formatZonedDateTime(instant, timeZone, true);
}

/** Format an explicit day count, e.g. `剩余 10天` / `Remaining 10d`. */
export function formatRemainingDays(days: number, t: Translator): string {
  return `${t('tooltip.remaining')} ${days}${t('dashboard.duration.day').trim()}`;
}

/**
 * Format a span of time compactly and identically in every locale, with at
 * most two units: `6d22h`, `3h0m`, `45m`. Whole days drop the minutes; hours
 * keep their minutes so a five-hour window's countdown does not change width.
 */
export function formatCompactDuration(milliseconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d${hours}h`;
  if (hours > 0) return `${hours}h${minutes}m`;
  return `${minutes}m`;
}

/** Format a span of time as `4小时26分钟` / `4h 26m`. */
export function formatDuration(milliseconds: number, t: Translator): string {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${t('dashboard.duration.day')}`);
  if (hours > 0) parts.push(`${hours}${t('dashboard.duration.hour')}`);
  if (minutes > 0) parts.push(`${minutes}${t('dashboard.duration.minute')}`);
  if (parts.length === 0) parts.push(`0${t('dashboard.duration.minute')}`);
  return parts.join('').trim();
}

/**
 * Whole days left before `expiresAt`, rounded up so a partial day still
 * counts. An expiry in the past renders the localized "expired" label.
 */
export function formatExpiryRemaining(
  expiresAt: number,
  now: number,
  t: Translator,
): string {
  if (expiresAt <= now) return t('tooltip.expired');
  return formatRemainingDays(Math.ceil((expiresAt - now) / 86_400_000), t);
}

/** Format extra weekly allowance: `weekly_boost_permille` 1500 → `1.5×`. */
export function formatWeeklyBoost(permille: number): string {
  return `${(permille / 1000).toLocaleString('en-US', {
    maximumFractionDigits: 3,
  })}×`;
}

/** One allowance row of the MiniMax plan: the weekly total, or the 5-hour boost. */
export interface MiniMaxAllowanceRow {
  readonly key: 'weekly' | 'interval';
  readonly labelKey: MessageKey;
  readonly value: string;
}

/**
 * The MiniMax allowance rows a plan carries, in display order.
 *
 * The weekly row prefers the server-declared total (`remains_percent` path —
 * the only source an M Plan account has, since its boost field is empty) and
 * appends the multiplier only when a boost exists; a legacy plan keeps the
 * boost-only rendering. The 5-hour row ships dark until a payload carries
 * `interval_boost_permille`.
 */
export function miniMaxAllowanceRows(plan: MiniMaxPlan | undefined): MiniMaxAllowanceRow[] {
  const rows: MiniMaxAllowanceRow[] = [];
  if (plan === undefined) return rows;
  const weeklyBoost =
    typeof plan.weeklyBoostPermille === 'number' &&
    Number.isFinite(plan.weeklyBoostPermille) &&
    plan.weeklyBoostPermille !== 1000
      ? plan.weeklyBoostPermille
      : null;
  if (typeof plan.weeklyTotalPercent === 'number' && Number.isFinite(plan.weeklyTotalPercent)) {
    rows.push({
      key: 'weekly',
      labelKey: 'dashboard.minimax.weeklyAllowance',
      value:
        `${Math.round(plan.weeklyTotalPercent)}%` +
        (weeklyBoost === null ? '' : ` · ${formatWeeklyBoost(weeklyBoost)}`),
    });
  } else if (weeklyBoost !== null) {
    rows.push({
      key: 'weekly',
      labelKey: 'dashboard.minimax.weeklyAllowance',
      value: formatWeeklyAllowance(weeklyBoost),
    });
  }
  if (
    typeof plan.intervalBoostPermille === 'number' &&
    Number.isFinite(plan.intervalBoostPermille) &&
    plan.intervalBoostPermille !== 1000
  ) {
    rows.push({
      key: 'interval',
      labelKey: 'dashboard.minimax.intervalAllowance',
      value: formatWeeklyAllowance(plan.intervalBoostPermille),
    });
  }
  return rows;
}

/**
 * The weekly allowance in the platform's own units: `weekly_boost_permille`
 * 1500 → `150%`.
 *
 * The console reports the weekly allowance in base-100 points and pairs the
 * consumed part with the total (`总额 150%`), while the extension reports the
 * remaining *share* of that total. The two therefore describe the same window
 * in different units — `150 − 74 = 76` points left is `76 / 150 ≈ 50.7 %` — and
 * the percentage is unreadable without the total it is a share of.
 */
export function formatWeeklyTotal(permille: number): string {
  return `${Math.round(permille / 10)}%`;
}

/** The weekly allowance total and the multiplier that produced it. */
export function formatWeeklyAllowance(permille: number): string {
  return `${formatWeeklyTotal(permille)} · ${formatWeeklyBoost(permille)}`;
}

/**
 * The minimum a window has to expose for the tightest-window comparison.
 *
 * The constraint is structural on purpose: a provider's own window shape and
 * the shared `QuotaWindowView` both satisfy it, so the comparison works on
 * either.
 */
export interface QuotaWindowLike {
  readonly remainingPercent: number | null;
  readonly unlimited: boolean;
}

/** The window with the least quota left, ignoring unlimited ones. */
export function pickTightestWindow<T extends QuotaWindowLike>(
  windows: readonly T[],
): T | undefined {
  const candidates = windows.filter(
    (window) => !window.unlimited && window.remainingPercent !== null,
  );
  if (candidates.length === 0) return undefined;
  return candidates.reduce((tightest, window) =>
    (window.remainingPercent ?? 0) < (tightest.remainingPercent ?? 0) ? window : tightest,
  );
}

/**
 * Whether a MiniMax `model_remains` row gets a quota row of its own.
 *
 * `general` carries the coding plan's five-hour and weekly pools (read as
 * windows), and `MiniMax-M*` rows are the text models those pools already
 * cover. Every surface uses this rule so the tooltip, the Activity Bar tree
 * and the dashboard list the same model allowances.
 */
export function isMediaQuotaModel(model: string): boolean {
  return model !== 'general' && !model.includes('MiniMax-M');
}

/**
 * MiniMax's quota windows, as the shared view.
 *
 * The weekly window resets on a fixed calendar boundary, so it does not
 * roll and carries no countdown in the status bar.
 */
export function miniMaxQuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  const plan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
  if (plan === undefined) return [];
  return withAvailability(plan).windows.map((window) => ({
    key: window.window,
    label:
      window.window === 'weekly'
        ? t('tooltip.window.weekly')
        : t('tooltip.window.fiveHour'),
    // The five-hour pool is the segment's headline number and carries no
    // short label; the weekly window behind it keeps its own.
    ...(window.window === 'weekly' ? { shortLabel: t('statusBar.window.weekly') } : {}),
    remainingPercent: window.remainingPercent,
    quantity: null,
    unlimited: window.unlimited,
    blocked: window.blocked,
    resetAt: window.resetAt,
    rolling: window.window !== 'weekly',
  }));
}

/**
 * GLM's quota windows from a possibly partial cached plan.
 *
 * A cached snapshot bypasses `readGlmPlan`, so the windows list and each
 * entry are validated here: a missing or non-array list reads as empty, an
 * unknown window kind is dropped, and non-finite numbers collapse to null
 * instead of painting `NaN` or throwing.
 */
function glmPlanWindows(plan: unknown): GlmWindow[] {
  if (typeof plan !== 'object' || plan === null) return [];
  const raw = (plan as { windows?: unknown }).windows;
  if (!Array.isArray(raw)) return [];
  const windows: GlmWindow[] = [];
  for (const candidate of raw) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const window = candidate as Record<string, unknown>;
    if (
      window.window !== 'fiveHour' &&
      window.window !== 'weekly' &&
      window.window !== 'toolMonthly'
    ) {
      continue;
    }
    // A snapshot cached before `readGlmPlan` deduplicated window kinds may
    // still carry two weekly rows; the first one is the one to show.
    if (windows.some((existing) => existing.window === window.window)) continue;
    const remainingPercentSource =
      window.remainingPercentSource === 'computed' ||
      window.remainingPercentSource === 'field'
        ? window.remainingPercentSource
        : null;
    windows.push({
      window: window.window,
      remainingPercent: finiteOrNull(window.remainingPercent),
      remainingPercentSource,
      resetAt: finiteOrNull(window.resetAt),
      total: finiteOrNull(window.total),
      used: finiteOrNull(window.used),
      remaining: finiteOrNull(window.remaining),
    });
  }
  return windows;
}

/**
 * GLM's quota windows, as the shared view.
 *
 * The two credit pools are shares. The MCP allowance is a count of tool
 * calls, so it carries a `quantity` and no share: it never draws a quota
 * bar and never competes with a credit pool for the tone.
 */
export function glmQuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
  return glmPlanWindows(plan).map((window) => ({
    key: window.window,
    label:
      window.window === 'weekly'
        ? t('tooltip.window.weekly')
        : window.window === 'toolMonthly'
          ? t('dashboard.glm.mcpQuota')
          : t('tooltip.window.fiveHour'),
    // The five-hour pool is the segment's headline number and carries no
    // short label; the windows behind it keep their own.
    ...(window.window === 'weekly'
      ? { shortLabel: t('statusBar.window.weekly') }
      : window.window === 'toolMonthly'
        ? { shortLabel: t('dashboard.glm.mcpQuota') }
        : {}),
    remainingPercent: window.window === 'toolMonthly' ? null : window.remainingPercent,
    quantity:
      window.window === 'toolMonthly' &&
      window.remaining !== null &&
      window.total !== null &&
      window.total > 0
        ? {
            remaining: window.remaining,
            total: window.total,
            label:
              `${window.remaining}/${window.total} ${t('tooltip.times')}` +
              (window.remaining <= 0 ? ` ${t('quota.exhausted')}` : ''),
          }
        : null,
    unlimited: false,
    blocked: false,
    resetAt: window.resetAt,
    rolling: window.window === 'fiveHour',
  }));
}

/** GLM's credit pools — the two windows whose share competes for the tone. */
export function glmCreditWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  return glmQuotaWindows(snapshot, t).filter((window) => window.quantity === null);
}

/**
 * The Kimi coding-plan windows from a possibly partial cached usage object.
 *
 * A cached snapshot bypasses `readKimiUsage`, so the window list and each
 * entry are validated here: a missing or non-array list reads as empty, an
 * unknown window kind is dropped, a non-finite share is dropped, and a
 * non-finite reset collapses to null instead of painting NaN.
 */
function kimiUsageWindows(usage: unknown): KimiWindow[] {
  if (typeof usage !== 'object' || usage === null) return [];
  const raw = (usage as { windows?: unknown }).windows;
  if (!Array.isArray(raw)) return [];
  const windows: KimiWindow[] = [];
  for (const candidate of raw) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const window = candidate as Record<string, unknown>;
    const id = window.window;
    if (
      id !== 'fiveHour' &&
      id !== 'weekly' &&
      id !== 'monthlyTotal' &&
      id !== 'monthlyCode'
    ) {
      continue;
    }
    if (windows.some((existing) => existing.window === id)) continue;
    const percent = finiteOrNull(window.remainingPercent);
    if (percent === null) continue;
    windows.push({
      window: id,
      remainingPercent: clampPercent(percent),
      resetAt: isFiniteTimestamp(window.resetAt) ? window.resetAt : null,
    });
  }
  return windows;
}

/**
 * Kimi's coding-plan windows, as the shared view.
 *
 * The five-hour pool is the segment's headline number and carries no short
 * label; the weekly and monthly windows behind it keep their own. Every Kimi
 * window rolls: its refill instant comes from the server, so each one carries
 * a countdown.
 */
export function kimiQuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  const usage = capabilityValue<KimiUsage>(snapshot, 'kimi.usage');
  return kimiUsageWindows(usage).map((window): QuotaWindowView => {
    const shared = {
      key: window.window,
      remainingPercent: window.remainingPercent,
      quantity: null,
      unlimited: false,
      blocked: false,
      resetAt: window.resetAt,
      rolling: true,
    };
    switch (window.window) {
      case 'fiveHour':
        return { ...shared, label: t('tooltip.window.fiveHour') };
      case 'weekly':
        return {
          ...shared,
          label: t('tooltip.window.weekly'),
          shortLabel: t('statusBar.window.weekly'),
        };
      case 'monthlyTotal':
        return {
          ...shared,
          label: t('dashboard.kimi.monthlyTotal'),
          shortLabel: t('statusBar.kimi.monthlyTotal'),
        };
      case 'monthlyCode':
        return {
          ...shared,
          label: t('dashboard.kimi.monthlyCode'),
          shortLabel: t('statusBar.kimi.monthlyCode'),
        };
    }
  });
}

export interface KimiBoosterView {
  readonly remaining: number;
  readonly currency: string;
}

/** The Kimi booster wallet's remaining allowance, or null when absent or partial. */
export function kimiBoosterView(snapshot: ProviderSnapshot | undefined): KimiBoosterView | null {
  const usage = capabilityValue<KimiUsage>(snapshot, 'kimi.usage');
  if (typeof usage !== 'object' || usage === null) return null;
  const booster = (usage as { booster?: unknown }).booster;
  if (typeof booster !== 'object' || booster === null) return null;
  const candidate = booster as Record<string, unknown>;
  if (typeof candidate.remaining !== 'number' || !Number.isFinite(candidate.remaining)) {
    return null;
  }
  if (typeof candidate.currency !== 'string' || candidate.currency.length === 0) return null;
  return { remaining: candidate.remaining, currency: candidate.currency };
}

export interface MoonshotBalanceView {
  /** The payload carries no currency; the provider id decides the label. */
  readonly currency: string;
  readonly available: number;
  readonly voucher: number | null;
  readonly cash: number | null;
}

/**
 * The Moonshot balance rows from a possibly partial cached object.
 *
 * A cached snapshot bypasses `readMoonshotBalance`, so each amount is
 * validated here: a non-finite available balance reads as absent, and a
 * non-finite voucher or cash collapses to null instead of painting NaN.
 */
export function moonshotBalanceView(
  providerId: 'moonshot' | 'moonshot-global',
  snapshot: ProviderSnapshot | undefined,
): MoonshotBalanceView | undefined {
  const balance = capabilityValue<{ available?: unknown; voucher?: unknown; cash?: unknown }>(
    snapshot,
    'moonshot.balance',
  );
  if (typeof balance !== 'object' || balance === null) return undefined;
  const available = finiteOrNull(balance.available);
  if (available === null) return undefined;
  return {
    currency: providerId === 'moonshot' ? 'CNY' : 'USD',
    available,
    voucher: finiteOrNull(balance.voucher),
    cash: finiteOrNull(balance.cash),
  };
}

/**
 * The marker for a quota window that cannot be spent, or an empty string when
 * the window is spendable.
 *
 * An empty window is labelled as exhausted, and a window that another
 * exhausted window holds back keeps its own number and gains a marker. The
 * decision lives here so every surface says the same thing; each one wraps
 * the returned text in its own markup.
 */
export function quotaStateText(
  blocked: boolean,
  remainingPercent: number,
  t: Translator,
): string {
  if (blocked) return t('quota.blockedByWeekly');
  if (remainingPercent <= 0) return t('quota.exhausted');
  return '';
}

/**
 * Whether the value on screen is out of date because the sign-in expired
 * rather than because a fetch failed.
 *
 * The Qianwen management token is the only credential in the product that
 * expires on its own, and it is the one staleness a new credential fixes — so
 * the surfaces that can say so name it instead of saying "out of date".
 */
export function isSignInExpired(reason: string | undefined): boolean {
  return reason === 'error.qwen.loginExpired';
}

function signInExpired(states: readonly (CapabilityState | undefined)[]): boolean {
  // Any expired sign-in among the stale capabilities decides the wording: the
  // user can act on it, while another capability's network failure cannot
  // hide the one staleness that a new credential fixes.
  return states.some((state) => state?.kind === 'stale' && isSignInExpired(state.reason));
}

export type QuotaExhaustedReason =
  | 'error.quotaExhausted.fiveHour'
  | 'error.quotaExhausted.monthly'
  | 'error.quotaExhausted.credit';

/** The three message keys a quota-exhausted refusal replaces a cached value with. */
export function isQuotaExhausted(reason: string | undefined): reason is QuotaExhaustedReason {
  return (
    reason === 'error.quotaExhausted.fiveHour' ||
    reason === 'error.quotaExhausted.monthly' ||
    reason === 'error.quotaExhausted.credit'
  );
}

function quotaExhaustedReason(
  states: readonly (CapabilityState | undefined)[],
): QuotaExhaustedReason | undefined {
  for (const state of states) {
    if (state?.kind === 'stale' && isQuotaExhausted(state.reason)) return state.reason;
  }
  return undefined;
}

/**
 * The wording for a value that is out of date.
 *
 * An expired sign-in is named, because it is the one staleness the user can
 * act on; a cached value replaced by a quota-exhausted refusal says so with
 * the pool's own sentence; every other reason keeps the generic wording. The
 * badge uses the short form, the tooltip row and the dashboard message the
 * sentence that says what to do.
 */
export function staleStateLabel(
  states: readonly (CapabilityState | undefined)[],
  t: Translator,
): string {
  if (signInExpired(states)) return t('state.loginExpired');
  return quotaExhaustedReason(states) === undefined ? t('state.stale') : t('state.quotaExhausted');
}

export function staleStateMessage(
  states: readonly (CapabilityState | undefined)[],
  t: Translator,
): string {
  if (signInExpired(states)) return t('state.loginExpiredHint');
  const exhausted = quotaExhaustedReason(states);
  return exhausted === undefined ? t('state.stale') : t(exhausted);
}

/**
 * A Qianwen token plan window, as the surfaces show it.
 */
export interface QwenTokenPlanWindowView {
  readonly cycle: QwenTokenPlanCycle;
  readonly remainingPercent: number;
  readonly resetAt: number | null;
}

/**
 * The Qianwen token plan windows of a snapshot.
 *
 * `usedRatio` is validated when the plan is parsed, but a cached snapshot
 * bypasses the parser, so the percentage is clamped here — in the one place
 * every surface goes through. Otherwise the status bar and the Activity Bar
 * would print a share outside 0–100 that the dashboard and the hover card
 * had already clamped away.
 */
export function qwenTokenPlanWindows(
  snapshot: ProviderSnapshot | undefined,
): QwenTokenPlanWindowView[] {
  const plan = capabilityValue<QwenTokenPlan>(snapshot, 'qwen.tokenPlan');
  const raw = plan?.windows;
  if (!Array.isArray(raw)) return [];
  const windows: QwenTokenPlanWindowView[] = [];
  for (const candidate of raw) {
    if (typeof candidate !== 'object' || candidate === null) continue;
    const window = candidate as Partial<{
      readonly cycle: unknown;
      readonly usedRatio: unknown;
      readonly resetAt: unknown;
    }>;
    if (
      window.cycle !== 'fiveHour' &&
      window.cycle !== 'monthly' &&
      window.cycle !== 'weekly'
    ) {
      continue;
    }
    if (typeof window.usedRatio !== 'number' || !Number.isFinite(window.usedRatio)) continue;
    windows.push({
      cycle: window.cycle,
      remainingPercent: clampPercent((1 - window.usedRatio) * 100),
      resetAt: isFiniteTimestamp(window.resetAt) ? window.resetAt : null,
    });
  }
  return windows;
}
