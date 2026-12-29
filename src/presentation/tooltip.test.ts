import { describe, expect, it, vi } from 'vitest';
import { renderTooltip } from './tooltip';
import { translatorFor } from '../localization';
import { readMiniMaxPlan, readMiniMaxSubscription } from '../providers/minimax/shape';
import { loadFixture } from '../test/helpers/fixture';
import { makeSnapshot } from '../test/helpers/snapshot';

const t = translatorFor('en-US');
const zh = translatorFor('zh-CN');

describe('renderTooltip', () => {
  it('shows the brand header', () => {
    const html = renderTooltip({}, [], t);
    expect(html).toContain('QuotaDeck CN');
    expect(html).toContain('LLM quota &amp; balance');
    // The header carried a badge naming the same thing twice over: the brand
    // already says "CN" and the heading said "Chinese LLM". A developer
    // outside China has no country axis to place the models on, so the card
    // names the providers instead.
    expect(html).not.toContain('CN MODELS');
    expect(html).not.toContain('Chinese LLM');
  });

  it('falls back to the tightened default threshold when none is passed', () => {
    // The 10% window's track renders green under the 10% default; the old 20%
    // default painted it orange.
    const html = renderTooltip(
      {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok' as const,
            fetchedAt: 'x',
            data: { windows: [{ window: 'fiveHour', remainingPercent: 10, resetAt: null, unlimited: false }] },
          },
        }),
      },
      ['minimax-cn'],
      t,
      '2026-12-10T04:30:00Z',
      'Asia/Shanghai',
      'offPeak',
      Date.parse('2026-12-10T04:30:00Z'),
    );
    expect(html).toContain('var(--vscode-charts-green)');
  });

  it('lists providers in the given order', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { windows: [] },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [] },
        },
      }),
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': { kind: 'unconfigured' as const, reason: 'missing credential' },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn', 'deepseek', 'qwen'], t);
    expect(html.indexOf('MiniMax CN')).toBeLessThan(html.indexOf('DeepSeek'));
    expect(html).not.toContain('Qwen');
  });

  it('hides providers that have no usable configuration from hover details', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 88, resetAt: null, unlimited: false }] },
        },
      }),
      'minimax-global': makeSnapshot('minimax-global', {
        'minimax.plan': { kind: 'unconfigured' as const, reason: 'missing token plan key' },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': { kind: 'unconfigured' as const, reason: 'missing api key' },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn', 'minimax-global', 'deepseek', 'qwen'],
      t,
    );

    expect(html).toContain('MiniMax CN');
    expect(html).not.toContain('MiniMax Global');
    expect(html).not.toContain('DeepSeek');
    expect(html).not.toContain('Qwen');
  });

  it('shows account provenance once instead of repeating provider badges', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 60, resetAt: null, unlimited: false }] },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [{ currency: 'CNY', total: 112.8, granted: 12.8, toppedUp: 100 }] },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn', 'deepseek'], t);
    expect(html.match(/Live account data/g)).toHaveLength(1);
    expect(html).not.toContain('>Account<');
    expect(html).not.toContain('API Key');
    expect(html).not.toContain('AccessKey');
  });

  it('renders a thick, long text track without bracket characters', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 60, resetAt: null, unlimited: false }] },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], t);
    expect(html).toContain(
      '<span style="color:var(--vscode-charts-green);">▰▰▰▰▰▰▰▰▰▰</span>' +
        '<span style="color:var(--vscode-descriptionForeground);">▱▱▱▱▱▱</span>',
    );
    expect(html).not.toContain('[▰▰▰▰▰▰');
    expect(html).not.toContain('<code>');
  });

  it('renders every MiniMax quota track at the same long width', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 69, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 26, resetAt: null, unlimited: false },
            ],
            models: [{ model: 'video', remaining: 0, total: 3 }],
          },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], t);
    const tracks = [
      ...html.matchAll(
        />([▰]*)<\/span><span style="color:var\(--vscode-descriptionForeground\);">([▱]*)<\/span>/g,
      ),
    ].map((match) => `${match[1]}${match[2]}`);

    expect(tracks).toHaveLength(3);
    expect(tracks.every((track) => track.length === 16)).toBe(true);
    expect(html).not.toMatch(/[━─]/);
    expect(html).not.toContain('>[');
  });

  it('keeps quota bars visible when VS Code strips inline styles', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 93, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 21, resetAt: null, unlimited: false },
            ],
            models: [{ model: 'video', remaining: 3, total: 3 }],
          },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html
      .replace(/\sstyle="[^"]*"/g, '')
      .replace(/<[^>]+>/g, '');

    // The value stays readable from the cell pattern alone, which is what
    // survives a renderer that drops the inline styles.
    expect(visibleText).toContain('▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▱');
    expect(visibleText).toContain('▰▰▰▱▱▱▱▱▱▱▱▱▱▱▱▱');
    expect(visibleText).toContain('▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰');
  });

  it('draws the empty part of a quota bar as empty cells, not as solid blocks', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [{ cycle: 'monthly', usedRatio: 0.9739327096888889, resetAt: null }],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], t);

    // 2.6 % left fills a single cell, and the rest of the track has to read as
    // empty — a run of solid blocks looks like a full bar.
    expect(html).toContain('>▰</span>');
    expect(html).toContain('>▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱</span>');
    expect(html).not.toContain('▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰');
  });

  it('keeps the two cell glyphs on the same advance width', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 60, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], t);

    // Measured in Chromium with the workbench font: U+25A0 is 11.2 px wide,
    // U+25A1 7.9 px and U+25A2 13.0 px, so no hollow square matches the solid
    // one and a hollow cell always shifts the track. U+25B0 and U+25B1 are the
    // matched pair — they share an advance width in every font stack measured,
    // where U+2588 and U+2591 drift by 30.3 px in the system-ui stack.
    expect(html).toContain('▰');
    expect(html).toContain('▱');
    expect(html).not.toContain('□');
    expect(html).not.toContain('■');
    expect(html).not.toContain('█');
    expect(html).not.toContain('░');
  });

  it('colors the quota bar with the shared severity scale', () => {
    const barFor = (remainingPercent: number): string => {
      const snapshots = {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false },
              ],
            },
          },
        }),
      };
      return renderTooltip(
        snapshots,
        ['minimax-cn'],
        t,
        undefined,
        'Asia/Shanghai',
        undefined,
        Date.parse('2026-11-23T00:00:00.000Z'),
        20,
      );
    };

    expect(barFor(3)).toContain('style="color:var(--vscode-charts-red);">▰');
    expect(barFor(15)).toContain('style="color:var(--vscode-charts-orange);">▰');
    expect(barFor(60)).toContain('style="color:var(--vscode-charts-green);">▰');
  });

  it('moves the red bar line with a configured critical threshold', () => {
    const barFor = (remainingPercent: number, critical: number): string => {
      const snapshots = {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent, resetAt: null, unlimited: false },
              ],
            },
          },
        }),
      };
      return renderTooltip(
        snapshots,
        ['minimax-cn'],
        t,
        undefined,
        'Asia/Shanghai',
        undefined,
        Date.parse('2026-11-23T00:00:00.000Z'),
        20,
        critical,
      );
    };

    expect(barFor(8, 3)).toContain('style="color:var(--vscode-charts-orange);">▰');
    expect(barFor(8, 8)).toContain('style="color:var(--vscode-charts-red);">▰');
    expect(barFor(9, 8)).toContain('style="color:var(--vscode-charts-orange);">▰');
  });

  it('labels an exhausted Qwen Token Plan window instead of showing a bare 0 %', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 1, resetAt: null }] },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], zh);

    expect(html).toContain('已用尽');
  });

  it('says the Qianwen sign-in expired instead of a generic stale marker', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.97, resetAt: null }] },
          reason: 'error.qwen.loginExpired',
        },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], zh);

    expect(html).toContain('登录已过期，请在仪表盘中重新配置该服务商');
    expect(html).not.toContain('数据已过期');
  });

  it('keeps the generic stale marker when the sign-in is not the reason', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.97, resetAt: null }] },
          reason: 'error.network',
        },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], zh);

    expect(html).toContain('数据已过期');
    expect(html).not.toContain('登录已过期');
  });

  it('keeps provider detail rows directly inside each card table', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [{ window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false }],
            models: [],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);

    expect(html).not.toContain('<tr><td colspan="4"><tr>');
  });

  it('shows the video remaining count the provider parsed', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 22, resetAt: null, unlimited: false },
            ],
            models: [{
              model: 'video',
              remaining: 3,
              remainingPercent: 100,
              total: 3,
              used: 0,
            }],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html.replace(/<[^>]+>/g, '');

    expect(visibleText).toContain('▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰100%');
    expect(visibleText).toContain('▰▰▰▰▱▱▱▱▱▱▱▱▱▱▱▱22%');
    expect(visibleText).toContain('▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰3/3');
    expect(html).toContain('视频');
    expect(html).not.toContain('剩余');
    expect(html).not.toContain('已使用');
    expect(html).not.toContain('次');
    expect(html).not.toContain('>video<');
    expect(visibleText).not.toContain('视频▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰0%');
  });

  it('lists media model rows but not MiniMax text-model rows', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [],
            models: [
              { model: 'video', remaining: 3, remainingPercent: 100, total: 3, used: 0 },
              {
                model: 'MiniMax-M2.7',
                remaining: 50,
                remainingPercent: 50,
                total: 100,
                used: 50,
              },
            ],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html.replace(/<[^>]+>/g, '');

    expect(visibleText).toContain('视频');
    expect(visibleText).not.toContain('MiniMax-M2.7');
  });

  it('marks the five-hour balance as blocked when the weekly quota is spent', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 80, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
            ],
            models: [
              {
                model: 'video',
                remaining: 3,
                remainingPercent: 100,
                total: 3,
                used: 0,
                weeklyTotal: 21,
                weeklyRemaining: 21,
                weeklyUsed: 0,
                weeklyRemainingPercent: 100,
              },
            ],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html.replace(/<[^>]+>/g, '');

    // The number stays — it is real account data — and the marker says the
    // empty weekly window is what holds it back.
    expect(html).toContain(
      '<span style="color:var(--vscode-charts-orange, #d18616);"> 受每周额度限制</span>',
    );
    expect(html).toContain(
      '<span style="color:var(--vscode-charts-red, #f14c4c);"> 已用尽</span>',
    );
    expect(visibleText).toContain('80% 受每周额度限制');
    expect(visibleText).toContain('0% 已用尽');
    expect(visibleText).toContain('视频 · 每周');
    expect(visibleText).toContain('21/21');
  });

  it('labels an empty media weekly window as exhausted, not blocked', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [],
            models: [
              {
                model: 'video',
                remaining: 3,
                remainingPercent: 100,
                total: 3,
                used: 0,
                weeklyTotal: 21,
                weeklyRemaining: 0,
                weeklyUsed: 21,
                weeklyRemainingPercent: 0,
              },
            ],
          },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html.replace(/<[^>]+>/g, '');
    expect(visibleText).toContain('0/21 已用尽');
    expect(visibleText.split('受每周额度限制')).toHaveLength(2);
  });

  it('labels a blocked window in English too', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 80, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: 0, resetAt: null, unlimited: false },
            ],
          },
        },
      }),
    };

    const visibleText = renderTooltip(snapshots, ['minimax-cn'], t).replace(/<[^>]+>/g, '');

    expect(visibleText).toContain('80% Blocked by weekly quota');
    expect(visibleText).toContain('0% Exhausted');
  });

  it('shows zero remaining uses when a MiniMax media allowance is fully used', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [],
            models: [{
              model: 'video',
              remaining: 0,
              remainingPercent: 0,
              total: 3,
              used: 3,
            }],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);

    expect(html).toContain('min-width:42px;margin-left:10px;">0/3</span>');
    expect(html).not.toContain('视频▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰100%');
    expect(html).not.toContain('剩余');
    expect(html).not.toContain('已使用');
    expect(html).not.toContain('次');
  });

  it('renders the captured MiniMax video quota as three of three remaining', () => {
    const fixture = loadFixture('minimax-cn', 'minimax.plan', 'standard') as {
      response: unknown;
    };
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: readMiniMaxPlan(fixture.response),
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh);
    const visibleText = html.replace(/<[^>]+>/g, '');

    expect(visibleText).toContain('3/3');
    expect(visibleText).not.toContain('0/3');
    expect(visibleText).toContain('90%');
    // The captured general entry reports 14 % of a 1.5× boosted week; the
    // tooltip must show the server share, not a scaled 21 %.
    expect(visibleText).toContain('14%');
    expect(visibleText).toContain('周额度上限');
    expect(visibleText).toContain('1.5×');
    // The console reports the weekly allowance in base-100 points and pairs
    // the consumed part with the total (`总额 150%`). The extension reports the
    // remaining share of that total, so it has to show the total as well:
    // 150 − 74 = 76 points left is 76 / 150 ≈ 50.7 %.
    expect(visibleText).toContain('150%');
  });

  it('shows the countdown until the video quota resets', () => {
    const now = Date.parse('2026-11-18T20:30:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [],
            models: [{
              model: 'video',
              remaining: 3,
              remainingPercent: 100,
              resetAt: Date.parse('2026-11-19T00:00:00.000Z'),
              total: 3,
            }],
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      undefined,
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('>$(clock) 3h30m</td>');
  });

  it('localizes MiniMax regions, windows, reset countdowns, and the configured time zone', () => {
    const now = Date.parse('2026-11-16T03:30:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: '2026-11-16T04:00:00.000Z',
          data: {
            windows: [
              {
                window: 'fiveHour',
                remainingPercent: 35,
                resetAt: Date.parse('2026-11-16T04:00:00.000Z'),
                unlimited: false,
              },
              {
                window: 'weekly',
                remainingPercent: 24,
                resetAt: Date.parse('2026-11-16T08:00:00.000Z'),
                unlimited: false,
              },
            ],
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      '2026-11-16T02:00:00.000Z',
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('国内版');
    expect(html).toContain('5 小时');
    expect(html).toContain('每周');
    expect(html).toContain('>$(clock) 30m</td>');
    expect(html).toContain('>$(clock) 4h30m</td>');
    expect(html).not.toContain('↻');
    expect(html).not.toContain('11-16 12:00');
    expect(html).not.toContain('11-16 16:00');
    expect(html).toContain('Asia/Shanghai');
    expect(html).not.toContain('Domestic');
    expect(html).not.toContain('5-hour');
    expect(html).not.toContain('Weekly');
  });

  it('emphasizes provider names instead of MiniMax quota labels and values', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 5, resetAt: null, unlimited: false },
            ],
            models: [{ model: 'video', remaining: 3, total: 3 }],
          },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { entries: [{ currency: 'CNY', total: 8.05 }] },
        },
      }),
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: 0,
            availableCashAmount: 0,
            creditAmount: 0,
            quotaLimit: 0,
            currency: 'CNY',
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn', 'deepseek', 'qwen'],
      zh,
      undefined,
      'Asia/Shanghai',
      'offPeak',
    );

    expect(html).toContain('<tr><td class="t-title"><strong>MiniMax CN</strong></td>');
    expect(html).toContain('<tr><td class="t-title"><strong>DeepSeek</strong></td>');
    expect(html).toContain('<tr><td class="t-title"><strong>Qwen</strong></td>');
    expect(html).not.toContain('<strong>Token Plan 额度</strong>');
    expect(html).not.toContain('<strong>5 小时</strong>');
    expect(html).not.toContain('<strong>视频</strong>');
    expect(html).not.toContain('<strong style="display:inline-block;vertical-align:middle;');
  });

  it('renders the same compact countdown in every locale', () => {
    const now = Date.parse('2026-11-16T03:30:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: '2026-11-16T04:00:00.000Z',
          data: {
            windows: [{
              window: 'fiveHour',
              remainingPercent: 35,
              resetAt: Date.parse('2026-11-16T04:00:00.000Z'),
              unlimited: false,
            }],
          },
        },
      }),
    };

    const render = (translator: typeof t): string =>
      renderTooltip(
        snapshots,
        ['minimax-cn'],
        translator,
        undefined,
        'Asia/Shanghai',
        undefined,
        now,
      );

    expect(render(t)).toContain('>$(clock) 30m</td>');
    expect(render(zh)).toContain('>$(clock) 30m</td>');
    expect(render(t)).not.toContain('Resets in');
    expect(render(zh)).not.toContain('后重置');
    expect(render(t)).not.toContain('↻');
  });

  it('left-aligns the reset cell so the countdowns line up', () => {
    const now = Date.parse('2026-11-16T03:30:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              {
                window: 'fiveHour',
                remainingPercent: 35,
                resetAt: Date.parse('2026-11-16T04:00:00.000Z'),
                unlimited: false,
              },
            ],
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      undefined,
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('<td class="t-muted" colspan="2" align="left"');
    expect(html).not.toContain('text-align:right');
  });

  it('escapes provider-controlled strings', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [{ currency: '<img src=x onerror=alert(1)>', total: 1 }] },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['deepseek'], t);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('shows the balance rows', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [{ currency: 'CNY', total: 112.8, granted: 12.8, toppedUp: 100 }] },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['deepseek'], t);
    expect(html).toContain('CNY');
    expect(html).toContain('112.80');
  });

  it('localizes balance and subscription expiry labels', () => {
    const deepseek = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [{ currency: 'CNY', total: 112.8 }] },
        },
      }),
    };
    const minimax = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { windows: [] },
        },
        'minimax.subscription': {
          kind: 'ok' as const,
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { expiresAt: Date.parse('2027-06-30T00:00:00.000Z'), planName: null },
        },
      }),
    };

    const balanceHtml = renderTooltip(deepseek, ['deepseek'], zh);
    const expiryHtml = renderTooltip(minimax, ['minimax-cn'], zh);

    expect(balanceHtml).toContain('余额');
    expect(balanceHtml).not.toContain('>balance<');
    expect(expiryHtml).toContain('到期');
    expect(expiryHtml).not.toContain('Expires');
  });

  it('shows the days remaining beside a MiniMax expiry', () => {
    const now = Date.parse('2026-11-20T00:00:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [] },
        },
        'minimax.subscription': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { expiresAt: now + 10 * 86_400_000, planName: null },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      undefined,
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('· 剩余 10天');
  });

  it('marks an expired MiniMax subscription', () => {
    const now = Date.parse('2026-11-20T00:00:00.000Z');
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [] },
        },
        'minimax.subscription': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { expiresAt: now - 1, planName: null },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      undefined,
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('已过期');
  });

  it('shows the days remaining beside a Qwen Token Plan expiry', () => {
    const now = Date.parse('2026-11-20T00:00:00.000Z');
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            availableCashAmount: 1,
            creditAmount: 0,
            quotaLimit: null,
            currency: 'CNY',
          },
        },
        'qwen.tokenPlan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [] },
        },
        'qwen.tokenPlanSubscription': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: {
            status: 'active',
            specCode: 'lite',
            expiresAt: now + 5 * 86_400_000,
            remainingDays: 5,
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['qwen'],
      zh,
      undefined,
      'Asia/Shanghai',
      undefined,
      now,
    );

    expect(html).toContain('· 剩余 5天');
  });

  it('does not show DeepSeek detailed usage retained in a legacy cache', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-16T04:00:00.000Z'));
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.usageAmount': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: {
            rangeId: 'last7',
            points: [{ date: '2026-11-16T00:00:00.000Z', requests: 3, totalTokens: 300, cacheHitTokens: 100, cacheMissTokens: 50, outputTokens: 150 }],
            costs: [{ date: '2026-11-16T00:00:00.000Z', cost: 1.5, currency: 'CNY' }],
            byModel: [],
            modelCosts: [],
            currencies: ['CNY'],
          },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['deepseek'], t);
    vi.useRealTimers();
    expect(html).not.toContain('Last 7 days');
    expect(html).not.toContain('Today');
    expect(html).not.toContain('cache');
  });

  it('shows only the Qwen balance in the tooltip and leaves the breakdown to the dashboard', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: -12.34,
            availableCashAmount: -18.34,
            creditAmount: 5,
            quotaLimit: 1000,
            currency: 'CNY',
          },
        },
        'qwen.modelQuota': { kind: 'unsupported', reason: 'not public' },
        'qwen.consumption': { kind: 'unsupported', reason: 'not public' },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], t);

    expect(html).toContain('Account balance');
    expect(html).toContain('¥-12.34');
    expect(html).not.toContain('Available cash');
    expect(html).not.toContain('¥-18.34');
    expect(html).not.toContain('Credit');
    expect(html).not.toContain('¥5.00');
    expect(html).not.toContain('Quota limit');
    expect(html).not.toContain('¥1000.00');
    expect(html).not.toContain('AccessKey');
  });

  it('shows the MiniMax balance before the Token Plan rows', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            cashBalance: 2,
            voucherBalance: 3,
            creditBalance: 4,
            owedAmount: 5,
            currency: 'CNY',
          },
        },
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
            ],
            models: [],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], t);

    expect(html).toContain('Account balance');
    expect(html).toContain('¥1.00');
    expect(html.indexOf('Account balance')).toBeLessThan(html.indexOf('Token Plan'));
    expect(html).not.toContain('Available cash');
  });

  it('shows an unlimited MiniMax window as Unlimited', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
              { window: 'weekly', remainingPercent: null, resetAt: null, unlimited: true },
            ],
            models: [],
          },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], t);

    expect(html).toContain('Unlimited');
    expect(html).not.toContain('NaN');
  });

  it('shows the DeepSeek peak or off-peak period in hover details', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: true, entries: [{ currency: 'CNY', total: 10, granted: 0, toppedUp: 10 }] },
        },
      }),
    };

    const peakHtml = renderTooltip(
      snapshots,
      ['deepseek'],
      t,
      undefined,
      'Asia/Shanghai',
      'peak',
    );
    const offPeakHtml = renderTooltip(
      snapshots,
      ['deepseek'],
      t,
      undefined,
      'Asia/Shanghai',
      'offPeak',
    );

    expect(peakHtml).toContain(
      '<span style="color:var(--vscode-charts-orange, #d18616);font-weight:600;">🔥 Peak hours</span>',
    );
    expect(peakHtml).not.toContain('Off-peak');
    expect(offPeakHtml).toContain(
      '<span style="color:var(--vscode-charts-green, #89d185);font-weight:600;">🌙 Off-peak hours</span>',
    );
    expect(offPeakHtml).not.toContain('>Peak<');
  });

  it('uses the official Chinese DeepSeek periods with non-color symbols', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { entries: [{ currency: 'CNY', total: 8.05 }] },
        },
      }),
    };

    const peakHtml = renderTooltip(
      snapshots,
      ['deepseek'],
      zh,
      undefined,
      'Asia/Shanghai',
      'peak',
    );
    const offPeakHtml = renderTooltip(
      snapshots,
      ['deepseek'],
      zh,
      undefined,
      'Asia/Shanghai',
      'offPeak',
    );

    expect(peakHtml).toContain('🔥 高峰时段');
    expect(peakHtml).not.toContain('忙时');
    expect(offPeakHtml).toContain('🌙 空闲时段');
    expect(offPeakHtml).not.toContain('>闲时<');
  });

  it('does not ask for a DeepSeek platform session from a legacy cache', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.usageAmount': { kind: 'failed', error: { kind: 'auth', message: 'error.auth' } },
      }),
    };
    expect(renderTooltip(snapshots, ['deepseek'], t)).not.toContain('session expired');
  });

  it('shows the last refresh time and dashboard hint', () => {
    const html = renderTooltip({}, ['qwen'], t, '2026-11-16T04:00:00.000Z');
    expect(html).toContain('2026-11-16 12:00:00');
    expect(html).toContain('Asia/Shanghai');
    expect(html).toContain('Click to open the dashboard');
  });

  it('puts the dashboard hint on a second footer line', () => {
    const html = renderTooltip({}, ['qwen'], zh, '2026-11-18T10:43:00.000Z', 'Asia/Shanghai');

    expect(html).toContain(
      '<span class="t-muted">⟳ 2026-11-18 18:43:00 · Asia/Shanghai</span>' +
        '<br><span class="t-muted">点击在仪表盘中查看更多分析</span>',
    );
  });

  it('separates configured provider cards', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [], models: [] },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { entries: [{ currency: 'CNY', total: 10, granted: 0, toppedUp: 10 }] },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn', 'deepseek'], t);
    const minimax = html.indexOf('MiniMax CN');
    const separator = html.indexOf('class="t-provider-separator"');
    const deepseek = html.indexOf('DeepSeek');

    expect(separator).toBeGreaterThan(minimax);
    expect(separator).toBeLessThan(deepseek);
  });

  it('separates the header and last two footer lines', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [], models: [] },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['minimax-cn'],
      zh,
      '2026-11-18T14:31:00.000Z',
      'Asia/Shanghai',
    );
    const headerSeparator = html.indexOf('class="t-header-separator"');
    const provider = html.indexOf('MiniMax CN');
    const footerSeparator = html.indexOf('class="t-footer-separator"');
    const footer = html.indexOf('账户实时数据');

    expect(headerSeparator).toBeLessThan(provider);
    expect(footerSeparator).toBeGreaterThan(provider);
    expect(footerSeparator).toBeLessThan(footer);
  });

  it('never renders a raw credential', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          data: { entries: [{ currency: 'CNY', total: 1, granted: 0, toppedUp: 0 }] },
        },
      }),
    };
    expect(renderTooltip(snapshots, ['deepseek'], t)).not.toContain('cookie');
  });

  it('shows MiniMax media quota and expiry without cookie-only points', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [{ window: 'fiveHour', remainingPercent: 40, resetAt: null, unlimited: false }],
            models: [{ model: 'video', remaining: 3, total: 3 }],
          },
        },
        'minimax.points': { kind: 'ok', fetchedAt: 'x', data: { balance: 6850, expiresAt: null } },
        'minimax.subscription': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { expiresAt: Date.parse('2027-06-30T00:00:00Z'), planName: null },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], t);
    expect(html).toContain('Video');
    expect(html).not.toContain('6,850');
    expect(html).toContain('2027-06-30');
    // The dashboard carries the note about the unreachable credit balance;
    // the hover card does not repeat it.
    expect(html).not.toContain('Credit balance is available in the MiniMax console.');
    expect(html).not.toContain('<td>Credits</td>');
  });

  it('shows the MiniMax expiry in the configured time zone', () => {
    const fixture = loadFixture('minimax-cn', 'minimax.subscription', 'standard') as {
      response: unknown;
    };
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [], models: [] },
        },
        'minimax.subscription': {
          kind: 'ok',
          fetchedAt: 'x',
          data: readMiniMaxSubscription(fixture.response),
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], zh, undefined, 'Asia/Shanghai');

    expect(html).toContain('2027-07-06 00:00');
    expect(html).not.toContain('2027-07-05');
    expect(html).not.toContain('积分余额需在 MiniMax 控制台查看');
    expect(html).not.toContain('<td>积分</td>');
  });
});

  it('shows Qwen Token Plan windows, plan, and expiry after the balance rows', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            availableCashAmount: 1,
            creditAmount: 0,
            quotaLimit: null,
            currency: 'CNY',
          },
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              {
                cycle: 'monthly',
                usedRatio: 0.62,
                resetAt: Date.parse('2026-12-01T00:00:00Z'),
              },
            ],
          },
        },
        'qwen.tokenPlanSubscription': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            status: 'active',
            specCode: 'pro',
            expiresAt: Date.parse('2027-01-01T00:00:00Z'),
            remainingDays: 40,
          },
        },
      }),
    };

    const html = renderTooltip(
      snapshots,
      ['qwen'],
      t,
      undefined,
      'Asia/Shanghai',
      undefined,
      Date.parse('2026-11-23T00:00:00.000Z'),
    );

    expect(html).toContain('<tr><td colspan="4">Token Plan</td></tr>');
    expect(html).toContain('Monthly');
    expect(html).toContain('38%');
    expect(html).toContain('>$(clock) 8d0h</td>');
    expect(html).toContain('>Plan<');
    expect(html).toContain('pro');
    expect(html).toContain('Expires');
  });

  it('shows a failed MiniMax plan even when the balance still renders', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            cashBalance: 1,
            voucherBalance: 0,
            creditBalance: 0,
            owedAmount: 0,
            currency: 'CNY',
          },
        },
        'minimax.plan': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], t);

    expect(html).toContain('¥1.00');
    expect(html).toContain('Token Plan quota');
    expect(html).toContain(t('error.network'));
  });

  it('shows a failed Qwen balance even when the Token Plan still renders', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'failed',
          error: { kind: 'auth', message: 'error.qwen.loginExpired' },
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.5, resetAt: null }] },
        },
      }),
    };

    const html = renderTooltip(snapshots, ['qwen'], t);

    expect(html).toContain('50%');
    expect(html).toContain(t('error.qwen.loginExpired'));
  });

  it('marks a stale capability in the tooltip', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            cashBalance: 1,
            voucherBalance: 0,
            creditBalance: 0,
            owedAmount: 0,
            currency: 'CNY',
          },
        },
        'minimax.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 80, resetAt: null, unlimited: false },
            ],
          },
          reason: 'error.network',
        },
      }),
    };

    const html = renderTooltip(snapshots, ['minimax-cn'], t);

    expect(html).toContain('80%');
    expect(html).toContain(t('state.stale'));
  });

  it('shows the unsubscribed and failed states instead of a zero window', () => {
    const unsubscribed = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': { kind: 'unconfigured', reason: 'missing' },
        'qwen.tokenPlanSubscription': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { status: 'none', specCode: null, expiresAt: null, remainingDays: null },
        },
      }),
    };
    expect(renderTooltip(unsubscribed, ['qwen'], t)).toContain('No Token Plan subscription');

    const failed = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': { kind: 'unconfigured', reason: 'missing' },
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'auth', message: 'error.qwen.loginExpired' },
        },
      }),
    };
    expect(renderTooltip(failed, ['qwen'], t)).toContain(
      'The Qianwen AI sign-in expired',
    );
  });

  it('says "No data" rather than "Not configured" when a live payload has no rows', () => {
    const snapshots = {
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: false, entries: [] },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['deepseek'], t);
    expect(html).toContain(t('state.noData'));
    expect(html).not.toContain(t('state.unconfigured'));
  });

