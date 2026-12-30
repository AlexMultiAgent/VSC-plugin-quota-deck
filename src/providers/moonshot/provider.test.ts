import { describe, expect, it, vi } from 'vitest';
import { MoonshotProvider } from './provider';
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
  code: 0,
  data: { available_balance: 65, voucher_balance: 15, cash_balance: 50 },
  scode: '0x0',
  status: true,
};

describe('MoonshotProvider', () => {
  it('declares only the Moonshot balance capability', () => {
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    const ids = provider.getCapabilities().capabilities.map((capability) => capability.id);
    expect(ids).toEqual(['moonshot.balance']);
  });

  it('is not configured without an api key', async () => {
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    expect((await provider.connect(secretReader({}))).kind).toBe('not-configured');
  });

  it('is ready with only an api key', async () => {
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    const connection = await provider.connect(secretReader({ 'moonshot:api-key': 'sk-ms-test' }));
    expect(connection).toEqual({ kind: 'ready', capabilities: ['moonshot.balance'] });
  });

  it('queries the CN balance endpoint and parses the body', async () => {
    const calls: Array<[string, unknown]> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: unknown) => {
        calls.push([url, options]);
        return { ok: true, body: OK_BODY };
      }),
    } as unknown as HttpClient;
    const provider = new MoonshotProvider('moonshot', 'https://api.moonshot.cn', http);
    await provider.connect(secretReader({ 'moonshot:api-key': 'sk-ms-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);

    expect(calls.map(([url]) => url)).toEqual(['https://api.moonshot.cn/v1/users/me/balance']);
    expect((calls[0]?.[1] as { bearer?: string } | undefined)?.bearer).toBe('sk-ms-test');
    expect(snapshot.capabilities['moonshot.balance']).toMatchObject({
      kind: 'ok',
      data: { available: 65, voucher: 15, cash: 50 },
    });
  });

  it('queries the global host for moonshot-global', async () => {
    const urls: string[] = [];
    const http = {
      getJson: vi.fn(async (url: string) => {
        urls.push(url);
        return { ok: true, body: OK_BODY };
      }),
    } as unknown as HttpClient;
    const provider = new MoonshotProvider('moonshot-global', 'https://api.moonshot.ai', http);
    await provider.connect(secretReader({ 'moonshot-global:api-key': 'sk-ms-test' }));
    await provider.fetchSnapshot(SIGNAL);

    expect(urls).toEqual(['https://api.moonshot.ai/v1/users/me/balance']);
  });

  it('keeps an authentication failure as auth', async () => {
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      httpClient({ ok: false, error: { kind: 'auth', message: 'error.auth', status: 401 } }),
    );
    await provider.connect(secretReader({ 'moonshot:api-key': 'sk-ms-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['moonshot.balance']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth', status: 401 },
    });
  });

  it('reports a drifted payload as malformed rather than throwing', async () => {
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      httpClient({ ok: true, body: { hello: 'world' } }),
    );
    await provider.connect(secretReader({ 'moonshot:api-key': 'sk-ms-test' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.capabilities['moonshot.balance']).toEqual({
      kind: 'failed',
      error: { kind: 'malformed', message: 'error.malformed' },
    });
  });

  it('names the provider a stored foreign credential belongs to without any request', async () => {
    const getJson = vi.fn();
    const provider = new MoonshotProvider(
      'moonshot',
      'https://api.moonshot.cn',
      { getJson } as unknown as HttpClient,
    );
    await provider.connect(secretReader({ 'moonshot:api-key': 'sk-kimi-foreign' }));
    const snapshot = await provider.fetchSnapshot(SIGNAL);

    expect(getJson).not.toHaveBeenCalled();
    expect(snapshot.capabilities['moonshot.balance']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.kimi' },
    });
  });
});
