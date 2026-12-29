import * as vscode from 'vscode';
import type { Translator } from '../localization';
import type { ProviderId, ProviderSnapshot, CapabilityState } from '../core/types';
import type { MessageKey } from '../localization/messages';
import { capabilityValue } from '../core/capability';
import type { DeepSeekBalance } from '../providers/deepseek/shape';
import type { QwenAccountBalance } from '../providers/qwen/shape';
import { pricingState, type PricingState } from '../providers/deepseek/pricing';
import { glmPricingState, type GlmPeriodState } from '../providers/glm/period';
import {
  DEFAULT_DEEPSEEK_CRITICAL_AMOUNT,
  DEFAULT_DEEPSEEK_WARNING_AMOUNT,
  DEFAULT_MOONSHOT_CRITICAL_AMOUNT,
  DEFAULT_MOONSHOT_WARNING_AMOUNT,
  DEFAULT_WARNING_THRESHOLD_PERCENT,
} from '../core/settings';
import {
  deepSeekBalanceEntries,
  formatMoney,
  glmCreditWindows,
  isSignInExpired,
  kimiQuotaWindows,
  miniMaxQuotaWindows,
  moonshotBalanceView,
  pickTightestWindow,
  qwenTokenPlanWindows,
  selectPrimaryCurrency,
  type QwenTokenPlanWindowView,
} from './display';
import { pricingPeriodLabel } from './labels';
import { CRITICAL_THRESHOLD_PERCENT, quotaTone, type QuotaTone } from './quotaTone';
import { quotaWindowParts } from './quotaWindow';

export interface BalanceView {
  readonly currency: string;
  readonly amount: number;
}

const SEGMENT_LABEL: Record<ProviderId, MessageKey> = {
  'minimax-cn': 'statusBar.segment.minimaxCn',
  'minimax-global': 'statusBar.segment.minimaxGlobal',
  deepseek: 'statusBar.segment.deepseek',
  qwen: 'statusBar.segment.qwen',
  'qwen-global': 'statusBar.segment.qwenGlobal',
  glm: 'statusBar.segment.glm',
  'glm-global': 'statusBar.segment.glmGlobal',
  kimi: 'statusBar.segment.kimi',
  'kimi-global': 'statusBar.segment.kimiGlobal',
  moonshot: 'statusBar.segment.moonshot',
  'moonshot-global': 'statusBar.segment.moonshotGlobal',
};

/**
 * A status bar item has room for a marker, not a sentence: the full reason
 * ("Authentication failed. Reconfigure your credentials.") is a sixty
 * character item that crowds out every other extension's item. The reason
 * stays in the tooltip and in the Activity Bar tree; the bar keeps a short
 * label that still tells the user whether to re-login, to fix a key, or to
 * wait for the network.
 */
const SHORT_ERROR_LABEL: Partial<Record<MessageKey, MessageKey>> = {
  'error.auth': 'statusBar.error.auth',
  'error.rateLimit': 'statusBar.error.rateLimit',
  'error.timeout': 'statusBar.error.timeout',
  'error.network': 'statusBar.error.network',
  'error.malformed': 'statusBar.error.malformed',
  'error.unknown': 'statusBar.error.unknown',
  'error.qwen.loginExpired': 'statusBar.error.loginExpired',
  'error.qwenCloud.loginRequired': 'statusBar.error.loginExpired',
  'error.qwenCloud.cliFailed': 'statusBar.error.unknown',
  'error.qwen.tokenPlanForbidden': 'statusBar.error.forbidden',
  'error.foreignKey.minimax': 'statusBar.error.foreignKey',
  'error.foreignKey.deepseek': 'statusBar.error.foreignKey',
  'error.foreignKey.qwen': 'statusBar.error.foreignKey',
  'error.foreignKey.glm': 'statusBar.error.foreignKey',
  'error.foreignKey.kimi': 'statusBar.error.foreignKey',
  'error.foreignKey.moonshot': 'statusBar.error.foreignKey',
  'error.quotaExhausted.fiveHour': 'statusBar.error.quotaExhausted',
  'error.quotaExhausted.monthly': 'statusBar.error.quotaExhausted',
  'error.quotaExhausted.credit': 'statusBar.error.quotaExhausted',
};

