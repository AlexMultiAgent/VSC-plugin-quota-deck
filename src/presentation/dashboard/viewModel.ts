import type { Translator } from '../../localization';
import type { CapabilityState, ProviderId, ProviderSnapshot } from '../../core/types';
import { SHANGHAI, type RangeId } from '../../core/time';
import { capabilityState, capabilityValue } from '../../core/capability';
import { CRITICAL_THRESHOLD_PERCENT } from '../quotaTone';
import type { PricingState } from '../../providers/deepseek/pricing';
import { glmPricingState, type GlmPeriodState } from '../../providers/glm/period';
import type { DeepSeekBalance } from '../../providers/deepseek/shape';
import type { GlmPlan } from '../../providers/glm/shape';
import type { MoonshotBalance } from '../../providers/moonshot/shape';
import type {
  MiniMaxAccountBalance,
  MiniMaxPlan,
  MiniMaxSubscription,
  MiniMaxTokenUsage,
} from '../../providers/minimax/shape';
import { withAvailability } from '../../providers/minimax/shape';
import type {
  QwenAccountBalance,
  QwenTokenPlanSubscription,
} from '../../providers/qwen/shape';
import {
  deepSeekBalanceEntries,
  formatDateTime,
  formatDateTimeWithSeconds,
  formatExpiryRemaining,
  formatMoney,
  formatWeeklyAllowance,
  glmQuotaWindows,
  isFiniteTimestamp,
  isMediaQuotaModel,
  kimiBoosterView,
  kimiQuotaWindows,
  miniMaxQuotaWindows,
  moonshotBalanceView,
  providerDisplayName,
  qwenTokenPlanWindows,
  selectPrimaryCurrency,
  staleStateLabel,
  staleStateMessage,
} from '../display';
import { pricingPeriodLongLabel, rangeLabel } from '../labels';
import { quotaTone } from '../quotaTone';
import { meterStateLabel, quotaWindowMeter, resetLabel, type QuotaMeter } from '../quotaWindow';

export type { QuotaMeter };

export type ProviderHealth = 'ok' | 'partial' | 'failed' | 'stale' | 'not-configured' | 'unsupported';

export interface StatTile {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tone: 'neutral' | 'positive' | 'warning' | 'critical';
  readonly scope: string;
}

export interface HeroFigure {
  readonly label: string;
  readonly value: string;
  readonly sourceLabel: string | null;
}

export interface ProviderAccent {
  readonly light: string;
  readonly dark: string;
}

export type CapabilityHealth = CapabilityState['kind'];

export interface ProviderAccountValue {
  readonly key: 'balance';
  readonly label: string;
  readonly value: string;
}

export interface ProviderDetail {
  readonly label: string;
  readonly value: string;
  /** Optional section heading; consecutive details with the same group share one. */
  readonly group?: string;
}

export interface DashboardProvider {
  readonly id: ProviderId;
  readonly name: string;
  readonly state: ProviderHealth;
  readonly stateLabel: string;
  readonly accent: ProviderAccent;
  readonly meters: QuotaMeter[];
  readonly accountValue: ProviderAccountValue | null;
  readonly details: ProviderDetail[];
  readonly hoursLabel: string | null;
  /** The pricing period behind `hoursLabel`, so the webview can colour it. */
  readonly hoursState: PricingState | null;
  readonly note: string | null;
  readonly message: string | null;
  readonly fetchedAt: string | null;
}

export interface RangeOption {
  readonly id: RangeId;
  readonly label: string;
}

export interface DashboardLabels {
  readonly configureProviders: string;
  readonly configureProvidersInternational: string;
  readonly refreshNow: string;
  readonly openSettings: string;
  readonly historyRange: string;
  readonly historyUsage: string;
  readonly historyEmpty: string;
  readonly liveQuotaNote: string;
  readonly legendTitle: string;
  readonly legendPositive: string;
  readonly legendWarning: string;
  readonly legendCritical: string;
  readonly legendPeakBadge: string;
  readonly legendOffPeakBadge: string;
  readonly legendPeak: string;
  readonly legendOffPeak: string;
}

