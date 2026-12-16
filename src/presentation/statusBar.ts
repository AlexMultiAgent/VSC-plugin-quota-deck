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
  deepSeekBalanceEntries,
  formatMoney,
  glmCreditWindows,
  isSignInExpired,
  miniMaxQuotaWindows,
  pickTightestWindow,
  qwenTokenPlanWindows,
  selectPrimaryCurrency,
  type QwenTokenPlanWindowView,
} from './display';
import { pricingPeriodLabel } from './labels';
import { quotaTone, type QuotaTone } from './quotaTone';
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
  glm: 'statusBar.segment.glm',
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
  'error.qwen.tokenPlanForbidden': 'statusBar.error.forbidden',
  'error.foreignKey.minimax': 'statusBar.error.foreignKey',
  'error.foreignKey.deepseek': 'statusBar.error.foreignKey',
  'error.foreignKey.qwen': 'statusBar.error.foreignKey',
  'error.foreignKey.glm': 'statusBar.error.foreignKey',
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
  const stale = states.find((state) => state?.kind === 'stale');
  if (stale === undefined || stale.kind !== 'stale') return '';
  return isSignInExpired(stale.reason)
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
  return { icon: STATUS_ICON.muted, label: t('state.unconfigured') };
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
  pricing: PricingState,
  t: Translator,
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
): QuotaTone {
  if (id === 'deepseek') {
    const balance = snapshot?.capabilities['deepseek.balance'];
    // A balance that is missing, failed or stale is not healthy: a green
    // segment beside a grey marker or an out-of-date value would say two
    // contradictory things.
    if (balance?.kind !== 'ok') return 'warning';
    // Peak hours cost more per token, so a green segment there would claim
    // everything is fine at the most expensive moment of the day. The tooltip
    // paints the same period orange.
    return pricing === 'peak' ? 'warning' : 'positive';
  }
  if (id === 'glm') {
    const window = pickTightestWindow(glmCreditWindows(snapshot, t));
    const tone =
      window !== undefined && window.remainingPercent !== null
        ? quotaTone(window.remainingPercent, warningThresholdPercent)
        : 'warning';
    // A stale plan is not healthy even when the cached share is high.
    const stale = snapshot?.capabilities['glm.plan']?.kind === 'stale';
    if (stale && tone === 'positive') return 'warning';
    // GLM's peak window (Mon–Fri 14:00–18:00 Beijing) draws the plan's
    // credits at the base coefficient — twice the off-peak rate — so the
    // same argument that turns DeepSeek orange at peak applies here: a green
    // segment at peak claims cheap consumption at the most expensive time of
    // the day. A window that is already warning or critical stays as it is.
    return glmPeriod === 'peak' && tone === 'positive' ? 'warning' : tone;
  }
  if (id === 'qwen') {
    const window = tightestQwenWindow(snapshot);
    const stale = [
      snapshot?.capabilities['qwen.accountBalance'],
      snapshot?.capabilities['qwen.tokenPlan'],
    ].some((state) => state?.kind === 'stale');
    let tone: QuotaTone = 'warning';
    if (window !== undefined) {
      tone = quotaTone(window.remainingPercent, warningThresholdPercent);
    }
    return stale && tone === 'positive' ? 'warning' : tone;
  }
  const windows = miniMaxQuotaWindows(snapshot, t);
  const window = pickTightestWindow(windows);
  const stale = snapshot?.capabilities['minimax.plan']?.kind === 'stale';
  let tone: QuotaTone = 'warning';
  if (window !== undefined && window.remainingPercent !== null) {
    tone = quotaTone(window.remainingPercent, warningThresholdPercent);
  } else if (windows.some((candidate) => candidate.unlimited)) {
    // An unlimited window has no percentage to compare, but it is not a
    // warning: the segment text says Unlimited and the icon must agree.
    tone = 'positive';
  }
  return stale && tone === 'positive' ? 'warning' : tone;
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
  warningThresholdPercent = 20,
  configured?: Partial<Record<ProviderId, boolean>>,
  pricing: PricingState = pricingState(Date.now()),
  now: number = Date.now(),
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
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

    const tone = segmentTone(id, snapshot, warningThresholdPercent, pricing, t, glmPeriod);

    if (id === 'deepseek') {
      const balanceState = snapshot.capabilities['deepseek.balance'];
      if (balanceState?.kind === 'ok' || balanceState?.kind === 'stale') {
        const stale = staleMarker([balanceState], t);
        return {
          id,
          text:
            `${label} ${STATUS_ICON.neutral} ${formatBalance(deepSeekBalance(snapshot))}` +
            ` · ${pricingPeriodLabel(pricing, t)}${stale}`,
          tone,
        };
      }
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }

    if (id === 'qwen') {
      const balanceState = snapshot.capabilities['qwen.accountBalance'];
      const balanceLive = balanceState?.kind === 'ok' || balanceState?.kind === 'stale';
      const planState = snapshot.capabilities['qwen.tokenPlan'];
      const planFailed = planState?.kind === 'failed' ? planState : undefined;
      const window = tightestQwenWindow(snapshot);
      if (balanceLive || window !== undefined) {
        const parts: string[] = [];
        if (balanceLive) parts.push(formatBalance(qwenBalance(snapshot)));
        if (window !== undefined) {
          parts.push(
            `${t('statusBar.qwen.plan')} ${Math.round(window.remainingPercent)}%`,
          );
        }
        // A live balance must not hide a failed Token Plan: the two use the
        // same credential but degrade independently.
        if (planFailed !== undefined) parts.push(shortErrorLabel(planFailed.error.message, t));
        const stale = staleMarker(
          [balanceState, snapshot.capabilities['qwen.tokenPlan']],
          t,
        );
        const icon =
          planFailed !== undefined
            ? STATUS_ICON.critical
            : window === undefined
              ? STATUS_ICON.neutral
              : STATUS_ICON[quotaTone(window.remainingPercent, warningThresholdPercent)];
        return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
      }
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }

    if (id === 'glm') {
      const parts = quotaWindowParts(glmCreditWindows(snapshot, t), now, t);
      if (parts.length === 0) {
        const state = unavailableState(snapshot, t);
        return { id, text: `${label} ${state.icon} ${state.label}`, tone };
      }
      const icon = STATUS_ICON[tone];
      const stale = staleMarker([snapshot.capabilities['glm.plan']], t);
      // The period label joins the segment only at peak. The segment already
      // carries two windows and their countdowns, and off-peak is the default
      // state of the day — naming it would widen the item without adding
      // information. The tooltip and the dashboard spell both periods out.
      const period = glmPeriod === 'peak' ? ` · ${pricingPeriodLabel(glmPeriod, t)}` : '';
      return { id, text: `${label} ${icon} ${parts.join(' · ')}${period}${stale}`, tone };
    }

    const parts = miniMaxWindowParts(snapshot, t, now);
    if (parts.length === 0) {
      const state = unavailableState(snapshot, t);
      return { id, text: `${label} ${state.icon} ${state.label}`, tone };
    }
    const icon = STATUS_ICON[tone];
    const stale = staleMarker([snapshot.capabilities['minimax.plan']], t);
    return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
  });
}

export function renderStatusBarText(
  snapshots: Partial<Record<ProviderId, ProviderSnapshot>>,
  order: ProviderId[],
  t: Translator,
  mode: 'all' | 'focused' = 'all',
  primary: ProviderId = 'minimax-cn',
  warningThresholdPercent = 20,
  configured?: Partial<Record<ProviderId, boolean>>,
  pricing: PricingState = pricingState(Date.now()),
  now: number = Date.now(),
  glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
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
    return (
      (id === undefined ? undefined : this.tooltips.get(id)) ??
      this.t('statusBar.tooltip.header')
    );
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
    item.backgroundColor =
      tone === 'critical'
        ? new vscode.ThemeColor('statusBarItem.errorBackground')
        : undefined;
    item.color =
      tone === 'critical'
        ? '#ffffff'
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
    warningThresholdPercent = 20,
    configured?: Partial<Record<ProviderId, boolean>>,
    pricing: PricingState = pricingState(Date.now()),
    now: number = Date.now(),
    glmPeriod: GlmPeriodState = glmPricingState(Date.now()),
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
