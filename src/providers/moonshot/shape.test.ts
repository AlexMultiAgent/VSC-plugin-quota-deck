import { describe, expect, it } from 'vitest';
import { readMoonshotBalance } from './shape';

describe('readMoonshotBalance', () => {
  it('reads the verified balance payload', () => {
    expect(
      readMoonshotBalance({
        code: 0,
        data: { available_balance: 65, voucher_balance: 15, cash_balance: 50 },
        scode: '0x0',
        status: true,
      }),
    ).toEqual({ available: 65, voucher: 15, cash: 50 });
  });

  it('accepts numeric strings and a negative cash balance', () => {
    expect(
      readMoonshotBalance({
        code: 0,
        status: true,
        data: { available_balance: '12.5', voucher_balance: '12.50', cash_balance: '-3.00' },
      }),
    ).toEqual({ available: 12.5, voucher: 12.5, cash: -3 });
  });

  it('rejects an envelope that is not a success', () => {
    expect(() => readMoonshotBalance({ code: 1004, status: false, data: {} })).toThrow();
  });

  it('rejects a missing amount instead of substituting zero', () => {
    expect(() =>
      readMoonshotBalance({ code: 0, status: true, data: { available_balance: 1 } }),
    ).toThrow();
  });
});
