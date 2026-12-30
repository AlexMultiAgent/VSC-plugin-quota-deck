import { beforeEach, describe, expect, it } from 'vitest';
import * as vscode from 'vscode';
import { __reset, state } from '../test/__mocks__/vscode';
import type { CapabilityState, ProviderId, ProviderSnapshot } from '../core/types';
import { translatorFor } from '../localization';
import { makeSnapshot } from '../test/helpers/snapshot';
import { miniMaxQuotaWindows } from './display';
import {
  formatBalance,
  renderStatusBarSegments,
  renderStatusBarText,
  StatusBarPresenter,
} from './statusBar';

const t = translatorFor('en-US');
const zh = translatorFor('zh-CN');

describe('formatBalance', () => {
  it('renders CNY with the yuan symbol', () => {
    expect(formatBalance({ currency: 'CNY', amount: 112.8 })).toBe('¥112.80');
  });

  it('renders USD with the dollar symbol', () => {
    expect(formatBalance({ currency: 'USD', amount: 12.3 })).toBe('$12.30');
  });

  it('renders every other currency with its ISO code', () => {
    expect(formatBalance({ currency: 'EUR', amount: 12.3 })).toBe('EUR 12.30');
  });

  it('renders a dash for an absent balance', () => {
    expect(formatBalance(undefined)).toBe('—');
  });
});

