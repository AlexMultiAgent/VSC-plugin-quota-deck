import { describe, expect, it } from 'vitest';
import { translatorFor } from '../localization';
import {
  deepSeekBalanceEntries,
  escapeHtml,
  formatCompactDuration,
  formatDateTime,
  formatDateTimeWithSeconds,
  formatDuration,
  formatExpiryRemaining,
  formatMoney,
  formatRemainingDays,
  formatWeeklyAllowance,
  formatWeeklyTotal,
  glmQuotaWindows,
  isQuotaExhausted,
  kimiBoosterView,
  kimiQuotaWindows,
  moonshotBalanceView,
  pickTightestWindow,
  providerDisplayName,
  qwenTokenPlanWindows,
  quotaStateText,
  selectPrimaryCurrency,
  staleStateLabel,
  staleStateMessage,
} from './display';
import { makeSnapshot } from '../test/helpers/snapshot';

describe('formatMoney', () => {
  it('renders CNY with the yuan symbol', () => {
    expect(formatMoney(112.8, 'CNY')).toBe('¥112.80');
  });
  it('renders USD with the dollar symbol', () => {
    expect(formatMoney(12.3, 'USD')).toBe('$12.30');
  });

  it('renders every other currency with its ISO code', () => {
    expect(formatMoney(12.3, 'EUR')).toBe('EUR 12.30');
  });

  it('renders a dash for an amount that is not a finite number', () => {
    expect(formatMoney(Number.NaN, 'CNY')).toBe('—');
    expect(formatMoney(undefined as unknown as number, 'CNY')).toBe('—');
    expect(formatMoney(1, undefined as unknown as string)).toBe('—');
  });
});

describe('formatWeeklyTotal', () => {
  it('renders the weekly allowance in base-100 points', () => {
    expect(formatWeeklyTotal(1500)).toBe('150%');
    expect(formatWeeklyTotal(1250)).toBe('125%');
  });

  it('pairs the total with the multiplier that produced it', () => {
    expect(formatWeeklyAllowance(1500)).toBe('150% · 1.5×');
  });
});

describe('selectPrimaryCurrency', () => {
  it('prefers CNY', () => {
    expect(selectPrimaryCurrency(['USD', 'CNY', 'EUR'])).toBe('CNY');
  });

  it('prefers USD over EUR', () => {
    expect(selectPrimaryCurrency(['EUR', 'USD'])).toBe('USD');
  });

  it('falls back to the remaining currencies in ascending code order', () => {
    expect(selectPrimaryCurrency(['EUR', 'JPY'])).toBe('EUR');
  });

  it('returns undefined when there is no currency', () => {
    expect(selectPrimaryCurrency([])).toBeUndefined();
  });
});

describe('providerDisplayName', () => {
  it('names every provider', () => {
    expect(providerDisplayName('minimax-cn')).toBe('MiniMax CN');
    expect(providerDisplayName('minimax-global')).toBe('MiniMax Global');
    expect(providerDisplayName('deepseek')).toBe('DeepSeek');
    expect(providerDisplayName('qwen')).toBe('Qwen');
  });
});

describe('pickTightestWindow', () => {
  const window = (remainingPercent: number | null, unlimited = false) => ({
    remainingPercent,
    unlimited,
  });

  it('picks the window with the least quota left', () => {
    expect(pickTightestWindow([window(40), window(12)])?.remainingPercent).toBe(12);
  });

  it('ignores unlimited windows', () => {
    expect(pickTightestWindow([window(5, true), window(30)])?.remainingPercent).toBe(30);
  });

  it('ignores windows without a percentage', () => {
    expect(pickTightestWindow([window(null), window(30)])?.remainingPercent).toBe(30);
  });

  it('returns undefined when no window qualifies', () => {
    expect(pickTightestWindow([window(null)])).toBeUndefined();
  });
});

const zh = translatorFor('zh-CN');
const en = translatorFor('en-US');
const DAY = 86_400_000;
const now = Date.parse('2026-11-20T00:00:00.000Z');