function shortErrorLabel(message: MessageKey, t: Translator): string {
  return t(SHORT_ERROR_LABEL[message] ?? 'state.failed');
}

export function formatBalance(balance: BalanceView | undefined): string {
  if (balance === undefined) return '—';
  return formatMoney(balance.amount, balance.currency);
}

/**
 * The marker that says a segment's value is out of date, or an empty string
 * when it is current.
 *
 * An expired sign-in carries a key glyph, because that is the one staleness a
 * new credential fixes — the generic marker would send the user looking for a
 * network problem instead.
 */
function staleMarker(
  states: readonly (CapabilityState | undefined)[],
  t: Translator,
): string {
  const staleStates = states.filter((state) => state?.kind === 'stale');
  if (staleStates.length === 0) return '';
  return staleStates.some((state) => state?.kind === 'stale' && isSignInExpired(state.reason))
    ? ` ${t('statusBar.staleLoginExpired')}`
    : ` ${t('statusBar.stale')}`;
}

/** Both MiniMax windows, labelled so a 92% five-hour window cannot read as the weekly one. */
function miniMaxWindowParts(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  now: number,
): string[] {
  return quotaWindowParts(miniMaxQuotaWindows(snapshot, t), now, t);
}

function deepSeekBalance(snapshot: ProviderSnapshot | undefined): BalanceView | undefined {
  const entries = deepSeekBalanceEntries(
    capabilityValue<DeepSeekBalance>(snapshot, 'deepseek.balance'),
  );
  if (entries.length === 0) return undefined;
  const currency = selectPrimaryCurrency(entries.map((entry) => entry.currency));
  if (currency === undefined) return undefined;
  const entry = entries.find((candidate) => candidate.currency === currency);
  return entry === undefined ? undefined : { currency: entry.currency, amount: entry.total };
}

function moonshotBalance(
  snapshot: ProviderSnapshot | undefined,
  id: 'moonshot' | 'moonshot-global',
): BalanceView | undefined {
  const view = moonshotBalanceView(id, snapshot);
  return view === undefined ? undefined : { currency: view.currency, amount: view.available };
}

function qwenBalance(snapshot: ProviderSnapshot | undefined): BalanceView | undefined {
  const balance = capabilityValue<QwenAccountBalance>(snapshot, 'qwen.accountBalance');
  if (
    balance === undefined ||
    typeof balance.availableAmount !== 'number' ||
    !Number.isFinite(balance.availableAmount) ||
    typeof balance.currency !== 'string'
  ) {
    return undefined;
  }
  return { currency: balance.currency, amount: balance.availableAmount };
}

function tightestQwenWindow(
  snapshot: ProviderSnapshot | undefined,
): QwenTokenPlanWindowView | undefined {
  return qwenTokenPlanWindows(snapshot).reduce<QwenTokenPlanWindowView | undefined>(
    (lowest, window) =>
      lowest === undefined || window.remainingPercent < lowest.remainingPercent
        ? window
        : lowest,
    undefined,
  );
}

const MAX_STATUS_BAR_SEGMENTS = 4;
const STATUS_ICON = {
  positive: '$(check)',
  warning: '$(warning)',
  critical: '$(error)',
  neutral: '$(dashboard)',
  muted: '$(circle-slash)',
} as const;

/**
 * A peak billing period is shown as a flame at the end of the segment, never
 * by recolouring it: font colour answers "how much quota is left" for every
 * provider, and the glyph carries the price period. Off-peak is the default
 * state of the day and adds nothing. `flame` is a codicon; the status bar
 * replaces `$(name)` with the glyph and colours it with the item's own
 * foreground colour.
 */
const PEAK_ICON = '$(flame)';

function unavailableState(
  snapshot: ProviderSnapshot,
  t: Translator,
): { readonly icon: string; readonly label: string } {
  const states = Object.values(snapshot.capabilities);
  if (states.length > 0 && states.every((state) => state?.kind === 'unsupported')) {
    return { icon: STATUS_ICON.muted, label: t('state.unsupported') };
  }
  const failed = states.find((state) => state?.kind === 'failed');
  if (failed !== undefined && failed.kind === 'failed') {
    return { icon: STATUS_ICON.critical, label: shortErrorLabel(failed.error.message, t) };
  }
  // A provider that answered successfully but produced no displayable value is
  // configured, just temporarily empty. Calling it "not configured" would tell
  // the user to enter a credential that is already stored.
  if (states.some((state) => state?.kind === 'ok' || state?.kind === 'stale')) {
    return { icon: STATUS_ICON.muted, label: t('state.noData') };
  }
  return { icon: STATUS_ICON.muted, label: t('state.unconfigured') };
}