describe('renderStatusBarText', () => {
  beforeEach(() => __reset());

  it('shows compact provider segments without repeating the extension name', () => {
    const text = renderStatusBarText({}, ['minimax-cn', 'deepseek'], t);
    expect(text).not.toContain('QuotaDeck CN');
    expect(text).toContain('MM');
    expect(text).toContain('DS');
  });

  it('keeps the empty state compact while retaining the status icon', () => {
    const text = renderStatusBarText({}, ['minimax-cn'], t, 'all', 'minimax-cn', 20, {
      'minimax-cn': false,
    });
    expect(text).toBe('$(pulse) Not configured');
  });

  it('shows only the primary provider in focused mode', () => {
    const text = renderStatusBarText({}, ['minimax-cn', 'deepseek'], t, 'focused', 'deepseek');
    expect(text).toContain('DS');
    expect(text).not.toContain('MM');
  });

  it('hides a primary provider that providerOrder removed in focused mode', () => {
    const text = renderStatusBarText(
      {},
      ['minimax-cn', 'deepseek'],
      t,
      'focused',
      'qwen',
      20,
      { qwen: true },
    );
    expect(text).toBe('$(pulse) Not configured');
  });

  it('marks an unconfigured provider as not configured', () => {
    const text = renderStatusBarText({}, ['qwen'], t);
    expect(text).toContain('Not configured');
  });

  it('shows a short failure marker for a MiniMax network error', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': { kind: 'failed', error: { kind: 'network', message: 'error.network' } },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).not.toContain('Not configured');
    expect(text).toContain(t('statusBar.error.network'));
    // The sentence stays in the tooltip; the bar carries a marker.
    expect(text).not.toContain(t('error.network'));
  });

  it('shows a short failure marker for a MiniMax authentication error', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': { kind: 'failed', error: { kind: 'auth', message: 'error.auth' } },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).not.toContain('Not configured');
    expect(text).toContain('$(error)');
  });

  it('shows a short failure marker for a DeepSeek usage error', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': { kind: 'failed', error: { kind: 'timeout', message: 'error.timeout' } },
      }),
    };
    const text = renderStatusBarText(snapshots, ['deepseek'], t);
    expect(text).toContain(t('statusBar.error.timeout'));
  });

  it('shows a failed Token Plan beside a live Qwen balance', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { availableAmount: 10, currency: 'CNY' },
        },
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
    };

    const text = renderStatusBarText(snapshots, ['qwen'], t);

    expect(text).toContain('¥10.00');
    expect(text).toContain('$(error)');
    expect(text).toContain(t('statusBar.error.network'));
  });

  it('shows a failed Qwen balance beside a live Token Plan', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.1, resetAt: null }] },
        },
      }),
    };

    const segments = renderStatusBarSegments(snapshots, ['qwen'], t);

    expect(segments[0]!.text).toContain('90%');
    expect(segments[0]!.text).toContain('$(error)');
    expect(segments[0]!.text).toContain(t('statusBar.error.network'));
    expect(segments[0]!.tone).toBe('warning');
  });

  it('marks DeepSeek peak hours with a trailing flame and leaves off-peak unmarked', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: true, entries: [{ currency: 'CNY', total: 112.8, granted: 12.8, toppedUp: 100 }] },
        },
      }),
    };
    const render = (pricing: 'peak' | 'offPeak' | 'unavailable') =>
      renderStatusBarText(snapshots, ['deepseek'], zh, 'all', 'minimax-cn', 20, undefined, pricing);

    expect(render('offPeak')).toBe('$(pulse) DS $(dashboard) ¥112.80');
    expect(render('peak')).toBe('$(pulse) DS $(dashboard) ¥112.80 $(flame)');
    expect(render('unavailable')).toBe(
      `$(pulse) DS $(dashboard) ¥112.80 · ${zh('hours.unavailable')}`,
    );
  });

  it('colours the DeepSeek segment by the remaining balance, not the pricing period', () => {
    const toneFor = (total: number, pricing: 'peak' | 'offPeak' = 'peak') =>
      renderStatusBarSegments(
        {
          deepseek: makeSnapshot('deepseek', {
            'deepseek.balance': {
              kind: 'ok',
              fetchedAt: 'x',
              data: { entries: [{ currency: 'CNY', total }] },
            },
          }),
        },
        ['deepseek'],
        t,
        'all',
        'minimax-cn',
        20,
        undefined,
        pricing,
      )[0]!.tone;

    // Peak no longer repaints a healthy balance: the flame marks the period
    // and the font colour answers how much money is left. At or below 10 is
    // orange, at or below 3 is red.
    expect(toneFor(10.01, 'peak')).toBe('positive');
    expect(toneFor(10, 'peak')).toBe('warning');
    expect(toneFor(3.01, 'offPeak')).toBe('warning');
    expect(toneFor(3, 'offPeak')).toBe('critical');
    expect(toneFor(0, 'offPeak')).toBe('critical');
  });

  it('accepts custom DeepSeek balance thresholds', () => {
    const segmentAt = (total: number, warning: number, critical: number) =>
      renderStatusBarSegments(
        {
          deepseek: makeSnapshot('deepseek', {
            'deepseek.balance': {
              kind: 'ok',
              fetchedAt: 'x',
              data: { entries: [{ currency: 'CNY', total }] },
            },
          }),
        },
        ['deepseek'],
        t,
        'all',
        'minimax-cn',
        20,
        undefined,
        'offPeak',
        undefined,
        undefined,
        warning,
        critical,
      )[0]!;

    expect(segmentAt(8, 10, 3).tone).toBe('warning');
    expect(segmentAt(8, 10, 3).text).toContain('¥8.00');
    expect(segmentAt(3, 10, 3).tone).toBe('critical');
    expect(segmentAt(11, 10, 3).tone).toBe('positive');
  });

  it('accepts a custom critical percentage threshold', () => {
    const segmentAt = (remainingPercent: number, critical: number) =>
      renderStatusBarSegments(
        {
          'minimax-cn': makeSnapshot('minimax-cn', {
            'minimax.plan': {
              kind: 'ok',
              fetchedAt: 'x',
              data: {
                windows: [
                  { window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false },
                ],
                models: [],
              },
            },
          }),
        },
        ['minimax-cn'],
        t,
        'all',
        'minimax-cn',
        20,
        undefined,
        'offPeak',
        undefined,
        undefined,
        undefined,
        undefined,
        critical,
      )[0]!;

    expect(segmentAt(8, 3).tone).toBe('warning');
    expect(segmentAt(8, 8).tone).toBe('critical');
    expect(segmentAt(9, 8).tone).toBe('warning');
    expect(segmentAt(1, 0).tone).toBe('warning');
  });

  it('never paints an unconfigured or failed provider green', () => {
    // No snapshot at all means the provider was never configured; the tree
    // shows a grey "not configured" glyph beside this segment, so a green
    // segment would contradict it.
    const toneOf = (snapshots: Record<string, ProviderSnapshot | undefined>) =>
      renderStatusBarSegments(
        snapshots,
        ['minimax-cn', 'deepseek'],
        t,
        'all',
        'minimax-cn',
        20,
        undefined,
        'offPeak',
      ).map((segment) => segment.tone);

    expect(toneOf({})).toEqual(['warning', 'warning']);

    const failed = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
    };
    expect(toneOf(failed)).toEqual(['warning', 'warning']);
  });

  it('shows the Qwen account balance without turning a negative value into zero', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: -12.34,
            creditAmount: 5,
            availableCashAmount: -18.34,
            quotaLimit: 1000,
            currency: 'CNY',
          },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['qwen'], t);

    expect(text).toBe('$(pulse) QW $(dashboard) ¥-12.34');
  });

  it('shows a stale value with a stale marker', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
          reason: 'error.network',
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).toContain('42%');
    expect(text).toContain(t('statusBar.stale'));
  });

  it('does not show a stale value as fresh', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
          reason: 'error.network',
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).toContain(t('statusBar.stale'));
  });

  it('marks a stale Qwen segment with the short stale label', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { availableAmount: 0.38, currency: 'CNY' },
          reason: 'error.network',
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['qwen'], zh)).toBe(
      '$(pulse) QW $(dashboard) ¥0.38 过期',
    );
  });

  it('marks an expired Qianwen sign-in with a key glyph', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { availableAmount: 0.38, currency: 'CNY' },
          reason: 'error.qwen.loginExpired',
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['qwen'], zh)).toBe(
      '$(pulse) QW $(dashboard) ¥0.38 🔑过期',
    );
  });

  it('renders the remaining percentage', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).toContain('42%');
  });

  it('labels the five-hour and weekly windows side by side', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 92, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 37, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).toContain('92%');
    expect(text).toContain('Week 37%');
  });

  it('renders the MiniMax windows through the shared parts', () => {
    const snapshot = makeSnapshot('minimax-cn', {
      'minimax.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            { window: 'fiveHour', remainingPercent: 92, resetAt: null, unlimited: false },
            { window: 'weekly', remainingPercent: 37, resetAt: null, unlimited: false },
          ],
        },
      },
    });

    const segments = renderStatusBarSegments({ 'minimax-cn': snapshot }, ['minimax-cn'], zh);

    expect(segments[0]?.text).toContain('92%');
    expect(segments[0]?.text).toContain('周 37%');
    // The segment is built from the shared window view, not from a second copy.
    expect(miniMaxQuotaWindows(snapshot, zh).map((window) => window.shortLabel)).toEqual([
      undefined,
      '周',
    ]);
  });

  it('renders the live five-hour and weekly percentages in Chinese', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 81, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['minimax-cn'], zh)).toBe(
      '$(pulse) MM $(check) 100% · 周 81%',
    );
  });

  it('appends the reset countdown to the five-hour window only', () => {
    const now = Date.parse('2026-12-04T06:00:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              {
                window: 'fiveHour',
                remainingPercent: 100,
                resetAt: now + 4 * 60_000 + 30_000,
                unlimited: false,
              },
              {
                window: 'weekly',
                remainingPercent: 87,
                resetAt: now + ((2 * 24 + 9) * 60) * 60_000 + 30_000,
                unlimited: false,
              },
            ],
          },
        },
      }),
    };

    // The weekly window resets on a fixed calendar boundary, so its countdown
    // only widens the segment; the tooltip and the dashboard still show it.
    expect(
      renderStatusBarText(
        snapshots,
        ['minimax-cn'],
        zh,
        'all',
        'minimax-cn',
        20,
        undefined,
        undefined,
        now,
      ),
    ).toBe('$(pulse) MM $(check) 100% $(clock) 4m · 周 87%');
  });

  it('keeps the Qwen Token Plan segment free of a reset countdown', () => {
    const now = Date.parse('2026-12-04T06:00:00.000Z');
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              {
                cycle: 'monthly',
                usedRatio: 0.62,
                resetAt: now + 3 * 3_600_000 + 30_000,
              },
            ],
          },
        },
      }),
    };

    expect(
      renderStatusBarText(
        snapshots,
        ['qwen'],
        t,
        'all',
        'minimax-cn',
        20,
        undefined,
        undefined,
        now,
      ),
    ).toBe('$(pulse) QW $(check) Plan 38%');
  });

  it('marks the segment when the weekly window is exhausted despite a full five-hour window', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };

    // The weekly window is what blocks the five-hour balance, so the segment
    // shows the weekly number alone: a blocked window is not spendable.
    expect(renderStatusBarText(snapshots, ['minimax-cn'], zh)).toBe(
      '$(pulse) MM $(error) 周 0%',
    );
  });

  it('skips a window whose percentage is unknown instead of substituting zero', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: null, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['minimax-cn'], t);
    expect(text).toContain('42%');
    expect(text).not.toContain('Week');
    expect(text).not.toContain('0%');
  });

  it('uses the three-stage quota tones', () => {
    const windowAt = (remainingPercent: number) => ({
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false }] },
        },
      }),
    });

    expect(renderStatusBarText(windowAt(50), ['minimax-cn'], t, 'all', 'minimax-cn', 20))
      .toContain('MM $(check) 50%');
    expect(renderStatusBarText(windowAt(49), ['minimax-cn'], t, 'all', 'minimax-cn', 20))
      .toContain('MM $(check) 49%');
    expect(renderStatusBarText(windowAt(19), ['minimax-cn'], t, 'all', 'minimax-cn', 20))
      .toContain('MM $(warning) 19%');
    expect(renderStatusBarText(windowAt(3), ['minimax-cn'], t, 'all', 'minimax-cn', 20))
      .toContain('MM $(error) 3%');
  });

  it('falls back to the tightened default threshold when none is passed', () => {
    // 10% is green under the 10% default; the old 20% default painted it orange.
    const windowAt = (remainingPercent: number) => ({
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false }] },
        },
      }),
    });
    expect(renderStatusBarText(windowAt(10), ['minimax-cn'], t)).toContain('MM $(check) 10%');
    expect(renderStatusBarText(windowAt(9), ['minimax-cn'], t)).toContain('MM $(warning) 9%');
  });

  it('falls back to the tightened default segment tone when no threshold is passed', () => {
    const segments = (remainingPercent: number) =>
      renderStatusBarSegments(
        {
          'minimax-cn': makeSnapshot('minimax-cn', {
            'minimax.plan': {
              kind: 'ok' as const,
              fetchedAt: 'x',
              data: { windows: [{ window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false }] },
            },
          }),
        },
        ['minimax-cn'],
        t,
      );
    expect(segments(10)[0]!.tone).toBe('positive');
    expect(segments(9)[0]!.tone).toBe('warning');
  });

  it('hides providers that are not configured', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
        },
      }),
    };
    const configured = {
      'minimax-cn': true,
      deepseek: false,
      qwen: false,
    };
    const text = renderStatusBarText(
      snapshots,
      ['minimax-cn', 'deepseek', 'qwen'],
      t,
      'all',
      'minimax-cn',
      20,
      configured,
    );
    expect(text).toContain('MM');
    expect(text).not.toContain('DS');
    expect(text).not.toContain('QW');
  });

  it('shows an unlimited MiniMax window instead of a missing percentage', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'weekly', remainingPercent: null, resetAt: null, unlimited: true },
            ],
            models: [],
          },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['minimax-cn'], t)).toBe(
      '$(pulse) MM $(check) Week Unlimited',
    );
  });

  it('labels an unlimited five-hour window beside a counted weekly one', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: null, resetAt: null, unlimited: true },
              { window: 'weekly', remainingPercent: 81, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['minimax-cn'], zh)).toBe(
      '$(pulse) MM $(check) 无限 · 周 81%',
    );
  });

  it('shows a configured MiniMax Global account when MiniMax CN is the primary', () => {
    const snapshots = {
      'minimax-global': makeSnapshot('minimax-global', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
        },
      }),
    };
    const text = renderStatusBarText(
      snapshots,
      ['minimax-cn', 'minimax-global', 'deepseek', 'qwen'],
      t,
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': false, 'minimax-global': true, deepseek: false, qwen: false },
    );
    expect(text).toContain('MG');
    expect(text).toContain('42%');
    expect(text).not.toContain('未配置');
  });

  it('collapses the two MiniMax regions so all three families remain visible', () => {
    const text = renderStatusBarText({}, ['minimax-cn', 'minimax-global', 'deepseek', 'qwen'], t);
    expect(text).not.toMatch(/\+\d/);
    expect(text).toContain('MM');
    expect(text).toContain('DS');
    expect(text).toContain('QW');
    expect(text).not.toContain('MG');
  });

  it('moves the primary provider to the front in all mode', () => {
    const text = renderStatusBarText(
      {},
      ['minimax-cn', 'minimax-global', 'deepseek', 'qwen'],
      t,
      'all',
      'deepseek',
      20,
      { 'minimax-cn': true, 'minimax-global': false, deepseek: true, qwen: true },
    );
    expect(text.indexOf('DS')).toBeLessThan(text.indexOf('MM'));
    expect(text.indexOf('MM')).toBeLessThan(text.indexOf('QW'));
  });

  it('leads with the MiniMax region the primary provider selects', () => {
    const text = renderStatusBarText(
      {},
      ['deepseek', 'minimax-cn', 'minimax-global'],
      t,
      'all',
      'minimax-global',
      20,
      { 'minimax-cn': true, 'minimax-global': true, deepseek: true },
    );
    expect(text.indexOf('MG')).toBeLessThan(text.indexOf('DS'));
    expect(text).not.toContain('MM');
  });

  it('does not reintroduce a MiniMax region the order removed', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };
    const text = renderStatusBarText(
      snapshots,
      ['deepseek', 'qwen', 'minimax-global'],
      t,
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, 'minimax-global': false, deepseek: true, qwen: true },
    );
    expect(text).not.toContain('MM');
    expect(text).not.toContain('MG');
    expect(text).toContain('DS');
    expect(text).toContain('QW');
  });

  it('uses the listed MiniMax region when the primary region is not in the order', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
      'minimax-global': makeSnapshot('minimax-global', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };
    const text = renderStatusBarText(
      snapshots,
      ['deepseek', 'qwen', 'minimax-global'],
      t,
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, 'minimax-global': true, deepseek: true, qwen: true },
    );
    expect(text).toContain('MG');
    expect(text).toContain('42%');
    expect(text).not.toContain('MM');
  });

  it('carries a status icon on every segment', () => {
    const text = renderStatusBarText({}, ['minimax-cn', 'deepseek', 'qwen'], t);
    expect(text).toContain('$(circle-slash)');
  });

  it('starts with the pulse codicon', () => {
    expect(renderStatusBarText({}, ['qwen'], t).startsWith('$(pulse)')).toBe(true);
  });
});