describe('formatExpiryRemaining', () => {
  it('rounds a partial day up', () => {
    expect(formatExpiryRemaining(now + 10 * DAY + 1, now, zh)).toBe('剩余 11天');
  });

  it('uses the short day unit in English', () => {
    expect(formatExpiryRemaining(now + 10 * DAY, now, en)).toBe('Remaining 10d');
  });

  it('marks an expired subscription', () => {
    expect(formatExpiryRemaining(now - 1, now, zh)).toBe('已过期');
    expect(formatExpiryRemaining(now - 1, now, en)).toBe('Expired');
  });

  it('formats an explicit day count', () => {
    expect(formatRemainingDays(7, zh)).toBe('剩余 7天');
  });
});

describe('formatDateTime', () => {
  it('formats an instant in the requested time zone', () => {
    expect(
      formatDateTime(Date.parse('2026-11-20T10:00:00.000Z'), 'Asia/Shanghai'),
    ).toBe('2026-11-20 18:00');
  });
});

describe('formatDateTimeWithSeconds', () => {
  it('keeps the seconds of the instant', () => {
    expect(
      formatDateTimeWithSeconds(Date.parse('2026-11-20T10:00:42.000Z'), 'Asia/Shanghai'),
    ).toBe('2026-11-20 18:00:42');
  });
});

describe('formatCompactDuration', () => {
  it('keeps the minutes under a day, even at zero', () => {
    expect(formatCompactDuration(180 * 60_000)).toBe('3h0m');
    expect(formatCompactDuration(210 * 60_000)).toBe('3h30m');
  });

  it('renders days and hours for a span of a day or more', () => {
    expect(formatCompactDuration((6 * 24 + 22) * 3_600_000)).toBe('6d22h');
    expect(formatCompactDuration(24 * 3_600_000)).toBe('1d0h');
    expect(formatCompactDuration((24 + 1) * 3_600_000 + 30 * 60_000)).toBe('1d1h');
  });

  it('drops the hour below the first hour', () => {
    expect(formatCompactDuration(45 * 60_000)).toBe('45m');
  });

  it('clamps a span that has already passed to zero', () => {
    expect(formatCompactDuration(-1)).toBe('0m');
  });
});

describe('formatDuration', () => {
  it('renders hours and minutes in Chinese', () => {
    expect(formatDuration(210 * 60_000, zh)).toBe('3小时30分钟');
  });

  it('renders hours and minutes in English', () => {
    expect(formatDuration(210 * 60_000, en)).toBe('3h 30m');
  });

  it('renders days and hours in Chinese', () => {
    expect(formatDuration((6 * 24 + 23) * 3_600_000, zh)).toBe('6天23小时');
  });

  it('renders days and hours in English', () => {
    expect(formatDuration((6 * 24 + 23) * 3_600_000, en)).toBe('6d 23h');
  });

  it('clamps a span that has already passed to zero', () => {
    expect(formatDuration(-1, zh)).toBe('0分钟');
    expect(formatDuration(-1, en)).toBe('0m');
  });
});

describe('quotaStateText', () => {
  it('marks a window another exhausted window holds back', () => {
    expect(quotaStateText(true, 80, zh)).toBe('受每周额度限制');
    expect(quotaStateText(true, 80, en)).toBe('Blocked by weekly quota');
  });

  it('marks an empty window as exhausted', () => {
    expect(quotaStateText(false, 0, zh)).toBe('已用尽');
    expect(quotaStateText(false, 0, en)).toBe('Exhausted');
  });

  it('says nothing about a spendable window', () => {
    expect(quotaStateText(false, 42, zh)).toBe('');
  });
});

describe('escapeHtml', () => {
  it('escapes the characters that could break out of markup', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
    );
  });

  it('escapes an ampersand', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('escapes a single quote', () => {
    expect(escapeHtml("it's")).toBe('it&#39;s');
  });
});