/**
 * DeepSeek's status bar tone follows the remaining balance the way the
 * percentage providers follow their tightest window: at or below the
 * critical amount red, at or below the warning amount orange, above both
 * green. Peak pricing no longer repaints the segment — the flame glyph
 * carries the period — so a font colour always answers how much is left.
 */
function balanceTone(amount: number, warningAmount: number, criticalAmount: number): QuotaTone {
  if (amount <= criticalAmount) return 'critical';
  if (amount <= warningAmount) return 'warning';
  return 'positive';
}

/**
 * The tone of one provider's own segment. VS Code colours a whole status bar
 * item at once, so the presenter renders each provider as its own item; this
 * keeps a critical MiniMax window from painting DeepSeek and Qwen red too.
 */
function segmentTone(
  id: ProviderId,
  snapshot: ProviderSnapshot | undefined,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
  t: Translator,
  deepseekWarningAmount: number,
  deepseekCriticalAmount: number,
  moonshotWarningAmount: number,
  moonshotCriticalAmount: number,
): QuotaTone {
  if (id === 'deepseek' || id === 'moonshot' || id === 'moonshot-global') {
    const capability = id === 'deepseek' ? 'deepseek.balance' : 'moonshot.balance';
    const balance = snapshot?.capabilities[capability];
    // A balance that is missing, failed or stale is not healthy: a green
    // segment beside a grey marker or an out-of-date value would say two
    // contradictory things.
    if (balance?.kind !== 'ok') return 'warning';
    const view = id === 'deepseek' ? deepSeekBalance(snapshot) : moonshotBalance(snapshot, id);
    if (view === undefined) return 'warning';
    return id === 'deepseek'
      ? balanceTone(view.amount, deepseekWarningAmount, deepseekCriticalAmount)
      : balanceTone(view.amount, moonshotWarningAmount, moonshotCriticalAmount);
  }
  if (id === 'glm' || id === 'glm-global') {
    const window = pickTightestWindow(glmCreditWindows(snapshot, t));
    const tone =
      window !== undefined && window.remainingPercent !== null
        ? quotaTone(window.remainingPercent, warningThresholdPercent, criticalThresholdPercent)
        : 'warning';
    // A stale plan is not healthy even when the cached share is high.
    const stale = snapshot?.capabilities['glm.plan']?.kind === 'stale';
    if (stale && tone === 'positive') return 'warning';
    // The peak window (Mon–Fri 14:00–18:00 Beijing) never recolours the
    // segment: the flame glyph at the end of the text carries the period, so
    // green keeps meaning "quota healthy" and orange keeps meaning "quota
    // running low".
    return tone;
  }
  if (id === 'kimi' || id === 'kimi-global') {
    const window = pickTightestWindow(kimiQuotaWindows(snapshot, t));
    const tone =
      window !== undefined && window.remainingPercent !== null
        ? quotaTone(window.remainingPercent, warningThresholdPercent, criticalThresholdPercent)
        : 'warning';
    // A stale usage payload is not healthy even when the cached share is high.
    const stale = snapshot?.capabilities['kimi.usage']?.kind === 'stale';
    if (stale && tone === 'positive') return 'warning';
    return tone;
  }
  if (id === 'qwen' || id === 'qwen-global') {
    const window = tightestQwenWindow(snapshot);
    const degraded = [
      snapshot?.capabilities['qwen.accountBalance'],
      snapshot?.capabilities['qwen.tokenPlan'],
      snapshot?.capabilities['qwen.tokenPlanSubscription'],
    ].some((state) => state?.kind === 'stale' || state?.kind === 'failed');
    let tone: QuotaTone = 'warning';
    if (window !== undefined) {
      tone = quotaTone(window.remainingPercent, warningThresholdPercent, criticalThresholdPercent);
    }
    return degraded && tone === 'positive' ? 'warning' : tone;
  }
  const windows = miniMaxQuotaWindows(snapshot, t);
  const window = pickTightestWindow(windows);
  // The subscription and the account balance degrade independently of the
  // Token Plan, and the tooltip lists their failures beside it: a live
  // window must not paint the whole provider green over a failed sibling.
  const degraded = [
    snapshot?.capabilities['minimax.plan'],
    snapshot?.capabilities['minimax.subscription'],
    snapshot?.capabilities['minimax.accountBalance'],
  ].some((state) => state?.kind === 'stale' || state?.kind === 'failed');
  let tone: QuotaTone = 'warning';
  if (window !== undefined && window.remainingPercent !== null) {
    tone = quotaTone(window.remainingPercent, warningThresholdPercent, criticalThresholdPercent);
  } else if (windows.some((candidate) => candidate.unlimited)) {
    // An unlimited window has no percentage to compare, but it is not a
    // warning: the segment text says Unlimited and the icon must agree.
    tone = 'positive';
  }
  return degraded && tone === 'positive' ? 'warning' : tone;
}