describe('StatusBarPresenter', () => {
  beforeEach(() => __reset());

  it('creates exactly one status bar item', () => {
    const presenter = new StatusBarPresenter(t);
    expect(state.statusBarItems).toHaveLength(1);
    presenter.dispose();
  });

  it('opens the dashboard when the item is clicked', () => {
    const presenter = new StatusBarPresenter(t);
    expect(state.statusBarItems[0]!.command).toBe('quotaDeck.openDashboard');
    presenter.dispose();
  });

  it('carries the rich tooltip on the item', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update({}, ['minimax-cn'], 'all', 'minimax-cn');
    const markdown = new vscode.MarkdownString('<div>hello</div>');
    presenter.setTooltips(new Map<ProviderId, vscode.MarkdownString>([['minimax-cn', markdown]]));
    const tooltip = state.statusBarItems[0]!.tooltip as { value: string };
    expect(tooltip.value).toContain('hello');
    presenter.dispose();
  });

  it('keeps the actionable no-data tooltip after setTooltips runs', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update({}, ['minimax-cn'], 'all', 'minimax-cn', 10, { 'minimax-cn': false });
    presenter.setTooltips(new Map());
    expect(state.statusBarItems[0]!.tooltip).toBe(t('statusBar.noDataTooltip'));
    presenter.dispose();
  });

  it('switches the click command', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.setCommand('quotaDeck.configureMiniMax');
    expect(state.statusBarItems[0]!.command).toBe('quotaDeck.configureMiniMax');
    presenter.dispose();
  });

  it('uses transparent backgrounds and colored text below the configured threshold', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 19, resetAt: null, unlimited: false }] },
          },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.orange');
    presenter.dispose();
  });

  it('does not colour a failed quota segment green', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': { kind: 'failed', error: { kind: 'network', message: 'error.network' } },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.orange');
    presenter.dispose();
  });

  it('colors the item by the tightest window now that both are displayed', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 92, resetAt: null, unlimited: false },
                { window: 'weekly', remainingPercent: 19, resetAt: null, unlimited: false },
              ],
            },
          },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.orange');
    presenter.dispose();
  });

  it('keeps green text above the threshold now that the yellow stage is gone', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 49, resetAt: null, unlimited: false }] },
          },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.green');
    presenter.dispose();
  });

  it('colors a critical segment red in the text without a background', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 3, resetAt: null, unlimited: false }] },
          },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.red');
    presenter.dispose();
  });

  it('paints a 10% window green when update omits the threshold', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 10, resetAt: null, unlimited: false }] },
          },
        }),
      },
      ['minimax-cn'],
      'all',
      'minimax-cn',
    );
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.green');
    presenter.dispose();
  });

  it('does not colour the bar from a MiniMax region the order removed', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
                { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
              ],
            },
          },
        }),
      },
      ['deepseek', 'qwen', 'minimax-global'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, 'minimax-global': false, deepseek: true, qwen: true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    presenter.dispose();
  });

  it('does not warn for providers hidden by focused mode', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 19, resetAt: null, unlimited: false }] },
          },
        }),
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { entries: [{ currency: 'CNY', total: 10 }] },
          },
        }),
      },
      ['minimax-cn', 'deepseek'],
      'focused',
      'deepseek',
      20,
      { 'minimax-cn': true, deepseek: true },
    );
    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    presenter.dispose();
  });

  it('paints only the provider whose own quota is critical', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
                { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
              ],
            },
          },
        }),
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { entries: [{ currency: 'CNY', total: 49.26 }] },
          },
        }),
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              availableAmount: 0,
              creditAmount: 0,
              availableCashAmount: 0,
              quotaLimit: null,
              currency: 'CNY',
            },
          },
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ cycle: 'monthly', usedRatio: 0.65, resetAt: null }] },
          },
        }),
      },
      ['minimax-cn', 'deepseek', 'qwen'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, deepseek: true, qwen: true },
      'offPeak',
    );

    const minimax = state.statusBarItems[0]!;
    const deepseek = state.statusBarItems[1]!;
    const qwen = state.statusBarItems[2]!;
    expect(minimax.text).toContain('MM');
    expect(minimax.backgroundColor).toBeUndefined();
    expect((minimax.color as { id: string }).id).toBe('charts.red');
    expect(deepseek.text).toContain('DS');
    expect(deepseek.backgroundColor).toBeUndefined();
    expect((deepseek.color as { id: string }).id).toBe('charts.green');
    expect(qwen.text).toContain('QW');
    expect(qwen.backgroundColor).toBeUndefined();
    expect((qwen.color as { id: string }).id).toBe('charts.green');
    presenter.dispose();
  });

  it('paints only the provider whose quota is below the warning threshold', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 19, resetAt: null, unlimited: false }] },
          },
        }),
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { entries: [{ currency: 'CNY', total: 49.26 }] },
          },
        }),
      },
      ['minimax-cn', 'deepseek'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, deepseek: true },
      'offPeak',
    );

    expect(state.statusBarItems[0]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[0]!.color as { id: string }).id).toBe('charts.orange');
    expect(state.statusBarItems[1]!.backgroundColor).toBeUndefined();
    expect((state.statusBarItems[1]!.color as { id: string }).id).toBe('charts.green');
    presenter.dispose();
  });

  it('colors the DeepSeek segment by the balance thresholds even at peak', () => {
    const presenter = new StatusBarPresenter(t);
    const itemAt = (total: number, pricing: 'peak' | 'offPeak' = 'peak') => {
      presenter.update(
        {
          deepseek: makeSnapshot('deepseek', {
            'deepseek.balance': {
              kind: 'ok',
              fetchedAt: 'x',
              data: { entries: [{ currency: 'CNY', total }] },
            },
          }),
        },
        ['deepseek'],
        'all',
        'minimax-cn',
        20,
        { deepseek: true },
        pricing,
      );
      return state.statusBarItems[0]!;
    };

    const healthy = itemAt(49.26, 'peak');
    expect(healthy.text).toContain('DS');
    expect(healthy.text).toContain('$(flame)');
    expect(healthy.backgroundColor).toBeUndefined();
    expect((healthy.color as { id: string }).id).toBe('charts.green');

    const warning = itemAt(4.5, 'offPeak');
    expect(warning.text).not.toContain('$(flame)');
    expect(warning.backgroundColor).toBeUndefined();
    expect((warning.color as { id: string }).id).toBe('charts.orange');

    const critical = itemAt(1.5, 'peak');
    expect(critical.backgroundColor).toBeUndefined();
    expect((critical.color as { id: string }).id).toBe('charts.red');
    presenter.dispose();
  });

  it('puts the pulse on the first segment only and keeps the item order', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {},
      ['minimax-cn', 'deepseek', 'qwen'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, deepseek: true, qwen: true },
    );

    expect(state.statusBarItems[0]!.text.startsWith('$(pulse) MM')).toBe(true);
    expect(state.statusBarItems[1]!.text.startsWith('$(pulse)')).toBe(false);
    expect(state.statusBarItems[1]!.text).toContain('DS');
    expect(state.statusBarItems[2]!.text).toContain('QW');
    presenter.dispose();
  });

  it('carries the provider tooltip and command on every segment', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {},
      ['minimax-cn', 'deepseek', 'qwen'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, deepseek: true, qwen: true },
    );
    presenter.setTooltips(
      new Map<ProviderId, vscode.MarkdownString>([
        ['minimax-cn', new vscode.MarkdownString('<div>mm card</div>')],
        ['deepseek', new vscode.MarkdownString('<div>ds card</div>')],
        ['qwen', new vscode.MarkdownString('<div>qw card</div>')],
      ]),
    );
    presenter.setCommand('quotaDeck.configureMiniMax');

    const tooltips = state.statusBarItems.map(
      (item) => (item.tooltip as { value: string }).value,
    );
    expect(tooltips[0]).toContain('mm card');
    expect(tooltips[1]).toContain('ds card');
    expect(tooltips[2]).toContain('qw card');
    for (const item of state.statusBarItems) {
      expect(item.command).toBe('quotaDeck.configureMiniMax');
    }
    presenter.dispose();
  });

  it('hides its extra segments when fewer providers are visible', () => {
    const presenter = new StatusBarPresenter(t);
    presenter.update(
      {},
      ['minimax-cn', 'deepseek', 'qwen'],
      'all',
      'minimax-cn',
      20,
      { 'minimax-cn': true, deepseek: true, qwen: true },
    );
    presenter.update(
      {},
      ['minimax-cn', 'deepseek', 'qwen'],
      'focused',
      'deepseek',
      20,
      { 'minimax-cn': true, deepseek: true, qwen: true },
    );

    expect(state.statusBarItems[0]!.visible).toBe(true);
    expect(state.statusBarItems[1]!.visible).toBe(false);
    expect(state.statusBarItems[2]!.visible).toBe(false);
    presenter.dispose();
  });
});

  it('adds the tightest Qwen Token Plan window to the balance segment', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: -12.34,
            creditAmount: 5,
            availableCashAmount: -18.34,
            quotaLimit: 1000,
            currency: 'CNY',
          },
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { cycle: 'monthly', usedRatio: 0.62, resetAt: null },
              { cycle: 'weekly', usedRatio: 0.9, resetAt: null },
            ],
          },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['qwen'], t)).toBe(
      '$(pulse) QW $(warning) ¥-12.34 · Plan 10%',
    );
  });

  it('keeps the Qwen balance and reports a failed Token Plan', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: -12.34,
            creditAmount: 5,
            availableCashAmount: -18.34,
            quotaLimit: 1000,
            currency: 'CNY',
          },
        },
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'auth', message: 'error.qwen.loginExpired' },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['qwen'], t)).toBe(
      `$(pulse) QW $(error) ¥-12.34 · ${t('statusBar.error.loginExpired')}`,
    );
  });

  it('shows the live Qwen window and reports the failed balance', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'failed',
          error: { kind: 'auth', message: 'error.auth' },
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.62, resetAt: null }] },
        },
      }),
    };

    expect(renderStatusBarText(snapshots, ['qwen'], t)).toBe(
      `$(pulse) QW $(error) Plan 38% · ${t('statusBar.error.auth')}`,
    );
  });

