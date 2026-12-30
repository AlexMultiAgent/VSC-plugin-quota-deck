import { describe, expect, it, vi } from 'vitest';
import { KimiProvider } from './provider';
import type { HttpClient, JsonResult } from '../../core/http';
import type { SecretReader } from '../../core/types';

const SIGNAL = new AbortController().signal;

function secretReader(values: Record<string, string>): SecretReader {
  return { read: async (providerId, credential) => values[`${providerId}:${credential}`] };
}

function httpClient(result: JsonResult): HttpClient {
  return { getJson: vi.fn().mockResolvedValue(result) } as unknown as HttpClient;
}

const OK_BODY = {
  usages: {
    limit_5h: { used_ratio: 0.25, reset_time: '2026-12-30T10:00:00.000Z' },
    limit_7d: { used_ratio: 0.5, reset_time: '2027-01-02T00:00:00.000Z' },
  },
};

describe('KimiProvider', () => {
  it('declares only the Kimi coding usage capability', () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    const ids = provider.getCapabilities().capabilities.map((capability) => capability.id);
    expect(ids).toEqual(['kimi.usage']);
  });

  it('is not configured without an api key', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    expect((await provider.connect(secretReader({}))).kind).toBe('not-configured');
  });

  it('is ready with only an api key', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    const connection = await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    expect(connection).toEqual({ kind: 'ready', capabilities: ['kimi.usage'] });
  });

  it('queries only the CN coding usages endpoint and parses the body', async () => {
    const calls: Array<[string, unknown]> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: unknown) => {
        calls.push([url, options]);
        return { ok: true, body: OK_BODY };
      }),
    } as unknown as HttpClient;
    const provider = new KimiProvider('kimi', 'https://api.kimi.com', http);
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL, 'last30');

    expect(calls.map(([url]) => url)).toEqual(['https://api.kimi.com/coding/v1/usages']);
    expect((calls[0]?.[1] as { bearer?: string } | undefined)?.bearer).toBe('sk-kimi-test');
    expect(Object.keys(snapshot.capabilities)).toEqual(['kimi.usage']);
    expect(snapshot.capabilities['kimi.usage']).toMatchObject({
      kind: 'ok',
      data: {
        windows: [
          { window: 'fiveHour', remainingPercent: 75 },
          { window: 'weekly', remainingPercent: 50 },
        ],
      },
    });
  });

  it('queries the global host for kimi-global', async () => {
    const urls: string[] = [];
    const http = {
      getJson: vi.fn(async (url: string) => {
        urls.push(url);
        return { ok: true, body: OK_BODY };
      }),
    } as unknown as HttpClient;
    const provider = new KimiProvider('kimi-global', 'https://api.kimi.ai', http);
    await provider.connect(secretReader({ 'kimi-global:api-key': 'sk-kimi-test' }));
    await provider.fetchSnapshot(SIGNAL);

    expect(urls).toEqual(['https://api.kimi.ai/coding/v1/usages']);
  });

  it('reports a 404 as unsupported: the key has no coding plan', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({ ok: false, error: { kind: 'auth', message: 'error.auth', status: 404 } }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'unsupported',
      reason: 'no coding plan on this key',
    });
  });

  it('reports a 403 with five-hour exhausted copy as quota exhaustion, not auth', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({
        ok: false,
        error: { kind: 'auth', message: 'error.auth', status: 403 },
        body: { error: { message: "You've reached your 5-hour usage limit" } },
      }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'unknown', message: 'error.quotaExhausted.fiveHour' },
    });
  });

  it('reports a 429 with monthly exhausted copy as monthly exhaustion', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({
        ok: false,
        error: { kind: 'rate-limit', message: 'error.rateLimit', status: 429 },
        body: { error: { message: "You've reached your monthly usage limit for this billing cycle" } },
      }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'unknown', message: 'error.quotaExhausted.monthly' },
    });
  });

  it('reports a credit-balance refusal as credit exhaustion', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({
        ok: false,
        error: { kind: 'rate-limit', message: 'error.rateLimit', status: 429 },
        body: { error: { message: 'Your credit balance is insufficient' } },
      }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'unknown', message: 'error.quotaExhausted.credit' },
    });
  });

  it('keeps an ordinary 403 authentication refusal as auth', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({
        ok: false,
        error: { kind: 'auth', message: 'error.auth', status: 403 },
        body: { error: { message: 'Invalid Authentication' } },
      }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth', status: 403 },
    });
  });

  it('reports a drifted payload as malformed rather than throwing', async () => {
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      httpClient({ ok: true, body: { hello: 'world' } }),
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'malformed', message: 'error.malformed' },
    });
  });

  it('names the provider a stored foreign credential belongs to without any request', async () => {
    const getJson = vi.fn();
    const provider = new KimiProvider(
      'kimi',
      'https://api.kimi.com',
      { getJson } as unknown as HttpClient,
    );
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-0123456789abcdef0123456789abcdef' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);

    expect(getJson).not.toHaveBeenCalled();
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.deepseek' },
    });
  });
});

describe('KimiProvider foreign Moonshot keys', () => {
  it('names Moonshot for a stored sk-ms key without any request', async () => {
    const getJson = vi.fn();
    const provider = new KimiProvider('kimi', 'https://api.kimi.com', {
      getJson,
    } as unknown as HttpClient);
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-ms-foreign' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);

    expect(getJson).not.toHaveBeenCalled();
    expect(snapshot.capabilities['kimi.usage']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.moonshot' },
    });
  });
});

describe('KimiProvider request headers', () => {
  it('sends a neutral User-Agent with the usage query', async () => {
    const calls: Array<[string, unknown]> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: unknown) => {
        calls.push([url, options]);
        return { ok: true, body: { usages: { limit_5h: { used_ratio: 0 } } } };
      }),
    } as unknown as HttpClient;
    const provider = new KimiProvider('kimi', 'https://api.kimi.com', http);
    await provider.connect(secretReader({ 'kimi:api-key': 'sk-kimi-test' }));
    await provider.fetchSnapshot(SIGNAL);

    const options = calls[0]?.[1] as { headers?: Record<string, string> };
    expect(options?.headers?.['User-Agent']).toBeTruthy();
  });
});