export function visibleProviderIds(
  order: ProviderId[],
  mode: 'all' | 'focused',
  primary: ProviderId,
  configured?: Partial<Record<ProviderId, boolean>>,
): ProviderId[] {
  const available = (id: ProviderId): boolean =>
    configured === undefined || configured[id] === true;
  if (mode === 'focused') {
    // `providerOrder` decides which providers may appear at all, in every mode.
    return order.includes(primary) && available(primary) ? [primary] : [];
  }
  const minimaxPrimary: ProviderId =
    primary === 'minimax-global' ? 'minimax-global' : 'minimax-cn';
  const minimaxFallback: ProviderId =
    minimaxPrimary === 'minimax-cn' ? 'minimax-global' : 'minimax-cn';
  // The shared slot may only represent a region that `providerOrder` still lists.
  // Choosing by `configured` alone would resurrect a region the user removed.
  const minimaxChoices: ProviderId[] = [minimaxPrimary, minimaxFallback].filter((id) =>
    order.includes(id),
  );
  const minimaxDisplay = minimaxChoices.find(available) ?? minimaxChoices[0];
  const candidates = order.reduce<ProviderId[]>((result, id) => {
    if (id === 'minimax-cn' || id === 'minimax-global') {
      if (
        minimaxDisplay !== undefined &&
        !result.includes('minimax-cn') &&
        !result.includes('minimax-global')
      ) {
        result.push(minimaxDisplay);
      }
      return result;
    }
    if (!result.includes(id)) result.push(id);
    return result;
  }, []);
  // In `all` mode the primary provider leads the status bar, so choosing DeepSeek
  // there moves the DeepSeek segment to the front; the rest keep `providerOrder`.
  const preferred =
    primary === 'minimax-cn' || primary === 'minimax-global' ? minimaxDisplay : primary;
  const ordered: ProviderId[] =
    preferred !== undefined && candidates.includes(preferred)
      ? [preferred, ...candidates.filter((id) => id !== preferred)]
      : candidates;
  return ordered.filter(available);
}

export interface StatusBarSegment {
  readonly id: ProviderId;
  readonly text: string;
  readonly tone: QuotaTone;
}

