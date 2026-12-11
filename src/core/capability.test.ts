import { describe, expect, it } from 'vitest';
import {
  capabilityState,
  capabilityValue,
  clampPercent,
  readBoundedNumber,
  readRatio,
  remainingPercentFromRatio,
  validatedCapabilityValue,
} from './capability';
import type { ProviderSnapshot } from './types';

/** A window whose spend is reported as a share in 0..1. */
interface WindowView {
  readonly cycle: 'monthly' | 'weekly';
  readonly usedRatio: number;
  readonly resetAt: number | null;
}

interface PlanView {
  readonly windows: readonly WindowView[];
}

function snapshotOf(data: unknown): ProviderSnapshot {
  return {
    providerId: 'qwen',
    fetchedAt: '2026-11-16T00:00:00.000Z',
    capabilities: {
      'qwen.tokenPlan': { kind: 'ok', fetchedAt: '2026-11-16T00:00:00.000Z', data },
    },
  };
}

describe('capabilityState', () => {
  it('reads the state of a capability', () => {
    const state = capabilityState(snapshotOf({ windows: [] }), 'qwen.tokenPlan');
    expect(state?.kind).toBe('ok');
  });

  it('reads no state for a capability the snapshot does not carry', () => {
    expect(capabilityState(snapshotOf({}), 'qwen.balance')).toBeUndefined();
  });
});

describe('capabilityValue', () => {
  it('reads the data of a capability that carries a value', () => {
    const plan = capabilityValue<PlanView>(snapshotOf({ windows: [] }), 'qwen.tokenPlan');
    expect(plan?.windows).toEqual([]);
  });

  it('reads no value for a capability that failed', () => {
    const snapshot: ProviderSnapshot = {
      providerId: 'qwen',
      fetchedAt: '2026-11-16T00:00:00.000Z',
      capabilities: {
        'qwen.tokenPlan': {
          kind: 'failed',
          error: { kind: 'network', message: 'error.network' },
        },
      },
    };
    expect(capabilityValue<PlanView>(snapshot, 'qwen.tokenPlan')).toBeUndefined();
  });

  it('refuses a payload that is not a record', () => {
    // A cache written by another version of the extension can hold a shape
    // nobody parsed; a string is not a capability payload and must not reach
    // a surface as one.
    expect(capabilityValue<PlanView>(snapshotOf('not a plan'), 'qwen.tokenPlan')).toBeUndefined();
    expect(capabilityValue<PlanView>(snapshotOf(42), 'qwen.tokenPlan')).toBeUndefined();
    expect(capabilityValue<PlanView>(snapshotOf(null), 'qwen.tokenPlan')).toBeUndefined();
    expect(capabilityValue<PlanView>(snapshotOf([{ usedRatio: 0.5 }]), 'qwen.tokenPlan'))
      .toBeUndefined();
  });

  it('tolerates a payload that omits a field', () => {
    // The loose semantics stay: a missing field is the reader's problem, not
    // a reason to drop the whole value.
    const plan = capabilityValue<{ readonly missing?: number }>(
      snapshotOf({ other: 1 }),
      'qwen.tokenPlan',
    );
    expect(plan).toEqual({ other: 1 });
  });
});

describe('validatedCapabilityValue', () => {
  const isPlan = (data: unknown): data is PlanView =>
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as PlanView).windows);

  it('reads a value that matches the shape', () => {
    const plan = validatedCapabilityValue<PlanView>(
      snapshotOf({ windows: [] }),
      'qwen.tokenPlan',
      isPlan,
    );
    expect(plan?.windows).toEqual([]);
  });

  it('refuses a value that fails the shape', () => {
    expect(
      validatedCapabilityValue<PlanView>(snapshotOf({ other: 1 }), 'qwen.tokenPlan', isPlan),
    ).toBeUndefined();
  });
});

describe('readBoundedNumber', () => {
  it('reads a number that lies in the range', () => {
    expect(readBoundedNumber(0.5, 0, 1)).toBe(0.5);
  });

  it('refuses a number outside the range', () => {
    expect(readBoundedNumber(1.5, 0, 1)).toBeUndefined();
    expect(readBoundedNumber(-0.1, 0, 1)).toBeUndefined();
  });

  it('refuses a value that is not a number', () => {
    expect(readBoundedNumber('0.5', 0, 1)).toBeUndefined();
    expect(readBoundedNumber(Number.NaN, 0, 1)).toBeUndefined();
    expect(readBoundedNumber(Number.POSITIVE_INFINITY, 0, 1)).toBeUndefined();
  });
});

describe('the ratio of a cached window', () => {
  it('identifies an out-of-range ratio in cached data', () => {
    // The parser rejects a ratio outside 0..1, but a cache that was written
    // before the check existed bypasses the parser entirely.
    expect(readRatio(1.5)).toBeUndefined();
    expect(remainingPercentFromRatio(1.5)).toBeUndefined();
    expect(readRatio(-0.2)).toBeUndefined();
  });

  it('reads a ratio that lies in the range', () => {
    expect(readRatio(0.25)).toBe(0.25);
    expect(remainingPercentFromRatio(0.25)).toBe(75);
  });

  it('finds the out-of-range ratio of a cached capability', () => {
    const plan = capabilityValue<PlanView>(
      snapshotOf({ windows: [{ cycle: 'monthly', usedRatio: 1.5, resetAt: null }] }),
      'qwen.tokenPlan',
    );
    const window = plan?.windows[0];
    expect(window === undefined ? undefined : readRatio(window.usedRatio)).toBeUndefined();
  });
});

describe('clampPercent', () => {
  it('clamps a percentage into the scale', () => {
    expect(clampPercent(-5)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(42.5)).toBe(42.5);
  });

  it('reads a percentage that is not a number as zero', () => {
    expect(clampPercent(Number.NaN)).toBe(0);
  });
});
