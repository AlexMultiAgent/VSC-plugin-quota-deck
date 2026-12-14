import { describe, expect, it } from 'vitest';
import { glmPricingState } from './period';

/**
 * 2026-12-14 is a Monday, so the week 12-14 … 12-20 covers every branch of
 * the rule: weekday peaks, both weekend days, and the window boundaries.
 * Each instant is written with an explicit +08:00 offset so the test states
 * the Beijing wall clock it means.
 */
const beijing = (iso: string): number => Date.parse(iso);

describe('glmPricingState', () => {
  it('is peak on a weekday inside 14:00–18:00 Beijing time', () => {
    expect(glmPricingState(beijing('2026-12-14T14:00:00+08:00'))).toBe('peak');
    expect(glmPricingState(beijing('2026-12-14T15:30:00+08:00'))).toBe('peak');
    expect(glmPricingState(beijing('2026-12-18T17:59:00+08:00'))).toBe('peak');
  });

  it('is off-peak outside the window on a weekday', () => {
    expect(glmPricingState(beijing('2026-12-14T13:59:00+08:00'))).toBe('offPeak');
    expect(glmPricingState(beijing('2026-12-14T18:00:00+08:00'))).toBe('offPeak');
    expect(glmPricingState(beijing('2026-12-15T09:00:00+08:00'))).toBe('offPeak');
    expect(glmPricingState(beijing('2026-12-15T23:30:00+08:00'))).toBe('offPeak');
  });

  it('is off-peak all day on Saturday and Sunday', () => {
    expect(glmPricingState(beijing('2026-12-12T15:00:00+08:00'))).toBe('offPeak');
    expect(glmPricingState(beijing('2026-12-13T15:00:00+08:00'))).toBe('offPeak');
  });

  it('reads the window in Beijing time, not in UTC', () => {
    // 2026-12-14T06:00Z is 14:00 in Beijing — the same UTC hour that is
    // still morning (or the previous evening) elsewhere must not decide.
    expect(glmPricingState(beijing('2026-12-14T05:59:00Z'))).toBe('offPeak');
    expect(glmPricingState(beijing('2026-12-14T06:00:00Z'))).toBe('peak');
  });
});