export function renderStatusBarSegments(
  snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
  order: ProviderId[],
  t: Translator,
  mode: 'all' | 'focused' = 'all',
  primary: ProviderId = 'minimax-cn',
  warningThresholdPercent = DEFAULT_WARNING_THRESHOLD_PERCENT,
  configured?: Partial<Record<ProviderId, boolean>>,
  pricing: PricingState = pricingState(Date.now()),
  now: number = Date.now(),
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
  deepseekWarningAmount: number = DEFAULT_DEEPSEEK_WARNING_AMOUNT,
  deepseekCriticalAmount: number = DEFAULT_DEEPSEEK_CRITICAL_AMOUNT,
  criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
  moonshotWarningAmount: number = DEFAULT_MOONSHOT_WARNING_AMOUNT,
  moonshotCriticalAmount: number = DEFAULT_MOONSHOT_CRITICAL_AMOUNT,
): StatusBarSegment[] {
  const visible = visibleProviderIds(order, mode, primary, configured);
  return visible.map((id): StatusBarSegment => {
    const label = t(SEGMENT_LABEL[id]);
    const snapshot = snapshots[id];
    if (snapshot === undefined) {
      return {
        id,
        text: `${label} ${STATUS_ICON.muted} ${t('state.unconfigured')}`,
        // Not green: a muted "not configured" glyph beside a green segment
        // would say two contradictory things, and the green one says
        // "everything is fine".
        tone: 'warning',
      };
    }

    const tone = segmentTone(
      id,
      snapshot,
      warningThresholdPercent,
      criticalThresholdPercent,
      t,
      deepseekWarningAmount,
      deepseekCriticalAmount,
      moonshotWarningAmount,
      moonshotCriticalAmount,
    );

    if (id === 'moonshot' || id === 'moonshot-global') {
      const balanceState = snapshot.capabilities['moonshot.balance'];
      if (balanceState?.kind === 'ok' || balanceState?.kind === 'stale') {
        const stale = staleMarker([balanceState], t);
        return {
          id,
          text: `${label} ${STATUS_ICON.neutral} ${formatBalance(moonshotBalance(snapshot, id))}${stale}`,
          tone,
        };
      }
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }

    if (id === 'deepseek') {
      const balanceState = snapshot.capabilities['deepseek.balance'];
      if (balanceState?.kind === 'ok' || balanceState?.kind === 'stale') {
        const stale = staleMarker([balanceState], t);
        // Peak carries a flame at the end; off-peak adds nothing. An unknown
        // period still says so in words, so a missing flame cannot be read
        // as off-peak while the pricing calendar is out of coverage.
        const period =
          pricing === 'peak'
            ? ` ${PEAK_ICON}`
            : pricing === 'unavailable'
              ? ` · ${pricingPeriodLabel(pricing, t)}`
              : '';
        return {
          id,
          text:
            `${label} ${STATUS_ICON.neutral} ${formatBalance(deepSeekBalance(snapshot))}` +
            `${period}${stale}`,
          tone,
        };
      }
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }

    if (id === 'qwen' || id === 'qwen-global') {
      const balanceState = snapshot.capabilities['qwen.accountBalance'];
      const balanceLive = balanceState?.kind === 'ok' || balanceState?.kind === 'stale';
      const planState = snapshot.capabilities['qwen.tokenPlan'];
      const planFailed = planState?.kind === 'failed' ? planState : undefined;
      const subscriptionState = snapshot.capabilities['qwen.tokenPlanSubscription'];
      const subscriptionFailed =
        subscriptionState?.kind === 'failed' ? subscriptionState : undefined;
      const balanceFailed = balanceState?.kind === 'failed' ? balanceState : undefined;
      const window = tightestQwenWindow(snapshot);
      if (balanceLive || window !== undefined) {
        const parts: string[] = [];
        if (balanceLive) parts.push(formatBalance(qwenBalance(snapshot)));
        if (window !== undefined) {
          parts.push(
            `${t('statusBar.qwen.plan')} ${Math.round(window.remainingPercent)}%`,
          );
        }
        // Each capability degrades independently: a live window, balance or
        // subscription must not hide a failed sibling.
        const failures = [balanceFailed, planFailed, subscriptionFailed].filter(
          (state): state is NonNullable<typeof state> => state !== undefined,
        );
        for (const label of new Set(
          failures.map((state) => shortErrorLabel(state.error.message, t)),
        )) {
          parts.push(label);
        }
        const stale = staleMarker(
          [balanceState, planState, subscriptionState],
          t,
        );
        const icon =
          failures.length > 0
            ? STATUS_ICON.critical
            : window === undefined
              ? STATUS_ICON.neutral
              : STATUS_ICON[tone];
        return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
      }
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }

    if (id === 'glm' || id === 'glm-global') {
      const parts = quotaWindowParts(glmCreditWindows(snapshot, t), now, t);
      if (parts.length === 0) {
        const state = unavailableState(snapshot, t);
        return { id, text: `${label} ${state.icon} ${state.label}`, tone };
      }
      const icon = STATUS_ICON[tone];
      const stale = staleMarker([snapshot.capabilities['glm.plan']], t);
      // The period joins the segment only at peak, as a flame at the end.
      // The segment already carries two windows and their countdowns;
      // off-peak is the default state of the day, so it adds nothing. The
      // tooltip and the dashboard spell both periods out.
      const period = glmPeriod === 'peak' ? ` ${PEAK_ICON}` : '';
      return { id, text: `${label} ${icon} ${parts.join(' · ')}${period}${stale}`, tone };
    }

    if (id === 'kimi' || id === 'kimi-global') {
      const parts = quotaWindowParts(kimiQuotaWindows(snapshot, t), now, t);
      if (parts.length === 0) {
        const state = unavailableState(snapshot, t);
        return { id, text: `${label} ${state.icon} ${state.label}`, tone };
      }
      const icon = STATUS_ICON[tone];
      const stale = staleMarker([snapshot.capabilities['kimi.usage']], t);
      return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
    }

    const parts = miniMaxWindowParts(snapshot, t, now);
    if (parts.length === 0) {
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }
    // Each capability degrades independently: a live Token Plan must not
    // hide a failed subscription or account balance. A stale plan still
    // renders its cached windows, so the marker covers all three.
    const subscriptionState = snapshot.capabilities['minimax.subscription'];
    const subscriptionFailed =
      subscriptionState?.kind === 'failed' ? subscriptionState : undefined;
    const balanceState = snapshot.capabilities['minimax.accountBalance'];
    const balanceFailed = balanceState?.kind === 'failed' ? balanceState : undefined;
    const failures = [subscriptionFailed, balanceFailed].filter(
      (state): state is NonNullable<typeof state> => state !== undefined,
    );
    for (const failure of new Set(
      failures.map((state) => shortErrorLabel(state.error.message, t)),
    )) {
      parts.push(failure);
    }
    const stale = staleMarker(
      [snapshot.capabilities['minimax.plan'], subscriptionState, balanceState],
      t,
    );
    const icon = failures.length > 0 ? STATUS_ICON.critical : STATUS_ICON[tone];
    return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
  });
}