export interface DashboardModel {
  readonly hero: HeroFigure | null;
  readonly historyTiles: StatTile[];
  readonly hasHistoryData: boolean;
  /** Whether the history section renders at all: the ledger holds a usage record on some fetched page. */
  readonly hasAnyHistory: boolean;
  readonly providers: DashboardProvider[];
  readonly range: RangeId;
  readonly rangeLabel: string;
  readonly ranges: RangeOption[];
  readonly labels: DashboardLabels;
  /** When the newest provider snapshot was fetched, so a refresh is visible even when values are unchanged. */
  readonly lastUpdated: string | null;
}

export interface DashboardOptions {
  readonly snapshots: Partial<Record<ProviderId, ProviderSnapshot>>;
  readonly order: ProviderId[];
  readonly t: Translator;
  readonly range: RangeId;
  readonly pricing: PricingState;
  /** GLM's own billing period, computed from the clock when omitted. */
  readonly glmPeriod?: GlmPeriodState;
  readonly timeZone?: string;
  readonly warningThresholdPercent?: number;
  /** The red line; defaults to 3 % when the caller does not pass the setting. */
  readonly criticalThresholdPercent?: number;
  readonly now?: number;
}

export interface HistoryTileGroup {
  readonly scope: string;
  readonly tiles: StatTile[];
}

export function groupHistoryTiles(tiles: readonly StatTile[]): HistoryTileGroup[] {
  const groups = new Map<string, StatTile[]>();
  for (const tile of tiles) {
    const entries = groups.get(tile.scope) ?? [];
    entries.push(tile);
    groups.set(tile.scope, entries);
  }
  return [...groups.entries()].map(([scope, entries]) => ({ scope, tiles: entries }));
}

const ACCENT: Record<ProviderId, ProviderAccent> = {
  'minimax-cn': { light: '#1baf7a', dark: '#199e70' },
  'minimax-global': { light: '#1baf7a', dark: '#199e70' },
  deepseek: { light: '#2a78d6', dark: '#3987e5' },
  qwen: { light: '#eb6834', dark: '#d95926' },
  'qwen-global': { light: '#eb6834', dark: '#d95926' },
  glm: { light: '#c026d3', dark: '#d946ef' },
  'glm-global': { light: '#c026d3', dark: '#d946ef' },
  kimi: { light: '#6d5dfc', dark: '#8b7dff' },
  'kimi-global': { light: '#6d5dfc', dark: '#8b7dff' },
  moonshot: { light: '#a25a2a', dark: '#c97a45' },
  'moonshot-global': { light: '#a25a2a', dark: '#c97a45' },
};

function mediaMeters(
  snapshot: ProviderSnapshot | undefined,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
  timeZone: string,
  now: number,
  t: Translator,
): QuotaMeter[] {
  const plan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
  if (plan === undefined) return [];
  return withAvailability(plan).models.flatMap((model) => {
    if (!isMediaQuotaModel(model.model)) return [];
    const meters: QuotaMeter[] = [];
    const modelName =
      model.model === 'video' ? t('tooltip.model.video') : model.model;
    if (model.total !== null && model.total > 0 && model.remaining !== null) {
      const percent = Math.max(
        0,
        Math.min(100, model.remainingPercent ?? (model.remaining / model.total) * 100),
      );
      meters.push({
        key: `model:${model.model}:current`,
        label: `${modelName} · ${t('dashboard.minimax.currentWindow')}`,
        percent,
        valueLabel:
          `${model.remaining}/${model.total} · ${Math.round(percent)}%` +
          meterStateLabel(model.blocked, percent, t),
        resetLabel:
          model.resetAt == null
            ? null
            : resetLabel(model.resetAt, timeZone, now, t),
        tone: model.blocked
          ? 'muted'
          : quotaTone(percent, warningThresholdPercent, criticalThresholdPercent),
      });
    }
    if (
      model.weeklyTotal !== null &&
      model.weeklyTotal > 0 &&
      model.weeklyRemaining !== null
    ) {
      const percent = Math.max(
        0,
        Math.min(
          100,
          model.weeklyRemainingPercent ??
            (model.weeklyRemaining / model.weeklyTotal) * 100,
        ),
      );
      meters.push({
        key: `model:${model.model}:weekly`,
        label: `${modelName} · ${t('tooltip.window.weekly')}`,
        percent,
        valueLabel:
          `${model.weeklyRemaining}/${model.weeklyTotal} · ${Math.round(percent)}%` +
          meterStateLabel(false, percent, t),
        resetLabel:
          model.weeklyResetAt == null
            ? null
            : resetLabel(model.weeklyResetAt, timeZone, now, t),
        tone: quotaTone(percent, warningThresholdPercent, criticalThresholdPercent),
      });
    }
    return meters;
  });
}

