import type { Translator } from '../localization';
import type { ProviderId, ProviderSnapshot } from '../core/types';
import type { MessageKey } from '../localization/messages';
import { SHANGHAI } from '../core/time';
import { DEFAULT_WARNING_THRESHOLD_PERCENT } from '../core/settings';
import { capabilityValue } from '../core/capability';
import type {
  MiniMaxAccountBalance,
  MiniMaxPlan,
  MiniMaxSubscription,
} from '../providers/minimax/shape';
import { withAvailability } from '../providers/minimax/shape';
import type { DeepSeekBalance } from '../providers/deepseek/shape';
import type { GlmPlan } from '../providers/glm/shape';
import type {
  QwenAccountBalance,
  QwenTokenPlanSubscription,
} from '../providers/qwen/shape';
import { pricingState, type PricingState } from '../providers/deepseek/pricing';
import { glmPricingState, type GlmPeriodState } from '../providers/glm/period';
import {
  deepSeekBalanceEntries,
  escapeHtml,
  formatDateTime,
  formatDateTimeWithSeconds,
  formatExpiryRemaining,
  formatMoney,
  formatRemainingDays,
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
  staleStateMessage,
} from './display';
import { CRITICAL_THRESHOLD_PERCENT, quotaTone } from './quotaTone';
import { bar, quotaStateSuffix, quotaValue, quotaWindowRow, resetCell } from './quotaWindow';

const REGION: Record<ProviderId, MessageKey | ''> = {
  'minimax-cn': 'tooltip.region.domestic',
  'minimax-global': 'tooltip.region.international',
  deepseek: '',
  qwen: '',
  'qwen-global': '',
  glm: '',
  'glm-global': '',
  kimi: 'tooltip.region.domestic',
  'kimi-global': 'tooltip.region.international',
  moonshot: 'tooltip.region.domestic',
  'moonshot-global': 'tooltip.region.international',
};

interface BalanceEntry {
  readonly currency: string;
  readonly total: number;
}

function hasUsableConfiguration(snapshot: ProviderSnapshot | undefined): snapshot is ProviderSnapshot {
  if (snapshot === undefined) return false;
  const states = Object.values(snapshot.capabilities);
  if (states.length === 0) return false;
  // An unsupported capability still deserves a card: the status bar says
  // "not supported", and the card has to agree with it. A malformed cached
  // state is ignored rather than treated as usable.
  return states.some((state) => {
    const kind = state?.kind;
    return kind === 'ok' || kind === 'stale' || kind === 'failed' || kind === 'unsupported';
  });
}

