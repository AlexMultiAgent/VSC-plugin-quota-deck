import { describe, expect, it } from 'vitest';
import { CRITICAL_THRESHOLD_PERCENT, quotaTone } from './quotaTone';

describe('quotaTone', () => {
  it('uses three remaining-quota stages driven by the configured thresholds', () => {
    expect(quotaTone(100, 20, 3)).toBe('positive');
    expect(quotaTone(50, 20, 3)).toBe('positive');
    expect(quotaTone(21, 20, 3)).toBe('positive');
    expect(quotaTone(20, 20, 3)).toBe('positive');
    expect(quotaTone(19, 20, 3)).toBe('warning');
    expect(quotaTone(4, 20, 3)).toBe('warning');
    expect(quotaTone(3, 20, 3)).toBe('critical');
    expect(quotaTone(0, 20, 3)).toBe('critical');
  });

  it('uses the 10% default boundary with the 3% critical floor', () => {
    expect(quotaTone(10, 10, CRITICAL_THRESHOLD_PERCENT)).toBe('positive');
    expect(quotaTone(9, 10, CRITICAL_THRESHOLD_PERCENT)).toBe('warning');
    expect(quotaTone(4, 10, CRITICAL_THRESHOLD_PERCENT)).toBe('warning');
    expect(quotaTone(3, 10, CRITICAL_THRESHOLD_PERCENT)).toBe('critical');
  });

  it('follows a raised threshold instead of a hard-coded 50% stage', () => {
    expect(quotaTone(60, 60, 3)).toBe('positive');
    expect(quotaTone(55, 60, 3)).toBe('warning');
    expect(quotaTone(49, 90, 3)).toBe('warning');
  });

  it('keeps the critical stage below the lowest threshold', () => {
    expect(quotaTone(3, 4, 3)).toBe('critical');
    expect(quotaTone(4, 4, 3)).toBe('positive');
  });

  it('moves the red line with the configured critical threshold', () => {
    expect(quotaTone(8, 20, 8)).toBe('critical');
    expect(quotaTone(9, 20, 8)).toBe('warning');
    expect(quotaTone(9, 20, 2)).toBe('warning');
    expect(quotaTone(2, 20, 2)).toBe('critical');
  });

  it('loses the orange band when the critical threshold reaches the warning one', () => {
    expect(quotaTone(10, 10, 10)).toBe('critical');
    expect(quotaTone(11, 10, 10)).toBe('positive');
  });

  it('keeps only a 0% window critical when the critical threshold is zero', () => {
    expect(quotaTone(1, 10, 0)).toBe('warning');
    expect(quotaTone(0, 10, 0)).toBe('critical');
  });
});
