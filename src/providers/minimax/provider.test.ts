import { describe, expect, it, vi } from 'vitest';
import { MiniMaxProvider } from './provider';
import type { HttpClient, JsonResult } from '../../core/http';
import type { SecretReader } from '../../core/types';
import { loadFixture } from '../../test/helpers/fixture';

function secretReader(values: Record<string, string>): SecretReader {
  return { read: async (providerId, credential) => values[`${providerId}:${credential}`] };
}

function httpClient(result: JsonResult): HttpClient {
  return { getJson: vi.fn().mockResolvedValue(result) } as unknown as HttpClient;
}

describe('MiniMaxProvider', () => {
  it('reports a rejected credential as an auth failure, not a malformed response', async () => {
    const provider = new MiniMaxProvider(
      'minimax-cn',
      'https://www.minimaxi.com',
      httpClient({
        ok: true,
        body: { base_resp: { status_code: 1004, status_msg: 'cookie is missing, log in again' } },
      }),
    );
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));

    const snapshot = await provider.fetchSnapshot(new AbortController().signal);

    expect(snapshot.capabilities['minimax.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth' },
    });
  });

  it('names the provider a foreign credential belongs to', async () => {
    const provider = new MiniMaxProvider(
      'minimax-cn',
      'https://www.minimaxi.com',
      httpClient({
        ok: true,
        body: { base_resp: { status_code: 1004, status_msg: 'cookie is missing, log in again' } },
      }),
    );
    await provider.connect(
      secretReader({ 'minimax-cn:token-plan-key': 'sk-0123456789abcdef0123456789abcdef' }),
    );

    const snapshot = await provider.fetchSnapshot(new AbortController().signal);

    expect(snapshot.capabilities['minimax.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.deepseek' },
    });
    expect(snapshot.capabilities['minimax.accountBalance']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.deepseek' },
    });
  });

  it('declares the four capabilities available from a Token Plan key', () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }));
    const ids = provider.getCapabilities().capabilities.map((capability) => capability.id);
    expect(ids).toEqual([
      'minimax.plan',
      'minimax.subscription',
      'minimax.tokenUsage',
      'minimax.accountBalance',
    ]);
  });

  it('fetches the account balance with the Token Plan key', async () => {
    const balance = loadFixture('minimax-cn', 'minimax.accountBalance', 'standard') as {
      response: unknown;
    };
    const getJson = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('/account/query_balance')) {
        return { ok: true, body: balance.response };
      }
      return {
        ok: true,
        body: {
          base_resp: { status_code: 0 },
          model_remains: [],
          charge_records: [],
          total_cnt: 0,
        },
      };
    });
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', {
      getJson,
    } as unknown as HttpClient);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));

    const snapshot = await provider.fetchSnapshot(new AbortController().signal);

    expect(snapshot.capabilities['minimax.accountBalance']).toEqual({
      kind: 'ok',
      fetchedAt: expect.any(String),
      data: {
        availableAmount: 0,
        cashBalance: 0,
        voucherBalance: 0,
        creditBalance: 0,
        owedAmount: 0,
        currency: 'CNY',
      },
    });
  });

  it('marks every Token Plan capability as required', () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }));
    expect(provider.getCapabilities().capabilities.every((capability) => capability.required)).toBe(true);
  });

  it('reports not-configured when no token plan key is stored', async () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }));
    const connection = await provider.connect(secretReader({}));
    expect(connection.kind).toBe('not-configured');
  });

  it('is ready with only a Token Plan key', async () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }));
    const connection = await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    expect(connection.kind).toBe('ready');
  });

  it('does not collect cookie-only points', async () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }));
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities).not.toHaveProperty('minimax.points');
  });

  it('never reports an unavailable capability as a zero percentage', async () => {
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', httpClient({ ok: false, error: { kind: 'auth', message: 'error.auth' } }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    for (const state of Object.values(snapshot.capabilities)) {
      if (state.kind !== 'ok') continue;
      expect(JSON.stringify(state.data)).not.toContain('"remainingPercent":0');
    }
  });

  it('scopes the token usage to the requested range', async () => {
    const now = Date.now();
    const http = {
      getJson: vi.fn(async (url: string) => {
        if (url.includes('/account/amount')) {
          return {
            ok: true,
            body: {
              currency: 'CNY',
              charge_records: [
                { created_at: now - 60_000, consume_token: 100 },
                { created_at: now - 40 * 86_400_000, consume_token: 900 },
              ],
            },
          };
        }
        return { ok: false, error: { kind: 'auth', message: 'error.auth' } };
      }),
    } as unknown as HttpClient;
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', http);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(
      new AbortController().signal,
      'last7',
      'Asia/Shanghai',
    );
    const state = snapshot.capabilities['minimax.tokenUsage'];
    expect(state?.kind).toBe('ok');
    expect(state?.kind === 'ok' ? state.data : undefined).toMatchObject({
      rangeId: 'last7',
      tokens: 100,
    });
  });

  it('reads every page needed to finish the selected token-usage range', async () => {
    const now = Date.now();
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      created_at: now - index * 60_000,
      consume_token: 100,
    }));
    const http = {
      getJson: vi.fn(async (url: string) => {
        if (url.includes('/account/amount')) {
          const page = new URL(url).searchParams.get('page');
          return {
            ok: true,
            body: page === '2'
              ? {
                  currency: 'CNY',
                  total_cnt: 102,
                  charge_records: [
                    { created_at: now - 101 * 60_000, consume_token: 250 },
                    { created_at: now - 40 * 86_400_000, consume_token: 900 },
                  ],
                }
              : {
                  currency: 'CNY',
                  total_cnt: 102,
                  charge_records: firstPage,
                },
          };
        }
        return { ok: false, error: { kind: 'auth', message: 'error.auth' } };
      }),
    } as unknown as HttpClient;
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', http);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(
      new AbortController().signal,
      'last7',
      'Asia/Shanghai',
    );

    expect(snapshot.capabilities['minimax.tokenUsage']).toMatchObject({
      kind: 'ok',
      data: { rangeId: 'last7', tokens: 10_250 },
    });
  });

  it('stops paging once a page reaches past the selected range', async () => {
    const now = Date.now();
    // A full first page whose oldest record already lies before the 7-day
    // window: every later page is older still, so page 2 is unnecessary.
    const inRange = Array.from({ length: 10 }, (_, index) => ({
      created_at: now - index * 60_000,
      consume_token: 10,
    }));
    const outOfRange = Array.from({ length: 90 }, (_, index) => ({
      created_at: now - (8 + index) * 86_400_000,
      consume_token: 1_000,
    }));
    const amountCalls: string[] = [];
    const http = {
      getJson: vi.fn(async (url: string) => {
        if (url.includes('/account/amount')) {
          amountCalls.push(url);
          return {
            ok: true,
            body: {
              currency: 'CNY',
              total_cnt: 500,
              charge_records: [...inRange, ...outOfRange],
            },
          };
        }
        return { ok: false, error: { kind: 'auth', message: 'error.auth' } };
      }),
    } as unknown as HttpClient;
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', http);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(
      new AbortController().signal,
      'last7',
      'Asia/Shanghai',
    );

    expect(amountCalls).toHaveLength(1);
    expect(snapshot.capabilities['minimax.tokenUsage']).toMatchObject({
      kind: 'ok',
      data: { rangeId: 'last7', tokens: 100 },
    });
  });


  it('keeps paging when the server returns fewer records per page than requested', async () => {
    const now = Date.now();
    const pageOne = Array.from({ length: 20 }, (_, index) => ({
      created_at: now - index * 60_000,
      consume_token: 10,
    }));
    const pageTwo = Array.from({ length: 5 }, (_, index) => ({
      created_at: now - (20 + index) * 60_000,
      consume_token: 10,
    }));
    const pages: string[] = [];
    const http = {
      getJson: vi.fn(async (url: string) => {
        if (url.includes('/account/amount')) {
          const page = new URL(url).searchParams.get('page') ?? '';
          pages.push(page);
          return {
            ok: true,
            body: {
              currency: 'CNY',
              total_cnt: 25,
              charge_records: page === '1' ? pageOne : page === '2' ? pageTwo : [],
            },
          };
        }
        return { ok: false, error: { kind: 'auth', message: 'error.auth' } };
      }),
    } as unknown as HttpClient;
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', http);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(
      new AbortController().signal,
      'last7',
      'Asia/Shanghai',
    );

    expect(pages).toEqual(['1', '2']);
    expect(snapshot.capabilities['minimax.tokenUsage']).toMatchObject({
      kind: 'ok',
      data: { rangeId: 'last7', tokens: 250 },
    });
  });

});