describe('qwenTokenPlanWindows', () => {
  const snapshot = (windows: Array<{ cycle: 'monthly' | 'weekly'; usedRatio: number }>) =>
    makeSnapshot('qwen', {
      'qwen.tokenPlan': {
        kind: 'ok',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        data: { windows: windows.map((window) => ({ ...window, resetAt: null })) },
      },
    });

  it('turns the used ratio into the remaining share', () => {
    const windows = qwenTokenPlanWindows(snapshot([{ cycle: 'weekly', usedRatio: 0.25 }]));
    expect(windows[0]?.remainingPercent).toBe(75);
  });

  it('clamps a share that falls outside 0-100', () => {
    // A cached snapshot bypasses the parser, so the ratio can be out of range.
    const windows = qwenTokenPlanWindows(snapshot([{ cycle: 'weekly', usedRatio: 1.5 }]));
    expect(windows[0]?.remainingPercent).toBe(0);
  });

  it('returns no windows when the plan is missing', () => {
    expect(qwenTokenPlanWindows(undefined)).toEqual([]);
  });

  it('drops malformed cached windows instead of crashing', () => {
    const snapshot = makeSnapshot('qwen', {
      'qwen.tokenPlan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            null,
            {},
            { cycle: 'weekly' },
            { cycle: 'yearly', usedRatio: 0.5 },
            { cycle: 'monthly', usedRatio: 0.25, resetAt: 'bad' },
          ],
        },
      },
    });

    expect(qwenTokenPlanWindows(snapshot)).toEqual([
      { cycle: 'monthly', remainingPercent: 75, resetAt: null },
    ]);
  });

  it('returns no windows when the cached window list is not an array', () => {
    const snapshot = makeSnapshot('qwen', {
      'qwen.tokenPlan': { kind: 'ok', fetchedAt: 'x', data: { windows: 'bad' } },
    });
    expect(qwenTokenPlanWindows(snapshot)).toEqual([]);
  });
});

describe('deepSeekBalanceEntries', () => {
  it('drops malformed entries and keeps the usable rows', () => {
    expect(deepSeekBalanceEntries(undefined)).toEqual([]);
    expect(deepSeekBalanceEntries({ entries: null })).toEqual([]);
    expect(
      deepSeekBalanceEntries({
        entries: [
          null,
          { currency: 'CNY' },
          { currency: 'USD', total: 3, granted: 1, toppedUp: 2 },
        ],
      }),
    ).toEqual([{ currency: 'USD', total: 3, granted: 1, toppedUp: 2 }]);
  });
});

describe('glmQuotaWindows', () => {
  it('returns no windows when the cached plan or its windows list is malformed', () => {
    const snapshot = makeSnapshot('glm', {
      'glm.plan': { kind: 'ok', fetchedAt: 'x', data: { level: 'pro', windows: 'bad' } },
    });
    expect(glmQuotaWindows(snapshot, en)).toEqual([]);
    expect(glmQuotaWindows(undefined, en)).toEqual([]);
  });

  it('drops malformed cached windows and normalizes non-finite numbers', () => {
    const snapshot = makeSnapshot('glm', {
      'glm.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          level: 'pro',
          windows: [
            null,
            {},
            { window: 'yearly', remainingPercent: 50 },
            {
              window: 'fiveHour',
              remainingPercent: Number.NaN,
              remainingPercentSource: 'field',
              resetAt: Number.POSITIVE_INFINITY,
              total: 10,
              used: 2,
              remaining: 8,
            },
            {
              window: 'toolMonthly',
              remainingPercent: null,
              remainingPercentSource: null,
              resetAt: null,
              total: 500,
              used: 20,
              remaining: 480,
            },
          ],
        },
      },
    });

    const windows = glmQuotaWindows(snapshot, en);
    expect(windows).toHaveLength(2);
    expect(windows[0]).toMatchObject({
      key: 'fiveHour',
      remainingPercent: null,
      resetAt: null,
      unlimited: false,
    });
    expect(windows[1]).toMatchObject({
      key: 'toolMonthly',
      remainingPercent: null,
      quantity: { remaining: 480, total: 500, label: '480/500 uses' },
    });
  });

  it('labels an exhausted GLM tool allowance as exhausted', () => {
    const snapshot = makeSnapshot('glm', {
      'glm.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          level: 'pro',
          windows: [
            {
              window: 'toolMonthly',
              remainingPercent: null,
              remainingPercentSource: null,
              resetAt: null,
              total: 500,
              used: 500,
              remaining: 0,
            },
          ],
        },
      },
    });

    const windows = glmQuotaWindows(snapshot, en);
    expect(windows[0]?.quantity).toMatchObject({
      remaining: 0,
      total: 500,
      label: '0/500 uses Exhausted',
    });
  });

  it('drops a duplicated cached window kind', () => {
    const snapshot = makeSnapshot('glm', {
      'glm.plan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          level: 'pro',
          windows: [
            {
              window: 'weekly',
              remainingPercent: 80,
              remainingPercentSource: 'field',
              resetAt: null,
              total: null,
              used: null,
              remaining: null,
            },
            {
              window: 'weekly',
              remainingPercent: 60,
              remainingPercentSource: 'field',
              resetAt: null,
              total: null,
              used: null,
              remaining: null,
            },
          ],
        },
      },
    });

    const windows = glmQuotaWindows(snapshot, en);
    expect(windows.map((window) => window.key)).toEqual(['weekly']);
    expect(windows[0]?.remainingPercent).toBe(80);
  });
});

