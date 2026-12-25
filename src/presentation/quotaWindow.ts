import type { Translator } from '../localization';
import { clampPercent } from '../core/capability';
import {
  escapeHtml,
  formatCompactDuration,
  formatDateTime,
  formatDuration,
  quotaStateText,
} from './display';
import { CRITICAL_THRESHOLD_PERCENT, quotaTone, type QuotaTone } from './quotaTone';

/**
 * An allowance counted in calls rather than in a share of a quota.
 *
 * GLM's monthly MCP allowance is "120 of 500 calls left", not a percentage
 * of anything. It is printed as a count and never drawn as a track, so it
 * carries the ready-made text — the unit is a word, and the surfaces should
 * not each have to format it.
 */
export interface QuotaWindowQuantity {
  readonly remaining: number;
  readonly total: number;
  /** The value as it should be printed, e.g. `120/500 次`. */
  readonly label: string;
}

/**
 * The share, clamped to the scale the surfaces draw on, or null.
 *
 * `Number.isFinite` rather than `=== null`: a snapshot cached by an older
 * version may omit the field, and `Math.round(undefined)` is `NaN` while
 * `quotaTone(undefined)` is `positive` — an unknown share would read as
 * "NaN %" on a green bar. `clampPercent(null)` is `0`, so the clamp must
 * only run on a number that exists.
 */
function share(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? clampPercent(value) : null;
}

/**
 * A quota window, as the four surfaces show it.
 *
 * A provider that reports a remaining quota — MiniMax's two credit pools,
 * the Qianwen Token Plan's cycles, GLM's Coding Plan pools — describes each
 * window with the same facts: what to call it, how much is left, when it
 * refills, whether it is unlimited, and whether a countdown to the refill
 * means anything. The surfaces render those facts and nothing else, so the
 * window rendering lives here once.
 */
export interface QuotaWindowView {
  /** Stable identity of the window within its provider. */
  readonly key: string;
  /** The spelled-out label the tooltip, the tree and the dashboard print. */
  readonly label: string;
  /**
   * The compact label the status bar prints, when it prints one.
   *
   * A window without one is the segment's headline number: the status bar
   * answers "how much can I use right now", and that number needs no name
   * next to it. The windows behind it keep their labels, so the second number
   * still says which pool it is.
   */
  readonly shortLabel?: string;
  /** The share that is left, 0..100, or null when the provider did not say. */
  readonly remainingPercent: number | null;
  /** The allowance, when this window is counted rather than shared. */
  readonly quantity: QuotaWindowQuantity | null;
  /** A window with no limit has no percentage and no track. */
  readonly unlimited: boolean;
  /** Another window's empty quota holds this one back. */
  readonly blocked: boolean;
  /** When the window refills, in epoch milliseconds. */
  readonly resetAt: number | null;
  /**
   * Whether a countdown to the refill means anything.
   *
   * A rolling window resets a fixed time after the request that consumed
   * it. A window on a fixed calendar boundary does not roll: its countdown
   * would only widen the status bar segment.
   */
  readonly rolling: boolean;
}

/**
 * The clock glyph the tooltip uses, so a segment and a card mean the same.
 *
 * The glyph is a theme icon: `supportThemeIcons` on the tooltip's
 * MarkdownString makes VS Code rewrite it into a codicon before rendering.
 * The countdown itself is deliberately not translated, so both languages read
 * the same.
 */
export const RESET_ICON = '$(clock)';

/** The compact countdown the status bar and the hover card print. */
export function resetCountdown(resetAt: number | null, now: number): string {
  return resetAt === null ? '' : ` ${RESET_ICON} ${formatCompactDuration(resetAt - now)}`;
}

/**
 * The status bar's parts for a list of windows: `42%`, `周 88%`.
 *
 * A window the server did not report a share for is omitted rather than
 * printed as `0%`: an unknown share is not an exhausted one. A window
 * another window holds back is omitted too, because a segment answers "how
 * much can I use right now".
 */