describe('MiniMax plan fallback chain', () => {
  const PRIMARY = '/coding_plan/remains';
  const TOKEN_PLAN_REMAINS = '/v1/token_plan/remains';
  const REMAINS_PERCENT = '/backend/account/token_plan/remains_percent';
  const SIGNAL = new AbortController().signal;
  const planBody = (loadFixture('minimax-cn', 'minimax.plan', 'standard') as { response: unknown })
    .response;
  const remainsPercentBody = (
    loadFixture('minimax-cn', 'minimax.remainsPercent', 'standard') as { response: unknown }
  ).response;

  function chainProvider(
    script: Partial<Record<string, JsonResult>>,
    calls: string[],
    id: 'minimax-cn' | 'minimax-global' = 'minimax-cn',
  ): MiniMaxProvider {
    const getJson = vi.fn().mockImplementation(async (url: string) => {
      calls.push(String(url));
      for (const [fragment, result] of Object.entries(script)) {
        if (String(url).includes(fragment)) return result;
      }
      // The other capabilities answer minimally; only the plan chain is scripted.
      return {
        ok: true,
        body: {
          base_resp: { status_code: 0 },
          model_remains: [],
          charge_records: [],
          total_cnt: 0,
        },
      };
    });
    const provider = new MiniMaxProvider(id, 'https://www.minimaxi.com', {
      getJson,
    } as unknown as HttpClient);
    return provider;
  }

  async function planCapability(provider: MiniMaxProvider) {
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    return snapshot.capabilities['minimax.plan'];
  }

  it('falls back to token_plan/remains when the primary endpoint fails', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      {
        [PRIMARY]: { ok: false, error: { kind: 'network', message: 'error.network' } },
        [TOKEN_PLAN_REMAINS]: { ok: true, body: planBody },
      },
      calls,
    );

    const plan = await planCapability(provider);

    expect(plan).toMatchObject({ kind: 'ok' });
    expect(calls.filter((url) => url.includes('remains')).length).toBeGreaterThanOrEqual(2);
    expect(calls.some((url) => url.includes(PRIMARY))).toBe(true);
    expect(calls.some((url) => url.includes(TOKEN_PLAN_REMAINS))).toBe(true);
    expect(calls.some((url) => url.includes(REMAINS_PERCENT))).toBe(false);
  });

  it('falls back on shape drift down to remains_percent', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      {
        [PRIMARY]: { ok: true, body: { base_resp: { status_code: 0 } } },
        [TOKEN_PLAN_REMAINS]: { ok: true, body: { base_resp: { status_code: 0 } } },
        [REMAINS_PERCENT]: { ok: true, body: remainsPercentBody },
      },
      calls,
    );

    const plan = await planCapability(provider);

    expect(plan).toMatchObject({ kind: 'ok' });
    expect(calls.some((url) => url.includes(REMAINS_PERCENT))).toBe(true);
  });

  it('never falls back on an envelope rejection', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      { [PRIMARY]: { ok: true, body: { base_resp: { status_code: 1004 } } } },
      calls,
    );

    const plan = await planCapability(provider);

    expect(plan).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth' },
    });
    expect(calls.filter((url) => url.includes('remains')).length).toBe(1);
  });

  it('reports the last link when every link fails', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      {
        [PRIMARY]: { ok: false, error: { kind: 'network', message: 'error.network' } },
        [TOKEN_PLAN_REMAINS]: { ok: false, error: { kind: 'timeout', message: 'error.timeout' } },
        [REMAINS_PERCENT]: { ok: false, error: { kind: 'unknown', message: 'error.unknown' } },
      },
      calls,
    );

    const plan = await planCapability(provider);

    expect(plan).toEqual({
      kind: 'failed',
      error: { kind: 'unknown', message: 'error.unknown' },
    });
    expect(calls.filter((url) => url.includes('remains')).length).toBe(3);
  });

  it('collapses all-shape failures to malformed', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      {
        [PRIMARY]: { ok: true, body: { base_resp: { status_code: 0 } } },
        [TOKEN_PLAN_REMAINS]: { ok: true, body: { base_resp: { status_code: 0 } } },
        [REMAINS_PERCENT]: { ok: true, body: { base_resp: { status_code: 0 } } },
      },
      calls,
    );

    const plan = await planCapability(provider);

    expect(plan).toEqual({
      kind: 'failed',
      error: { kind: 'malformed', message: 'error.malformed' },
    });
  });

  it('keeps minimax-global single-link until its hosts are verified', async () => {
    const calls: string[] = [];
    const provider = chainProvider(
      { [PRIMARY]: { ok: false, error: { kind: 'network', message: 'error.network' } } },
      calls,
      'minimax-global',
    );
    await provider.connect(secretReader({ 'minimax-global:token-plan-key': 'token' }));

    const snapshot = await provider.fetchSnapshot(SIGNAL);

    expect(snapshot.capabilities['minimax.plan']).toMatchObject({ kind: 'failed' });
    expect(calls.filter((url) => url.includes('remains')).length).toBe(1);
  });
});

describe('MiniMax plan chain abort', () => {
  it('stops the chain once the caller aborts mid-way', async () => {
    const calls: string[] = [];
    const controller = new AbortController();
    const getJson = vi.fn().mockImplementation(async (url: string) => {
      calls.push(String(url));
      // The caller gives up as the first link fails; the remaining links
      // must not fire.
      controller.abort();
      return { ok: false, error: { kind: 'network', message: 'error.network' } };
    });
    const provider = new MiniMaxProvider('minimax-cn', 'https://www.minimaxi.com', {
      getJson,
    } as unknown as HttpClient);
    await provider.connect(secretReader({ 'minimax-cn:token-plan-key': 'token' }));

    const snapshot = await provider.fetchSnapshot(controller.signal);

    expect(snapshot.capabilities['minimax.plan']).toMatchObject({ kind: 'failed' });
    expect(calls.filter((url) => url.includes('remains')).length).toBe(1);
  });
});
