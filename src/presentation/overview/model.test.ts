import { describe, expect, it } from 'vitest';
import { translatorFor } from '../../localization';
import { readMiniMaxPlan } from '../../providers/minimax/shape';
import { loadFixture } from '../../test/helpers/fixture';
import { makeSnapshot } from '../../test/helpers/snapshot';
import { buildOverviewItems } from './model';

const zh = translatorFor('zh-CN');
const t = translatorFor('en-US');

describe('buildOverviewItems', () => {
  it('summarizes and expands MiniMax without losing used values', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 100, resetAt: null, unlimited: false },
                { window: 'weekly', remainingPercent: 22, resetAt: null, unlimited: false },
              ],
              models: [{ model: 'video', remaining: 3, total: 3, used: 0 }],
            },
          },
          'minimax.subscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { expiresAt: Date.parse('2027-07-05T00:00:00Z'), planName: null },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
      lastRefreshIso: '2026-11-18T10:43:00.000Z',
    });

    expect(items[0]?.label).toBe('MiniMax CN');
    expect(items[0]?.id).toBe('provider:minimax-cn');
    expect(items[0]?.description).toBe('每周 22%');
    expect(items[0]?.stateLabel).toBe('正常');
    expect(items[0]?.tooltip).toContain('⟳ 2026-11-18 18:43:00');
    expect(items[0]?.action?.kind).toBe('openDashboard');
    expect(items[0]?.children.map((item) => item.label)).toEqual([
      '5 小时', '每周', '视频', '到期',
    ]);
    expect(items[0]?.children[0]?.description).toBe('剩余 100% · 已使用 0%');
    expect(items[0]?.children[1]?.description).toBe('剩余 22% · 已使用 78%');
    expect(items[0]?.children[2]?.description).toBe('剩余 3/3 次 · 已使用 0 次');
  });

  it('lists media model rows but not MiniMax text-model rows', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [],
              models: [
                { model: 'video', remaining: 3, total: 3, used: 0, remainingPercent: 100 },
                {
                  model: 'MiniMax-M2.7',
                  remaining: 50,
                  total: 100,
                  used: 50,
                  remainingPercent: 50,
                },
              ],
            },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const labels = (items[0]?.children ?? []).map((child) => child.label);
    expect(labels).toContain('视频');
    expect(labels).not.toContain('MiniMax-M2.7');
  });

  it('shows the days remaining beside the MiniMax subscription expiry', () => {
    const now = Date.parse('2026-11-20T00:00:00.000Z');
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [], models: [] },
          },
          'minimax.subscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { expiresAt: now + 10 * 86_400_000, planName: null },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
      now,
    });

    const expiry = items[0]?.children.find((child) => child.label === '到期');
    expect(expiry?.description).toBe('2026-11-30 08:00 · 剩余 10天');
    expect(expiry?.tooltip).toContain('剩余 10天');
  });

  it('shows the days remaining beside the Qwen Token Plan expiry', () => {
    const now = Date.parse('2026-11-20T00:00:00.000Z');
    const items = buildOverviewItems({
      snapshots: {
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
          'qwen.tokenPlanSubscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              status: 'active',
              specCode: null,
              expiresAt: now + 5 * 86_400_000,
              remainingDays: 5,
            },
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
      now,
    });

    const expiry = items[0]?.children
      .flatMap((child) => child.children)
      .find((child) => child.label === '到期');
    expect(expiry?.description).toBe('2026-11-25 08:00 · 剩余 5天');
  });

  it('renders the captured MiniMax video quota as three of three remaining', () => {
    const fixture = loadFixture('minimax-cn', 'minimax.plan', 'standard') as {
      response: unknown;
    };
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: readMiniMaxPlan(fixture.response),
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const video = items[0]?.children.find((child) => child.label === '视频');
    expect(video?.description).toBe('剩余 3/3 次 · 已使用 0 次');
    expect(video?.state).toBe('positive');
  });

  it('uses the unrounded percentage for the tone so 9.6% is a warning below a 10% threshold', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 9.6, resetAt: null, unlimited: false },
                { window: 'weekly', remainingPercent: 80, resetAt: null, unlimited: false },
              ],
              models: [],
            },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 10,
    });
    expect(items[0]?.state).toBe('warning');
    const fiveHour = items[0]?.children.find((child) => child.id === 'provider:minimax-cn:window:fiveHour');
    expect(fiveHour?.state).toBe('warning');
    expect(fiveHour?.description).toContain('10%');
  });

  it('does not mark a sub-1% window as exhausted', () => {
    const items = buildOverviewItems({
      snapshots: {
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
            data: { windows: [{ cycle: 'monthly', usedRatio: 0.996, resetAt: null }] },
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 10,
    });
    const group = items[0]?.children.find((child) => child.id === 'provider:qwen:tokenPlanGroup');
    const child = group?.children.find((entry) => entry.id === 'provider:qwen:tokenPlan:monthly');
    expect(child?.description).not.toContain(t('quota.exhausted'));
    expect(child?.state).toBe('critical');
  });

  it('marks a blocked window and adds the media weekly row', () => {
    const items = buildOverviewItems({
      snapshots: {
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
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const children = items[0]?.children ?? [];
    expect(children.find((child) => child.label === '5 小时')?.description).toBe(
      '剩余 80% · 已使用 20% · 受每周额度限制',
    );
    expect(children.find((child) => child.label === '每周')?.description).toBe(
      '剩余 0% · 已使用 100% · 已用尽',
    );
    expect(children.find((child) => child.label === '视频 · 每周')?.description).toBe(
      '剩余 21/21 次 · 已使用 0 次',
    );
  });

  it('labels an empty media weekly window as exhausted, not blocked', () => {
    const items = buildOverviewItems({
      snapshots: {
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
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const weekly = items[0]?.children.find((child) => child.label === '视频 · 每周');
    expect(weekly?.description).toBe('剩余 0/21 次 · 已使用 21 次 · 已用尽');
    expect(weekly?.state).toBe('critical');
  });

  it('preserves provider order and separate DeepSeek currency balances', () => {
    const items = buildOverviewItems({
      snapshots: {
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              entries: [
                { currency: 'USD', total: 2, granted: 0, toppedUp: 2 },
                { currency: 'CNY', total: 13.69, granted: 0, toppedUp: 13.69 },
              ],
            },
          },
        }),
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              availableAmount: 1.25,
              availableCashAmount: 0.5,
              creditAmount: 0.75,
              quotaLimit: 100,
              currency: 'CNY',
            },
          },
        }),
      },
      configured: { deepseek: true, qwen: true },
      order: ['qwen', 'deepseek'],
      t,
      pricing: 'peak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items.map((item) => item.id)).toEqual([
      'provider:qwen',
      'provider:deepseek',
    ]);
    expect(items.map((item) => item.label)).toEqual(['Qwen', 'DeepSeek']);
    expect(items[0]?.description).toBe('¥1.25 CNY');
    expect(items[0]?.children.map((item) => item.label)).toEqual(['Account balance']);
    const balanceGroup = items[0]?.children[0];
    expect(balanceGroup?.children.map((item) => item.label)).toEqual([
      'Available balance',
      'Available cash',
      'Credit',
      'Quota limit',
    ]);
    expect(balanceGroup?.children.map((item) => item.description)).toEqual([
      '¥1.25 CNY',
      '¥0.50 CNY',
      '¥0.75 CNY',
      '¥100.00 CNY',
    ]);
    expect(items[1]?.description).toBe('CNY ¥13.69');
    expect(
      items[1]?.children.filter((item) => item.id.includes(':balance:')),
    ).toHaveLength(2);
    expect(items[1]?.children.find((item) => item.label === 'Peak hours')).toBeDefined();
  });

  it('shows the MiniMax account balance group', () => {
    const items = buildOverviewItems({
      snapshots: {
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
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const group = items[0]?.children.find(
      (child) => child.id === 'provider:minimax-cn:balanceGroup',
    );
    expect(group?.label).toBe('账户余额');
    expect(group?.description).toBe('¥1.00');
    expect(group?.children.map((child) => child.label)).toEqual([
      '可用余额',
      '现金余额',
      '代金券余额',
      '信用额度',
      '欠费',
    ]);
    expect(group?.children.map((child) => child.description)).toEqual([
      '¥1.00',
      '¥2.00',
      '¥3.00',
      '¥4.00',
      '¥5.00',
    ]);
  });

  it('shows an unlimited MiniMax window as Unlimited', () => {
    const items = buildOverviewItems({
      snapshots: {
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
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const weekly = items[0]?.children.find((child) => child.label === '每周');
    expect(weekly?.description).toBe('无限');
    expect(weekly?.state).toBe('positive');
  });

  it('shows the MiniMax plan name and expiry', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.subscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              expiresAt: Date.parse('2027-07-05T00:00:00Z'),
              planName: 'TokenPlanMax-年度会员',
            },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const children = items[0]?.children ?? [];
    expect(children.map((child) => child.label)).toEqual(['套餐', '到期']);
  });

  it('keeps MiniMax Global distinct from MiniMax CN', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-global': makeSnapshot('minimax-global', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 64, resetAt: null, unlimited: false },
              ],
              models: [],
            },
          },
        }),
      },
      configured: { 'minimax-global': true },
      order: ['minimax-global'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.id).toBe('provider:minimax-global');
    expect(items[0]?.label).toBe('MiniMax Global');
  });

  it('offers configuration when no provider is configured', () => {
    const items = buildOverviewItems({
      snapshots: {},
      configured: {},
      order: ['minimax-cn', 'deepseek', 'qwen'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    expect(items).toHaveLength(2);
    expect(items[0]?.label).toBe('🔑 配置服务商（中国大陆）');
    expect(items[0]?.action?.kind).toBe('configureProviders');
    expect(items[1]?.label).toBe('🌐 配置服务商（国际版）');
    expect(items[1]?.action?.kind).toBe('configureProvidersInternational');
  });

  it('keeps stale and failed states explicit', () => {
    const items = buildOverviewItems({
      snapshots: {
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'stale',
            fetchedAt: 'x',
            data: { entries: [{ currency: 'CNY', total: 8, granted: 0, toppedUp: 8 }] },
            reason: 'old',
          },
        }),
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'failed',
            error: { kind: 'network', message: 'error.network' },
          },
        }),
      },
      configured: { deepseek: true, qwen: true },
      order: ['deepseek', 'qwen'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    expect(items[0]?.state).toBe('stale');
    expect(items[0]?.stateLabel).toBe('数据已过期');
    expect(items[0]?.description).toBe('数据已过期');
    expect(items[1]?.state).toBe('failed');
    expect(items[1]?.stateLabel).toBe('获取失败');
    expect(items[1]?.description).toBe('获取失败');
  });

  it('names an expired Qianwen sign-in instead of a generic stale label', () => {
    const items = buildOverviewItems({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'stale',
            fetchedAt: 'x',
            data: {
              availableAmount: 0.38,
              availableCashAmount: 11,
              creditAmount: 0,
              quotaLimit: null,
              currency: 'CNY',
            },
            reason: 'error.qwen.loginExpired',
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.state).toBe('stale');
    expect(items[0]?.stateLabel).toBe('登录已过期');
    expect(items[0]?.description).toBe('登录已过期');
  });

  it('does not invent unsupported optional values', () => {
    const items = buildOverviewItems({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'unsupported',
            reason: 'not integrated',
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t: zh,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    expect(items[0]?.state).toBe('muted');
    expect(items[0]?.stateLabel).toBe('不支持');
    expect(items[0]?.description).toBe('');
    expect(items[0]?.children).toEqual([]);
  });
});

  it('adds Token Plan windows, plan, and expiry to the Qwen item', () => {
    const items = buildOverviewItems({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              availableAmount: 1.25,
              availableCashAmount: 0.5,
              creditAmount: 0.75,
              quotaLimit: null,
              currency: 'CNY',
            },
          },
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { cycle: 'monthly', usedRatio: 0.62, resetAt: Date.parse('2026-12-01T00:00:00Z') },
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
      },
      configured: { qwen: true },
      order: ['qwen'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.description).toBe('¥1.25 CNY · Token Plan 38%');
    expect(items[0]?.state).toBe('positive');
    const planGroup = items[0]?.children.find(
      (child) => child.id === 'provider:qwen:tokenPlanGroup',
    );
    const monthly = planGroup?.children.find(
      (child) => child.id === 'provider:qwen:tokenPlan:monthly',
    );
    expect(monthly?.description).toBe('Remaining 38% · Used 62%');
    expect(monthly?.tooltip).toContain('Next reset 2026-12-01 08:00');
    expect(planGroup?.children.map((child) => child.label)).toContain('Plan');
    expect(planGroup?.children.map((child) => child.label)).toContain('Expires');
  });

  it('marks an exhausted Qwen Token Plan window in the tree', () => {
    const items = buildOverviewItems({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [{ cycle: 'monthly', usedRatio: 1, resetAt: null }],
            },
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const planGroup = items[0]?.children.find(
      (child) => child.id === 'provider:qwen:tokenPlanGroup',
    );
    const monthly = planGroup?.children.find(
      (child) => child.id === 'provider:qwen:tokenPlan:monthly',
    );
    expect(monthly?.description).toBe('Remaining 0% · Used 100% · Exhausted');
    expect(monthly?.state).toBe('critical');
  });

  it('uses the long Chinese DeepSeek period in the tree', () => {
    const items = buildOverviewItems({
      snapshots: {
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { entries: [{ currency: 'CNY', total: 10 }] },
          },
        }),
      },
      configured: { deepseek: true },
      order: ['deepseek'],
      t: zh,
      pricing: 'peak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    const period = items[0]?.children.find(
      (child) => child.id === 'provider:deepseek:pricing',
    );
    expect(period?.label).toBe('高峰时段');
  });

  it('shows the unsubscribed state without inventing a window', () => {
    const items = buildOverviewItems({
      snapshots: {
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
          'qwen.tokenPlanSubscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { status: 'none', specCode: null, expiresAt: null, remainingDays: null },
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.description).toBe('¥1.00 CNY');
    const planGroup = items[0]?.children.find(
      (child) => child.id === 'provider:qwen:tokenPlanGroup',
    );
    expect(planGroup?.children.map((child) => child.label)).toContain(
      'No Token Plan subscription',
    );
    expect(planGroup?.children.some((child) => child.id.includes('tokenPlan:'))).toBe(false);
  });

it('marks the Qwen node failed when a Token Plan fails but the balance is live', () => {
  const items = buildOverviewItems({
    snapshots: {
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
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
    },
    configured: { qwen: true },
    order: ['qwen'],
    t,
    pricing: 'offPeak',
    timeZone: 'Asia/Shanghai',
    warningThresholdPercent: 20,
  });

  expect(items[0]?.state).toBe('failed');
  expect(items[0]?.stateLabel).toBe('Failed');
  expect(items[0]?.description).toBe('Failed');
});

it('labels a failed Qwen Token Plan subscription with its own capability', () => {
  const items = buildOverviewItems({
    snapshots: {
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
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.5, resetAt: null }] },
        },
        'qwen.tokenPlanSubscription': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      }),
    },
    configured: { qwen: true },
    order: ['qwen'],
    t,
    pricing: 'offPeak',
    timeZone: 'Asia/Shanghai',
    warningThresholdPercent: 20,
  });

  const group = items[0]?.children.find((child) => child.id === 'provider:qwen:tokenPlanGroup');
  const row = group?.children.find((child) => child.state === 'failed');
  expect(row?.id).toBe('provider:qwen:tokenPlanSubscriptionFailed');
  expect(row?.label).toBe(t('capability.qwen.tokenPlanSubscription'));
  expect(row?.description).toBe(t('error.network'));
});