export function renderStatusBarText(
  snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
  order: ProviderId[],
  t: Translator,
  mode: 'all' | 'focused' = 'all',
  primary: ProviderId = 'minimax-cn',
  warningThresholdPercent = DEFAULT_WARNING_THRESHOLD_PERCENT,
  configured?: Partial<Record<ProviderId, boolean>>,
  pricing: PricingState = pricingState(Date.now()),
  now: number = Date.now(),
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
  deepseekWarningAmount: number = DEFAULT_DEEPSEEK_WARNING_AMOUNT,
  deepseekCriticalAmount: number = DEFAULT_DEEPSEEK_CRITICAL_AMOUNT,
  criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
  moonshotWarningAmount: number = DEFAULT_MOONSHOT_WARNING_AMOUNT,
  moonshotCriticalAmount: number = DEFAULT_MOONSHOT_CRITICAL_AMOUNT,
): string {
  const segments = renderStatusBarSegments(
    snapshots,
    order,
    t,
    mode,
    primary,
    warningThresholdPercent,
    configured,
    pricing,
    now,
    glmPeriod,
    deepseekWarningAmount,
    deepseekCriticalAmount,
    criticalThresholdPercent,
    moonshotWarningAmount,
    moonshotCriticalAmount,
  );
  if (segments.length === 0) return `$(pulse) ${t('statusBar.noData')}`;

  const kept = segments.slice(0, MAX_STATUS_BAR_SEGMENTS);
  const dropped = segments.length - kept.length;
  const text = kept.map((segment) => segment.text).join('  ');
  return dropped === 0 ? `$(pulse) ${text}` : `$(pulse) ${text} +${dropped}`;
}

const STATUS_BAR_PRIORITY = 100;

/**
 * VS Code has one colour and one background per status bar item, so each
 * provider segment gets its own item. A critical MiniMax window therefore
 * paints only the MiniMax segment, not the whole status bar.
 */
export class StatusBarPresenter {
  private readonly items: vscode.StatusBarItem[] = [];
  private t: Translator;
  private tooltips: ReadonlyMap<ProviderId, vscode.MarkdownString> = new Map();
  private segmentIds: ProviderId[] = [];
  private command = 'quotaDeck.openDashboard';

  constructor(t: Translator) {
    this.t = t;
    this.itemAt(0);
  }

