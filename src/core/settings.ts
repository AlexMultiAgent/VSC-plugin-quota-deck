import * as vscode from 'vscode';
import { AUTO_TIME_ZONE, resolveTimeZone } from './time';
import { LANGUAGE_PREFERENCES, type Language } from './languages';
import { isProviderId, type ProviderId } from './types';

export type { Language } from './languages';
export type StatusBarMode = 'all' | 'focused';

export interface Settings {
  readonly language: Language;
  readonly refreshIntervalSeconds: number;
  readonly pauseWhenUnfocused: boolean;
  readonly statusBarMode: StatusBarMode;
  readonly primaryProvider: ProviderId;
  readonly providerOrder: ProviderId[];
  readonly warningThresholdPercent: number;
  readonly criticalThresholdPercent: number;
  readonly balanceWarningAmount: number;
  readonly balanceCriticalAmount: number;
  readonly timeZone: string;
}

const DEFAULT_ORDER: ProviderId[] = [
  'minimax-cn',
  'minimax-global',
  'deepseek',
  'qwen',
  'qwen-global',
  'glm',
  'glm-global',
  'kimi',
  'kimi-global',
  'moonshot',
  'moonshot-global',
];
export const DEFAULT_WARNING_THRESHOLD_PERCENT = 10;
/**
 * Percentage at or below which a status-bar segment turns red. Mirrors
 * `CRITICAL_THRESHOLD_PERCENT` in `presentation/quotaTone.ts`; core must stay
 * free of presentation imports so the MCP bundle can reuse the tone function.
 */
export const DEFAULT_CRITICAL_THRESHOLD_PERCENT = 3;
/** Balance (displayed amount, yuan for CNY / dollars for USD) that turns a balance segment orange. */
export const DEFAULT_BALANCE_WARNING_AMOUNT = 10;
/** Balance at or below which a balance segment turns red. */
export const DEFAULT_BALANCE_CRITICAL_AMOUNT = 3;
const DEFAULT_REFRESH_INTERVAL_SECONDS = 30;
const MIN_REFRESH_INTERVAL_SECONDS = 15;
const MAX_REFRESH_INTERVAL_SECONDS = 3600;
const DEFAULT_TIME_ZONE = AUTO_TIME_ZONE;

function clamp(value: number, min: number, max: number, fallback: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : fallback));
}

function isLanguage(value: unknown): value is Language {
  return (
    typeof value === 'string' &&
    (LANGUAGE_PREFERENCES as readonly string[]).includes(value)
  );
}

function numberSetting(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/**
 * The interval moved from minutes to seconds in 0.4.7. The legacy key was
 * removed from the manifest in 0.4.8 and is deliberately not read back.
 */
export function readSettings(): Settings {
  const config = vscode.workspace.getConfiguration('quotaDeck');
  const languageValue = config.get<unknown>('language', 'auto');
  const refreshSeconds = numberSetting(
    config.get<unknown>('refreshIntervalSeconds', DEFAULT_REFRESH_INTERVAL_SECONDS),
    DEFAULT_REFRESH_INTERVAL_SECONDS,
  );
  const modeValue = config.get<unknown>('statusBar.mode', 'all');
  const primary = config.get<string>('statusBar.primaryProvider', 'minimax-cn');
  const order = config.get<unknown[]>('statusBar.providerOrder', DEFAULT_ORDER);
  const pauseWhenUnfocused = config.get<unknown>('pauseWhenUnfocused', true);
  const warningThresholdPercent = clamp(
    numberSetting(
      config.get<unknown>('statusBar.warningThresholdPercent'),
      DEFAULT_WARNING_THRESHOLD_PERCENT,
    ),
    4,
    99,
    DEFAULT_WARNING_THRESHOLD_PERCENT,
  );
  // The critical threshold sits at or below the warning one, so the orange
  // band can never invert; 0 keeps only a 0% window red.
  const rawCriticalThreshold = Math.max(
    0,
    numberSetting(
      config.get<unknown>('statusBar.criticalThresholdPercent'),
      DEFAULT_CRITICAL_THRESHOLD_PERCENT,
    ),
  );
  const criticalThresholdPercent = Math.min(rawCriticalThreshold, warningThresholdPercent);
  // Pay-as-you-go balances (DeepSeek, Moonshot) are amounts, not percentages,
  // so they share one pair of amount thresholds. Both are clamped at zero;
  // a critical threshold above the warning one is pulled down to it so the
  // orange band never inverts. Setting the warning to 0 switches only the
  // orange band off: clamping the critical threshold to 0 as well would
  // silence the red warning too.
  const balanceWarningAmount = Math.max(
    0,
    numberSetting(
      config.get<unknown>('statusBar.balanceWarningAmount'),
      DEFAULT_BALANCE_WARNING_AMOUNT,
    ),
  );
  const rawBalanceCriticalAmount = Math.max(
    0,
    numberSetting(
      config.get<unknown>('statusBar.balanceCriticalAmount'),
      DEFAULT_BALANCE_CRITICAL_AMOUNT,
    ),
  );
  const balanceCriticalAmount =
    balanceWarningAmount > 0
      ? Math.min(rawBalanceCriticalAmount, balanceWarningAmount)
      : rawBalanceCriticalAmount;
  const timeZone = resolveTimeZone(config.get<unknown>('timeZone', DEFAULT_TIME_ZONE));

  const validOrder = Array.isArray(order)
    ? order.filter((id): id is ProviderId => typeof id === 'string' && isProviderId(id))
    : [];
  const providerOrder = validOrder.length > 0 ? [...new Set(validOrder)] : [...DEFAULT_ORDER];

  return {
    language: isLanguage(languageValue) ? languageValue : 'auto',
    refreshIntervalSeconds: clamp(
      refreshSeconds,
      MIN_REFRESH_INTERVAL_SECONDS,
      MAX_REFRESH_INTERVAL_SECONDS,
      DEFAULT_REFRESH_INTERVAL_SECONDS,
    ),
    pauseWhenUnfocused: pauseWhenUnfocused !== false,
    statusBarMode: modeValue === 'focused' ? 'focused' : 'all',
    primaryProvider: isProviderId(primary) ? primary : 'minimax-cn',
    providerOrder,
    warningThresholdPercent,
    criticalThresholdPercent,
    balanceWarningAmount,
    balanceCriticalAmount,
    timeZone,
  };
}