describe('glm pricing period row', () => {
  const glmPlan = {
    kind: 'ok' as const,
    fetchedAt: '2026-12-14T06:00:00.000Z',
    data: {
      level: 'pro',
      windows: [
        {
          window: 'fiveHour' as const,
          remainingPercent: 100,
          remainingPercentSource: 'field' as const,
          resetAt: null,
          total: null,
          used: null,
          remaining: null,
        },
        {
          window: 'weekly' as const,
          remainingPercent: 99,
          remainingPercentSource: 'field' as const,
          resetAt: null,
          total: null,
          used: null,
          remaining: null,
        },
      ],
    },
  };
  const snapshots = { glm: makeSnapshot('glm', { 'glm.plan': glmPlan }) };

  it('shows the peak row on the GLM card', () => {
    const html = renderTooltip(
      snapshots,
      ['glm'],
      t,
      undefined,
      'Asia/Shanghai',
      'offPeak',
      Date.parse('2026-12-14T06:00:00.000Z'),
      20,
      3,
      'peak',
    );
    expect(html).toContain(t('hours.peakDetail'));
  });

  it('shows the off-peak row on the GLM card', () => {
    const html = renderTooltip(
      snapshots,
      ['glm'],
      t,
      undefined,
      'Asia/Shanghai',
      'offPeak',
      Date.parse('2026-12-14T06:00:00.000Z'),
      20,
      3,
      'offPeak',
    );
    expect(html).toContain(t('hours.offPeakDetail'));
    expect(html).not.toContain(t('hours.peakDetail'));
  });
});