export function quotaWindowParts(
  windows: readonly QuotaWindowView[],
  now: number,
  t: Translator,
): string[] {
  return windows.flatMap((window) => {
    const countdown = window.rolling ? resetCountdown(window.resetAt, now) : '';
    const label = window.shortLabel === undefined ? '' : `${window.shortLabel} `;
    if (window.unlimited) return [`${label}${t('tooltip.unlimited')}${countdown}`];
    // A count window has no share; the segment answers "how much can I use".
    if (window.quantity !== null) return [];
    const percent = share(window.remainingPercent);
    if (percent === null) return [];
    if (window.blocked) return [];
    return [`${label}${Math.round(percent)}%${countdown}`];
  });
}

const BAR_CELLS = 16;
const BAR_FILLED = '▰';
const BAR_EMPTY = '▱';

/**
 * The quota track is text because VS Code strips much of the styling in a
 * hover, and a bar that disappears is worse than a plain one. The empty part is
 * therefore a hollow cell rather than a solid block: the shape has to carry the
 * value, because colour alone leaves a nearly spent window looking like a full
 * bar. A non-zero quota always fills at least one cell, so "almost gone" never
 * reads as "nothing left".
 *
 * The two glyphs must also have the *same advance width* in the font that
 * renders the hover, or every row gets a different track length. The workbench
 * font is proportional, so this is not free: measured in Chromium, U+25A0 `■`
 * is 11.2 px wide against U+25A1 `□` at 7.9 px and U+25A2 `▢` at 13.0 px — no
 * hollow square matches the solid one, so a hollow cell always shifts the
 * track.
 *
 * U+25B0 `▰` and U+25B1 `▱` are the pair that does match: a parallelogram and
 * its hollow twin come from the same box in the same font, so they share an
 * advance width in every stack measured — system-ui, Segoe WPC, Segoe UI,
 * Consolas and the generic sans-serif — and their ink boxes differ by 1 px.
 * `█` and `░` keep their length in Segoe UI but drift 30.3 px in the system-ui
 * stack. This is also what the reference MiniMax Status extension draws.
 */
export function bar(percent: number, tone: QuotaTone): string {
  const width = Math.min(100, Math.max(0, percent));
  const filled = width > 0 ? Math.max(1, Math.round((width / 100) * BAR_CELLS)) : 0;
  const color =
    tone === 'critical'
      ? 'var(--vscode-charts-red)'
      : tone === 'warning'
        ? 'var(--vscode-charts-orange)'
        : 'var(--vscode-charts-green)';
  return (
    `<span style="color:${color};">${BAR_FILLED.repeat(filled)}</span>` +
    `<span style="color:var(--vscode-descriptionForeground);">${BAR_EMPTY.repeat(BAR_CELLS - filled)}</span>`
  );
}

export function quotaValue(value: string): string {
  return (
    '<span style="display:inline-block;vertical-align:middle;' +
    `min-width:42px;margin-left:10px;">${escapeHtml(value)}</span>`
  );
}

/**
 * The marker that says a window's number cannot be spent yet.
 *
 * A blocked window keeps its own percentage — that is real account data —
 * and gains a note that the empty weekly window is what holds it back. An
 * empty window is labelled instead: 0 % on its own does not say whether the
 * window is spent or merely blocked.
 */
export function quotaStateSuffix(
  blocked: boolean,
  remainingPercent: number,
  t: Translator,
): string {
  const marker = quotaStateText(blocked, remainingPercent, t);
  if (marker === '') return '';
  // `class="t-muted"` has no stylesheet and VS Code strips classes from a
  // hover, so the marker used to render in the same white as the number. A
  // zero-percent track has no filled cell to carry the severity either, so
  // the marker itself supplies the colour: red for exhausted, orange for a
  // window held back by the weekly quota.
  const color = blocked
    ? 'var(--vscode-charts-orange, #d18616)'
    : 'var(--vscode-charts-red, #f14c4c)';
  return `<span style="color:${color};"> ${escapeHtml(marker)}</span>`;
}

/** The hover card's reset cell: the compact countdown, or nothing. */
export function resetCell(resetAt: number | null | undefined, now: number): string {
  if (resetAt == null) return '<td colspan="2"></td>';
  return (
    '<td class="t-muted" colspan="2" align="left" ' +
    'style="white-space:nowrap;">' +
    `${RESET_ICON} ${escapeHtml(formatCompactDuration(resetAt - now))}</td>`
  );
}

