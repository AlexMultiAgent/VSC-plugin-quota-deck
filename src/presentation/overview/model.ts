import type { Translator } from '../../localization';
import type { MessageKey } from '../../localization/messages';
import { capabilityValue, clampPercent } from '../../core/capability';
import type { ProviderId, ProviderSnapshot } from '../../core/types';
import type { PricingState } from '../../providers/deepseek/pricing';
import { glmPricingState, type GlmPeriodState } from '../../providers/glm/period';
import type { DeepSeekBalance } from '../../providers/deepseek/shape';
import type { GlmPlan } from '../../providers/glm/shape';
import type {
  MiniMaxAccountBalance,
  MiniMaxPlan,
  MiniMaxSubscription,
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
  formatRemainingDays,
  glmCreditWindows,
  glmQuotaWindows,
  isFiniteTimestamp,
  isMediaQuotaModel,
  kimiBoosterView,
  kimiQuotaWindows,
  miniMaxQuotaWindows,
  moonshotBalanceView,
  pickTightestWindow,
  providerDisplayName,
  quotaStateText,
  qwenTokenPlanWindows,
  selectPrimaryCurrency,
  staleStateLabel,
  type QwenTokenPlanWindowView,
} from '../display';
import { pricingPeriodLongLabel } from '../labels';
import { CRITICAL_THRESHOLD_PERCENT, quotaTone, type QuotaTone } from '../quotaTone';
import type { QuotaWindowView } from '../quotaWindow';

export type OverviewState =
  | 'positive'
  | 'warning'
  | 'critical'
  | 'failed'
  | 'stale'
  | 'muted';

export type OverviewAction =
  | { readonly kind: 'openDashboard'; readonly title: string }
  | { readonly kind: 'configureProviders'; readonly title: string }
  | { readonly kind: 'configureProvidersInternational'; readonly title: string };

export interface OverviewItem {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly tooltip: string;
  readonly state: OverviewState;
  readonly stateLabel: string;
  readonly action: OverviewAction | null;
  readonly children: readonly OverviewItem[];
}

export interface OverviewOptions {
  readonly snapshots: Partial<Record<ProviderId, ProviderSnapshot>>;
  readonly configured: Partial<Record<ProviderId, boolean>>;
  readonly order: ProviderId[];
  readonly t: Translator;
  readonly pricing: PricingState;
  /** GLM's own billing period, computed from the clock when omitted. */
  readonly glmPeriod?: GlmPeriodState;
  readonly timeZone: string;
  readonly warningThresholdPercent: number;
  /** The red line; defaults to 3 % when the caller does not pass the setting. */
  readonly criticalThresholdPercent?: number;
  readonly lastRefreshIso?: string | undefined;
  readonly now?: number;
}

const TONE_STATE: Record<QuotaTone, OverviewState> = {
  positive: 'positive',
  warning: 'warning',
  critical: 'critical',
};

const TONE_LABEL: Record<QuotaTone, MessageKey> = {
  positive: 'state.ok',
  warning: 'overview.state.warning',
  critical: 'overview.state.critical',
};

interface StateSummary {
  readonly state: OverviewState;
  readonly label: string;
  readonly detail?: string;
}

function instantLabel(
  value: number | string,
  timeZone: string,
  withSeconds = false,
): string | undefined {
  const instant = typeof value === 'number' ? value : Date.parse(value);
  if (!isFiniteTimestamp(instant)) return undefined;
  return withSeconds
    ? formatDateTimeWithSeconds(instant, timeZone)
    : formatDateTime(instant, timeZone);
}

function modelLabel(model: string, t: Translator): string {
  return model === 'video' ? t('tooltip.model.video') : model;
}

/**
 * The marker that says a window's number cannot be spent yet. A blocked
 * window keeps its own percentage — that is real account data — and gains a
 * note that the empty weekly window is what holds it back.
 */
function quotaStateLabel(blocked: boolean, remainingPercent: number, t: Translator): string {
  const marker = quotaStateText(blocked, remainingPercent, t);
  return marker === '' ? '' : ` · ${marker}`;
}

function criticalThreshold(options: OverviewOptions): number {
  return options.criticalThresholdPercent ?? CRITICAL_THRESHOLD_PERCENT;
}

function quotaRow(
  label: string,
  percent: number,
  threshold: number,
  criticalThresholdPercent: number,
  t: Translator,
): {
  readonly tone: QuotaTone;
  readonly state: OverviewState;
  readonly stateLabel: string;
} {
  const tone = quotaTone(percent, threshold, criticalThresholdPercent);
  return {
    tone,
    state: TONE_STATE[tone],
    stateLabel: t(TONE_LABEL[tone]),
  };
}

