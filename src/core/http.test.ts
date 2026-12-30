import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpClient, MAX_RETRY_AFTER_MS } from './http';
import type { JsonResult } from './http';
import type { NormalizedError } from './types';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  vi.useRealTimers();
});

function jsonResponse(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return {
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    headers: new Map(Object.entries(init.headers ?? {})),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response;
}

function failure(result: JsonResult): NormalizedError {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('expected the request to fail');
  return result.error;
}

describe('HttpClient', () => {
  it('returns the parsed body on success', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({ hello: 'world' }));
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result).toEqual({ ok: true, body: { hello: 'world' } });
  });

  it('sends the bearer token when one is supplied', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    await client.getJson('https://api.example.com/v1/thing', { bearer: 'sk-test' });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
  });

  it('sends a JSON body with POST and its content type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });

    await client.postJson('https://api.example.com/v1/action', { hello: 'world' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/action');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"hello":"world"}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('sends a form body with POST and its content type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });

    await client.postForm(
      'https://api.example.com/v1/action',
      'params=%7B%7D&region=cn-beijing',
    );

    const [url, init] = fetchMock.mock.calls.at(-1)! as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/action');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('params=%7B%7D&region=cn-beijing');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/x-www-form-urlencoded',
    );
  });

  it('reports a non-2xx status as an error result', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({}, { status: 401 }));
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('auth');
  });

  it('reads Retry-After into the error', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({}, { status: 429, headers: { 'Retry-After': '30' } }),
    );
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('rate-limit');
    expect(failure(result).retryAfterMs).toBe(30_000);
  });

  it('times out a request that exceeds the timeout', async () => {
    globalThis.fetch = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          );
        }),
    );
    const client = new HttpClient({ timeoutMs: 20, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('timeout');
  });

  it('retries a timed-out request and succeeds on a later attempt', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
            );
          }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 20, maxAttempts: 2, backoffBaseMs: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result).toEqual({ ok: true, body: { ok: true } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a transient network failure with a backoff', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('fetch failed'))
      .mockResolvedValue(jsonResponse({ ok: true }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 2, backoffBaseMs: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry an authentication failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, { status: 401 }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 3, backoffBaseMs: 1 });
    await client.getJson('https://api.example.com/v1/thing');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not issue a request when the caller signal is already aborted', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 3, backoffBaseMs: 1 });
    const controller = new AbortController();
    controller.abort();
    const result = await client.getJson('https://api.example.com/v1/thing', { signal: controller.signal });
    expect(failure(result).kind).toBe('timeout');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not retry after the caller aborts the request', async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          );
        }),
    );
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 3, backoffBaseMs: 1 });
    const controller = new AbortController();
    const pending = client.getJson('https://api.example.com/v1/thing', { signal: controller.signal });
    controller.abort();
    const result = await pending;
    expect(failure(result).kind).toBe('timeout');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports invalid JSON as a malformed error', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map(),
      text: () => Promise.resolve('<html>not json</html>'),
    } as unknown as Response);
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('malformed');
  });

  it('refuses a response body that is larger than the limit', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map(),
      text: () => Promise.resolve('x'.repeat(2_000)),
    } as unknown as Response);
    globalThis.fetch = fetchMock;
    const client = new HttpClient({
      timeoutMs: 1_000,
      maxAttempts: 3,
      backoffBaseMs: 1,
      maxResponseBytes: 1_000,
    });

    const result = await client.getJson('https://api.example.com/v1/thing');
    // A body that does not fit is a broken response, and it is not retried.
    expect(failure(result).kind).toBe('malformed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refuses a response that declares a body larger than the limit', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map([['content-length', '5000000']]),
      text: () => Promise.resolve('{}'),
    } as unknown as Response);
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1, maxResponseBytes: 1_000 });

    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('malformed');
  });

  it('drops a streamed body that grows past the limit instead of reading it whole', async () => {
    const encoder = new TextEncoder();
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('x'.repeat(600)));
        controller.enqueue(encoder.encode('x'.repeat(600)));
        // The stream stays open, so the reader's cancel reaches the source
        // and the rest of the body is never delivered.
      },
      cancel() {
        cancelled = true;
      },
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map(),
      body,
      text: () => Promise.resolve('x'.repeat(1_200)),
    } as unknown as Response);
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1, maxResponseBytes: 1_000 });

    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(failure(result).kind).toBe('malformed');
    expect(cancelled).toBe(true);
  });

  it('reads a streamed body inside the limit', async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"hello":'));
        controller.enqueue(encoder.encode('"world"}'));
        controller.close();
      },
    });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map(),
      body,
      text: () => Promise.resolve('{"hello":"world"}'),
    } as unknown as Response);
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1, maxResponseBytes: 1_000 });

    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result).toEqual({ ok: true, body: { hello: 'world' } });
  });

  it('ends the backoff as soon as the caller aborts', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fetchMock = vi.fn().mockRejectedValue(new Error('fetch failed'));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 3, backoffBaseMs: 10_000 });

    const pending = client.getJson('https://api.example.com/v1/thing', {
      signal: controller.signal,
    });
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    controller.abort();
    await vi.advanceTimersByTimeAsync(1);

    // The wait ends with the abort, not with the ten-second backoff.
    const result = await pending;
    expect(failure(result).kind).toBe('timeout');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a failed request when the caller aborted meanwhile', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      headers: {
        get: () => {
          controller.abort();
          return null;
        },
      },
      text: () => Promise.resolve(''),
    } as unknown as Response);
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 3, backoffBaseMs: 1 });

    const result = await client.getJson('https://api.example.com/v1/thing', {
      signal: controller.signal,
    });
    expect(failure(result).kind).toBe('network');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('attaches a parsed JSON body to a failed result', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        { error: { type: 'rate_limit_reached_error', message: "You've reached your 5-hour usage limit" } },
        { status: 403 },
      ),
    );
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result).toEqual({
      ok: false,
      error: { kind: 'auth', message: 'error.auth', status: 403 },
      body: { error: { type: 'rate_limit_reached_error', message: "You've reached your 5-hour usage limit" } },
    });
  });

  it('omits the body when a failing response is not JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      headers: new Map<string, string>(),
      text: () => Promise.resolve('<html>bad gateway</html>'),
    } as unknown as Response);
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });
    const result = await client.getJson('https://api.example.com/v1/thing');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.body).toBeUndefined();
  });
});

  it('sends a POST without a body or content type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    globalThis.fetch = fetchMock;
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });

    await client.postEmpty('https://api.example.com/auth');

    const [, init] = fetchMock.mock.calls.at(-1)! as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

describe('Retry-After clamping', () => {
  it('caps an absurd Retry-After so scheduled refreshes can recover', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({}, { status: 429, headers: { 'Retry-After': '1000000000' } }),
    );
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });

    const result = await client.getJson('https://api.example.com/v1/thing');

    expect(failure(result).retryAfterMs).toBe(MAX_RETRY_AFTER_MS);
  });
});

describe('non-OK response bodies', () => {
  it('cancels the body so an error response does not hold its connection', async () => {
    const cancel = vi.fn().mockResolvedValue(undefined);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Map(),
      body: { cancel },
    } as unknown as Response);
    const client = new HttpClient({ timeoutMs: 1_000, maxAttempts: 1 });

    await client.getJson('https://api.example.com/v1/thing');

    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
