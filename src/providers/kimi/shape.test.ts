import { describe, expect, it } from 'vitest';
import { quotaExhaustedKind, readKimiUsage } from './shape';

// Synthetic shapes reconstructed from the community evidence recorded in
// docs/contracts/kimi.md — no captured fixture exists for this provider yet.
describe('readKimiUsage (community-evidence reconstruction)', () => {
  it('reads the snake_case usages generation (used_ratio is a used share)', () => {
    const usage = readKimiUsage({
      usages: {
        limit_5h: { used_ratio: 0.1631, reset_time: '2026-12-30T10:00:00.000Z' },
        limit_7d: { used_ratio: 0.5, reset_time: '2027-01-02T00:00:00.000Z' },
      },
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'weekly']);
    expect(usage.windows[0]!.remainingPercent).toBeCloseTo(83.69, 2);
    expect(usage.windows[1]!.remainingPercent).toBe(50);
    expect(usage.windows[0]!.resetAt).toBe(Date.parse('2026-12-30T10:00:00.000Z'));
    expect(usage.booster).toBeNull();
  });

  it('keeps both monthly fields as separate windows in fixed order', () => {
    const usage = readKimiUsage({
      usages: {
        limit_month_code: { used_ratio: 0.1, reset_time: '2027-01-01T00:00:00.000Z' },
        limit_month_total: { used_ratio: 0.2, reset_time: '2027-01-01T00:00:00.000Z' },
        limit_5h: { used_ratio: 0.3, reset_time: '2026-12-30T10:00:00.000Z' },
      },
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'monthlyTotal', 'monthlyCode']);
    expect(usage.windows[1]!.remainingPercent).toBeCloseTo(80, 5);
    expect(usage.windows[2]!.remainingPercent).toBeCloseTo(90, 5);
  });

  it('clamps an out-of-range ratio to 0..100', () => {
    const usage = readKimiUsage({
      usages: { limit_5h: { used_ratio: 1.2 }, limit_7d: { used_ratio: -0.1 } },
    });
    expect(usage.windows[0]!.remainingPercent).toBe(0);
    expect(usage.windows[1]!.remainingPercent).toBe(100);
  });

  it('reads the legacy camelCase usage and limits generation (string numbers)', () => {
    const usage = readKimiUsage({
      usage: { limit: '100', used: '30', remaining: '70', resetTime: '2027-01-01T00:00:00.000Z' },
      limits: [
        {
          window: { duration: 300, timeUnit: 'TIME_UNIT_MINUTE' },
          detail: { limit: '10', used: '4', remaining: '6', resetTime: '2026-12-30T08:00:00.000Z' },
        },
      ],
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'weekly']);
    expect(usage.windows[0]!.remainingPercent).toBeCloseTo(60, 5);
    expect(usage.windows[1]!.remainingPercent).toBeCloseTo(70, 5);
    expect(usage.windows[1]!.resetAt).toBe(Date.parse('2027-01-01T00:00:00.000Z'));
  });

  it('reads the booster wallet as major units from the 1e6 fixed point', () => {
    const usage = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0 } },
      booster_wallet: {
        status: 'STATUS_ENABLED',
        balance: { type: 'BOOSTER', amount: 50_000_000, amountLeft: 20_000_000 },
        monthlyUsed: 0,
        monthlyChargeLimit: { currency: 'CNY', priceInCents: '1000' },
        monthlyChargeLimitEnabled: true,
      },
    });
    expect(usage.booster).toEqual({ remaining: 20, currency: 'CNY' });
  });

  it('drops a garbage reset string instead of producing NaN', () => {
    const usage = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0.1, reset_time: 'soon' } },
    });
    expect(usage.windows[0]!.resetAt).toBeNull();
  });

  it('accepts epoch seconds, epoch millis and reset_at, and drops a missing reset', () => {
    const usage = readKimiUsage({
      usages: {
        limit_5h: { used_ratio: 0.1, reset_time: 1_767_182_400 },
        limit_7d: { used_ratio: 0.1, reset_at: 1_767_182_400_000 },
        limit_month_total: { used_ratio: 0.1 },
      },
    });
    expect(usage.windows[0]!.resetAt).toBe(1_767_182_400_000);
    expect(usage.windows[1]!.resetAt).toBe(1_767_182_400_000);
    expect(usage.windows[2]!.resetAt).toBeNull();
  });

  it('skips entries without a usable ratio and rejects a payload with no known container', () => {
    expect(
      readKimiUsage({ usages: { limit_5h: {}, limit_7d: { used_ratio: 0.25 } } }).windows,
    ).toHaveLength(1);
    expect(() => readKimiUsage({ hello: 'world' })).toThrow();
    expect(() => readKimiUsage(null)).toThrow();
  });
});

describe('quotaExhaustedKind', () => {
  it('classifies the official quota-exhausted copy', () => {
    expect(
      quotaExhaustedKind({
        error: {
          type: 'rate_limit_reached_error',
          message: "You've reached your 5-hour usage limit. Please try again later.",
        },
      }),
    ).toBe('fiveHour');
    expect(
      quotaExhaustedKind({
        error: { message: "You've reached your monthly usage limit for this billing cycle" },
      }),
    ).toBe('monthly');
    expect(quotaExhaustedKind({ error: { message: 'Your credit balance is insufficient' } })).toBe(
      'credit',
    );
    expect(quotaExhaustedKind({ error: { message: 'Token quota is insufficient' } })).toBe('credit');
    expect(
      quotaExhaustedKind({
        error: {
          type: 'exceeded_current_quota_error',
          message: 'Account balance is insufficient or the account has been disabled',
        },
      }),
    ).toBe('credit');
  });

  it('returns undefined for an ordinary authentication refusal or junk', () => {
    expect(
      quotaExhaustedKind({
        error: { type: 'invalid_authentication_error', message: 'Invalid Authentication' },
      }),
    ).toBeUndefined();
    expect(
      quotaExhaustedKind({ error: { message: 'rate limit reached for requests per minute' } }),
    ).toBeUndefined();
    expect(quotaExhaustedKind(undefined)).toBeUndefined();
    expect(quotaExhaustedKind('limit')).toBeUndefined();
  });
});

describe('readKimiUsage booster semantics', () => {
  it('hides a wallet the server disabled instead of reading it as spent', () => {
    const usage = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0 } },
      booster_wallet: {
        status: 'STATUS_DISABLED',
        balance: { type: 'BOOSTER', amount: 50_000_000, amountLeft: 0 },
        monthlyChargeLimit: { currency: 'CNY', priceInCents: '1000' },
      },
    });
    expect(usage.booster).toBeNull();
  });

  it('keeps an enabled or legacy wallet without a status field', () => {
    const enabled = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0 } },
      booster_wallet: {
        status: 'STATUS_ENABLED',
        balance: { type: 'BOOSTER', amount: 50_000_000, amountLeft: 20_000_000 },
        monthlyChargeLimit: { currency: 'CNY', priceInCents: '1000' },
      },
    });
    expect(enabled.booster).toEqual({ remaining: 20, currency: 'CNY' });
    const legacy = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0 } },
      booster_wallet: { balance: { amountLeft: 5_000_000 } },
    });
    expect(legacy.booster).toEqual({ remaining: 5, currency: 'CNY' });
  });

  it('defaults the booster currency to the region fallback when the payload omits it', () => {
    const usage = readKimiUsage(
      { usages: { limit_5h: { used_ratio: 0 } }, booster_wallet: { balance: { amountLeft: 5_000_000 } } },
      'USD',
    );
    expect(usage.booster).toEqual({ remaining: 5, currency: 'USD' });
  });
});