function primaryStatus(
  snapshot: ProviderSnapshot | undefined,
  capabilityId: string,
  t: Translator,
): StateSummary {
  if (snapshot === undefined) {
    return { state: 'muted', label: t('overview.state.loading') };
  }
  const capability = snapshot.capabilities[capabilityId];
  if (capability?.kind === undefined || capability.kind === 'unconfigured') {
    return { state: 'muted', label: t('state.unconfigured') };
  }
  if (capability.kind === 'unsupported') {
    return { state: 'muted', label: t('state.unsupported') };
  }
  if (capability.kind === 'stale') {
    return { state: 'stale', label: staleStateLabel([capability], t) };
  }
  if (capability.kind === 'failed') {
    return {
      state: 'failed',
      label: t('state.failed'),
      detail: t(capability.error.message),
    };
  }
  return { state: 'positive', label: t('state.ok') };
}

function stateDescription(status: StateSummary): string {
  return status.state === 'failed' || status.state === 'stale' ? status.label : '';
}

function currencySummary(amount: number, currency: string): string {
  const money = formatMoney(amount, currency);
  return currency === 'CNY' ? `${currency} ${money}` : money;
}

function qwenAmount(amount: number, currency: string): string {
  return currency === 'CNY'
    ? `${formatMoney(amount, currency)} ${currency}`
    : formatMoney(amount, currency);
}

function detailTooltip(label: string, description: string, extra?: string): string {
  return [label, description, extra]
    .filter((part): part is string => part !== undefined && part.length > 0)
    .join('\n');
}

function providerTooltip(
  label: string,
  stateLabel: string,
  detail: string | undefined,
  children: readonly OverviewItem[],
  options: OverviewOptions,
): string {
  const lines = [label];
  if (stateLabel.length > 0) lines.push(stateLabel);
  if (detail !== undefined && detail.length > 0 && detail !== stateLabel) {
    lines.push(detail);
  }
  for (const child of children) {
    lines.push(child.description.length > 0 ? `${child.label}: ${child.description}` : child.label);
  }
  lines.push(`${options.t('tooltip.sourceBadge')}: ${options.t('tooltip.dataSourceAccount')}`);
  if (options.lastRefreshIso !== undefined) {
    const updated = instantLabel(options.lastRefreshIso, options.timeZone, true);
    if (updated !== undefined) {
      lines.push(
        `${options.t('tooltip.updated')} ${updated} · ${options.timeZone}`,
      );
    }
  }
  return lines.join('\n');
}

function providerItem(
  id: ProviderId,
  label: string,
  state: OverviewState,
  stateLabel: string,
  description: string,
  children: readonly OverviewItem[],
  options: OverviewOptions,
  detail?: string,
): OverviewItem {
  return {
    id: `provider:${id}`,
    label,
    description,
    tooltip: providerTooltip(label, stateLabel, detail, children, options),
    state,
    stateLabel,
    action: {
      kind: 'openDashboard',
      title: options.t('onboarding.openDashboard'),
    },
    children,
  };
}

/**
 * The tree's rows for a provider's quota windows.
 *
 * The tree keeps the absolute refill instant rather than a countdown: the
 * countdown belongs to the surfaces that measure against the clock, and the
 * tree says when the window refills.
 */