describe('staleStateLabel', () => {
  it('names an expired sign-in even when another capability went stale first', () => {
    const t = translatorFor('en-US');
    expect(
      staleStateLabel(
        [
          { kind: 'stale', fetchedAt: 'x', data: {}, reason: 'error.network' },
          { kind: 'stale', fetchedAt: 'x', data: {}, reason: 'error.qwen.loginExpired' },
        ],
        t,
      ),
    ).toBe(t('state.loginExpired'));
  });
});

describe('QwenCloud display helpers', () => {
  it('names QwenCloud and keeps five-hour windows in snapshot order', () => {
    expect(providerDisplayName('qwen-global')).toBe('QwenCloud');
    const snapshot = makeSnapshot('qwen-global', {
      'qwen.tokenPlan': {
        kind: 'ok',
        fetchedAt: 'x',
        data: {
          windows: [
            { cycle: 'fiveHour', usedRatio: 0.25, resetAt: 123 },
            { cycle: 'weekly', usedRatio: 0.5, resetAt: null },
            { cycle: 'monthly', usedRatio: 0.75, resetAt: null },
          ],
        },
      },
    });
    expect(qwenTokenPlanWindows(snapshot)).toEqual([
      { cycle: 'fiveHour', remainingPercent: 75, resetAt: 123 },
      { cycle: 'weekly', remainingPercent: 50, resetAt: null },
      { cycle: 'monthly', remainingPercent: 25, resetAt: null },
    ]);
  });
});

describe('kimiQuotaWindows', () => {
  const kimiSnapshot = (windows: unknown) =>
    makeSnapshot('kimi', {
      'kimi.usage': { kind: 'ok', fetchedAt: 'x', data: { windows, booster: null } },
    });

  it('returns no windows when the snapshot or its window list is missing', () => {
    expect(kimiQuotaWindows(undefined, en)).toEqual([]);
    expect(kimiQuotaWindows(kimiSnapshot('bad'), en)).toEqual([]);
  });

  it('maps the four window kinds with spelled-out labels and compact short labels', () => {
    const windows = kimiQuotaWindows(
      kimiSnapshot([
        { window: 'fiveHour', remainingPercent: 84, resetAt: 123 },
        { window: 'weekly', remainingPercent: 50, resetAt: null },
        { window: 'monthlyTotal', remainingPercent: 70, resetAt: null },
        { window: 'monthlyCode', remainingPercent: 60, resetAt: 456 },
      ]),
      en,
    );
    expect(windows.map((window) => window.key)).toEqual([
      'fiveHour',
      'weekly',
      'monthlyTotal',
      'monthlyCode',
    ]);
    expect(windows[0]).toMatchObject({
      label: en('tooltip.window.fiveHour'),
      remainingPercent: 84,
      resetAt: 123,
      rolling: true,
      unlimited: false,
      blocked: false,
      quantity: null,
    });
    expect(windows[0]?.shortLabel).toBeUndefined();
    expect(windows[1]).toMatchObject({
      label: en('tooltip.window.weekly'),
      shortLabel: en('statusBar.window.weekly'),
      remainingPercent: 50,
    });
    expect(windows[2]).toMatchObject({
      label: en('dashboard.kimi.monthlyTotal'),
      shortLabel: en('statusBar.kimi.monthlyTotal'),
    });
    expect(windows[3]).toMatchObject({
      label: en('dashboard.kimi.monthlyCode'),
      shortLabel: en('statusBar.kimi.monthlyCode'),
      resetAt: 456,
    });
  });

  it('drops malformed cached entries and normalizes non-finite resets without throwing', () => {
    const windows = kimiQuotaWindows(
      kimiSnapshot([
        null,
        {},
        { window: 'yearly', remainingPercent: 50 },
        { window: 'fiveHour', remainingPercent: Number.NaN, resetAt: Number.POSITIVE_INFINITY },
        { window: 'weekly', remainingPercent: 50, resetAt: Number.POSITIVE_INFINITY },
      ]),
      en,
    );
    expect(windows.map((window) => window.key)).toEqual(['weekly']);
    expect(windows[0]?.resetAt).toBeNull();
  });
});