it('shows a failed Qwen subscription beside a live balance and Token Plan', () => {
  const snapshots = {
    qwen: makeSnapshot('qwen', {
      'qwen.accountBalance': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { availableAmount: 10, currency: 'CNY' },
      },
      'qwen.tokenPlan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { windows: [{ cycle: 'monthly', usedRatio: 0.1, resetAt: null }] },
      },
      'qwen.tokenPlanSubscription': {
        kind: 'failed',
        error: { kind: 'network', message: 'error.network' },
      },
    }),
  };

  const [segment] = renderStatusBarSegments(snapshots, ['qwen'], t);

  expect(segment?.text).toContain('90%');
  expect(segment?.text).toContain('$(error)');
  expect(segment?.text).toContain(t('statusBar.error.network'));
  expect(segment?.tone).toBe('warning');
});

it('downgrades a Qwen segment whose subscription is stale', () => {
  const snapshots = {
    qwen: makeSnapshot('qwen', {
      'qwen.accountBalance': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { availableAmount: 10, currency: 'CNY' },
      },
      'qwen.tokenPlan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { windows: [{ cycle: 'monthly', usedRatio: 0.1, resetAt: null }] },
      },
      'qwen.tokenPlanSubscription': {
        kind: 'stale',
        fetchedAt: 'x',
        data: {
          status: 'active',
          specCode: null,
          startedAt: null,
          expiresAt: null,
          remainingDays: null,
          autoRenew: null,
        },
        reason: 'error.qwen.loginExpired',
      },
    }),
  };

  const [segment] = renderStatusBarSegments(snapshots, ['qwen'], t);

  expect(segment?.tone).toBe('warning');
  expect(segment?.text).toContain(t('statusBar.staleLoginExpired'));
  expect(segment?.text).not.toContain('$(check)');
});