/**
 * The hover card's row for one window.
 *
 * An empty string means "print no row": a window whose share is unknown is
 * omitted rather than drawn as a bare `0 %`.
 */
export function quotaWindowRow(
  window: QuotaWindowView,
  t: Translator,
  warningThresholdPercent: number,
  now: number,
  criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
): string {
  if (window.unlimited) {
    return (
      `<tr><td>${escapeHtml(window.label)}</td>` +
      `<td>${escapeHtml(t('tooltip.unlimited'))}</td>` +
      `${resetCell(window.resetAt, now)}</tr>`
    );
  }
  if (window.quantity !== null) {
    return (
      `<tr><td>${escapeHtml(window.label)}</td>` +
      `<td>${escapeHtml(window.quantity.label)}</td>` +
      `${resetCell(window.resetAt, now)}</tr>`
    );
  }
  const percent = share(window.remainingPercent);
  if (percent === null) return '';
  const remaining = Math.round(percent);
  return (
    `<tr><td>${escapeHtml(window.label)}</td>` +
    `<td>${bar(percent, quotaTone(percent, warningThresholdPercent, criticalThresholdPercent))}` +
    `${quotaValue(`${remaining}%`)}` +
    `${quotaStateSuffix(window.blocked, percent, t)}</td>` +
    `${resetCell(window.resetAt, now)}</tr>`
  );
}

export interface QuotaMeter {
  readonly key: string;
  readonly label: string;
  readonly percent: number | null;
  readonly valueLabel: string | null;
  readonly resetLabel: string | null;
  readonly tone: 'positive' | 'warning' | 'critical' | 'muted';
  /** An unlimited window has no percentage and renders without a track. */
  readonly unlimited?: boolean;
  /** No share, so no track: a count, or a share the provider did not send. */
  readonly trackless?: boolean;
  /** Optional section heading; consecutive meters with the same group share one. */
  readonly group?: string;
}

/**
 * The marker that says a meter's number cannot be spent yet. A blocked meter
 * keeps its own percentage — that is real account data — and gains a note that
 * the empty weekly window is what holds it back.
 */
export function meterStateLabel(
  blocked: boolean,
  remainingPercent: number,
  t: Translator,
): string {
  const marker = quotaStateText(blocked, remainingPercent, t);
  return marker === '' ? '' : ` ${marker}`;
}

/** The dashboard's refill label: the instant, spelled out, and the time left. */
export function resetLabel(
  resetAt: number,
  timeZone: string,
  now: number,
  t: Translator,
): string {
  return (
    `${t('tooltip.resetAt')} ${formatDateTime(resetAt, timeZone)}` +
    ` · ${t('dashboard.resetRemaining')} ${formatDuration(resetAt - now, t)}`
  );
}

/** The dashboard's meter for one window. */
export function quotaWindowMeter(
  window: QuotaWindowView,
  t: Translator,
  warningThresholdPercent: number,
  timeZone: string,
  now: number,
  criticalThresholdPercent: number = CRITICAL_THRESHOLD_PERCENT,
): QuotaMeter {
  const percent = window.unlimited ? null : share(window.remainingPercent);
  const tone: QuotaMeter['tone'] = window.unlimited
    ? 'positive'
    : percent === null
      ? 'muted'
      : window.blocked
        ? 'muted'
        : quotaTone(percent, warningThresholdPercent, criticalThresholdPercent);
  const valueLabel = window.unlimited
    ? t('tooltip.unlimited')
    : window.quantity !== null
      ? window.quantity.label
      : percent === null
        ? null
        : `${Math.round(percent)}%` + meterStateLabel(window.blocked, percent, t);
  return {
    key: window.key,
    label: window.label,
    percent,
    valueLabel,
    resetLabel:
      window.resetAt === null ? null : resetLabel(window.resetAt, timeZone, now, t),
    tone,
    unlimited: window.unlimited,
    // An unlimited window already renders without a track; a count or an
    // unknown share needs the flag of its own.
    ...(window.unlimited || (window.quantity === null && percent !== null)
      ? {}
      : { trackless: true }),
  };
}
