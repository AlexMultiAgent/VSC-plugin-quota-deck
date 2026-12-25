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
    quantity: null,
    unlimited: false,
    blocked: false,
    resetAt: 1_800_000_000_000,
    rolling: true,
    ...overrides,
  };
}

/** A window the status bar prints without a name of its own. */
function unlabelledWindow(overrides: Partial<QuotaWindowView> = {}): QuotaWindowView {
  const { shortLabel: _dropped, ...rest } = window(overrides);
  return rest;
}

describe('quotaWindowParts', () => {
  it('labels the window and rounds the share', () => {
    expect(quotaWindowParts([window({ rolling: false })], 1_799_999_000_000, t)).toEqual([
      '5h 42%',
    ]);
  });

  it('prints a window without a short label as a bare share', () => {
    expect(quotaWindowParts([unlabelledWindow({ rolling: false })], 1_799_999_000_000, t)).toEqual([
      '42%',
    ]);
  });

  it('prints an unlimited window without a label as the bare word', () => {
    expect(
      quotaWindowParts([unlabelledWindow({ rolling: false, unlimited: true })], 1_799_999_000_000, t),
    ).toEqual(['无限']);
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

  it('moves the red track line with the critical threshold', () => {
    const redRow = quotaWindowRow(window({ remainingPercent: 8 }), t, 20, 0, 8);
    const orangeRow = quotaWindowRow(window({ remainingPercent: 8 }), t, 20, 0, 3);
    expect(redRow).toContain('color:var(--vscode-charts-red)');
    expect(orangeRow).toContain('color:var(--vscode-charts-orange)');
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

  it('moves the critical tone with the configured threshold', () => {
    const meterAt = (criticalThresholdPercent: number) =>
      quotaWindowMeter(
        window({ remainingPercent: 8 }),
        t,
        20,
        'Asia/Shanghai',
        0,
        criticalThresholdPercent,
      ).tone;
    expect(meterAt(3)).toBe('warning');
    expect(meterAt(8)).toBe('critical');
  });
});

describe('a count allowance', () => {
  const count = window({
    remainingPercent: null,
    quantity: { remaining: 120, total: 500, label: '120/500 次' },
  });

  it('is omitted from the status bar, which answers "how much can I use"', () => {
    expect(quotaWindowParts([count], 0, t)).toEqual([]);
  });

  it('prints its count on the hover card, with no track', () => {
    const row = quotaWindowRow(count, t, 20, 0);
    expect(row).toContain('120/500 次');
    expect(row).not.toContain('▰');
    expect(row).not.toContain('▱');
  });

  it('gives the dashboard a trackless meter', () => {
    const meter = quotaWindowMeter(count, t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBeNull();
    expect(meter.valueLabel).toBe('120/500 次');
    expect(meter.trackless).toBe(true);
  });
});

describe('an unknown share', () => {
  it('treats a missing field as unknown, not as zero', () => {
    const broken = { ...window(), remainingPercent: undefined } as unknown as QuotaWindowView;
    expect(quotaWindowParts([broken], 0, t)).toEqual([]);
    expect(quotaWindowRow(broken, t, 20, 0)).toBe('');
    expect(quotaWindowMeter(broken, t, 20, 'Asia/Shanghai', 0).valueLabel).toBeNull();
  });

  it('draws no track on the dashboard', () => {
    const meter = quotaWindowMeter(window({ remainingPercent: null }), t, 20, 'Asia/Shanghai', 0);
    expect(meter.trackless).toBe(true);
  });
});

describe('a share outside the scale', () => {
  it('prints the clamped value beside a clamped track', () => {
    expect(
      quotaWindowParts([window({ remainingPercent: 150, rolling: false })], 0, t),
    ).toEqual(['5h 100%']);
    expect(quotaWindowRow(window({ remainingPercent: 150 }), t, 20, 0)).toContain('100%');
    expect(
      quotaWindowMeter(window({ remainingPercent: 150 }), t, 20, 'Asia/Shanghai', 0).percent,
    ).toBe(100);
  });
});