describe('kimiBoosterView', () => {
  it('returns the remaining booster allowance', () => {
    const snapshot = makeSnapshot('kimi', {
      'kimi.usage': {
        kind: 'ok',
        fetchedAt: 'x',
        data: { windows: [], booster: { remaining: 20, currency: 'CNY' } },
      },
    });
    expect(kimiBoosterView(snapshot)).toEqual({ remaining: 20, currency: 'CNY' });
  });

  it('returns null for a missing or partial booster', () => {
    expect(kimiBoosterView(undefined)).toBeNull();
    expect(
      kimiBoosterView(
        makeSnapshot('kimi', {
          'kimi.usage': { kind: 'ok', fetchedAt: 'x', data: { windows: [], booster: null } },
        }),
      ),
    ).toBeNull();
    expect(
      kimiBoosterView(
        makeSnapshot('kimi', {
          'kimi.usage': {
            kind: 'ok',
            fetchedAt: 'x',
            data: { windows: [], booster: { remaining: 'x', currency: 'CNY' } },
          },
        }),
      ),
    ).toBeNull();
  });
});

describe('moonshotBalanceView', () => {
  const snapshot = (data: unknown) =>
    makeSnapshot('moonshot', {
      'moonshot.balance': { kind: 'ok', fetchedAt: 'x', data },
    });

  it('labels the CN and global balances and reads the three amounts', () => {
    expect(
      moonshotBalanceView('moonshot', snapshot({ available: 65, voucher: 15, cash: 50 })),
    ).toEqual({ currency: 'CNY', available: 65, voucher: 15, cash: 50 });
    expect(
      moonshotBalanceView('moonshot-global', snapshot({ available: 5, voucher: 1, cash: 4 })),
    ).toEqual({ currency: 'USD', available: 5, voucher: 1, cash: 4 });
  });

  it('tolerates a partial cached balance without throwing', () => {
    expect(moonshotBalanceView('moonshot', snapshot({ available: 12, voucher: 2 }))).toEqual({
      currency: 'CNY',
      available: 12,
      voucher: 2,
      cash: null,
    });
    expect(moonshotBalanceView('moonshot', snapshot({ voucher: 2 }))).toBeUndefined();
    expect(moonshotBalanceView('moonshot', undefined)).toBeUndefined();
  });
});

describe('quota-exhausted stale wording', () => {
  const t = translatorFor('en-US');
  const exhausted = {
    kind: 'stale' as const,
    fetchedAt: 'x',
    data: null,
    reason: 'error.quotaExhausted.fiveHour',
  };

  it('names quota exhaustion when the replacing reason is an exhausted refusal', () => {
    expect(staleStateLabel([exhausted], t)).toBe(t('state.quotaExhausted'));
    expect(staleStateMessage([exhausted], t)).toBe(t('error.quotaExhausted.fiveHour'));
  });

  it('keeps the sign-in expiry precedence when both appear', () => {
    const expired = {
      kind: 'stale' as const,
      fetchedAt: 'x',
      data: null,
      reason: 'error.qwen.loginExpired',
    };
    expect(staleStateLabel([exhausted, expired], t)).toBe(t('state.loginExpired'));
    expect(staleStateMessage([exhausted, expired], t)).toBe(t('state.loginExpiredHint'));
  });

  it('keeps the generic wording for another stale reason', () => {
    const network = { kind: 'stale' as const, fetchedAt: 'x', data: null, reason: 'error.network' };
    expect(staleStateLabel([network], t)).toBe(t('state.stale'));
    expect(staleStateMessage([network], t)).toBe(t('state.stale'));
  });

  it('classifies only the three exhausted reason keys', () => {
    expect(isQuotaExhausted('error.quotaExhausted.monthly')).toBe(true);
    expect(isQuotaExhausted('error.quotaExhausted.credit')).toBe(true);
    expect(isQuotaExhausted('error.network')).toBe(false);
    expect(isQuotaExhausted(undefined)).toBe(false);
  });
});