it('keeps a stale Qwen balance explicit when Token Plan windows are present', () => {
  const items = buildOverviewItems({
    snapshots: {
      qwen: makeSnapshot('qwen', {
        'qwen.accountBalance': {
          kind: 'stale',
          fetchedAt: 'x',
          data: {
            availableAmount: 1,
            availableCashAmount: 1,
            creditAmount: 0,
            quotaLimit: null,
            currency: 'CNY',
          },
          reason: 'error.network',
        },
        'qwen.tokenPlan': {
          kind: 'ok',
          fetchedAt: 'x',
          data: { windows: [{ cycle: 'monthly', usedRatio: 0.5, resetAt: null }] },
        },
      }),
    },
    configured: { qwen: true },
    order: ['qwen'],
    t,
    pricing: 'offPeak',
    timeZone: 'Asia/Shanghai',
    warningThresholdPercent: 20,
  });

  expect(items[0]?.state).toBe('stale');
  expect(items[0]?.stateLabel).toBe('Stale');
  expect(items[0]?.description).toBe('Stale');
});

describe('MiniMax node aggregation', () => {
  const livePlan = {
    kind: 'ok' as const,
    fetchedAt: 'x',
    data: {
      windows: [{ window: 'fiveHour', remainingPercent: 90, resetAt: null, unlimited: false }],
      models: [],
    },
  };

  const build = (capabilities: Parameters<typeof makeSnapshot>[1]) =>
    buildOverviewItems({
      snapshots: { 'minimax-cn': makeSnapshot('minimax-cn', capabilities) },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

  it('marks the node failed when the subscription fails but the Token Plan is live', () => {
    const items = build({
      'minimax.plan': livePlan,
      'minimax.subscription': {
        kind: 'failed',
        error: { kind: 'network', message: 'error.network' },
      },
    });

    expect(items[0]?.state).toBe('failed');
    expect(items[0]?.stateLabel).toBe(t('state.failed'));
    expect(items[0]?.description).toBe(t('state.failed'));
    expect(items[0]?.tooltip).toContain(t('error.network'));
  });

  it('lists a failed MiniMax account balance as its own failed row', () => {
    const items = build({
      'minimax.plan': livePlan,
      'minimax.accountBalance': {
        kind: 'failed',
        error: { kind: 'timeout', message: 'error.timeout' },
      },
    });

    expect(items[0]?.state).toBe('failed');
    const row = items[0]?.children.find((child) => child.state === 'failed');
    expect(row?.id).toBe('provider:minimax-cn:accountBalanceFailed');
    expect(row?.label).toBe(t('capability.minimax.accountBalance'));
    expect(row?.description).toBe(t('error.timeout'));
  });

  it('keeps a stale MiniMax subscription explicit when the Token Plan is live', () => {
    const items = build({
      'minimax.plan': livePlan,
      'minimax.subscription': {
        kind: 'stale',
        fetchedAt: 'x',
        data: { expiresAt: null, planName: null },
        reason: 'error.network',
      },
    });

    expect(items[0]?.state).toBe('stale');
    expect(items[0]?.stateLabel).toBe(t('state.stale'));
    expect(items[0]?.description).toBe(t('state.stale'));
  });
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

  it('lists the monthly MCP tool allowance as a tree child without affecting the node tone', () => {
    const items = buildOverviewItems({
      snapshots: {
        glm: makeSnapshot('glm', {
          'glm.plan': {
            kind: 'ok',
            fetchedAt: '2026-12-14T06:00:00.000Z',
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
                {
                  window: 'weekly',
                  remainingPercent: 99,
                  remainingPercentSource: 'field',
                  resetAt: null,
                  total: null,
                  used: null,
                  remaining: null,
                },
                {
                  window: 'toolMonthly',
                  remainingPercent: null,
                  remainingPercentSource: null,
                  resetAt: null,
                  total: 500,
                  used: 380,
                  remaining: 120,
                },
              ],
            },
          },
        }),
      },
      configured: { glm: true },
      order: ['glm'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const row = items[0]?.children.find((child) => child.id === 'provider:glm:window:toolMonthly');
    expect(row?.label).toBe(t('dashboard.glm.mcpQuota'));
    expect(row?.description).toBe(`120/500 ${t('tooltip.times')}`);
    expect(items[0]?.state).toBe('positive');
  });

  it('lists the GLM billing period as a child row', () => {
    const items = buildOverviewItems({
      snapshots: { glm: makeSnapshot('glm', { 'glm.plan': glmPlan }) },
      configured: { glm: true },
      order: ['glm'],
      t,
      pricing: 'offPeak',
      glmPeriod: 'peak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const row = items[0]?.children.find((child) => child.id === 'provider:glm:pricing');
    expect(row?.label).toBe(t('hours.peakPeriod'));
  });
});

describe('buildOverviewItems resilience', () => {
  it('renders a partial cached Qwen balance without crashing', () => {
    const items = buildOverviewItems({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { availableAmount: 1, currency: 'CNY' },
          },
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [null, { cycle: 'monthly' }] },
          },
          'qwen.tokenPlanSubscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { status: 'active' },
          },
        }),
      },
      configured: { qwen: true },
      order: ['qwen'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.label).toBe('Qwen');
    expect(items[0]?.description).toContain('¥1.00');
    expect(items[0]?.children.map((child) => child.id)).toEqual(['provider:qwen:balanceGroup']);
  });

  it('renders malformed DeepSeek entries and MiniMax balances without crashing', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [null], models: [] },
          },
          'minimax.accountBalance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { availableAmount: 2, currency: 'CNY' },
          },
          'minimax.subscription': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { planName: 123 },
          },
        }),
        deepseek: makeSnapshot('deepseek', {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { available: true },
          },
        }),
      },
      configured: { 'minimax-cn': true, deepseek: true },
      order: ['minimax-cn', 'deepseek'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items.map((item) => item.id)).toEqual(['provider:minimax-cn', 'provider:deepseek']);
    expect(
      items[0]?.children.find((child) => child.id.endsWith('balanceGroup'))?.description,
    ).toBe('¥2.00');
    expect(
      items[1]?.children.some((child) => child.id.startsWith('provider:deepseek:balance:')),
    ).toBe(false);
  });

  it('renders a malformed cached GLM plan without crashing', () => {
    const items = buildOverviewItems({
      snapshots: {
        glm: makeSnapshot('glm', {
          'glm.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { level: 123, windows: 'bad' },
          },
        }),
      },
      configured: { glm: true },
      order: ['glm'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });

    expect(items[0]?.label).toBe('GLM');
    expect(items[0]?.children.some((child) => child.id === 'provider:glm:plan')).toBe(false);
    expect(items[0]?.children.some((child) => child.id === 'provider:glm:pricing')).toBe(true);
    expect(items[0]?.description ?? '').not.toContain('undefined');
    expect(items[0]?.description ?? '').not.toContain('NaN');
  });
});