it('shows a failed MiniMax account balance beside a live Token Plan', () => {
  const snapshots = {
    'minimax-cn': makeSnapshot('minimax-cn', {
      'minimax.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            { window: 'fiveHour', remainingPercent: 90, resetAt: null, unlimited: false },
          ],
        },
      },
      'minimax.accountBalance': {
        kind: 'failed',
        error: { kind: 'network', message: 'error.network' },
      },
    }),
  };

  const [segment] = renderStatusBarSegments(snapshots, ['minimax-cn'], t);

  expect(segment?.text).toContain('90%');
  expect(segment?.text).toContain('$(error)');
  expect(segment?.text).toContain(t('statusBar.error.network'));
  expect(segment?.tone).toBe('warning');
});

it('shows a failed MiniMax subscription beside a live Token Plan', () => {
  const snapshots = {
    'minimax-cn': makeSnapshot('minimax-cn', {
      'minimax.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            { window: 'fiveHour', remainingPercent: 90, resetAt: null, unlimited: false },
          ],
        },
      },
      'minimax.subscription': {
        kind: 'failed',
        error: { kind: 'timeout', message: 'error.timeout' },
      },
    }),
  };

  const [segment] = renderStatusBarSegments(snapshots, ['minimax-cn'], t);

  expect(segment?.text).toContain('90%');
  expect(segment?.text).toContain('$(error)');
  expect(segment?.text).toContain(t('statusBar.error.timeout'));
  expect(segment?.tone).toBe('warning');
});