function balances(snapshot: ProviderSnapshot | undefined): BalanceEntry[] {
  return deepSeekBalanceEntries(capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance'));
}

/**
 * The capabilities this tooltip actually renders. A failure or stale marker
 * for any of them is shown even when another capability still produced rows:
 * a live balance must not hide a failed Token Plan, and vice versa.
 */
const TIP_CAPABILITIES: Record<ProviderId, readonly string[]> = {
  'minimax-cn': ['minimax.plan', 'minimax.subscription', 'minimax.accountBalance'],
  'minimax-global': ['minimax.plan', 'minimax.subscription', 'minimax.accountBalance'],
  deepseek: ['deepseek.balance'],
  qwen: ['qwen.accountBalance', 'qwen.tokenPlan', 'qwen.tokenPlanSubscription'],
  'qwen-global': ['qwen.tokenPlan'],
  glm: ['glm.plan'],
  'glm-global': ['glm.plan'],
  kimi: ['kimi.usage'],
  'kimi-global': ['kimi.usage'],
  moonshot: ['moonshot.balance'],
  'moonshot-global': ['moonshot.balance'],
};

const CAPABILITY_TITLE: Record<string, MessageKey> = {
  'minimax.plan': 'capability.minimax.plan',
  'minimax.subscription': 'capability.minimax.subscription',
  'minimax.accountBalance': 'capability.minimax.accountBalance',
  'deepseek.balance': 'capability.deepseek.balance',
  'qwen.accountBalance': 'capability.qwen.accountBalance',
  'qwen.tokenPlan': 'capability.qwen.tokenPlan',
  'qwen.tokenPlanSubscription': 'capability.qwen.tokenPlanSubscription',
  'glm.plan': 'capability.glm.plan',
  'kimi.usage': 'capability.kimi.usage',
  'moonshot.balance': 'capability.moonshot.balance',
};

function capabilityTitle(capability: string, t: Translator): string {
  const key = CAPABILITY_TITLE[capability];
  return key === undefined ? capability : t(key);
}

function stateRows(id: ProviderId, snapshot: ProviderSnapshot, t: Translator): string {
  const tracked = TIP_CAPABILITIES[id];
  let rows = '';
  for (const capability of tracked) {
    const state = snapshot.capabilities[capability];
    if (state?.kind !== 'failed') continue;
    rows +=
      `<tr><td>${escapeHtml(capabilityTitle(capability, t))}</td>` +
      `<td colspan="3" class="t-failed" style="color:var(--vscode-charts-red, #f14c4c);">` +
      `${escapeHtml(t(state.error.message))}</td></tr>`;
  }
  const stale = tracked
    .map((capability) => snapshot.capabilities[capability])
    .find((state) => state?.kind === 'stale');
  if (stale !== undefined && stale.kind === 'stale') {
    // An expired sign-in is the one staleness the user can act on, so the card
    // names it and says what to do.
    const marker = staleStateMessage(
      tracked.map((capability) => snapshot.capabilities[capability]),
      t,
    );
    rows += `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(marker)}</td></tr>`;
  }
  return rows;
}

function pricingPeriod(pricing: PricingState, t: Translator): string {
  const color =
    pricing === 'peak'
      ? 'var(--vscode-charts-orange, #d18616)'
      : pricing === 'offPeak'
        ? 'var(--vscode-charts-green, #89d185)'
        : 'var(--vscode-descriptionForeground)';
  const weight = pricing === 'unavailable' ? '400' : '600';
  const label =
    pricing === 'peak'
      ? t('hours.peakDetail')
      : pricing === 'offPeak'
        ? t('hours.offPeakDetail')
        : t('hours.unavailableDetail');
  return (
    `<span style="color:${color};font-weight:${weight};">` +
    `${escapeHtml(label)}</span>`
  );
}

function zonedTime(iso: string, timeZone: string, withSeconds = false): string {
  const instant = Date.parse(iso);
  return withSeconds
    ? formatDateTimeWithSeconds(instant, timeZone)
    : formatDateTime(instant, timeZone);
}

function tokenPlanWindowLabel(cycle: 'fiveHour' | 'monthly' | 'weekly', t: Translator): string {
  return cycle === 'weekly'
    ? t('tooltip.window.weekly')
    : cycle === 'fiveHour'
      ? t('tooltip.window.fiveHour')
      : t('tooltip.window.monthly');
}

function qwenTokenPlanRows(
  snapshot: ProviderSnapshot,
  t: Translator,
  timeZone: string,
  now: number,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
): string {
  const windows = qwenTokenPlanWindows(snapshot);
  const subscription = capabilityValue<QwenTokenPlanSubscription>(
    snapshot,
    'qwen.tokenPlanSubscription',
  );
  let rows = '';

  if (windows.length > 0) {
    rows += `<tr><td colspan="4">${escapeHtml(t('dashboard.qwen.tokenPlanSection'))}</td></tr>`;
    for (const window of windows) {
      const remaining = window.remainingPercent;
      const label = tokenPlanWindowLabel(window.cycle, t);
      rows +=
        `<tr><td>${escapeHtml(label)}</td>` +
        `<td>${bar(
          remaining,
          quotaTone(remaining, warningThresholdPercent, criticalThresholdPercent),
        )}` +
        `${quotaValue(`${Math.round(remaining)}%`)}` +
        `${quotaStateSuffix(false, remaining, t)}</td>` +
        `${resetCell(window.resetAt, now)}</tr>`;
    }
  }

  if (subscription?.status === 'active') {
    if (typeof subscription.specCode === 'string' && subscription.specCode.length > 0) {
      rows +=
        `<tr><td>${escapeHtml(t('dashboard.qwen.planTier'))}</td>` +
        `<td>${escapeHtml(subscription.specCode)}</td><td></td><td></td></tr>`;
    }
    if (isFiniteTimestamp(subscription.expiresAt)) {
      const expiry = zonedTime(new Date(subscription.expiresAt).toISOString(), timeZone);
      const remaining =
        subscription.expiresAt <= now
          ? t('tooltip.expired')
          : typeof subscription.remainingDays === 'number' &&
              Number.isFinite(subscription.remainingDays)
            ? formatRemainingDays(subscription.remainingDays, t)
            : formatExpiryRemaining(subscription.expiresAt, now, t);
      rows +=
        `<tr><td>${escapeHtml(t('tooltip.expires'))}</td>` +
        `<td>${escapeHtml(`${expiry} · ${remaining}`)}</td><td></td><td></td></tr>`;
    }
  } else if (subscription?.status === 'none') {
    rows +=
      `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">` +
      `${escapeHtml(t('dashboard.qwen.notSubscribed'))}</td></tr>`;
  }

  return rows;
}

function providerRows(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  timeZone: string,
  now: number,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
): string {
  if (snapshot === undefined) {
    return `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(t('state.unconfigured'))}</td></tr>`;
  }

  if (id === 'moonshot' || id === 'moonshot-global') {
    const view = moonshotBalanceView(id, snapshot);
    if (view !== undefined) {
      const fields: Array<readonly [MessageKey, number | null]> = [
        ['dashboard.moonshot.availableBalance', view.available],
        ['dashboard.moonshot.voucherBalance', view.voucher],
        ['dashboard.moonshot.cashBalance', view.cash],
      ];
      let rows = '';
      for (const [key, amount] of fields) {
        if (amount === null) continue;
        rows +=
          `<tr><td>${escapeHtml(t(key))}</td>` +
          `<td>${escapeHtml(formatMoney(amount, view.currency))}</td>` +
          `<td class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(view.currency)}</td><td></td></tr>`;
      }
      return rows + stateRows(id, snapshot, t);
    }
  }

  if (id === 'kimi' || id === 'kimi-global') {
    const windows = kimiQuotaWindows(snapshot, t);
    if (windows.length > 0) {
      let rows = `<tr><td colspan="4">${escapeHtml(t('capability.kimi.usage'))}</td></tr>`;
      for (const window of windows) {
        const row = quotaWindowRow(
          window,
          t,
          warningThresholdPercent,
          now,
          criticalThresholdPercent,
        );
        if (row !== '') rows += row;
      }
      const booster = kimiBoosterView(snapshot);
      if (booster !== null) {
        rows +=
          `<tr><td>${escapeHtml(t('dashboard.kimi.booster'))}</td>` +
          `<td>${escapeHtml(formatMoney(booster.remaining, booster.currency))}</td>` +
          '<td></td><td></td></tr>';
      }
      return rows + stateRows(id, snapshot, t);
    }
  }

  if (id === 'qwen' || id === 'qwen-global') {
    const qwenBalance = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
    let rows = '';
    if (
      qwenBalance !== undefined &&
      typeof qwenBalance.availableAmount === 'number' &&
      Number.isFinite(qwenBalance.availableAmount) &&
      typeof qwenBalance.currency === 'string'
    ) {
      rows +=
        `<tr><td>${escapeHtml(t('dashboard.accountBalance'))}</td>` +
        `<td>${escapeHtml(formatMoney(qwenBalance.availableAmount, qwenBalance.currency))}</td>` +
        `<td class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(qwenBalance.currency)}</td><td></td></tr>`;
    }
    rows += qwenTokenPlanRows(
      snapshot,
      t,
      timeZone,
      now,
      warningThresholdPercent,
      criticalThresholdPercent,
    );
    if (rows.length > 0) return rows + stateRows(id, snapshot, t);
  }

  if (id === 'glm' || id === 'glm-global') {
    let rows = '';
    const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
    if (plan !== undefined) {
      rows += `<tr><td colspan="4">${escapeHtml(t('capability.glm.plan'))}</td></tr>`;
      if (typeof plan.level === 'string' && plan.level.length > 0) {
        rows +=
          `<tr><td>${escapeHtml(t('dashboard.glm.planName'))}</td>` +
          `<td>${escapeHtml(plan.level)}</td><td></td><td></td></tr>`;
      }
      for (const window of glmQuotaWindows(snapshot, t)) {
        // The shared row handles both kinds: a share draws the track, a
        // count prints its value and draws nothing.
        const row = quotaWindowRow(
          window,
          t,
          warningThresholdPercent,
          now,
          criticalThresholdPercent,
        );
        if (row !== '') rows += row;
      }
    }
    if (rows.length > 0) return rows + stateRows(id, snapshot, t);
  }

  const miniMaxBalance = capabilityValue<MiniMaxAccountBalance>(
    snapshot,
    'minimax.accountBalance',
  );
  const miniMaxBalanceRow =
    miniMaxBalance === undefined ||
    typeof miniMaxBalance.availableAmount !== 'number' ||
    !Number.isFinite(miniMaxBalance.availableAmount) ||
    typeof miniMaxBalance.currency !== 'string'
      ? ''
      : `<tr><td>${escapeHtml(t('dashboard.accountBalance'))}</td>` +
        `<td>${escapeHtml(formatMoney(miniMaxBalance.availableAmount, miniMaxBalance.currency))}</td>` +
        `<td class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(miniMaxBalance.currency)}</td><td></td></tr>`;
  const plan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
  if (plan !== undefined) {
    const available = withAvailability(plan);
    const rows: string[] = [
      ...(miniMaxBalanceRow.length > 0 ? [miniMaxBalanceRow] : []),
      `<tr><td colspan="4">${escapeHtml(t('capability.minimax.plan'))}</td></tr>`,
    ];
    for (const window of miniMaxQuotaWindows(snapshot, t)) {
      const row = quotaWindowRow(
        window,
        t,
        warningThresholdPercent,
        now,
        criticalThresholdPercent,
      );
      if (row !== '') rows.push(row);
    }
    for (const model of available.models ?? []) {
      if (
        !isMediaQuotaModel(model.model) ||
        model.total == null ||
        model.total <= 0 ||
        model.remaining == null
      ) {
        continue;
      }
      const percent = Math.round(
        Math.max(
          0,
          Math.min(100, model.remainingPercent ?? (model.remaining / model.total) * 100),
        ),
      );
      const label = model.model === 'video' ? t('tooltip.model.video') : model.model;
      rows.push(
        `<tr><td>${escapeHtml(label)}</td>` +
        `<td>${bar(
          percent,
          quotaTone(percent, warningThresholdPercent, criticalThresholdPercent),
        )}` +
        `${quotaValue(`${model.remaining}/${model.total}`)}` +
        `${quotaStateSuffix(model.blocked, percent, t)}</td>` +
        `${resetCell(model.resetAt, now)}</tr>`,
      );
      // The media allowance has its own weekly pool, and it is the pool that
      // decides whether the model can be used at all.
      if (
        model.weeklyTotal == null ||
        model.weeklyTotal <= 0 ||
        model.weeklyRemaining == null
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
      const weeklyPercent = Math.round(weeklyRemaining);
      rows.push(
        `<tr><td>${escapeHtml(`${label} · ${t('tooltip.window.weekly')}`)}</td>` +
        `<td>${bar(
          weeklyPercent,
          quotaTone(weeklyRemaining, warningThresholdPercent, criticalThresholdPercent),
        )}` +
        `${quotaValue(`${model.weeklyRemaining}/${model.weeklyTotal}`)}` +
        `${quotaStateSuffix(false, weeklyRemaining, t)}</td>` +
        `${resetCell(model.weeklyResetAt, now)}</tr>`,
      );
    }
    if (
      typeof plan.weeklyBoostPermille === 'number' &&
      Number.isFinite(plan.weeklyBoostPermille) &&
      plan.weeklyBoostPermille !== 1000
    ) {
      rows.push(
        `<tr><td>${escapeHtml(t('dashboard.minimax.weeklyAllowance'))}</td>` +
        `<td>${escapeHtml(formatWeeklyAllowance(plan.weeklyBoostPermille))}</td>` +
        '<td></td><td></td></tr>',
      );
    }
    const subscription = capabilityValue<MiniMaxSubscription>(snapshot, 'minimax.subscription');
    if (typeof subscription?.planName === 'string' && subscription.planName.length > 0) {
      rows.push(
        `<tr><td>${escapeHtml(t('dashboard.minimax.planName'))}</td>` +
        `<td>${escapeHtml(subscription.planName)}</td>` +
        '<td></td><td></td></tr>',
      );
    }
    if (isFiniteTimestamp(subscription?.expiresAt)) {
      const expiry = zonedTime(new Date(subscription.expiresAt).toISOString(), timeZone);
      const remaining = formatExpiryRemaining(subscription.expiresAt, now, t);
      rows.push(
        `<tr><td>${escapeHtml(t('tooltip.expires'))}</td>` +
        `<td>${escapeHtml(`${expiry} · ${remaining}`)}</td>` +
        '<td></td><td></td></tr>',
      );
    }
    // The credit balance is unreachable with an API key, and the dashboard
    // says so. Repeating it here only lengthened the hover card.
    if (rows.length > 0) return rows.join('') + stateRows(id, snapshot, t);
  }
  if (miniMaxBalanceRow.length > 0) return miniMaxBalanceRow + stateRows(id, snapshot, t);

  const balance = balances(snapshot);
  if (balance.length > 0) {
    const rows = balance
      .map(
        (entry) =>
          `<tr><td>${escapeHtml(entry.currency)}</td>` +
          `<td>${escapeHtml(formatMoney(entry.total, entry.currency))}</td>` +
          `<td class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(t('tooltip.balance'))}</td><td></td></tr>`,
      )
      .join('');
    return rows + stateRows(id, snapshot, t);
  }

  const failed = Object.values(snapshot.capabilities).find((state) => state.kind === 'failed');
  if (failed !== undefined && failed.kind === 'failed') {
    return `<tr><td colspan="4" class="t-failed" style="color:var(--vscode-charts-red, #f14c4c);">${escapeHtml(t(failed.error.message))}</td></tr>`;
  }
  const unsupported = Object.values(snapshot.capabilities).find((state) => state.kind === 'unsupported');
  if (unsupported !== undefined && unsupported.kind === 'unsupported') {
    return `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(t('state.unsupported'))}</td></tr>`;
  }
  const stale = Object.values(snapshot.capabilities).find((state) => state.kind === 'stale');
  if (stale !== undefined) {
    return `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(staleStateMessage(Object.values(snapshot.capabilities), t))}</td></tr>`;
  }
  // A provider that answered successfully but produced no displayable row is
  // configured, just empty; "not configured" would tell the user to enter a
  // credential that is already stored.
  if (Object.values(snapshot.capabilities).some((state) => state?.kind === 'ok')) {
    return `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(t('state.noData'))}</td></tr>`;
  }
  return `<tr><td colspan="4" class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(t('state.unconfigured'))}</td></tr>`;
}

export function renderTooltip(
  snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
  order: ProviderId[],
  t: Translator,
  lastRefreshIso?: string,
  timeZone: string = SHANGHAI,
  pricing: PricingState = pricingState(Date.now()),
  now: number = Date.now(),
  warningThresholdPercent: number = DEFAULT_WARNING_THRESHOLD_PERCENT,
  criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
): string {
  const providerCards = order
    .filter((id) => hasUsableConfiguration(snapshots[id]))
    .map((id) => {
      const snapshot = snapshots[id];
      const region = REGION[id] === '' ? '' : t(REGION[id]);
      const period =
        id === 'deepseek'
          ? `<tr><td colspan="4">${pricingPeriod(pricing, t)}</td></tr>`
          : id === 'glm' || id === 'glm-global'
            ? `<tr><td colspan="4">${pricingPeriod(glmPeriod, t)}</td></tr>`
            : '';
      return (
        '<table class="t-card">' +
        `<tr><td class="t-title"><strong>${escapeHtml(providerDisplayName(id))}</strong></td>` +
        `<td class="t-muted" style="color:var(--vscode-descriptionForeground);">${escapeHtml(region)}</td></tr>` +
        period +
        providerRows(
          id,
          snapshot,
          t,
          timeZone,
          now,
          warningThresholdPercent,
          criticalThresholdPercent,
        ) +
        '</table>'
      );
    });
  const cards = providerCards
    .map(
      (card, index) =>
        (index === 0
          ? ''
          : '<hr class="t-provider-separator" style="border:0;border-top:1px solid ' +
            'var(--vscode-widget-border, var(--vscode-descriptionForeground, #666));' +
            'margin:10px 0 4px;">') + card,
    )
    .join('');

  const footer =
    lastRefreshIso === undefined
      ? ''
      : `${escapeHtml(t('tooltip.updated'))} ${escapeHtml(zonedTime(lastRefreshIso, timeZone, true))}` +
        ` · ${escapeHtml(timeZone)}`;
  const provenance = cards === '' ? '' : t('tooltip.dataSourceAccount');
  const footerDetails = [provenance, footer].filter((part) => part !== '').join(' · ');

  return (
    '<div class="t-root">' +
    '<div class="t-header">' +
    // A hover honours inline `style` attributes and nothing else, so the
    // header carries its own typography. Without it the brand and the heading
    // run together as one run of plain text.
    '<span class="t-brand" style="font-weight:600;">QuotaDeck CN</span>' +
    `<span class="t-muted" style="margin-left:6px;">` +
    `${escapeHtml(t('statusBar.tooltip.header'))}</span></div>` +
    '<hr class="t-header-separator" style="border:0;border-top:1px solid ' +
    'var(--vscode-widget-border, var(--vscode-descriptionForeground, #666));' +
    'margin:8px 0 6px;">' +
    cards +
    '<hr class="t-footer-separator" style="border:0;border-top:1px solid ' +
    'var(--vscode-widget-border, var(--vscode-descriptionForeground, #666));' +
    'margin:10px 0 6px;">' +
    `<div class="t-footer"><span class="t-muted">${escapeHtml(footerDetails)}</span>` +
    `<br><span class="t-muted">${escapeHtml(t('statusBar.tooltip.footer'))}</span></div>` +
    '</div>'
  );
}