describe('renderTooltip resilience', () => {
  it('renders partial cached payloads without crashing', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { availableAmount: 1, currency: 'CNY' },
        },
        'qwen.tokenPlan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [null, { cycle: 'weekly' }] },
        },
        'qwen.tokenPlanSubscription': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { status: 'active' },
        },
      }),
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { windows: [null], models: [] },
        },
        'minimax.accountBalance': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { availableAmount: 2, currency: 'CNY' },
        },
        'minimax.subscription': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { planName: 123, expiresAt: 'bad' },
        },
      }),
      deepseek: makeSnapshot('deepseek', {
        'deepseek.balance': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { available: true },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['qwen', 'minimax-cn', 'deepseek'], t);
    expect(html).toContain('Qwen');
    expect(html).toContain('¥1.00');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('renders a malformed cached GLM plan without crashing', () => {
    const snapshots = {
      glm: makeSnapshot('glm', {
        'glm.plan': {
          kind: 'ok' as const,
          fetchedAt: 'x',
          data: { level: 123, windows: 'bad' },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['glm'], t);
    expect(html).toContain('GLM');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('>123<');
  });
});

describe('tooltip failure and muted inline styles', () => {
  it('paints a failed capability row red through an inline style', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': { kind: 'failed', error: { kind: 'auth', message: 'error.auth' } },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], t);
    expect(html).toContain('class="t-failed" style="color:var(--vscode-charts-red, #f14c4c);"');
  });

  it('paints a stale state row with an inline muted colour', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'stale',
          fetchedAt: 'x',
          data: { windows: [], models: [] },
          reason: 'error.network',
        },
      }),
    };
    const html = renderTooltip(snapshots, ['minimax-cn'], t);
    expect(html).toContain(
      'class="t-muted" style="color:var(--vscode-descriptionForeground);"',
    );
  });
});

