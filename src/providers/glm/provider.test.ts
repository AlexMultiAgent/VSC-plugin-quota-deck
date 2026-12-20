import { describe, expect, it, vi } from 'vitest';
import { GlmProvider } from './provider';
import type { HttpClient, JsonResult } from '../../core/http';
import type { SecretReader } from '../../core/types';

function secretReader(values: Record<string, string>): SecretReader {
  return { read: async (providerId, credential) => values[`${providerId}:${credential}`] };
}

function httpClient(result: JsonResult): HttpClient {
  return { getJson: vi.fn().mockResolvedValue(result) } as unknown as HttpClient;
}

const BIGMODEL = 'https://open.bigmodel.cn';
const ZAI = 'https://api.z.ai';

function makeProvider(
  http: HttpClient,
  id: 'glm' | 'glm-global' = 'glm',
): GlmProvider {
  return new GlmProvider(id, id === 'glm' ? BIGMODEL : ZAI, http);
}

const PLAN_BODY = {
  code: 200,
  msg: 'ok',
  success: true,
  data: {
    level: 'lite',
    limits: [
      {
        type: 'CREDIT_LIMIT',
        unit: 3,
        number: 5,
        usage: 2000,
        currentValue: 412,
        remaining: 1587,
        percentage: 20,
        nextResetTime: 1_800_000_000_000,
      },
    ],
  },
};

describe('GlmProvider', () => {
  it('is not configured without an api key', async () => {
    const provider = makeProvider(
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    expect((await provider.connect(secretReader({}))).kind).toBe('not-configured');
  });

  it('is ready with only an api key', async () => {
    const provider = makeProvider(httpClient({ ok: true, body: PLAN_BODY }));
    const connection = await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    expect(connection).toEqual({ kind: 'ready', capabilities: ['glm.plan'] });
  });

  it('queries the quota limit endpoint with the bare key', async () => {
    const urls: string[] = [];
    const headers: Array<Record<string, string> | undefined> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: { headers?: Record<string, string> }) => {
        urls.push(url);
        headers.push(options?.headers);
        return { ok: true, body: PLAN_BODY };
      }),
    } as unknown as HttpClient;
    const provider = makeProvider(http);
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    await provider.fetchSnapshot(new AbortController().signal);

    expect(urls).toEqual(['https://open.bigmodel.cn/api/monitor/usage/quota/limit']);
    expect(headers[0]?.['Authorization']).toBe('a.b');
  });

  it('queries the Z.ai host with its own stored key for glm-global', async () => {
    const urls: string[] = [];
    const headers: Array<Record<string, string> | undefined> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: { headers?: Record<string, string> }) => {
        urls.push(url);
        headers.push(options?.headers);
        return { ok: true, body: PLAN_BODY };
      }),
    } as unknown as HttpClient;
    const provider = makeProvider(http, 'glm-global');
    expect(provider.displayName).toBe('GLM (Z.ai)');
    const connection = await provider.connect(
      secretReader({ 'glm-global:api-key': 'z.ai-key', 'glm:api-key': 'bigmodel-key' }),
    );
    expect(connection).toEqual({ kind: 'ready', capabilities: ['glm.plan'] });
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);

    expect(snapshot.providerId).toBe('glm-global');
    expect(urls).toEqual(['https://api.z.ai/api/monitor/usage/quota/limit']);
    expect(headers[0]?.['Authorization']).toBe('z.ai-key');
  });

  it('reads a Z.ai shaped payload with a 6/7 weekly window and no level', async () => {
    const body = {
      code: 200,
      msg: 'Operation successful',
      success: true,
      data: {
        limits: [
          { type: 'TOKENS_LIMIT', unit: 3, number: 5, percentage: 15, nextResetTime: 1_770_648_402_389 },
          { type: 'TOKENS_LIMIT', unit: 6, number: 7, percentage: 52, nextResetTime: 1_770_700_000_000 },
          { type: 'TIME_LIMIT', unit: 5, number: 1, usage: 4000, currentValue: 1828, remaining: 2172, percentage: 45 },
        ],
      },
    };
    const provider = makeProvider(httpClient({ ok: true, body }), 'glm-global');
    await provider.connect(secretReader({ 'glm-global:api-key': 'id.secret' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']?.kind).toBe('ok');
  });

  it('reads the plan', async () => {
    const provider = makeProvider(httpClient({ ok: true, body: PLAN_BODY }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(Object.keys(snapshot.capabilities)).toEqual(['glm.plan']);
    expect(snapshot.capabilities['glm.plan']?.kind).toBe('ok');
  });

  it('reports the authentication codes as an authentication failure', async () => {
    const provider = makeProvider(httpClient({ ok: true, body: { code: 1000, msg: 'x' } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth' },
    });
  });

  it('reports the no-plan answer as unsupported', async () => {
    const provider = makeProvider(httpClient({ ok: true, body: { code: 500, msg: 'x' } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'unsupported',
      reason: 'the account has no coding plan',
    });
  });

  it('names the provider a foreign credential belongs to', async () => {
    const provider = makeProvider(
      httpClient({ ok: true, body: { code: 200, data: { limits: [] } } }),
    );
    await provider.connect(secretReader({ 'glm:api-key': 'sk-cp-token-plan-key' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.minimax' },
    });
  });

  it('reports a drifted payload as malformed rather than throwing', async () => {
    const provider = makeProvider(httpClient({ ok: true, body: { code: 200, data: {} } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toMatchObject({
      kind: 'failed',
      error: { kind: 'malformed' },
    });
  });
});