it('downgrades a MiniMax segment whose subscription is stale', () => {
  const snapshots = {
    'minimax-cn': makeSnapshot('minimax-cn', {
      'minimax.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            { window: 'fiveHour', remainingPercent: 90, resetAt: null, unlimited: false },
          ],
        },
      },
      'minimax.subscription': {
        kind: 'stale',
        fetchedAt: 'x',
        data: { expiresAt: null, planName: null },
        reason: 'error.network',
      },
    }),
  };

  const [segment] = renderStatusBarSegments(snapshots, ['minimax-cn'], t);

  expect(segment?.tone).toBe('warning');
  expect(segment?.text).toContain(t('statusBar.stale'));
  expect(segment?.text).not.toContain('$(check)');
});
describe('glm pricing period', () => {
  const FIXED_NOW = Date.parse('2026-12-14T06:00:00.000Z');
  const glmPlan = (fiveHour: number, weekly: number): CapabilityState => ({
    kind: 'ok',
    fetchedAt: '2026-12-14T06:00:00.000Z',
    data: {
      level: 'pro',
      windows: [
        {
          window: 'fiveHour',
          remainingPercent: fiveHour,
          remainingPercentSource: 'field',
          resetAt: null,
          total: null,
          used: null,
          remaining: null,
        },
        {
          window: 'weekly',
          remainingPercent: weekly,
          remainingPercentSource: 'field',
          resetAt: null,
          total: null,
          used: null,
          remaining: null,
        },
      ],
    },
  });
  const glmSnapshot = (fiveHour: number, weekly: number): ProviderSnapshot =>
    makeSnapshot('glm', { 'glm.plan': glmPlan(fiveHour, weekly) });
  const segmentsFor = (
    fiveHour: number,
    weekly: number,
    glmPeriod: 'peak' | 'offPeak',
  ) =>
    renderStatusBarSegments(
      { glm: glmSnapshot(fiveHour, weekly) },
      ['glm'],
      t,
      'all',
      'minimax-cn',
      20,
      { glm: true },
      // DeepSeek's period is irrelevant here; it is pinned off-peak so any
      // change below comes from GLM's own period.
      'offPeak',
      FIXED_NOW,
      glmPeriod,
    );

  it('keeps the healthy tone at peak and appends a flame instead of recolouring', () => {
    const segments = segmentsFor(100, 100, 'peak');
    expect(segments[0]?.tone).toBe('positive');
    expect(segments[0]?.text).toBe('GLM $(check) 100% · Week 100% $(flame)');
    expect(segments[0]?.text).not.toContain(t('hours.peak'));
  });

  it('adds no marker or period label off-peak', () => {
    const segments = segmentsFor(100, 100, 'offPeak');
    expect(segments[0]?.tone).toBe('positive');
    expect(segments[0]?.text).toBe('GLM $(check) 100% · Week 100%');
    expect(segments[0]?.text).not.toContain('$(flame)');
    expect(segments[0]?.text).not.toContain(t('hours.peak'));
    expect(segments[0]?.text).not.toContain(t('hours.offPeak'));
  });

  it('keeps a critical window critical at peak and still marks the period', () => {
    const segments = segmentsFor(3, 100, 'peak');
    expect(segments[0]?.tone).toBe('critical');
    expect(segments[0]?.text).toBe('GLM $(error) 3% · Week 100% $(flame)');
  });

  it('keeps a warning window warning at peak and still marks the period', () => {
    const segments = segmentsFor(15, 100, 'peak');
    expect(segments[0]?.tone).toBe('warning');
    expect(segments[0]?.text).toBe('GLM $(warning) 15% · Week 100% $(flame)');
  });
});

