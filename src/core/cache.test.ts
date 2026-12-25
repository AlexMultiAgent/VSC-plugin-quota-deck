import { beforeEach, describe, expect, it } from 'vitest';
import { __reset } from '../test/__mocks__/vscode';
import { DEFAULT_SNAPSHOT_MAX_AGE_MS, SnapshotCache } from './cache';
import type { StorageBackend } from './cache';
import type { ProviderSnapshot } from './types';

const snapshot: ProviderSnapshot = {
  providerId: 'deepseek',
  fetchedAt: '2026-11-16T00:00:00.000Z',
  capabilities: {
    'deepseek.balance': { kind: 'ok', fetchedAt: '2026-11-16T00:00:00.000Z', data: { cny: 12 } },
  },
};

/**
 * The clock the cache reads. Five minutes after the snapshot above, so the
 * snapshot is inside the default age limit and the tests that are not about
 * the age rule keep testing what they mean to test.
 */
const NOW = Date.parse('2026-11-16T00:05:00.000Z');

function cacheWith(storage: StorageBackend): SnapshotCache {
  return new SnapshotCache(storage, { now: () => NOW });
}

describe('SnapshotCache', () => {
  beforeEach(() => __reset());

  it('returns undefined for a provider that was never cached', async () => {
    const cache = new SnapshotCache(new Map());
    expect(await cache.load('deepseek', 'last7')).toBeUndefined();
  });

  it('round-trips a snapshot through the storage backend', async () => {
    const storage = new Map<string, unknown>();
    const cache = cacheWith(storage);
    await cache.save(snapshot, 'last7');
    expect(await cache.load('deepseek', 'last7')).toEqual(snapshot);
  });

  it('keeps each range in its own slot', async () => {
    const storage = new Map<string, unknown>();
    const cache = cacheWith(storage);
    await cache.save(snapshot, 'thisMonth');
    expect(await cache.load('deepseek', 'last7')).toBeUndefined();
    expect(await cache.load('deepseek', 'thisMonth')).toEqual(snapshot);
  });

  it('drops retired DeepSeek detail capabilities from legacy caches', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.deepseek.last7',
      {
        ...snapshot,
        capabilities: {
          ...snapshot.capabilities,
          'deepseek.usageAmount': { kind: 'unconfigured', reason: 'missing platform session' },
          'deepseek.usageCost': { kind: 'unconfigured', reason: 'missing platform session' },
          'deepseek.accountSummary': { kind: 'unconfigured', reason: 'missing platform session' },
        },
      },
    ]]);
    const cache = cacheWith(storage);

    expect(await cache.load('deepseek', 'last7')).toEqual(snapshot);
  });

  it('drops retired MiniMax cookie points from legacy caches', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.minimax-cn.last7',
      {
        providerId: 'minimax-cn',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'minimax.points': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: { balance: 6850, expiresAt: null },
          },
        },
      },
    ]]);
    const cache = cacheWith(storage);

    expect(await cache.load('minimax-cn', 'last7')).toEqual({
      providerId: 'minimax-cn',
      fetchedAt: '2026-11-16T00:00:00.000Z',
      capabilities: {},
    });
  });

  it('drops a MiniMax plan cached under the inverted count rule', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.minimax-cn.last7',
      {
        providerId: 'minimax-cn',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: {
              windows: [
                {
                  window: 'fiveHour',
                  total: 0,
                  used: 0,
                  remainingPercent: 90,
                  remainingPercentSource: 'field',
                  resetAt: null,
                  unlimited: false,
                },
              ],
              models: [
                {
                  model: 'video',
                  total: 3,
                  used: 3,
                  remaining: 0,
                  remainingPercent: 0,
                  resetAt: null,
                },
              ],
            },
          },
        },
      },
    ]]);
    const cache = cacheWith(storage);

    expect(await cache.load('minimax-cn', 'last7')).toEqual({
      providerId: 'minimax-cn',
      fetchedAt: '2026-11-16T00:00:00.000Z',
      capabilities: {},
    });
  });

  it('keeps a MiniMax plan cached under the current count rule', async () => {
    const storage = new Map<string, unknown>();
    const cache = cacheWith(storage);
    await cache.save(
      {
        providerId: 'minimax-cn',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: {
              windows: [
                {
                  window: 'fiveHour',
                  remainingPercent: 90,
                  remainingPercentSource: 'field',
                  resetAt: null,
                  unlimited: false,
                },
              ],
              models: [
                {
                  model: 'video',
                  total: 3,
                  remaining: 3,
                  used: 0,
                  remainingPercent: 100,
                  resetAt: null,
                },
              ],
            },
          },
        },
      },
      'last7',
    );

    const loaded = await cache.load('minimax-cn', 'last7');
    expect(loaded?.capabilities['minimax.plan']).toBeDefined();
  });

  it('drops a MiniMax plan cached with the boosted weekly percentage', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.minimax-cn.last7',
      {
        providerId: 'minimax-cn',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: {
              windows: [
                {
                  window: 'weekly',
                  remainingPercent: 126,
                  remainingPercentSource: 'field',
                  resetAt: null,
                  unlimited: false,
                },
              ],
              models: [],
              weeklyBoostPermille: 1500,
            },
          },
        },
      },
    ]]);
    const cache = cacheWith(storage);

    // 126 % was the boosted reading; the cache must not paint it at startup.
    expect(await cache.load('minimax-cn', 'last7')).toEqual({
      providerId: 'minimax-cn',
      fetchedAt: '2026-11-16T00:00:00.000Z',
      capabilities: {},
    });
  });

  it('keeps a boosted MiniMax plan whose percentages are shares of the total', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.minimax-cn.last7',
      {
        providerId: 'minimax-cn',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: {
              windows: [
                {
                  window: 'weekly',
                  remainingPercent: 87,
                  remainingPercentSource: 'field',
                  resetAt: null,
                  unlimited: false,
                },
              ],
              models: [],
              weeklyBoostPermille: 1500,
              weeklyPercentBasis: 'total',
            },
          },
        },
      },
    ]]);
    const cache = cacheWith(storage);

    expect(
      (await cache.load('minimax-cn', 'last7'))?.capabilities['minimax.plan'],
    ).toBeDefined();
  });

  it('strips credential fields before persisting a snapshot', async () => {
    const storage = new Map<string, unknown>();
    const cache = cacheWith(storage);
    await cache.save(
      {
        ...snapshot,
        capabilities: {
          'deepseek.balance': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: {
              cny: 12,
              apiKey: 'sk-test-secret',
              access_token: 'at-secret',
              csrf_token: 'csrf-secret',
              nested: { Cookie: 'session=secret', safe: 'kept' },
            },
          },
        },
      },
      'last7',
    );
    const persisted = JSON.stringify([...storage.entries()]);
    expect(persisted).not.toMatch(/sk-test-secret|session=secret|at-secret|csrf-secret/);
    expect(persisted).toContain('kept');
  });

  it('returns undefined when the stored payload is not a snapshot', async () => {
    const storage = new Map<string, unknown>([['quotaDeck.snapshot.deepseek.last7', { garbage: true }]]);
    const cache = cacheWith(storage);
    expect(await cache.load('deepseek', 'last7')).toBeUndefined();
  });

  it('rejects a snapshot stored under another provider key', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.deepseek.last7',
      { ...snapshot, providerId: 'qwen' },
    ]]);
    expect(await cacheWith(storage).load('deepseek', 'last7')).toBeUndefined();
  });

  it('waits for the storage write to finish before resolving', async () => {
    let persisted = false;
    const cache = new SnapshotCache({
      get: () => undefined,
      set: () => {
        persisted = true;
      },
    });
    await cache.save(snapshot, 'last7');
    expect(persisted).toBe(true);
  });

  it('propagates a storage failure to the caller', async () => {
    const cache = new SnapshotCache({
      get: () => undefined,
      set: () => {
        throw new Error('storage full');
      },
    });
    await expect(cache.save(snapshot, 'last7')).rejects.toThrow(/storage full/);
  });

  describe('the age limit', () => {
    it('reads a snapshot that is inside the age limit as current', async () => {
      const storage = new Map<string, unknown>();
      const cache = cacheWith(storage);
      await cache.save(snapshot, 'last7');

      const loaded = await cache.load('deepseek', 'last7');
      expect(loaded?.capabilities['deepseek.balance']?.kind).toBe('ok');
    });

    it('reads a snapshot that is past the age limit as stale, keeping the value', async () => {
      const storage = new Map<string, unknown>();
      const cache = new SnapshotCache(storage, {
        now: () => NOW + DEFAULT_SNAPSHOT_MAX_AGE_MS + 1,
      });
      await cache.save(snapshot, 'last7');

      const loaded = await cache.load('deepseek', 'last7');
      const state = loaded?.capabilities['deepseek.balance'];
      expect(state?.kind).toBe('stale');
      // The value survives: an out-of-date reading is still the last thing
      // the provider said, and the surface labels it as out of date.
      expect(state?.kind === 'stale' ? state.data : undefined).toEqual({ cny: 12 });
      expect(state?.kind === 'stale' ? state.reason : undefined).toBe('state.stale');
      // The original fetch time is kept, so the surface can say how old it is.
      expect(state?.kind === 'stale' ? state.fetchedAt : undefined).toBe(
        '2026-11-16T00:00:00.000Z',
      );
    });

    it('honours a custom age limit', async () => {
      const storage = new Map<string, unknown>();
      const cache = new SnapshotCache(storage, { maxAgeMs: 60_000, now: () => NOW });
      await cache.save(snapshot, 'last7');

      expect((await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance']?.kind)
        .toBe('stale');
    });

    it('keeps the reason a failed refresh left behind', async () => {
      const storage = new Map<string, unknown>([[
        'quotaDeck.snapshot.deepseek.last7',
        {
          providerId: 'deepseek',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          capabilities: {
            'deepseek.balance': {
              kind: 'stale',
              fetchedAt: '2026-11-16T00:00:00.000Z',
              data: { cny: 12 },
              reason: 'error.network',
            },
          },
        },
      ]]);
      const cache = new SnapshotCache(storage, {
        now: () => NOW + DEFAULT_SNAPSHOT_MAX_AGE_MS + 1,
      });

      const state = (await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance'];
      // A failed refresh names the failure, which is more specific than
      // "too old"; the age rule must not overwrite it.
      expect(state?.kind === 'stale' ? state.reason : undefined).toBe('error.network');
    });

    it('reads a snapshot whose timestamp cannot be parsed as out of date', async () => {
      const storage = new Map<string, unknown>([[
        'quotaDeck.snapshot.deepseek.last7',
        {
          providerId: 'deepseek',
          fetchedAt: 'not a timestamp',
          capabilities: {
            'deepseek.balance': {
              kind: 'ok',
              fetchedAt: 'not a timestamp',
              data: { cny: 12 },
            },
          },
        },
      ]]);
      const cache = cacheWith(storage);

      expect((await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance']?.kind)
        .toBe('stale');
    });

    it('leaves a capability that carries no value alone', async () => {
      const storage = new Map<string, unknown>([[
        'quotaDeck.snapshot.deepseek.last7',
        {
          providerId: 'deepseek',
          fetchedAt: '2026-11-16T00:00:00.000Z',
          capabilities: {
            'deepseek.balance': { kind: 'unconfigured', reason: 'missing credential' },
          },
        },
      ]]);
      const cache = new SnapshotCache(storage, {
        now: () => NOW + DEFAULT_SNAPSHOT_MAX_AGE_MS + 1,
      });

      const state = (await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance'];
      expect(state?.kind).toBe('unconfigured');
    });
  });

  it('drops malformed capability states instead of crashing', async () => {
    const storage = new Map<string, unknown>([[
      'quotaDeck.snapshot.deepseek.last7',
      {
        providerId: 'deepseek',
        fetchedAt: '2026-11-16T00:00:00.000Z',
        capabilities: {
          'deepseek.balance': null,
          'deepseek.broken': { kind: 'mystery' },
          'deepseek.good': {
            kind: 'ok',
            fetchedAt: '2026-11-16T00:00:00.000Z',
            data: { ok: true },
          },
        },
      },
    ]]);
    const loaded = await cacheWith(storage).load('deepseek', 'last7');

    expect(Object.keys(loaded?.capabilities ?? {})).toEqual(['deepseek.good']);
    expect(loaded?.capabilities['deepseek.good']?.kind).toBe('ok');
  });

  it('applies a raised age limit to later loads', async () => {
    const storage = new Map<string, unknown>();
    const cache = new SnapshotCache(storage, { now: () => NOW + 20 * 60_000 });
    await cache.save(snapshot, 'last7');

    expect((await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance']?.kind)
      .toBe('stale');
    cache.setMaxAgeMs(30 * 60_000);
    expect((await cache.load('deepseek', 'last7'))?.capabilities['deepseek.balance']?.kind)
      .toBe('ok');
  });
});