  setTranslator(t: Translator): void {
    this.t = t;
  }

  /** The tooltip of the provider currently occupying the item at `index`. */
  private tooltipFor(index: number): vscode.MarkdownString | string {
    const id = this.segmentIds[index];
    // No provider occupies this item: it shows the empty state, whose
    // tooltip carries the configure action. The generic header would hide it.
    if (id === undefined) return this.t('statusBar.noDataTooltip');
    return this.tooltips.get(id) ?? this.t('statusBar.tooltip.header');
  }

  private itemAt(index: number): vscode.StatusBarItem {
    while (this.items.length <= index) {
      const item = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Right,
        STATUS_BAR_PRIORITY - this.items.length,
      );
      item.command = this.command;
      this.items.push(item);
    }
    return this.items[index]!;
  }

  private apply(
    item: vscode.StatusBarItem,
    text: string,
    tone: QuotaTone,
    index: number,
  ): void {
    item.text = text;
    // Severity is carried by the text colour alone. The item background is
    // never tinted: a critical window must not flash a solid red block in
    // the status bar, and the three tones stay one green / orange / red
    // font palette across every provider.
    item.backgroundColor = undefined;
    item.color =
      tone === 'critical'
        ? new vscode.ThemeColor('charts.red')
        : tone === 'warning'
          ? new vscode.ThemeColor('charts.orange')
          : new vscode.ThemeColor('charts.green');
    item.tooltip = this.tooltipFor(index);
    item.command = this.command;
    item.show();
  }

  private hideFrom(index: number): void {
    for (let i = index; i < this.items.length; i += 1) this.items[i]!.hide();
  }

  update(
    snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
    order: ProviderId[],
    mode: 'all' | 'focused' = 'all',
    primary: ProviderId = 'minimax-cn',
    warningThresholdPercent = DEFAULT_WARNING_THRESHOLD_PERCENT,
    configured?: Partial<Record<ProviderId, boolean>>,
    pricing: PricingState = pricingState(Date.now()),
    now: number = Date.now(),
    glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
    deepseekWarningAmount: number = DEFAULT_DEEPSEEK_WARNING_AMOUNT,
    deepseekCriticalAmount: number = DEFAULT_DEEPSEEK_CRITICAL_AMOUNT,
    criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
    moonshotWarningAmount: number = DEFAULT_MOONSHOT_WARNING_AMOUNT,
    moonshotCriticalAmount: number = DEFAULT_MOONSHOT_CRITICAL_AMOUNT,
  ): void {
    const segments = renderStatusBarSegments(
      snapshots,
      order,
      this.t,
      mode,
      primary,
      warningThresholdPercent,
      configured,
      pricing,
      now,
      glmPeriod,
      deepseekWarningAmount,
      deepseekCriticalAmount,
      criticalThresholdPercent,
      moonshotWarningAmount,
      moonshotCriticalAmount,
    );
    if (segments.length === 0) {
      this.segmentIds = [];
      const item = this.itemAt(0);
      this.apply(item, `$(pulse) ${this.t('statusBar.noData')}`, 'positive', 0);
      // The generic header would describe an item that says "not configured".
      item.tooltip = this.t('statusBar.noDataTooltip');
      this.hideFrom(1);
      return;
    }

    const kept = segments.slice(0, MAX_STATUS_BAR_SEGMENTS);
    const dropped = segments.length - kept.length;
    this.segmentIds = kept.map((segment) => segment.id);
    kept.forEach((segment, index) => {
      let text = segment.text;
      if (index === 0) text = `$(pulse) ${text}`;
      if (dropped > 0 && index === kept.length - 1) text = `${text} +${dropped}`;
      this.apply(this.itemAt(index), text, segment.tone, index);
    });
    this.hideFrom(kept.length);
  }

  setTooltips(tooltips: ReadonlyMap<ProviderId, vscode.MarkdownString>): void {
    this.tooltips = tooltips;
    this.items.forEach((item, index) => {
      item.tooltip = this.tooltipFor(index);
    });
  }

  setCommand(command: string): void {
    this.command = command;
    for (const item of this.items) item.command = command;
  }

  dispose(): void {
    for (const item of this.items) item.dispose();
    this.items.length = 0;
  }
}