it('paints an unlimited-only MiniMax snapshot green to match its text', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'weekly', remainingPercent: null, resetAt: null, unlimited: true },
            ],
            models: [],
          },
        },
      }),
    };
    const [segment] = renderStatusBarSegments(snapshots, ['minimax-cn'], t);
    expect(segment?.text).toContain('Unlimited');
    expect(segment?.tone).toBe('positive');
  });

  it('does not paint a stale MiniMax value green', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false }] },
          reason: 'error.network',
        },
      }),
    };
    const [segment] = renderStatusBarSegments(snapshots, ['minimax-cn'], t);
    expect(segment?.tone).toBe('warning');
  });

  it('does not paint a stale DeepSeek balance green off-peak', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { entries: [{ currency: 'CNY', total: 8.05 }] },
          reason: 'error.network',
        },
      }),
    };
    const [segment] = renderStatusBarSegments(
      snapshots,
      ['deepseek'],
      t,
      'all',
      'minimax-cn',
      20,
      undefined,
      'offPeak',
    );
    expect(segment?.tone).toBe('warning');
  });

  it('does not paint a stale Qwen window green', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0, resetAt: null }] },
          reason: 'error.network',
        },
      }),
    };
    const [segment] = renderStatusBarSegments(snapshots, ['qwen'], t);
    expect(segment?.tone).toBe('warning');
  });

  it('does not paint a stale GLM plan green', () => {
    const snapshots = {
      glm: makeSnapshot('glm', {
        'glm.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: {
            level: 'pro',
            windows: [
              {
                window: 'fiveHour',
                remainingPercent: 100,
                remainingPercentSource: 'field',
                resetAt: null,
                total: null,
                used: null,
                remaining: null,
              },
            ],
          },
          reason: 'error.network',
        },
      }),
    };
    const [segment] = renderStatusBarSegments(
      snapshots,
      ['glm'],
      t,
      'all',
      'minimax-cn',
      20,
      { glm: true },
      'offPeak',
      Date.parse('2026-12-14T06:00:00.000Z'),
      'offPeak',
    );
    expect(segment?.tone).toBe('warning');
    expect(segment?.text).toContain(t('statusBar.stale'));
  });

describe('status bar consistency fixes', () => {
  beforeEach(() => __reset());

  it('says "No data" rather than "Not configured" when a provider answered with no windows', () => {
    const snapshots = {
      glm: makeSnapshot('glm', {
        'glm.plan': { kind: 'ok', fetchedAt: 'x', data: { level: null, windows: [] } },
      }),
    };
    const text = renderStatusBarText(snapshots, ['glm'], t);
    expect(text).toContain(t('state.noData'));
    expect(text).not.toContain(t('state.unconfigured'));
  });

  it('downgrades the Qwen icon as well as the text colour when the plan is stale', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.2, resetAt: null }] },
          reason: 'error.network',
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['qwen'], t);
    expect(text).toContain('$(warning)');
    expect(text).not.toContain('$(check)');
  });

  it('names an expired sign-in when another stale capability comes first', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { availableAmount: 10, currency: 'CNY' },
          reason: 'error.network',
        },
        'qwen.tokenPlan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.2, resetAt: null }] },
          reason: 'error.qwen.loginExpired',
        },
      }),
    };
    expect(renderStatusBarText(snapshots, ['qwen'], t)).toContain(t('statusBar.staleLoginExpired'));
  });
});

describe('QwenCloud status bar segment', () => {
  it('prints the tightest plan window under the QC label without a balance slot', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { cycle: 'fiveHour', usedRatio: 0.12, resetAt: null },
              { cycle: 'weekly', usedRatio: 0.5, resetAt: null },
              { cycle: 'monthly', usedRatio: 0.3, resetAt: null },
            ],
          },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['qwen-global'], t, 'all', 'minimax-cn', 20);
    expect(text).toContain('QC');
    expect(text).toContain(`${t('statusBar.qwen.plan')} 50%`);
    expect(text).not.toContain('¥');
    expect(text).not.toContain('QW');
  });

  it('marks a CLI login failure with the expired sign-in marker', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'auth', message: 'error.qwenCloud.loginRequired' },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['qwen-global'], t);
    expect(text).toContain('QC');
    expect(text).toContain('$(error)');
    expect(text).toContain(t('statusBar.error.loginExpired'));
  });

  it('maps a generic bailian-cli failure to the short error marker', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'unknown', message: 'error.qwenCloud.cliFailed' },
        },
      }),
    };
    const text = renderStatusBarText(snapshots, ['qwen-global'], t);
    expect(text).toContain(t('statusBar.error.unknown'));
  });
});

