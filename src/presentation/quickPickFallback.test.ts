import { describe, expect, it } from 'vitest';
import { translatorFor } from '../localization';
import { makeSnapshot } from '../test/helpers/snapshot';
import { buildFallbackItems } from './quickPickFallback';

const t = translatorFor('en-US');

describe('buildFallbackItems', () => {
  it('builds one item per provider', () => {
    const items = buildFallbackItems({}, ['minimax-cn', 'deepseek'], t);
    expect(items.map((item) => item.label)).toEqual(['MiniMax CN', 'DeepSeek']);
  });

  it('shows an em dash for a provider with no snapshot', () => {
    expect(buildFallbackItems({}, ['qwen'], t)[0]!.description).toContain('—');
  });

  it('shows the remaining percentage for MiniMax', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: 42, resetAt: null, unlimited: false }] },
        },
      }),
    };
    expect(buildFallbackItems(snapshots, ['minimax-cn'], t)[0]!.description).toContain('42%');
  });

  it('never shows a failed capability as zero', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': { kind: 'failed', error: { kind: 'network', message: 'error.network' } },
      }),
    };
    expect(buildFallbackItems(snapshots, ['minimax-cn'], t)[0]!.description).not.toContain('0%');
  });

  it('translates a failed capability message instead of showing the raw key', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': { kind: 'failed', error: { kind: 'rate-limit', message: 'error.rateLimit' } },
      }),
    };
    const description = buildFallbackItems(snapshots, ['minimax-cn'], t)[0]!.description;
    expect(description).not.toContain('error.rateLimit');
    expect(description).toBe(t('error.rateLimit'));
  });

  it('translates the unsupported state', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': { kind: 'unsupported', reason: 'not implemented in V1' },
      }),
    };
    const description = buildFallbackItems(snapshots, ['qwen'], t)[0]!.description;
    expect(description).toBe(t('state.unsupported'));
  });
});

describe('buildFallbackItems balances and windows', () => {
  it('shows the Qwen account balance when the snapshot has one', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { availableAmount: 12.5, currency: 'CNY' },
        },
      }),
    };
    expect(buildFallbackItems(snapshots, ['qwen'], t)[0]!.description).toContain('¥12.50');
  });

  it('shows the tightest Qwen Token Plan window', () => {
    const snapshots = {
      qwen: makeSnapshot('qwen', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { cycle: 'monthly', usedRatio: 0.3, resetAt: null },
              { cycle: 'weekly', usedRatio: 0.6, resetAt: null },
            ],
          },
        },
      }),
    };
    expect(buildFallbackItems(snapshots, ['qwen'], t)[0]!.description).toBe('40%');
  });

  it('never substitutes 0% for a missing MiniMax percentage', () => {
    const snapshots = {
      'minimax-cn': makeSnapshot('minimax-cn', {
        'minimax.plan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ window: 'fiveHour', remainingPercent: null, resetAt: null, unlimited: false }] },
        },
      }),
    };
    const description = buildFallbackItems(snapshots, ['minimax-cn'], t)[0]!.description;
    expect(description).not.toContain('0%');
    expect(description).toBe('—');
  });
});

describe('QwenCloud fallback item', () => {
  it('shows the tightest QwenCloud Token Plan window', () => {
    const snapshots = {
      'qwen-global': makeSnapshot('qwen-global', {
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { cycle: 'fiveHour', usedRatio: 0.3, resetAt: null },
              { cycle: 'weekly', usedRatio: 0.6, resetAt: null },
              { cycle: 'monthly', usedRatio: 0.2, resetAt: null },
            ],
          },
        },
      }),
    };
    const item = buildFallbackItems(snapshots, ['qwen-global'], t)[0]!;
    expect(item.label).toBe('QwenCloud');
    expect(item.description).toBe('40%');
  });
});

describe('Kimi fallback item', () => {
  it('shows the tightest Kimi coding window', () => {
    const snapshots = {
      kimi: makeSnapshot('kimi', {
        'kimi.usage': {
          kind: 'ok',
          fetchedAt: 'x',
          data: {
            windows: [
              { window: 'fiveHour', remainingPercent: 84, resetAt: null },
              { window: 'weekly', remainingPercent: 50, resetAt: null },
            ],
            booster: null,
          },
        },
      }),
    };
    const item = buildFallbackItems(snapshots, ['kimi'], t)[0]!;
    expect(item.label).toBe('Kimi');
    expect(item.description).toBe('50%');
  });
});

describe('Moonshot fallback item', () => {
  it('shows the available balance', () => {
    const snapshots = {
      moonshot: makeSnapshot('moonshot', {
        'moonshot.balance': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { available: 65, voucher: 15, cash: 50 },
        },
      }),
    };
    const item = buildFallbackItems(snapshots, ['moonshot'], t)[0]!;
    expect(item.label).toBe('Moonshot');
    expect(item.description).toBe('¥65.00');
  });
});
