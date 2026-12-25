export type QuotaTone = 'positive' | 'warning' | 'critical';

/** Default red line when `quotaDeck.statusBar.criticalThresholdPercent` is not set. */
export const CRITICAL_THRESHOLD_PERCENT = 3;

/**
 * Three stages only: green at or above the warning threshold, orange below it,
 * red at or under the configured critical threshold (3% by default). The
 * former hard-coded 50% yellow "caution" stage is gone — it was neither
 * configurable nor mentioned by the setting, so a 45% window read as a warning
 * the user could not tune away.
 *
 * `criticalThresholdPercent` is deliberately required: a caller that forgets it
 * would silently fall back to the old fixed 3% floor on one surface while the
 * setting moves the others.
 */
export function quotaTone(
  percent: number,
  warningThresholdPercent: number,
  criticalThresholdPercent: number,
): QuotaTone {
  if (percent <= criticalThresholdPercent) return 'critical';
  if (percent < warningThresholdPercent) return 'warning';
  return 'positive';
}