function qwenTokenPlanMeters(
  snapshot: ProviderSnapshot | undefined,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
  timeZone: string,
  now: number,
  t: Translator,
): QuotaMeter[] {
  return qwenTokenPlanWindows(snapshot).map((window) => {
    const percent = window.remainingPercent;
    return {
      key: `qwen-token-plan:${window.cycle}`,
      label:
        window.cycle === 'weekly'
          ? t('tooltip.window.weekly')
          : window.cycle === 'fiveHour'
            ? t('tooltip.window.fiveHour')
            : t('tooltip.window.monthly'),
      group: t('dashboard.qwen.tokenPlanSection'),
      percent,
      valueLabel: `${Math.round(percent)}%` + meterStateLabel(false, percent, t),
      resetLabel:
        window.resetAt === null ? null : resetLabel(window.resetAt, timeZone, now, t),
      tone: quotaTone(percent, warningThresholdPercent, criticalThresholdPercent),
    };
  });
}

function balanceRows(
  snapshot: ProviderSnapshot | undefined,
): ReturnType<typeof deepSeekBalanceEntries> {
  return deepSeekBalanceEntries(capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance'));
}

function glmMeters(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
  timeZone: string,
  now: number,
): QuotaMeter[] {
  // The shared meter handles both kinds: a share gets a track, a count gets
  // `trackless: true` and no percentage to compete with a credit pool.
  return glmQuotaWindows(snapshot, t).map((window) =>
    quotaWindowMeter(window, t, warningThresholdPercent, timeZone, now, criticalThresholdPercent),
  );
}

function kimiMeters(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
  timeZone: string,
  now: number,
): QuotaMeter[] {
  return kimiQuotaWindows(snapshot, t).map((window) =>
    quotaWindowMeter(window, t, warningThresholdPercent, timeZone, now, criticalThresholdPercent),
  );
}

function health(snapshot: ProviderSnapshot | undefined): ProviderHealth {
  if (snapshot === undefined) return 'not-configured';
  const states = Object.values(snapshot.capabilities);
  if (states.length === 0) return 'not-configured';
  if (states.every((state) => state?.kind === 'unsupported')) return 'unsupported';
  if (states.every((state) => state?.kind === 'unconfigured')) return 'not-configured';
  const hasLiveValue = states.some((state) => state?.kind === 'ok' || state?.kind === 'stale');
  if (states.some((state) => state?.kind === 'failed') && !hasLiveValue) return 'failed';
  if (states.every((state) => state?.kind === 'stale')) return 'stale';
  if (states.every((state) => state?.kind === 'ok')) return 'ok';
  return 'partial';
}

function healthLabel(state: ProviderHealth, t: Translator): string {
  switch (state) {
    case 'ok':
      return t('state.ok');
    case 'partial':
      return t('state.partial');
    case 'failed':
      return t('state.failed');
    case 'stale':
      return t('state.stale');
    case 'unsupported':
      return t('state.unsupported');
    case 'not-configured':
      return t('state.unconfigured');
  }
}

function providerBalance(id: ProviderId, snapshot: ProviderSnapshot | undefined): string | null {
  const qwen = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
  if (qwen !== undefined) {
    return formatMoney(qwen.availableAmount, qwen.currency);
  }
  const moonshot = capabilityValue<MoonshotBalance>(snapshot, 'moonshot.balance');
  if (moonshot !== undefined) {
    return formatMoney(moonshot.available, id === 'moonshot' ? 'CNY' : 'USD');
  }
  const balances = balanceRows(snapshot);
  if (balances.length === 0) return null;
  const currency = selectPrimaryCurrency(balances.map((entry) => entry.currency));
  const primary = currency === undefined
    ? balances[0]
    : balances.find((entry) => entry.currency === currency);
  return primary === undefined ? null : formatMoney(primary.total, primary.currency);
}

function providerAccountValue(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): ProviderAccountValue | null {
  if (id === 'minimax-cn' || id === 'minimax-global' || id === 'qwen-global' || id === 'glm' || id === 'glm-global') return null;
  const balance = providerBalance(id, snapshot);
  return balance === null
    ? null
    : {
        key: 'balance',
        label: t('dashboard.accountBalance'),
        value: balance,
      };
}

function zonedDateTime(timestamp: number, timeZone: string, withSeconds = false): string {
  return withSeconds
    ? formatDateTimeWithSeconds(timestamp, timeZone)
    : formatDateTime(timestamp, timeZone);
}

function providerDetails(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  timeZone: string,
  now: number,
): ProviderDetail[] {
  const details: ProviderDetail[] = [];
  if (id === 'minimax-cn' || id === 'minimax-global') {
    const subscription = capabilityValue<MiniMaxSubscription>(snapshot, 'minimax.subscription');
    if (typeof subscription?.planName === 'string' && subscription.planName.length > 0) {
      details.push({
        label: t('dashboard.minimax.planName'),
        value: subscription.planName,
      });
    }
    if (isFiniteTimestamp(subscription?.expiresAt)) {
      details.push({
        label: t('tooltip.expires'),
        value:
          `${zonedDateTime(subscription.expiresAt, timeZone)} · ` +
          formatExpiryRemaining(subscription.expiresAt, now, t),
      });
    }
    if (
      typeof subscription?.voiceSlotTotal === 'number' &&
      Number.isFinite(subscription.voiceSlotTotal) &&
      typeof subscription.voiceSlotUsed === 'number' &&
      Number.isFinite(subscription.voiceSlotUsed)
    ) {
      details.push({
        label: t('dashboard.minimax.voiceSlots'),
        value: `${subscription.voiceSlotUsed}/${subscription.voiceSlotTotal}`,
      });
    }
    if (typeof subscription?.renewalPrice === 'number' && Number.isFinite(subscription.renewalPrice)) {
      details.push({
        label: t('dashboard.minimax.renewalPrice'),
        value: formatMoney(
          subscription.renewalPrice,
          id === 'minimax-cn' ? 'CNY' : 'USD',
        ),
      });
    }
    const plan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
    if (
      typeof plan?.weeklyBoostPermille === 'number' &&
      Number.isFinite(plan.weeklyBoostPermille) &&
      plan.weeklyBoostPermille !== 1000
    ) {
      details.push({
        label: t('dashboard.minimax.weeklyAllowance'),
        value: formatWeeklyAllowance(plan.weeklyBoostPermille),
      });
    }
    const balance = capabilityValue<MiniMaxAccountBalance>(
      snapshot,
      'minimax.accountBalance',
    );
    if (balance !== undefined) {
      const group = t('dashboard.accountBalance');
      const fields: Array<{ label: string; amount: unknown }> = [
        { label: t('dashboard.minimax.availableBalance'), amount: balance.availableAmount },
        { label: t('dashboard.minimax.cashBalance'), amount: balance.cashBalance },
        { label: t('dashboard.minimax.voucherBalance'), amount: balance.voucherBalance },
        { label: t('dashboard.minimax.creditBalance'), amount: balance.creditBalance },
        { label: t('dashboard.minimax.owedAmount'), amount: balance.owedAmount },
      ];
      for (const field of fields) {
        if (typeof field.amount !== 'number' || !Number.isFinite(field.amount)) continue;
        details.push({
          label: field.label,
          value: formatMoney(field.amount, balance.currency),
          group,
        });
      }
    }
  }
  if (id === 'qwen') {
    const balance = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
    if (balance !== undefined) {
      const group = t('dashboard.accountBalanceDetails');
      // Every amount is checked: a cached snapshot may predate a field, and
      // `undefined.toFixed()` would take the whole dashboard down.
      if (typeof balance.availableCashAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.availableCash'),
          value: formatMoney(balance.availableCashAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.creditAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.credit'),
          value: formatMoney(balance.creditAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.availableCreditAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.availableCredit'),
          value: formatMoney(balance.availableCreditAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.quotaLimit === 'number' && Number.isFinite(balance.quotaLimit)) {
        details.push({
          label: t('dashboard.qwen.quotaLimit'),
          value: formatMoney(balance.quotaLimit, balance.currency),
          group,
        });
      }
      if (typeof balance.quotaConsumedAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.quotaConsumed'),
          value: formatMoney(balance.quotaConsumedAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.unclearedAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.uncleared'),
          value: formatMoney(balance.unclearedAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.unpaidAmount === 'number') {
        details.push({
          label: t('dashboard.qwen.unpaid'),
          value: formatMoney(balance.unpaidAmount, balance.currency),
          group,
        });
      }
      if (typeof balance.fundAccountStatus === 'string') {
        details.push({
          label: t('dashboard.qwen.accountStatus'),
          value:
            balance.fundAccountStatus === 'VALID'
              ? t('dashboard.qwen.statusValid')
              : balance.fundAccountStatus,
          group,
        });
      }
    }
    const tokenPlan = capabilityValue<QwenTokenPlanSubscription>(
      snapshot,
      'qwen.tokenPlanSubscription',
    );
    const planGroup = t('dashboard.qwen.tokenPlanSection');
    if (tokenPlan?.status === 'active') {
      if (typeof tokenPlan.specCode === 'string' && tokenPlan.specCode.length > 0) {
        details.push({
          label: t('dashboard.qwen.planTier'),
          value: tokenPlan.specCode,
          group: planGroup,
        });
      }
      if (isFiniteTimestamp(tokenPlan.expiresAt)) {
        details.push({
          label: t('tooltip.expires'),
          value: zonedDateTime(tokenPlan.expiresAt, timeZone),
          group: planGroup,
        });
      }
      if (typeof tokenPlan.remainingDays === 'number' && Number.isFinite(tokenPlan.remainingDays)) {
        details.push({
          label: t('dashboard.qwen.remainingDays'),
          value: String(tokenPlan.remainingDays),
          group: planGroup,
        });
      }
      if (isFiniteTimestamp(tokenPlan.startedAt)) {
        details.push({
          label: t('dashboard.qwen.startedAt'),
          value: zonedDateTime(tokenPlan.startedAt, timeZone),
          group: planGroup,
        });
      }
      if (typeof tokenPlan.autoRenew === 'boolean') {
        details.push({
          label: t('dashboard.qwen.autoRenew'),
          value: t(tokenPlan.autoRenew ? 'dashboard.yes' : 'dashboard.no'),
          group: planGroup,
        });
      }
    } else if (tokenPlan?.status === 'none') {
      details.push({
        label: t('dashboard.qwen.planTier'),
        value: t('dashboard.qwen.notSubscribed'),
        group: planGroup,
      });
    }
  }
  if (id === 'glm' || id === 'glm-global') {
    const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
    if (typeof plan?.level === 'string' && plan.level.length > 0) {
      details.push({
        label: t('dashboard.glm.planName'),
        value: plan.level,
      });
    }
  }
  if (id === 'kimi' || id === 'kimi-global') {
    const booster = kimiBoosterView(snapshot);
    if (booster !== null) {
      details.push({
        label: t('dashboard.kimi.booster'),
        value: formatMoney(booster.remaining, booster.currency),
        group: t('capability.kimi.usage'),
      });
    }
  }
  if (id === 'moonshot' || id === 'moonshot-global') {
    const view = moonshotBalanceView(id, snapshot);
    if (view !== undefined) {
      const group = t('dashboard.accountBalance');
      const fields: Array<{ label: string; amount: number | null }> = [
        { label: t('dashboard.moonshot.availableBalance'), amount: view.available },
        { label: t('dashboard.moonshot.voucherBalance'), amount: view.voucher },
        { label: t('dashboard.moonshot.cashBalance'), amount: view.cash },
      ];
      for (const field of fields) {
        if (field.amount === null) continue;
        details.push({
          label: field.label,
          value: formatMoney(field.amount, view.currency),
          group,
        });
      }
    }
  }
  if (id === 'deepseek') {
    const balance = capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance');
    if (balance !== undefined) {
      if (typeof balance.available === 'boolean') {
        details.push({
          label: t('dashboard.deepseek.accountStatus'),
          value: t(
            balance.available
              ? 'dashboard.deepseek.available'
              : 'dashboard.deepseek.unavailable',
          ),
        });
      }
      const entries = deepSeekBalanceEntries(balance);
      const multiCurrency = entries.length > 1;
      for (const entry of entries) {
        const prefix = multiCurrency ? `${entry.currency} · ` : '';
        if (multiCurrency) {
          details.push({
            label: `${prefix}${t('dashboard.deepseek.balance')}`,
            value: formatMoney(entry.total, entry.currency),
          });
        }
        if (entry.granted !== null) {
          details.push({
            label: `${prefix}${t('dashboard.deepseek.grantedBalance')}`,
            value: formatMoney(entry.granted, entry.currency),
          });
        }
        if (entry.toppedUp !== null) {
          details.push({
            label: `${prefix}${t('dashboard.deepseek.toppedUpBalance')}`,
            value: formatMoney(entry.toppedUp, entry.currency),
          });
        }
      }
    }
  }
  const liveFetchedAt = snapshot === undefined
    ? null
    : Object.values(snapshot.capabilities)
      .flatMap((state) =>
        state?.kind === 'ok' || state?.kind === 'stale'
          ? [Date.parse(state.fetchedAt)]
          : [],
      )
      .filter((timestamp) => !Number.isNaN(timestamp))
      .reduce<number | null>(
        (latest, timestamp) => latest === null || timestamp > latest ? timestamp : latest,
        null,
      );
  if (liveFetchedAt !== null) {
    details.push({
      label: t('dashboard.updatedAt'),
      value: zonedDateTime(liveFetchedAt, timeZone, true),
    });
  }
  return details;
}

/**
 * The capability whose percentage may become the hero figure for each
 * provider. A provider can be `partial` — one live capability beside a
 * stale one — and only the capability that owns the headline number decides
 * whether that number is current.
 */
const HERO_CAPABILITY: Partial<Record<ProviderId, string>> = {
  'minimax-cn': 'minimax.plan',
  'minimax-global': 'minimax.plan',
  qwen: 'qwen.tokenPlan',
  'qwen-global': 'qwen.tokenPlan',
  glm: 'glm.plan',
  'glm-global': 'glm.plan',
  kimi: 'kimi.usage',
  'kimi-global': 'kimi.usage',
};

export function buildDashboardModel(options: DashboardOptions): DashboardModel {
  const { snapshots, order, t, range, pricing } = options;
  const timeZone = options.timeZone ?? SHANGHAI;
  // Mirrors DEFAULT_WARNING_THRESHOLD_PERCENT in core/settings.ts; this
  // module is bundled into the MCP, which must stay free of vscode imports.
  const warningThresholdPercent = options.warningThresholdPercent ?? 10;
  const criticalThresholdPercent =
    options.criticalThresholdPercent ?? CRITICAL_THRESHOLD_PERCENT;
  const now = options.now ?? Date.now();
  const glmPeriod = options.glmPeriod ?? glmPricingState(now);
  const providers: DashboardProvider[] = order.flatMap((id) => {
    const snapshot = snapshots[id];
    const state = health(snapshot);
    if (state === 'not-configured') return [];
    const meters: QuotaMeter[] = miniMaxQuotaWindows(snapshot, t).map((window) =>
      quotaWindowMeter(
        window,
        t,
        warningThresholdPercent,
        timeZone,
        now,
        criticalThresholdPercent,
      ),
    )
      .concat(
        mediaMeters(snapshot, warningThresholdPercent, criticalThresholdPercent, timeZone, now, t),
      )
      .concat(
        qwenTokenPlanMeters(
          snapshot,
          warningThresholdPercent,
          criticalThresholdPercent,
          timeZone,
          now,
          t,
        ),
      )
      .concat(
        glmMeters(snapshot, t, warningThresholdPercent, criticalThresholdPercent, timeZone, now),
      )
      .concat(
        kimiMeters(snapshot, t, warningThresholdPercent, criticalThresholdPercent, timeZone, now),
      );
    const capabilityStates = snapshot === undefined
      ? []
      : Object.values(snapshot.capabilities);
    const failed = capabilityStates.find((entry) => entry?.kind === 'failed');
    const stale = capabilityStates.find((entry) => entry?.kind === 'stale');
    return [{
      id,
      name: providerDisplayName(id),
      state,
      stateLabel:
        state === 'stale'
          ? staleStateLabel(capabilityStates, t)
          : healthLabel(state, t),
      accent: ACCENT[id],
      meters,
      accountValue: providerAccountValue(id, snapshot, t),
      details: providerDetails(id, snapshot, t, timeZone, now),
      hoursLabel:
        id === 'deepseek'
          ? pricingPeriodLongLabel(pricing, t)
          : id === 'glm' || id === 'glm-global'
            ? pricingPeriodLongLabel(glmPeriod, t)
            : null,
      hoursState: id === 'deepseek' ? pricing : id === 'glm' || id === 'glm-global' ? glmPeriod : null,
      note: snapshot === undefined
        ? null
        : id === 'minimax-cn' || id === 'minimax-global'
          ? t('dashboard.minimax.creditsConsoleOnly')
          : id === 'deepseek'
            ? t('dashboard.deepseek.officialBilling')
            : id === 'qwen'
              ? t('dashboard.qwen.unsupportedDetail')
              : id === 'glm' || id === 'glm-global'
                ? t('dashboard.glm.balanceConsoleOnly')
                : null,
      message: failed !== undefined && failed.kind === 'failed'
        ? t(failed.error.message)
        : stale !== undefined && stale.kind === 'stale'
          ? staleStateMessage(capabilityStates, t)
          : null,
      fetchedAt: snapshot?.fetchedAt ?? null,
    }];
  });

  const liveQuotas = providers.flatMap((provider) => {
    // An out-of-date figure must not become the page's headline number; the
    // stale marker lives on the provider card, not on the hero. A provider
    // whose health is `partial` may carry a live balance beside a stale quota
    // capability, so the capability that owns the percentage decides.
    const sourceCapability = HERO_CAPABILITY[provider.id];
    if (sourceCapability === undefined) return [];
    if (capabilityState(snapshots[provider.id], sourceCapability)?.kind !== 'ok') return [];
    return provider.meters
      .filter((meter) => !meter.key.startsWith('model:') && meter.percent !== null)
      .map((meter) => ({
        percent: meter.percent as number,
        providerName: provider.name,
        meterLabel: meter.label,
      }));
  });
  const lowestQuota = liveQuotas.reduce<(typeof liveQuotas)[number] | null>(
    (lowest, candidate) => lowest === null || candidate.percent < lowest.percent ? candidate : lowest,
    null,
  );

  const historyTiles: StatTile[] = [];
  for (const id of order) {
    if (id !== 'minimax-cn' && id !== 'minimax-global') continue;
    const usage = capabilityValue<MiniMaxTokenUsage>(snapshots[id], 'minimax.tokenUsage');
    if (usage === undefined || usage.hasUsageRecords !== true) continue;
    historyTiles.push({
      key: 'minimaxTokens',
      label: t('capability.minimax.tokenUsage'),
      // A count the provider did not send is unknown, not zero. Showing `0`
      // would claim the account spent nothing.
      value:
        typeof usage.tokens === 'number' && Number.isFinite(usage.tokens)
          ? usage.tokens.toLocaleString('en-US')
          : '—',
      tone: 'neutral',
      scope: providerDisplayName(id),
    });
    if (
      typeof usage.currency === 'string' &&
      usage.currency.length > 0 &&
      typeof usage.cash === 'number' &&
      Number.isFinite(usage.cash)
    ) {
      historyTiles.push({
        key: 'minimaxCost',
        label: t('dashboard.minimax.cost'),
        value: formatMoney(usage.cash, usage.currency),
        tone: 'neutral',
        scope: providerDisplayName(id),
      });
    }
  }
  // The section is hidden only while the MiniMax ledger holds no usage record
  // at all — a record outside the selected range keeps the range buttons, the
  // only way to reach a wider range. `hasUsageRecords` is the fallback for a
  // snapshot cached before `hasAnyUsageRecord` existed.
  const hasAnyHistory = order.some((id) => {
    if (id !== 'minimax-cn' && id !== 'minimax-global') return false;
    const usage = capabilityValue<MiniMaxTokenUsage>(snapshots[id], 'minimax.tokenUsage');
    return usage !== undefined && (usage.hasAnyUsageRecord === true || usage.hasUsageRecords === true);
  });
  // A failed snapshot stamps `fetchedAt` when the request starts, so taking
  // the newest provider timestamp would claim "updated just now" while every
  // value is old or missing. Only a capability that actually produced a
  // value (ok or stale) counts, the same rule the provider card uses.
  const latestFetchedAt = order
    .flatMap((id) => {
      const snapshot = snapshots[id];
      if (snapshot === undefined) return [];
      return Object.values(snapshot.capabilities).flatMap((state) =>
        state?.kind === 'ok' || state?.kind === 'stale' ? [Date.parse(state.fetchedAt)] : [],
      );
    })
    .filter((timestamp) => Number.isFinite(timestamp))
    .reduce<number | null>(
      (latest, timestamp) => (latest === null || timestamp > latest ? timestamp : latest),
      null,
    );
  return {
    hero: lowestQuota === null
      ? null
      : {
          label: t('dashboard.lowestRemaining'),
          value: `${Math.round(lowestQuota.percent)}%`,
          sourceLabel: `${lowestQuota.providerName} · ${lowestQuota.meterLabel}`,
        },
    historyTiles,
    hasHistoryData: historyTiles.length > 0,
    hasAnyHistory,
    providers,
    range,
    rangeLabel: rangeLabel(range, t),
    ranges: (['today', 'yesterday', 'last7', 'last30', 'thisMonth', 'lastMonth'] as RangeId[]).map((id) => ({
      id,
      label: rangeLabel(id, t),
    })),
    labels: {
      configureProviders: t('dashboard.configureProviders'),
      configureProvidersInternational: t('dashboard.configureProvidersInternational'),
      refreshNow: t('dashboard.refreshNow'),
      openSettings: t('dashboard.openSettings'),
      historyRange: t('dashboard.historyRange'),
      historyUsage: t('dashboard.historyUsage'),
      historyEmpty: t('dashboard.historyEmpty'),
      liveQuotaNote: t('dashboard.liveQuotaNote'),
      legendTitle: t('dashboard.legend.title'),
      legendPositive: `${t('dashboard.legend.positive')} ≥ ${warningThresholdPercent}%`,
      legendWarning: `${t('dashboard.legend.warning')} < ${warningThresholdPercent}%`,
      legendCritical: `${t('dashboard.legend.critical')} ≤ ${criticalThresholdPercent}%`,
      legendPeakBadge: t('hours.peak'),
      legendOffPeakBadge: t('hours.offPeak'),
      legendPeak: t('dashboard.legend.peak'),
      legendOffPeak: t('dashboard.legend.offPeak'),
    },
    lastUpdated: latestFetchedAt === null
      ? null
      : `${t('dashboard.updatedAt')} ${zonedDateTime(latestFetchedAt, timeZone, true)}`,
  };
}
