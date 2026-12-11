import { describe, expect, it } from 'vitest';
import { quotaWindowMeter, quotaWindowParts, quotaWindowRow } from './quotaWindow';
import type { QuotaWindowView } from './quotaWindow';
import { translatorFor } from '../localization';

const t = translatorFor('zh-CN');

function window(overrides: Partial<QuotaWindowView> = {}): QuotaWindowView {
  return {
    key: 'fiveHour',
    label: '5 小时',
    shortLabel: '5h',
    remainingPercent: 42,
    unlimited: false,
    blocked: false,
    resetAt: 1_800_000_000_000,
    rolling: true,
    ...overrides,
  };
}

describe('quotaWindowParts', () => {
  it('labels the window and rounds the share', () => {
    expect(quotaWindowParts([window({ rolling: false })], 1_799_999_000_000, t)).toEqual([
      '5h 42%',
    ]);
  });

  it('adds the countdown only to a rolling window', () => {
    expect(quotaWindowParts([window({ rolling: true })], 1_799_999_000_000, t)).toEqual([
      '5h 42% $(clock) 16m',
    ]);
    expect(quotaWindowParts([window({ rolling: false })], 1_799_999_000_000, t)).toEqual([
      '5h 42%',
    ]);
  });

  it('omits a window whose share is unknown', () => {
    expect(quotaWindowParts([window({ remainingPercent: null })], 0, t)).toEqual([]);
  });

  it('omits a window another window holds back', () => {
    expect(quotaWindowParts([window({ blocked: true })], 0, t)).toEqual([]);
  });

  it('writes "unlimited" instead of a share', () => {
    // A window without a refill instant has no countdown to print.
    expect(quotaWindowParts([window({ unlimited: true, resetAt: null })], 0, t)).toEqual([
      '5h 无限',
    ]);
  });

  it('keeps the countdown on an unlimited rolling window', () => {
    expect(quotaWindowParts([window({ unlimited: true })], 1_799_999_000_000, t)).toEqual([
      '5h 无限 $(clock) 16m',
    ]);
  });
});

describe('quotaWindowRow', () => {
  it('draws the track and the share', () => {
    const row = quotaWindowRow(window(), t, 20, 1_799_999_000_000);
    expect(row).toContain('42%');
    expect(row).toContain('▰');
  });

  it('marks an exhausted window', () => {
    const row = quotaWindowRow(window({ remainingPercent: 0 }), t, 20, 0);
    expect(row).toContain('已用尽');
  });

  it('omits a window whose share is unknown', () => {
    expect(quotaWindowRow(window({ remainingPercent: null }), t, 20, 0)).toBe('');
  });

  it('never claims another window blocks it', () => {
    const row = quotaWindowRow(window({ remainingPercent: 10 }), t, 20, 0);
    expect(row).not.toContain('受每周额度限制');
  });
});

describe('quotaWindowMeter', () => {
  it('carries the share and the refill instant', () => {
    const meter = quotaWindowMeter(window(), t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBe(42);
    expect(meter.valueLabel).toContain('42%');
    expect(meter.resetLabel).toContain('下次重置');
  });

  it('has no track for an unlimited window', () => {
    const meter = quotaWindowMeter(window({ unlimited: true }), t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBeNull();
    expect(meter.valueLabel).toBe('无限');
  });
});
