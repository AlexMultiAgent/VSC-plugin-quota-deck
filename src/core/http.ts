import { normalizeError } from './errors';
import type { NormalizedError } from './types';

export interface HttpOptions {
  readonly timeoutMs: number;
  readonly maxAttempts: number;
  readonly backoffBaseMs?: number;
  /** The largest response body the client reads. */
  readonly maxResponseBytes?: number;
}

export interface RequestOptions {
  readonly bearer?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

export type JsonResult =
  | { readonly ok: true; readonly body: unknown }
  | { readonly ok: false; readonly error: NormalizedError; readonly body?: unknown };

interface AttemptResult {
  readonly ok: true;
  readonly body: unknown;
  readonly externalAbort: boolean;
}

interface AttemptFailure {
  readonly ok: false;
  readonly error: NormalizedError;
  /**
   * The parsed JSON body of a non-2xx response, when it parses within the
   * size limit. A provider classifies some refusals (for example a quota
   * exhausted copy behind HTTP 403) by this payload.
   */
  readonly body?: unknown;
  /** True when the caller's signal ended the request, so retrying is pointless. */
  readonly externalAbort: boolean;
}

/**
 * The largest response body the client reads.
 *
 * Every endpoint the extension calls answers with a small JSON document; the
 * biggest one in the product is a usage record of a few tens of kilobytes.
 * One mebibyte leaves an order of magnitude of headroom and keeps the
 * extension's memory flat, so a runaway or hostile body is refused instead
 * of read into the heap.
 */
export const MAX_RESPONSE_BYTES = 1_048_576;

/** A response body that is larger than the client is willing to read. */
class ResponseTooLargeError extends Error {
  constructor(limitBytes: number) {
    super(`response body exceeds ${limitBytes} bytes`);
    this.name = 'ResponseTooLargeError';
  }
}

/** The UTF-8 size of a string, counted without copying it. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function isStreamBody(body: unknown): body is ReadableStream<Uint8Array> {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as { getReader?: unknown }).getReader === 'function'
  );
}

/**
 * Read the body, refusing one that is larger than the limit.
 *
 * The body is read as a stream and counted as it arrives, so an oversized
 * response is dropped instead of being read into the heap and only then
 * measured. A response that exposes no stream — a test double, or a
 * runtime without `Response.body` — falls back to the whole text, which is
 * measured afterwards.
 */
async function readBody(response: Response, limitBytes: number): Promise<string> {
  const declared = response.headers.get('content-length');
  if (typeof declared === 'string') {
    const size = Number(declared);
    if (Number.isFinite(size) && size > limitBytes) {
      throw new ResponseTooLargeError(limitBytes);
    }
  }

  const body: unknown = response.body;
  if (!isStreamBody(body)) {
    const text = await response.text();
    if (utf8Length(text) > limitBytes) throw new ResponseTooLargeError(limitBytes);
    return text;
  }

  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  const chunks: string[] = [];
  let size = 0;
  for (;;) {
    const result = await reader.read();
    if (result.done === true) break;
    size += result.value.byteLength;
    if (size > limitBytes) {
      await reader.cancel();
      throw new ResponseTooLargeError(limitBytes);
    }
    chunks.push(decoder.decode(result.value, { stream: true }));
  }
  chunks.push(decoder.decode());
  return chunks.join('');
}

/**
 * Wait out the backoff, unless the caller's signal ends the request first.
 *
 * The sleep used to ignore the signal, so an aborted request could hold its
 * caller for the whole backoff window — three seconds at the default
 * settings. An already-aborted signal never fires its `abort` listener, so
 * the check has to come *before* the listener is attached; otherwise the
 * wait would never end.
 *
 * Resolves `true` when the full delay elapsed and `false` when the signal
 * ended it.
 */
function delay(milliseconds: number, signal: AbortSignal | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted === true) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve(true);
    }, milliseconds);
    function cleanup(): void {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    function onAbort(): void {
      cleanup();
      resolve(false);
    }
    signal?.addEventListener('abort', onAbort);
  });
}

/**
 * The longest `Retry-After` the client honours.
 *
 * A server can send a far-future date or an absurd number of seconds; without
 * a cap one response would pause every scheduled refresh for longer than the
 * process lives, leaving only a manual refresh able to recover. One hour
 * covers the longest real window the providers document.
 */
export const MAX_RETRY_AFTER_MS = 60 * 60 * 1000;

function retryAfterMs(headers: Headers): number | undefined {
  const raw = headers.get('Retry-After');
  if (raw === null) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, seconds * 1000));
  const date = Date.parse(raw);
  return Number.isNaN(date)
    ? undefined
    : Math.min(MAX_RETRY_AFTER_MS, Math.max(0, date - Date.now()));
}

export class HttpClient {
  private readonly maxResponseBytes: number;

  constructor(private readonly options: HttpOptions) {
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
  }

