import { zonedParts } from '../../core/time';

/**
 * GLM Coding Plan consumption periods.
 *
 * The vendor's plan overview (docs.bigmodel.cn/cn/coding-plan/overview) fixes
 * the peak window at Monday–Friday 14:00–18:00 Beijing time (UTC+8): inside
 * it a model call draws on the plan's credits at the base coefficient, and
 * outside it the call is settled at half of the base. Saturday and Sunday are
 * entirely off-peak, and the rule names no public-holiday exception — so
 * unlike DeepSeek's pricing this needs no calendar, no coverage window and no
 * release gate: the rule cannot expire.
 *
 * The quota API reports no period field, so the period is computed from the
 * clock, the same way `providers/deepseek/pricing.ts` computes DeepSeek's.
 * The rule lives in the provider folder because it is a fact about the
 * vendor's billing, not a display decision.
 */
export type GlmPeriodState = 'peak' | 'offPeak';

const PEAK_ZONE = 'Asia/Shanghai';
const PEAK_START_MINUTE = 14 * 60;
const PEAK_END_MINUTE = 18 * 60;

export function glmPricingState(instant: number): GlmPeriodState {
  // The whole rule is stated in Beijing time, so both the weekday and the
  // minute-of-day are read in Asia/Shanghai — unlike DeepSeek's calendar,
  // which deliberately mixes the Shanghai date with the UTC weekday. The
  // weekday comes from the civil date, so it is the same in every zone.
  const { year, month, day, hour, minute } = zonedParts(instant, PEAK_ZONE);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const minuteOfDay = hour * 60 + minute;
  const isWeekday = weekday >= 1 && weekday <= 5;
  const inWindow = minuteOfDay >= PEAK_START_MINUTE && minuteOfDay < PEAK_END_MINUTE;
  return isWeekday && inWindow ? 'peak' : 'offPeak';
}