function quotaWindowChildren(
  id: ProviderId,
  windows: readonly QuotaWindowView[],
  options: OverviewOptions,
): OverviewItem[] {
  return windows.flatMap((window) => {
    const reset =
      window.resetAt === null
        ? undefined
        : `${options.t('tooltip.resetAt')} ${instantLabel(window.resetAt, options.timeZone) ?? ''}`;
    if (window.unlimited) {
      return [{
        id: `provider:${id}:window:${window.key}`,
        label: window.label,
        description: options.t('tooltip.unlimited'),
        tooltip: detailTooltip(window.label, options.t('tooltip.unlimited'), reset),
        state: 'positive' as const,
        stateLabel: options.t('state.ok'),
        action: null,
        children: [],
      }];
    }
    // A counted window (GLM's monthly MCP allowance) has no share, so it
    // prints its own count and carries no tone: it must not compete with
    // the credit pools for the node's state.
    if (window.quantity !== null) {
      return [{
        id: `provider:${id}:window:${window.key}`,
        label: window.label,
        description: window.quantity.label,
        tooltip: detailTooltip(window.label, window.quantity.label, reset),
        state: 'muted' as const,
        stateLabel: '',
        action: null,
        children: [],
      }];
    }
    if (window.remainingPercent === null) return [];
    // Colour and state follow the raw value; rounding is for the printed
    // text only, or a 9.6% window under a 10% threshold would read healthy.
    const remaining = clampPercent(window.remainingPercent);
    const percent = Math.round(remaining);
    const used = Math.max(0, 100 - percent);
    const quota = quotaRow(
      window.label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    const detail =
      `${options.t('tooltip.remaining')} ${percent}% · ` +
      `${options.t('tooltip.used')} ${used}%` +
      quotaStateLabel(window.blocked, remaining, options.t);
    return [{
      id: `provider:${id}:window:${window.key}`,
      label: window.label,
      description: detail,
      tooltip: detailTooltip(window.label, detail, reset),
      state: quota.state,
      stateLabel: quota.stateLabel,
      action: null,
      children: [],
    }];
  });
}

/**
 * The MiniMax capabilities that ride beside the Token Plan. Neither owns a
 * percentage, so a failure in one has nowhere else to show up in the tree.
 */
const FAILED_SIBLING_ROWS = [
  {
    capabilityId: 'minimax.subscription',
    key: 'capability.minimax.subscription',
    rowId: 'subscriptionFailed',
  },
  {
    capabilityId: 'minimax.accountBalance',
    key: 'capability.minimax.accountBalance',
    rowId: 'accountBalanceFailed',
  },
] as const;

function miniMaxChildren(
  id: 'minimax-cn' | 'minimax-global',
  snapshot: ProviderSnapshot | undefined,
  options: OverviewOptions,
): OverviewItem[] {
  const children: OverviewItem[] = [];
  const now = options.now ?? Date.now();
  const parsedPlan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
  const plan = parsedPlan === undefined ? undefined : withAvailability(parsedPlan);
  const balance = capabilityValue<MiniMaxAccountBalance>(
    snapshot,
    'minimax.accountBalance',
  );
  const balanceChildren: OverviewItem[] = [];
  if (balance !== undefined) {
    const fields: Array<{ id: string; label: string; amount: unknown }> = [
      {
        id: 'available',
        label: options.t('dashboard.minimax.availableBalance'),
        amount: balance.availableAmount,
      },
      {
        id: 'cash',
        label: options.t('dashboard.minimax.cashBalance'),
        amount: balance.cashBalance,
      },
      {
        id: 'voucher',
        label: options.t('dashboard.minimax.voucherBalance'),
        amount: balance.voucherBalance,
      },
      {
        id: 'credit',
        label: options.t('dashboard.minimax.creditBalance'),
        amount: balance.creditBalance,
      },
      {
        id: 'owed',
        label: options.t('dashboard.minimax.owedAmount'),
        amount: balance.owedAmount,
      },
    ];
    for (const field of fields) {
      if (typeof field.amount !== 'number' || !Number.isFinite(field.amount)) continue;
      const amount = formatMoney(field.amount, balance.currency);
      balanceChildren.push({
        id: `provider:${id}:balance:${field.id}`,
        label: field.label,
        description: amount,
        tooltip: detailTooltip(field.label, amount),
        state: 'muted',
        stateLabel: '',
        action: null,
        children: [],
      });
    }
  }
  if (balanceChildren.length > 0 && balance !== undefined) {
    const amount =
      typeof balance.availableAmount === 'number' && Number.isFinite(balance.availableAmount)
        ? formatMoney(balance.availableAmount, balance.currency)
        : '—';
    children.push({
      id: `provider:${id}:balanceGroup`,
      label: options.t('dashboard.accountBalance'),
      description: amount,
      tooltip: detailTooltip(options.t('dashboard.accountBalance'), amount),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: balanceChildren,
    });
  }

  children.push(
    ...quotaWindowChildren(id, miniMaxQuotaWindows(snapshot, options.t), options),
  );

  for (const model of plan?.models ?? []) {
    if (
      !isMediaQuotaModel(model.model) ||
      model.total == null ||
      model.total <= 0 ||
      model.remaining == null ||
      model.used == null
    ) {
      continue;
    }
    const remaining = Math.max(
      0,
      Math.min(100, model.remainingPercent ?? (model.remaining / model.total) * 100),
    );
    const label = modelLabel(model.model, options.t);
    const quota = quotaRow(
      label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    const reset =
      model.resetAt === null
        ? undefined
        : `${options.t('tooltip.resetAt')} ${instantLabel(model.resetAt, options.timeZone) ?? ''}`;
    const detail =
      `${options.t('tooltip.remaining')} ${model.remaining}/${model.total} ` +
      `${options.t('tooltip.times')} · ` +
      `${options.t('tooltip.used')} ${model.used} ${options.t('tooltip.times')}` +
      quotaStateLabel(model.blocked, remaining, options.t);
    children.push({
      id: `provider:${id}:model:${model.model}`,
      label,
      description: detail,
      tooltip: detailTooltip(label, detail, reset),
      state: quota.state,
      stateLabel: quota.stateLabel,
      action: null,
      children: [],
    });
    // The media allowance has its own weekly pool, and it is the pool that
    // decides whether the model can be used at all.
    if (
      model.weeklyTotal == null ||
      model.weeklyTotal <= 0 ||
      model.weeklyRemaining == null ||
      model.weeklyUsed == null
    ) {
      continue;
    }
    const weeklyRemaining = Math.max(
      0,
      Math.min(
        100,
        model.weeklyRemainingPercent ??
          (model.weeklyRemaining / model.weeklyTotal) * 100,
      ),
    );
    const weeklyLabel = `${label} · ${options.t('tooltip.window.weekly')}`;
    const weeklyQuota = quotaRow(
      weeklyLabel,
      weeklyRemaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    const weeklyReset =
      model.weeklyResetAt === null
        ? undefined
        : `${options.t('tooltip.resetAt')} ${instantLabel(model.weeklyResetAt, options.timeZone) ?? ''}`;
    const weeklyDetail =
      `${options.t('tooltip.remaining')} ${model.weeklyRemaining}/${model.weeklyTotal} ` +
      `${options.t('tooltip.times')} · ` +
      `${options.t('tooltip.used')} ${model.weeklyUsed} ${options.t('tooltip.times')}` +
      quotaStateLabel(false, weeklyRemaining, options.t);
    children.push({
      id: `provider:${id}:model:${model.model}:weekly`,
      label: weeklyLabel,
      description: weeklyDetail,
      tooltip: detailTooltip(weeklyLabel, weeklyDetail, weeklyReset),
      state: weeklyQuota.state,
      stateLabel: weeklyQuota.stateLabel,
      action: null,
      children: [],
    });
  }

  const subscription = capabilityValue<MiniMaxSubscription>(
    snapshot,
    'minimax.subscription',
  );
  if (typeof subscription?.planName === 'string' && subscription.planName.length > 0) {
    children.push({
      id: `provider:${id}:planName`,
      label: options.t('dashboard.minimax.planName'),
      description: subscription.planName,
      tooltip: detailTooltip(options.t('dashboard.minimax.planName'), subscription.planName),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }
  if (isFiniteTimestamp(subscription?.expiresAt)) {
    const expiry = instantLabel(subscription.expiresAt, options.timeZone);
    if (expiry !== undefined) {
      const description =
        `${expiry} · ${formatExpiryRemaining(subscription.expiresAt, now, options.t)}`;
      children.push({
        id: `provider:${id}:subscription`,
        label: options.t('tooltip.expires'),
        description,
        tooltip: detailTooltip(options.t('tooltip.expires'), description),
        state: 'muted',
        stateLabel: '',
        action: null,
        children: [],
      });
    }
  }
  // A failed subscription or account balance carries no value to list, so it
  // would silently disappear while the node read "healthy". Each failed
  // sibling keeps its own row, named by its capability.
  for (const sibling of FAILED_SIBLING_ROWS) {
    const state = snapshot?.capabilities[sibling.capabilityId];
    if (state?.kind !== 'failed') continue;
    const message = options.t(state.error.message);
    children.push({
      id: `provider:${id}:${sibling.rowId}`,
      label: options.t(sibling.key),
      description: message,
      tooltip: message,
      state: 'failed',
      stateLabel: options.t('state.failed'),
      action: null,
      children: [],
    });
  }
  return children;
}

function miniMaxItem(
  id: 'minimax-cn' | 'minimax-global',
  options: OverviewOptions,
): OverviewItem {
  const snapshot = options.snapshots[id];
  const status = primaryStatus(snapshot, 'minimax.plan', options.t);
  const windows = miniMaxQuotaWindows(snapshot, options.t);
  const tightest = pickTightestWindow(windows);
  const children = miniMaxChildren(id, snapshot, options);
  // The MiniMax node aggregates the three capabilities the tooltip lists. A
  // failed or stale one must win over the quota tone of another: showing
  // "healthy" while a sibling failed (or silently dropping a stale marker)
  // misstates the provider. Priority: failed > stale > quota tone > the
  // plan's own state.
  const miniMaxCapabilities = [
    snapshot?.capabilities['minimax.plan'],
    snapshot?.capabilities['minimax.subscription'],
    snapshot?.capabilities['minimax.accountBalance'],
  ];
  const failedState = miniMaxCapabilities.find((candidate) => candidate?.kind === 'failed');
  const staleState = miniMaxCapabilities.find((candidate) => candidate?.kind === 'stale');

  let state = status.state;
  let stateLabel = status.label;
  let description = stateDescription(status);
  let detail = status.detail;

  if (failedState?.kind === 'failed') {
    state = 'failed';
    stateLabel = options.t('state.failed');
    description = stateLabel;
    detail = options.t(failedState.error.message);
  } else if (staleState?.kind === 'stale') {
    state = 'stale';
    stateLabel = staleStateLabel(miniMaxCapabilities, options.t);
    description = stateLabel;
  } else if (
    tightest?.remainingPercent !== null &&
    tightest?.remainingPercent !== undefined
  ) {
    const remaining = clampPercent(tightest.remainingPercent);
    const percent = Math.round(remaining);
    const quota = quotaRow(
      tightest.label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    if (status.state === 'positive') {
      state = quota.state;
      stateLabel = quota.stateLabel;
      description = `${tightest.label} ${percent}%`;
    }
  } else if (
    status.state === 'positive' &&
    windows.some((window) => window.unlimited)
  ) {
    description = options.t('tooltip.unlimited');
  }

  return providerItem(
    id,
    providerDisplayName(id),
    state,
    stateLabel,
    description,
    children,
    options,
    detail,
  );
}

function deepSeekItem(options: OverviewOptions): OverviewItem {
  const snapshot = options.snapshots.deepseek;
  const status = primaryStatus(snapshot, 'deepseek.balance', options.t);
  const balance = capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance');
  const children: OverviewItem[] = [];

  const entries = deepSeekBalanceEntries(balance);
  for (const entry of entries) {
    children.push({
      id: `provider:deepseek:balance:${entry.currency}`,
      label: entry.currency,
      description: formatMoney(entry.total, entry.currency),
      tooltip: detailTooltip(entry.currency, formatMoney(entry.total, entry.currency)),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }

  const period = pricingPeriodLongLabel(options.pricing, options.t);
  children.push({
    id: 'provider:deepseek:pricing',
    label: period,
    description: '',
    tooltip: period,
    state: 'muted',
    stateLabel: '',
    action: null,
    children: [],
  });

  const primaryCurrency = selectPrimaryCurrency(
    entries.map((candidate) => candidate.currency),
  );
  const entry = entries.find((candidate) => candidate.currency === primaryCurrency);
  return providerItem(
    'deepseek',
    providerDisplayName('deepseek'),
    status.state,
    status.label,
    status.state === 'positive'
      ? entry === undefined
        ? ''
        : currencySummary(entry.total, entry.currency)
      : stateDescription(status),
    children,
    options,
    status.detail,
  );
}

function tokenPlanWindowLabel(
  cycle: QwenTokenPlanWindowView['cycle'],
  t: Translator,
): string {
  return cycle === 'weekly'
    ? t('tooltip.window.weekly')
    : cycle === 'fiveHour'
      ? t('tooltip.window.fiveHour')
      : t('tooltip.window.monthly');
}

function qwenItem(options: OverviewOptions): OverviewItem {
  const snapshot = options.snapshots.qwen;
  const now = options.now ?? Date.now();
  const status = primaryStatus(snapshot, 'qwen.accountBalance', options.t);
  const balance = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
  const balanceChildren: OverviewItem[] = [];
  const planChildren: OverviewItem[] = [];

  if (balance !== undefined) {
    const fields: Array<{ id: string; label: string; amount: unknown }> = [
      {
        id: 'available',
        label: options.t('dashboard.qwen.availableBalance'),
        amount: balance.availableAmount,
      },
      {
        id: 'available-cash',
        label: options.t('dashboard.qwen.availableCash'),
        amount: balance.availableCashAmount,
      },
      {
        id: 'credit',
        label: options.t('dashboard.qwen.credit'),
        amount: balance.creditAmount,
      },
    ];
    if (typeof balance.quotaLimit === 'number' && Number.isFinite(balance.quotaLimit)) {
      fields.push({
        id: 'quota-limit',
        label: options.t('dashboard.qwen.quotaLimit'),
        amount: balance.quotaLimit,
      });
    }
    for (const field of fields) {
      if (typeof field.amount !== 'number' || !Number.isFinite(field.amount)) continue;
      const amount = qwenAmount(field.amount, balance.currency);
      balanceChildren.push({
        id: `provider:qwen:${field.id}`,
        label: field.label,
        description: amount,
        tooltip: detailTooltip(field.label, amount),
        state: 'muted',
        stateLabel: '',
        action: null,
        children: [],
      });
    }
  }

  for (const window of qwenTokenPlanWindows(snapshot)) {
    const remaining = clampPercent(window.remainingPercent);
    const percent = Math.round(remaining);
    const used = Math.max(0, 100 - percent);
    const label = tokenPlanWindowLabel(window.cycle, options.t);
    const quota = quotaRow(
      label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    const reset =
      window.resetAt === null
        ? undefined
        : `${options.t('tooltip.resetAt')} ${instantLabel(window.resetAt, options.timeZone) ?? ''}`;
    const description =
      `${options.t('tooltip.remaining')} ${percent}% · ` +
      `${options.t('tooltip.used')} ${used}%` +
      quotaStateLabel(false, remaining, options.t);
    planChildren.push({
      id: `provider:qwen:tokenPlan:${window.cycle}`,
      label,
      description,
      tooltip: detailTooltip(label, description, reset),
      state: quota.state,
      stateLabel: quota.stateLabel,
      action: null,
      children: [],
    });
  }

  const subscription = capabilityValue<QwenTokenPlanSubscription>(
    snapshot,
    'qwen.tokenPlanSubscription',
  );
  if (subscription?.status === 'active') {
    if (typeof subscription.specCode === 'string' && subscription.specCode.length > 0) {
      planChildren.push({
        id: 'provider:qwen:plan',
        label: options.t('dashboard.qwen.planTier'),
        description: subscription.specCode,
        tooltip: detailTooltip(
          options.t('dashboard.qwen.planTier'),
          subscription.specCode,
        ),
        state: 'muted',
        stateLabel: '',
        action: null,
        children: [],
      });
    }
    if (isFiniteTimestamp(subscription.expiresAt)) {
      const expiry = instantLabel(subscription.expiresAt, options.timeZone);
      if (expiry !== undefined) {
        const remaining =
          subscription.expiresAt <= now
            ? options.t('tooltip.expired')
            : typeof subscription.remainingDays === 'number' &&
                Number.isFinite(subscription.remainingDays)
              ? formatRemainingDays(subscription.remainingDays, options.t)
              : formatExpiryRemaining(subscription.expiresAt, now, options.t);
        const description = `${expiry} · ${remaining}`;
        planChildren.push({
          id: 'provider:qwen:expires',
          label: options.t('tooltip.expires'),
          description,
          tooltip: detailTooltip(options.t('tooltip.expires'), description),
          state: 'muted',
          stateLabel: '',
          action: null,
          children: [],
        });
      }
    }
  } else if (subscription?.status === 'none') {
    planChildren.push({
      id: 'provider:qwen:notSubscribed',
      label: options.t('dashboard.qwen.notSubscribed'),
      description: '',
      tooltip: options.t('dashboard.qwen.notSubscribed'),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }

  const failed = [
    {
      id: 'provider:qwen:tokenPlanFailed',
      key: 'capability.qwen.tokenPlan' as const,
      state: snapshot?.capabilities['qwen.tokenPlan'],
    },
    {
      id: 'provider:qwen:tokenPlanSubscriptionFailed',
      key: 'capability.qwen.tokenPlanSubscription' as const,
      state: snapshot?.capabilities['qwen.tokenPlanSubscription'],
    },
  ].find((candidate) => candidate.state?.kind === 'failed');
  if (failed?.state?.kind === 'failed') {
    const message = options.t(failed.state.error.message);
    planChildren.push({
      id: failed.id,
      label: options.t(failed.key),
      description: message,
      tooltip: message,
      state: 'failed',
      stateLabel: options.t('state.failed'),
      action: null,
      children: [],
    });
  }

  const windows = qwenTokenPlanWindows(snapshot);
  const tightest = windows.reduce<QwenTokenPlanWindowView | undefined>(
    (lowest, window) =>
      lowest === undefined || window.remainingPercent < lowest.remainingPercent
        ? window
        : lowest,
    undefined,
  );

  const children: OverviewItem[] = [];
  if (balanceChildren.length > 0) {
    const label = options.t('dashboard.accountBalance');
    const amount =
      balance === undefined ? '' : qwenAmount(balance.availableAmount, balance.currency);
    children.push({
      id: 'provider:qwen:balanceGroup',
      label,
      description: amount,
      tooltip: detailTooltip(label, amount),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: balanceChildren,
    });
  }
  if (planChildren.length > 0) {
    const label = options.t('dashboard.qwen.tokenPlanSection');
    const description =
      tightest === undefined ? '' : `${Math.round(tightest.remainingPercent)}%`;
    children.push({
      id: 'provider:qwen:tokenPlanGroup',
      label,
      description,
      tooltip: detailTooltip(label, description),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: planChildren,
    });
  }

  const balanceText =
    balance === undefined
      ? ''
      : qwenAmount(balance.availableAmount, balance.currency);
  const planText =
    tightest === undefined
      ? ''
      : `${options.t('dashboard.qwen.tokenPlanSection')} ` +
        `${Math.round(tightest.remainingPercent)}%`;
  // The Qwen node aggregates three capabilities. A failed or stale one must
  // win over the quota tone of another: showing "healthy" while an expanded
  // child is "failed" (or silently dropping a stale marker) misstates the
  // provider. Priority: failed > stale > quota tone > the balance's own state.
  const qwenCapabilities = [
    snapshot?.capabilities['qwen.accountBalance'],
    snapshot?.capabilities['qwen.tokenPlan'],
    snapshot?.capabilities['qwen.tokenPlanSubscription'],
  ];
  const failedState = qwenCapabilities.find((candidate) => candidate?.kind === 'failed');
  const staleState = qwenCapabilities.find((candidate) => candidate?.kind === 'stale');

  let state = status.state;
  let stateLabel = status.label;
  let detail = status.detail;
  if (failedState?.kind === 'failed') {
    state = 'failed';
    stateLabel = options.t('state.failed');
    detail = options.t(failedState.error.message);
  } else if (staleState?.kind === 'stale') {
    state = 'stale';
    stateLabel = staleStateLabel(qwenCapabilities, options.t);
    detail = undefined;
  } else if (tightest !== undefined) {
    const remaining = clampPercent(tightest.remainingPercent);
    const quota = quotaRow(
      tokenPlanWindowLabel(tightest.cycle, options.t),
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    state = quota.state;
    stateLabel = quota.stateLabel;
  }
  const description =
    state === 'failed' || state === 'stale'
      ? stateLabel
      : [balanceText, planText].filter((part) => part.length > 0).join(' · ') ||
        stateDescription(status);

  return providerItem(
    'qwen',
    providerDisplayName('qwen'),
    state,
    stateLabel,
    description,
    children,
    options,
    detail,
  );
}

function qwenGlobalItem(options: OverviewOptions): OverviewItem {
  const snapshot = options.snapshots['qwen-global'];
  const status = primaryStatus(snapshot, 'qwen.tokenPlan', options.t);
  const windows = qwenTokenPlanWindows(snapshot);
  const children = quotaWindowChildren(
    'qwen-global',
    windows.map((window) => ({
      key: window.cycle,
      label: tokenPlanWindowLabel(window.cycle, options.t),
      remainingPercent: window.remainingPercent,
      quantity: null,
      unlimited: false,
      blocked: false,
      resetAt: window.resetAt,
      rolling: window.cycle !== 'monthly',
    })),
    options,
  );
  const tightest = windows.reduce<QwenTokenPlanWindowView | undefined>(
    (lowest, window) =>
      lowest === undefined || window.remainingPercent < lowest.remainingPercent
        ? window
        : lowest,
    undefined,
  );
  let state = status.state;
  let stateLabel = status.label;
  const detail = status.detail;
  let description = stateDescription(status);
  if (status.state === 'positive' && tightest !== undefined) {
    const remaining = clampPercent(tightest.remainingPercent);
    const quota = quotaRow(
      tokenPlanWindowLabel(tightest.cycle, options.t),
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    state = quota.state;
    stateLabel = quota.stateLabel;
    description = `${options.t('dashboard.qwen.tokenPlanSection')} ${Math.round(remaining)}%`;
  }
  return providerItem(
    'qwen-global',
    providerDisplayName('qwen-global'),
    state,
    stateLabel,
    description,
    children,
    options,
    detail,
  );
}
function glmItem(
  id: Extract<ProviderId, 'glm' | 'glm-global'>,
  options: OverviewOptions,
): OverviewItem {
  const snapshot = options.snapshots[id];
  const status = primaryStatus(snapshot, 'glm.plan', options.t);
  // The credit pools decide the node's tone; the monthly MCP allowance is a
  // count and gets a row of its own.
  const windows = glmCreditWindows(snapshot, options.t);
  const tightest = pickTightestWindow(windows);
  const children: OverviewItem[] = [];

  const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
  if (typeof plan?.level === 'string' && plan.level.length > 0) {
    children.push({
      id: `provider:${id}:plan`,
      label: options.t('dashboard.glm.planName'),
      description: plan.level,
      tooltip: detailTooltip(options.t('dashboard.glm.planName'), plan.level),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }
  const glmPeriod = options.glmPeriod ?? glmPricingState(options.now ?? Date.now());
  const period = pricingPeriodLongLabel(glmPeriod, options.t);
  children.push({
    id: `provider:${id}:pricing`,
    label: period,
    description: '',
    tooltip: period,
    state: 'muted',
    stateLabel: '',
    action: null,
    children: [],
  });
  children.push(...quotaWindowChildren(id, glmQuotaWindows(snapshot, options.t), options));

  let state = status.state;
  let stateLabel = status.label;
  let description = stateDescription(status);
  if (tightest?.remainingPercent !== null && tightest?.remainingPercent !== undefined) {
    const remaining = clampPercent(tightest.remainingPercent);
    const percent = Math.round(remaining);
    const quota = quotaRow(
      tightest.label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    if (status.state === 'positive') {
      state = quota.state;
      stateLabel = quota.stateLabel;
      description = `${tightest.label} ${percent}%`;
    }
  }
  return providerItem(
    id,
    providerDisplayName(id),
    state,
    stateLabel,
    description,
    children,
    options,
    status.detail,
  );
}

function kimiItem(
  id: Extract<ProviderId, 'kimi' | 'kimi-global'>,
  options: OverviewOptions,
): OverviewItem {
  const snapshot = options.snapshots[id];
  const status = primaryStatus(snapshot, 'kimi.usage', options.t);
  const windows = kimiQuotaWindows(snapshot, options.t);
  const tightest = pickTightestWindow(windows);
  const children: OverviewItem[] = [];

  const booster = kimiBoosterView(snapshot);
  if (booster !== null) {
    const value = formatMoney(booster.remaining, booster.currency);
    children.push({
      id: `provider:${id}:booster`,
      label: options.t('dashboard.kimi.booster'),
      description: value,
      tooltip: detailTooltip(options.t('dashboard.kimi.booster'), value),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }
  children.push(...quotaWindowChildren(id, windows, options));

  let state = status.state;
  let stateLabel = status.label;
  let description = stateDescription(status);
  if (tightest?.remainingPercent !== null && tightest?.remainingPercent !== undefined) {
    const remaining = clampPercent(tightest.remainingPercent);
    const percent = Math.round(remaining);
    const quota = quotaRow(
      tightest.label,
      remaining,
      options.warningThresholdPercent,
      criticalThreshold(options),
      options.t,
    );
    if (status.state === 'positive') {
      state = quota.state;
      stateLabel = quota.stateLabel;
      description = `${tightest.label} ${percent}%`;
    }
  }
  return providerItem(
    id,
    providerDisplayName(id),
    state,
    stateLabel,
    description,
    children,
    options,
    status.detail,
  );
}

function moonshotItem(
  id: Extract<ProviderId, 'moonshot' | 'moonshot-global'>,
  options: OverviewOptions,
): OverviewItem {
  const snapshot = options.snapshots[id];
  const status = primaryStatus(snapshot, 'moonshot.balance', options.t);
  const view = moonshotBalanceView(id, snapshot);
  const children: OverviewItem[] = [];

  if (view !== undefined) {
    const fields: Array<{ id: string; label: string; amount: number | null }> = [
      { id: 'available', label: options.t('dashboard.moonshot.availableBalance'), amount: view.available },
      { id: 'voucher', label: options.t('dashboard.moonshot.voucherBalance'), amount: view.voucher },
      { id: 'cash', label: options.t('dashboard.moonshot.cashBalance'), amount: view.cash },
    ];
    for (const field of fields) {
      if (field.amount === null) continue;
      const value = formatMoney(field.amount, view.currency);
      children.push({
        id: `provider:${id}:balance:${field.id}`,
        label: field.label,
        description: value,
        tooltip: detailTooltip(field.label, value),
        state: 'muted',
        stateLabel: '',
        action: null,
        children: [],
      });
    }
  }

  return providerItem(
    id,
    providerDisplayName(id),
    status.state,
    status.label,
    status.state === 'positive'
      ? view === undefined
        ? ''
        : currencySummary(view.available, view.currency)
      : stateDescription(status),
    children,
    options,
    status.detail,
  );
}

export function buildOverviewItems(options: OverviewOptions): OverviewItem[] {
  const selected = options.order.filter((id) => options.configured[id] === true);
  if (selected.length === 0) {
    const configure = options.t('dashboard.configureProviders');
    const configureInternational = options.t('dashboard.configureProvidersInternational');
    return [
      {
        id: 'configure',
        label: configure,
        description: '',
        tooltip: configure,
        state: 'muted',
        stateLabel: options.t('state.unconfigured'),
        action: {
          kind: 'configureProviders',
          title: configure,
        },
        children: [],
      },
      {
        id: 'configureInternational',
        label: configureInternational,
        description: '',
        tooltip: configureInternational,
        state: 'muted',
        stateLabel: options.t('state.unconfigured'),
        action: {
          kind: 'configureProvidersInternational',
          title: configureInternational,
        },
        children: [],
      },
    ];
  }
  return selected.map((id) => {
    if (id === 'minimax-cn' || id === 'minimax-global') {
      return miniMaxItem(id, options);
    }
    if (id === 'deepseek') return deepSeekItem(options);
    if (id === 'qwen') return qwenItem(options);
    if (id === 'qwen-global') return qwenGlobalItem(options);
    if (id === 'glm') return glmItem('glm', options);
    if (id === 'glm-global') return glmItem('glm-global', options);
    if (id === 'kimi' || id === 'kimi-global') return kimiItem(id, options);
    if (id === 'moonshot' || id === 'moonshot-global') return moonshotItem(id, options);
    throw new Error(`no overview item for provider ${id}`);
  });
}