describe('overview percentage clamping', () => {
  it('clamps an out-of-range cached share to 100%', () => {
    const items = buildOverviewItems({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 131, resetAt: null, unlimited: false },
              ],
              models: [],
            },
          },
        }),
      },
      configured: { 'minimax-cn': true },
      order: ['minimax-cn'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
      lastRefreshIso: '2026-11-18T10:43:00.000Z',
    });
    const windowItem = items[0]!.children.find(
      (child) => child.id === 'provider:minimax-cn:window:fiveHour',
    );
    expect(windowItem?.description).toContain('100%');
    expect(windowItem?.description).not.toContain('131%');
  });
});

describe('QwenCloud overview', () => {
  it('shows the three QwenCloud windows and the tightest share in the node', () => {
    const items = buildOverviewItems({
      snapshots: {
        'qwen-global': makeSnapshot('qwen-global', {
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { cycle: 'fiveHour', usedRatio: 0.15, resetAt: null },
                { cycle: 'weekly', usedRatio: 0.5, resetAt: null },
                { cycle: 'monthly', usedRatio: 0.9, resetAt: null },
              ],
            },
          },
        }),
      },
      configured: { 'qwen-global': true },
      order: ['qwen-global'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const node = items[0];
    expect(node?.id).toBe('provider:qwen-global');
    expect(node?.label).toBe('QwenCloud');
    expect(node?.description).toBe(`${t('dashboard.qwen.tokenPlanSection')} 10%`);
    expect(node?.state).toBe('warning');
    expect(node?.children.map((child) => child.id)).toEqual([
      'provider:qwen-global:window:fiveHour',
      'provider:qwen-global:window:weekly',
      'provider:qwen-global:window:monthly',
    ]);
    expect(node?.children.map((child) => child.label)).toEqual([
      t('tooltip.window.fiveHour'),
      t('tooltip.window.weekly'),
      t('tooltip.window.monthly'),
    ]);
    expect(node?.children[0]?.description).toBe('Remaining 85% · Used 15%');
  });

  it('names the CLI login hint when QwenCloud fails', () => {
    const items = buildOverviewItems({
      snapshots: {
        'qwen-global': makeSnapshot('qwen-global', {
          'qwen.tokenPlan': {
            kind: 'failed',
            error: { kind: 'auth', message: 'error.qwenCloud.loginRequired' },
          },
        }),
      },
      configured: { 'qwen-global': true },
      order: ['qwen-global'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const node = items[0];
    expect(node?.state).toBe('failed');
    expect(node?.tooltip).toContain(t('error.qwenCloud.loginRequired'));
    expect(node?.children).toEqual([]);
  });

  it('colours a window by the configured critical threshold', () => {
    const stateFor = (remainingPercent: number, criticalThresholdPercent: number) =>
      buildOverviewItems({
        snapshots: {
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
        configured: { 'minimax-cn': true },
        order: ['minimax-cn'],
        t,
        pricing: 'offPeak',
        timeZone: 'Asia/Shanghai',
        warningThresholdPercent: 20,
        criticalThresholdPercent,
      })[0]?.state;

    expect(stateFor(8, 3)).toBe('warning');
    expect(stateFor(8, 8)).toBe('critical');
    expect(stateFor(9, 8)).toBe('warning');
  });
});

describe('Kimi Coding Plan overview', () => {
  it('summarizes the tightest window and lists the windows and booster', () => {
    const items = buildOverviewItems({
      snapshots: {
        kimi: makeSnapshot('kimi', {
          'kimi.usage': {
            kind: 'ok',
            fetchedAt: 'x',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 84, resetAt: null },
                { window: 'weekly', remainingPercent: 50, resetAt: null },
              ],
              booster: { remaining: 20, currency: 'CNY' },
            },
          },
        }),
      },
      configured: { kimi: true },
      order: ['kimi'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const node = items[0];
    expect(node?.id).toBe('provider:kimi');
    expect(node?.label).toBe('Kimi');
    expect(node?.description).toBe(`${t('tooltip.window.weekly')} 50%`);
    expect(node?.state).toBe('positive');
    expect(node?.children.map((child) => child.id)).toEqual([
      'provider:kimi:booster',
      'provider:kimi:window:fiveHour',
      'provider:kimi:window:weekly',
    ]);
    expect(node?.children[0]?.description).toBe('¥20.00');
  });
});

describe('Moonshot overview', () => {
  it('summarizes the available balance and lists the three amount rows', () => {
    const items = buildOverviewItems({
      snapshots: {
        moonshot: makeSnapshot('moonshot', {
          'moonshot.balance': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { available: 65, voucher: 15, cash: 50 },
          },
        }),
      },
      configured: { moonshot: true },
      order: ['moonshot'],
      t,
      pricing: 'offPeak',
      timeZone: 'Asia/Shanghai',
      warningThresholdPercent: 20,
    });
    const node = items[0];
    expect(node?.id).toBe('provider:moonshot');
    expect(node?.label).toBe('Moonshot');
    expect(node?.description).toBe('CNY ¥65.00');
    expect(node?.state).toBe('positive');
    expect(node?.children.map((child) => child.id)).toEqual([
      'provider:moonshot:balance:available',
      'provider:moonshot:balance:voucher',
      'provider:moonshot:balance:cash',
    ]);
    expect(node?.children[0]?.description).toBe('¥65.00');
  });
});
