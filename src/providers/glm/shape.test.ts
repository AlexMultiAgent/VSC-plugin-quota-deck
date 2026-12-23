import { describe, expect, it } from 'vitest';
import { readGlmEnvelope, readGlmPlan } from './shape';

/**
 * The success payload is transcribed from the vendor's ZCode document, not
 * captured: the probe account has no Coding Plan. A committed fixture would
 * read as proof of the contract when it is proof of nothing.
 */
function envelope(limits: unknown[]): unknown {
  return { code: 200, msg: 'ok', success: true, data: { level: 'lite', limits } };
}

function limit(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'CREDIT_LIMIT',
    unit: 3,
    number: 5,
    usage: 2000,
    currentValue: 412,
    remaining: 1587,
    percentage: 20,
    nextResetTime: 1_800_000_000_000,
    ...overrides,
  };
}

describe('readGlmEnvelope', () => {
  it('reads the authentication codes', () => {
    expect(readGlmEnvelope({ code: 1000, msg: 'x' })).toEqual({ kind: 'auth' });
    expect(readGlmEnvelope({ code: 1001, msg: 'x' })).toEqual({ kind: 'auth' });
  });

  it('reads the no-plan answer', () => {
    expect(readGlmEnvelope({ code: 500, msg: 'x' })).toEqual({ kind: 'unsupported' });
  });

  it('reads a success', () => {
    expect(readGlmEnvelope({ code: 200, msg: 'ok' })).toEqual({ kind: 'ok' });
  });
});

describe('readGlmPlan', () => {
  it('identifies the three windows by unit and number', () => {
    const plan = readGlmPlan(
      envelope([limit({ unit: 3, number: 5 }), limit({ unit: 6, number: 1 }), limit({ unit: 5, number: 1 })]),
    );
    expect(plan.windows.map((window) => window.window)).toEqual([
      'fiveHour',
      'weekly',
      'toolMonthly',
    ]);
  });

  it('reads the Z.ai weekly window reported as unit 6 / number 7', () => {
    const plan = readGlmPlan(
      envelope([
        limit({ type: 'TOKENS_LIMIT', unit: 3, number: 5 }),
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 7, nextResetTime: 1_800_100_000_000 }),
      ]),
    );
    expect(plan.windows.map((window) => window.window)).toEqual(['fiveHour', 'weekly']);
    expect(plan.windows[1]?.resetAt).toBe(1_800_100_000_000);
  });

  it('keeps one weekly window when the server sends both weekly markers', () => {
    const plan = readGlmPlan(
      envelope([
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 1, percentage: 20 }),
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 7, percentage: 40 }),
      ]),
    );
    expect(plan.windows).toHaveLength(1);
    expect(plan.windows[0]?.window).toBe('weekly');
    expect(plan.windows[0]?.remainingPercent).toBe(60);
  });

  it('prefers the newer weekly marker regardless of the limits order', () => {
    const plan = readGlmPlan(
      envelope([
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 7, percentage: 40 }),
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 1, percentage: 20 }),
      ]),
    );
    expect(plan.windows).toHaveLength(1);
    expect(plan.windows[0]?.remainingPercent).toBe(60);
  });

  it('deduplicates two limit types describing the same window', () => {
    const plan = readGlmPlan(
      envelope([
        limit({ type: 'TOKENS_LIMIT', unit: 6, number: 1, percentage: 20 }),
        limit({ type: 'CREDIT_LIMIT', unit: 6, number: 1, percentage: 40 }),
      ]),
    );
    expect(plan.windows.map((window) => window.window)).toEqual(['weekly']);
  });

  it('reports the windows in a fixed order, whatever order the server sends', () => {
    const plan = readGlmPlan(
      envelope([limit({ unit: 5, number: 1 }), limit({ unit: 6, number: 1 }), limit({ unit: 3, number: 5 })]),
    );
    expect(plan.windows.map((window) => window.window)).toEqual([
      'fiveHour',
      'weekly',
      'toolMonthly',
    ]);
  });

  it('inverts the percentage, which is the share already used', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 20 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(80);
    expect(plan.windows[0]?.remainingPercentSource).toBe('field');
  });

  it('computes the share from the counts when the percentage is missing', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: undefined })]));
    expect(plan.windows[0]?.remainingPercent).toBeCloseTo(79.35, 1);
    expect(plan.windows[0]?.remainingPercentSource).toBe('computed');
  });

  it('keeps an absent number unknown rather than zero', () => {
    const plan = readGlmPlan(
      envelope([limit({ percentage: undefined, usage: undefined, remaining: undefined })]),
    );
    expect(plan.windows[0]?.remainingPercent).toBeNull();
    expect(plan.windows[0]?.total).toBeNull();
  });

  it('reads a percentage of zero as a full pool, not an unknown one', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 0 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(100);
  });

  it('clamps a share outside the scale', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 140 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(0);
  });

  it('skips a window it does not know', () => {
    const plan = readGlmPlan(envelope([limit({ unit: 9, number: 9 }), limit({ unit: 6, number: 1 })]));
    expect(plan.windows.map((window) => window.window)).toEqual(['weekly']);
  });

  it('rejects a response with no known window as contract drift', () => {
    expect(() => readGlmPlan(envelope([limit({ unit: 9, number: 9 })]))).toThrow(
      /unknown response shape/,
    );
  });

  it('rejects a payload without a limits array', () => {
    expect(() => readGlmPlan({ code: 200, data: {} })).toThrow(/unknown response shape/);
  });

  it('reads the plan tier as a plain string', () => {
    expect(readGlmPlan(envelope([limit()])).level).toBe('lite');
  });

  it('reads the refill instant in milliseconds', () => {
    expect(readGlmPlan(envelope([limit()])).windows[0]?.resetAt).toBe(1_800_000_000_000);
  });

  it('reads a refill instant given in seconds', () => {
    const plan = readGlmPlan(envelope([limit({ nextResetTime: 1_800_000_000 })]));
    expect(plan.windows[0]?.resetAt).toBe(1_800_000_000_000);
  });
});