describe('QwenCloud tooltip card', () => {
  it('shows the three QwenCloud Token Plan windows', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { cycle: 'fiveHour', usedRatio: 0.2, resetAt: null },
              { cycle: 'weekly', usedRatio: 0.5, resetAt: null },
              { cycle: 'monthly', usedRatio: 0.9, resetAt: null },
            ],
          },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['qwen-global'], t);
    expect(html).toContain('QwenCloud');
    expect(html).toContain(t('tooltip.window.fiveHour'));
    expect(html).toContain(t('tooltip.window.weekly'));
    expect(html).toContain(t('tooltip.window.monthly'));
    expect(html).toContain('80%');
    expect(html).toContain('50%');
    expect(html).toContain('10%');
  });

  it('hides QwenCloud when the CLI is unavailable', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': { kind: 'unconfigured', reason: 'bailian-cli not found' },
      }),
    };
    expect(renderTooltip(snapshots, ['qwen-global'], t)).not.toContain('QwenCloud');
  });
});

describe('Kimi Coding Plan tooltip card', () => {
  const kimiSnapshot = () =>
    makeSnapshot('kimi', {
      'kimi.usage': {
        kind: 'ok',
        fetchedAt: '2026-12-30T04:00:00.000Z',
        data: {
          windows: [
            {
              window: 'fiveHour',
              remainingPercent: 84,
              resetAt: Date.parse('2026-12-30T06:00:00.000Z'),
            },
            {
              window: 'weekly',
              remainingPercent: 50,
              resetAt: Date.parse('2027-01-02T00:00:00.000Z'),
            },
          ],
          booster: { remaining: 20, currency: 'CNY' },
        },
      },
    });

  it('shows the capability title, bar rows with countdowns, and the booster balance', () => {
    const html = renderTooltip(
      { kimi: kimiSnapshot() },
      ['kimi'],
      t,
      '2026-12-30T04:00:00Z',
      'Asia/Shanghai',
      'offPeak',
      Date.parse('2026-12-30T04:00:00.000Z'),
    );
    expect(html).toContain(t('capability.kimi.usage'));
    expect(html).toContain(t('tooltip.window.fiveHour'));
    expect(html).toContain(t('tooltip.window.weekly'));
    expect(html).toContain('▰');
    expect(html).toContain('▱');
    expect(html).toContain('84%');
    expect(html).toContain('50%');
    expect(html).toContain('$(clock)');
    expect(html).toContain(t('dashboard.kimi.booster'));
    expect(html).toContain('¥20.00');
  });

  it('shows the region badge for the CN and global Kimi hosts', () => {
    expect(renderTooltip({ kimi: kimiSnapshot() }, ['kimi'], t)).toContain(
      t('tooltip.region.domestic'),
    );
    const capability = kimiSnapshot().capabilities['kimi.usage']!;
    const global = makeSnapshot('kimi-global', { 'kimi.usage': capability });
    expect(renderTooltip({ 'kimi-global': global }, ['kimi-global'], t)).toContain(
      t('tooltip.region.international'),
    );
  });
});