describe('Kimi status bar segment', () => {
  const FIXED_NOW = Date.parse('2026-12-30T04:00:00.000Z');
  type KimiWindowSeed = {
    window: 'fiveHour' | 'weekly' | 'monthlyTotal' | 'monthlyCode';
    remainingPercent: number;
    resetAt: number | null;
  };
  const kimiSnapshot = (windows: KimiWindowSeed[], stale = false): ProviderSnapshot =>
    makeSnapshot('kimi', {
      'kimi.usage': stale
        ? {
            kind: 'stale',
            fetchedAt: '2026-12-30T04:00:00.000Z',
            data: { windows, booster: null },
            reason: 'error.network',
          }
        : {
            kind: 'ok',
            fetchedAt: '2026-12-30T04:00:00.000Z',
            data: { windows, booster: null },
          },
    });
  const segmentFor = (snapshot: ProviderSnapshot) =>
    renderStatusBarSegments(
      { kimi: snapshot },
      ['kimi'],
      t,
      'all',
      'minimax-cn',
      10,
      { kimi: true },
      'offPeak',
      FIXED_NOW,
      'offPeak',
    )[0];

  it('leads with the five-hour share and prints the weekly window behind it', () => {
    const segment = segmentFor(
      kimiSnapshot([
        { window: 'fiveHour', remainingPercent: 84, resetAt: FIXED_NOW + 4 * 3_600_000 },
        { window: 'weekly', remainingPercent: 50, resetAt: FIXED_NOW + 3 * 86_400_000 },
      ]),
    );
    expect(segment?.tone).toBe('positive');
    expect(segment?.text).toBe(
      `KM $(check) 84% $(clock) 4h0m · ${t('statusBar.window.weekly')} 50% $(clock) 3d0h`,
    );
  });

  it('shows the short exhausted marker for a quota-exhausted refusal', () => {
    const snapshots = {
      kimi: makeSnapshot('kimi', {
        'kimi.usage': {
          kind: 'failed',
          error: { kind: 'unknown', message: 'error.quotaExhausted.fiveHour' },
        },
      }),
    };
    const [segment] = renderStatusBarSegments(snapshots, ['kimi'], t);
    expect(segment?.text).toBe(`KM $(error) ${t('statusBar.error.quotaExhausted')}`);
    expect(segment?.tone).toBe('warning');
  });

  it('marks a stale window and never paints it green', () => {
    const segment = segmentFor(
      kimiSnapshot([{ window: 'fiveHour', remainingPercent: 100, resetAt: null }], true),
    );
    expect(segment?.text).toContain(t('statusBar.stale'));
    expect(segment?.tone).toBe('warning');
  });

  it('follows the tightest window for the tone', () => {
    const segment = segmentFor(
      kimiSnapshot([
        { window: 'fiveHour', remainingPercent: 2, resetAt: null },
        { window: 'weekly', remainingPercent: 100, resetAt: null },
      ]),
    );
    expect(segment?.tone).toBe('critical');
    expect(segment?.text).toContain('KM $(error) 2%');
  });
});

describe('Moonshot status bar segment', () => {
  const moonshotSnapshot = (amount: number, stale = false): ProviderSnapshot =>
    makeSnapshot('moonshot', {
      'moonshot.balance': stale
        ? {
            kind: 'stale',
            fetchedAt: 'x',
            data: { available: amount, voucher: 0, cash: amount },
            reason: 'error.network',
          }
        : {
            kind: 'ok',
            fetchedAt: 'x',
            data: { available: amount, voucher: 0, cash: amount },
          },
    });
  const globalSnapshot = (amount: number): ProviderSnapshot =>
    makeSnapshot('moonshot-global', {
      'moonshot.balance': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { available: amount, voucher: 0, cash: amount },
      },
    });
  const segmentFor = (
    snapshot: ProviderSnapshot,
    id: 'moonshot' | 'moonshot-global' = 'moonshot',
    warningAmount = 10,
    criticalAmount = 3,
  ) =>
    renderStatusBarSegments(
      { [id]: snapshot },
      [id],
      t,
      'all',
      'minimax-cn',
      10,
      { [id]: true },
      'offPeak',
      0,
      'offPeak',
      warningAmount,
      criticalAmount,
      3,
    )[0];

  it('shows the available balance and its currency', () => {
    const segment = segmentFor(moonshotSnapshot(65));
    expect(segment?.tone).toBe('positive');
    expect(segment?.text).toBe('MS $(dashboard) ¥65.00');
    expect(segmentFor(globalSnapshot(65), 'moonshot-global')?.text).toBe(
      'MSG $(dashboard) $65.00',
    );
  });

  it('uses the shared balance amount thresholds and honours positional overrides', () => {
    expect(segmentFor(moonshotSnapshot(8))?.tone).toBe('warning');
    expect(segmentFor(moonshotSnapshot(2))?.tone).toBe('critical');
    expect(segmentFor(moonshotSnapshot(8), 'moonshot', 5, 2)?.tone).toBe('positive');
  });

  it('applies one balance threshold pair to both DeepSeek and Moonshot', () => {
    const deepseek = makeSnapshot('deepseek', {
      'deepseek.balance': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { entries: [{ currency: 'CNY', total: 12 }] },
      },
    });
    const segments = renderStatusBarSegments(
      { deepseek, moonshot: moonshotSnapshot(12) },
      ['deepseek', 'moonshot'],
      t,
      'all',
      'minimax-cn',
      10,
      { deepseek: true, moonshot: true },
      'offPeak',
      0,
      'offPeak',
      15,
      5,
    ).map((segment) => segment.tone);
    expect(segments).toEqual(['warning', 'warning']);
  });

  it('marks a stale balance and never paints it green', () => {
    const segment = segmentFor(moonshotSnapshot(100, true));
    expect(segment?.text).toContain(t('statusBar.stale'));
    expect(segment?.tone).toBe('warning');
  });

  it('shows the short authentication marker for a failed balance', () => {
    const snapshots = {
      moonshot: makeSnapshot('moonshot', {
        'moonshot.balance': { kind: 'failed', error: { kind: 'auth', message: 'error.auth' } },
      }),
    };
    const [segment] = renderStatusBarSegments(snapshots, ['moonshot'], t);
    expect(segment?.text).toContain('$(error)');
    expect(segment?.text).toContain(t('statusBar.error.auth'));
  });
});