  async getJson(url: string, options: RequestOptions = {}): Promise<JsonResult> {
    return this.requestJson('GET', url, undefined, options);
  }

  async postJson(url: string, body: unknown, options: RequestOptions = {}): Promise<JsonResult> {
    const headers = Object.fromEntries(
      Object.entries(options.headers ?? {}).filter(
        ([key]) => key.toLowerCase() !== 'content-type',
      ),
    );
    headers['Content-Type'] = 'application/json';
    return this.requestJson(
      'POST',
      url,
      body === undefined ? undefined : JSON.stringify(body),
      { ...options, headers },
    );
  }

  /** Send a POST without a body or content type (the Qianwen auth surface). */
  async postEmpty(url: string, options: RequestOptions = {}): Promise<JsonResult> {
    return this.requestJson('POST', url, undefined, options);
  }

  /**
   * Send an `application/x-www-form-urlencoded` POST. The console gateway
   * accepts a form body, not JSON, and its signature covers the exact string.
   */
  async postForm(
    url: string,
    body: string,
    options: RequestOptions = {},
  ): Promise<JsonResult> {
    const headers = Object.fromEntries(
      Object.entries(options.headers ?? {}).filter(
        ([key]) => key.toLowerCase() !== 'content-type',
      ),
    );
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    return this.requestJson('POST', url, body, { ...options, headers });
  }

  private async requestJson(
    method: 'GET' | 'POST',
    url: string,
    body: string | undefined,
    options: RequestOptions,
  ): Promise<JsonResult> {
    let attempt = 0;
    for (;;) {
      const result = await this.attempt(method, url, body, options);
      if (result.ok) return { ok: true, body: result.body };
      const carried = result.body === undefined ? {} : { body: result.body };
      if (result.externalAbort) return { ok: false, error: result.error, ...carried };
      const retryable = result.error.kind === 'network' || result.error.kind === 'timeout';
      attempt += 1;
      if (!retryable || attempt >= this.options.maxAttempts) {
        return { ok: false, error: result.error, ...carried };
      }
      const base = this.options.backoffBaseMs ?? 1_000;
      const waited = await delay(base * 2 ** (attempt - 1), options.signal);
      if (!waited) return { ok: false, error: normalizeError({ name: 'AbortError' }) };
    }
  }

  private async attempt(
    method: 'GET' | 'POST',
    url: string,
    body: string | undefined,
    options: RequestOptions,
  ): Promise<AttemptResult | AttemptFailure> {
    if (options.signal?.aborted === true) {
      return { ok: false, error: normalizeError({ name: 'AbortError' }), externalAbort: true };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs);
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onExternalAbort);

    /**
     * Whether the caller's signal ended this attempt.
     *
     * Every branch reports it the same way, so a request the caller aborted
     * is never retried — and a branch that returns after the response
     * arrived still sees the signal's current state rather than the state
     * it had when the attempt began.
     */
    const externallyAborted = (): boolean => options.signal?.aborted === true;

    try {
      const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
      if (options.bearer !== undefined) headers.Authorization = `Bearer ${options.bearer}`;

      const response = await fetch(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const retry = retryAfterMs(response.headers);
        // Read the error body best-effort so a provider can classify the
        // refusal by its payload (a quota-exhausted copy behind HTTP 403).
        // A body that is not JSON or does not fit leaves `body` absent, and
        // is cancelled below so an open connection is not held.
        let errorBody: unknown;
        try {
          errorBody = JSON.parse(await readBody(response, this.maxResponseBytes));
        } catch {
          errorBody = undefined;
          try {
            await response.body?.cancel();
          } catch {
            // The status error is what the caller needs; a failed discard is not.
          }
        }
        return {
          ok: false,
          error: normalizeError({
            status: response.status,
            ...(retry !== undefined ? { retryAfterMs: retry } : {}),
          }),
          ...(errorBody === undefined ? {} : { body: errorBody }),
          externalAbort: externallyAborted(),
        };
      }

      let text: string;
      try {
        text = await readBody(response, this.maxResponseBytes);
      } catch (error) {
        if (error instanceof ResponseTooLargeError) {
          // A body that does not fit is a broken response, not a broken
          // network: it is not retried, and it is not read in part either.
          return {
            ok: false,
            error: normalizeError({ status: response.status, malformed: true }),
            externalAbort: externallyAborted(),
          };
        }
        throw error;
      }

      try {
        return { ok: true, body: JSON.parse(text) as unknown, externalAbort: externallyAborted() };
      } catch {
        return {
          ok: false,
          error: normalizeError({ status: response.status, malformed: true }),
          externalAbort: externallyAborted(),
        };
      }
    } catch (error) {
      const raw = error as { name?: string; message?: string };
      return {
        ok: false,
        error: normalizeError({
          ...(raw.name !== undefined ? { name: raw.name } : {}),
          ...(raw.message !== undefined ? { message: raw.message } : {}),
        }),
        externalAbort: externallyAborted(),
      };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
}