describe('Moonshot tooltip card', () => {
  it('shows the available, voucher and cash rows with the currency label', () => {
    const snapshots = {
      moonshot: makeSnapshot('moonshot', {
        'moonshot.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: 65, voucher: 15, cash: 50 },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['moonshot'], t);
    expect(html).toContain(t('dashboard.moonshot.availableBalance'));
    expect(html).toContain(t('dashboard.moonshot.voucherBalance'));
    expect(html).toContain(t('dashboard.moonshot.cashBalance'));
    expect(html).toContain('¥65.00');
    expect(html).toContain('¥15.00');
    expect(html).toContain('¥50.00');
    expect(html).toContain('CNY');
    expect(html).toContain(t('tooltip.region.domestic'));
  });

  it('hides absent voucher and cash rows and labels a global balance USD', () => {
    const snapshots = {
      'moonshot-global': makeSnapshot('moonshot-global', {
        'moonshot.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: 5, voucher: null, cash: null },
        },
      }),
    };
    const html = renderTooltip(snapshots, ['moonshot-global'], t);
    expect(html).toContain(t('dashboard.moonshot.availableBalance'));
    expect(html).toContain('$5.00');
    expect(html).not.toContain(t('dashboard.moonshot.voucherBalance'));
    expect(html).not.toContain(t('dashboard.moonshot.cashBalance'));
    expect(html).toContain(t('tooltip.region.international'));
  });
});

describe('MiniMax allowance rows', () => {
  const planSnapshot = (plan: Record<string, unknown>) =>
    makeSnapshot('minimax-cn', {
      'minimax.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { windows: [], models: [], weeklyPercentBasis: 'total', ...plan },
      },
    });
  const htmlFor = (plan: Record<string, unknown>) =>
    renderTooltip({ 'minimax-cn': planSnapshot(plan) }, ['minimax-cn'], t);

  it('prefers the server weekly total over the boost derivation', () => {
    const html = htmlFor({ weeklyTotalPercent: 150 });
    expect(html).toContain(t('dashboard.minimax.weeklyAllowance'));
    expect(html).toContain('150%');
    expect(html).not.toContain('1.5×');
  });

  it('adds the multiplier when a boost sits beside the server total', () => {
    const html = htmlFor({ weeklyTotalPercent: 150, weeklyBoostPermille: 1500 });
    expect(html).toContain('150% · 1.5×');
  });

  it('keeps the legacy boost-only rendering', () => {
    const html = htmlFor({ weeklyBoostPermille: 1500 });
    expect(html).toContain('150% · 1.5×');
  });

  it('renders the 5-hour allowance row only when a boost exists', () => {
    const html = htmlFor({ intervalBoostPermille: 1200 });
    expect(html).toContain(t('dashboard.minimax.intervalAllowance'));
    expect(html).toContain('120% · 1.2×');
    expect(htmlFor({})).not.toContain(t('dashboard.minimax.intervalAllowance'));
  });
});
