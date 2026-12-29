# Kimi (Moonshot AI) Quota Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Kimi quota monitoring to QuotaDeck CN as two API-key provider families — the Kimi coding plan (`kimi` / `kimi-global`, window quotas) and the Moonshot open-platform balance (`moonshot` / `moonshot-global`, amounts) — rendered through the existing surface templates so the style matches the current providers.

**Architecture:** Two new provider modules (`src/providers/kimi/`, `src/providers/moonshot/`) follow the GLM/DeepSeek shapes. Kimi's windows go through the shared `QuotaWindowView` template (`src/presentation/quotaWindow.ts`) via a new `kimiQuotaWindows()` adapter in `display.ts`; Moonshot's balance mirrors DeepSeek's amount path. One additive core change: `HttpClient` attaches a parsed JSON body to error results so the Kimi provider can classify a 403/429 quota-exhausted refusal by its copy.

**Tech Stack:** TypeScript 7 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), esbuild, Vitest 5 (launched only through `scripts/run-vitest.mjs`), VS Code extension API.

**Spec:** `docs/superpowers/specs/2026-12-30-kimi-quota-design.md` (read it before Task 1; the plan argues from it).

## Global Constraints

- Run tests only via `node scripts/run-vitest.mjs run <path>` or `npm test`; never `npx vitest` (vitest 5 crashes on the lowercase-drive cwd). Typecheck: `npm run typecheck`.
- Every runtime string is a `MessageKey`: add to `src/localization/messages.ts` AND all eleven bundles (`en-us zh-cn zh-tw ja-jp ko-kr es-es fr-fr pt-br nl-nl tr-tr az-az`). Manifest strings go to all eleven `package.nls*.json` (`package.nls.json`, `.az`, `.es`, `.fr`, `.ja`, `.ko`, `.nl`, `.pt-br`, `.tr`, `.zh-cn`, `.zh-tw`). `npm run check:locales` and `npm run check:i18n` must pass; production sources contain no Chinese string literals.
- Credentials live only in Secret Storage (`context.secrets`, key `quotaDeck.<providerId>.<credential>`); MCP reads env vars only. Never put a real key in a file, argv, or a test.
- Never substitute `0` for a missing number; a failed fetch is a state (`failed`/`stale`/`unsupported`), not a value.
- Only API credentials — no browser session/cookie, no `www.kimi.com` web RPC, no reading `~/.kimi-code/`.
- Never invent a provider payload: fixtures come from `scripts/capture-fixture.mjs`; the Kimi coding payload family is community-evidence only until an `sk-kimi-` capture exists (its fixture stays uncaptured, its tests use synthetic shapes).
- Commits: conventional prefix (`feat:` / `docs:` / `test:`), author AlexMultiAgent only — **no `Co-Authored-By:` trailer**.
- Final state must pass: `npm run typecheck`, `npm test`, `npm --prefix mcp test`, `npm run check:locales`, `npm run check:i18n`, `npm run guard:fixtures`, `npm run build`.

## Review Focus

Five input/failure classes the spec implies; each has a test in its owning task.

1. **Partial cached snapshot** (old globalState cache or hand-built snapshot): `moonshot.balance` missing `voucher_balance`/`cash_balance`, `kimi.usage` with a malformed `windows` array or missing `booster`. Surfaces must not throw or print `NaN`; missing rows are dropped. → Tasks 5, 6 (`display.test.ts`), Task 3 (`shape.test.ts`).
2. **A key pasted into the wrong prompt, or a stored foreign key**: `sk-kimi-…` in the Moonshot prompt, `sk-ms-…` in the Kimi prompt, `sk-`+32 hex in either; and a stored foreign key must fail with the foreign message **without any HTTP call**. → Tasks 5, 6 (`credentialShape.test.ts`, `provider.test.ts`, `credentials.test.ts`).
3. **403/429 quota-exhausted copy vs an ordinary auth refusal**: the first becomes `error.quotaExhausted.fiveHour|monthly|credit` (kind `unknown`, never auth); a 403 whose body matches nothing stays `auth`. A 404 becomes `unsupported`. → Task 4 (`shape.test.ts`), Task 5 (`provider.test.ts`).
4. **Reset-time spellings**: ISO string, epoch seconds, epoch millis, `reset_at`, absent/garbage → `resetAt` (number | null); absent means no countdown, never `NaN`/1970. → Task 4 (`shape.test.ts`).
5. **A stale state whose replacing reason is `error.quotaExhausted.*`**: `staleStateLabel()` / `staleStateMessage()` name quota exhaustion (and the pool) instead of the generic "out of date", on tooltip, tree and dashboard; the status bar keeps its generic `过期`. → Task 7 (`display.test.ts`).

## Files and responsibilities

| File | Action | Responsibility |
| --- | --- | --- |
| `src/providers/endpoints.json` | modify | origins `kimi`, `kimi-global`, `moonshot`, `moonshot-global`; endpoints `kimi.usage`, `moonshot.balance`; credential env vars |
| `scripts/capture-fixture.mjs` | modify | `kimiEndpoints`, `moonshotEndpoints`, `specsFor` branches |
| `docs/contracts/moonshot.md`, `docs/contracts/kimi.md`, `docs/contracts/README.md` | create/modify | verified vs community-pending contract |
| `src/test/fixtures/moonshot/balance/standard.json` | create (captured) | sanitized CN balance payload |
| `src/core/http.ts` | modify | error result carries optional parsed `body` |
| `src/providers/moonshot/shape.ts` + `.test.ts` | create | `MoonshotBalance`, `readMoonshotBalance` |
| `src/providers/moonshot/provider.ts` + `.test.ts` | create | `MoonshotProvider` |
| `src/providers/kimi/shape.ts` + `.test.ts` | create | `KimiUsage`, `readKimiUsage`, `quotaExhaustedKind`, `readResetAt` |
| `src/providers/kimi/provider.ts` + `.test.ts` | create | `KimiProvider` |
| `src/core/types.ts`, `src/core/settings.ts` (+ tests) | modify | `PROVIDER_IDS`, `DEFAULT_ORDER`, moonshot amount thresholds |
| `src/providers/credentialShape.ts` (+ test), `registry.ts` (+ test) | modify | vendors/patterns, `buildProviders()` |
| `src/presentation/display.ts` (+ test) | modify | display names, `kimiQuotaWindows`, `kimiBoosterView`, `moonshotBalanceView`, exhausted stale wording |
| `src/presentation/statusBar.ts`, `tooltip.ts`, `overview/model.ts`, `dashboard/viewModel.ts`, `quickPickFallback.ts` (+ tests) | modify | per-surface branches |
| `src/presentation/onboarding.ts`, `credentials.ts`, `commands.ts`, `src/extension.ts` (+ tests) | modify | configure commands, scope lists, clearable rows, writer |
| `src/localization/messages.ts` + 11 bundles | modify | new keys |
| `package.json`, `package.nls*.json` ×11 | modify | commands, enums, `maxItems`, amount settings, nls keys |
| `scripts/endpoints.test.ts`, `scripts/settings.test.ts` | modify | guard lists |
| `mcp/src/credentials.ts`, `mcp/src/server.ts`, `mcp/src/quota.test.ts`, `mcp/README.md`, `mcp/package.json` | modify | env keys, prose, version |
| `README.md`, `CLAUDE.md`, `CHANGELOG.md`, `package.json`/`package-lock.json` version | modify | release copy |

---

### Task 1: Endpoints, contracts and capture tooling

**Files:**
- Modify: `src/providers/endpoints.json`, `scripts/capture-fixture.mjs`, `docs/contracts/README.md`
- Create: `docs/contracts/moonshot.md`, `docs/contracts/kimi.md`, `src/test/fixtures/moonshot/balance/standard.json` (captured)

**Interfaces:**
- Produces: `ENDPOINTS['kimi.usage'] === '/coding/v1/usages'`, `ENDPOINTS['moonshot.balance'] === '/v1/users/me/balance'`; `ORIGINS['kimi'] === 'https://api.kimi.com'`, `ORIGINS['kimi-global'] === 'https://api.kimi.ai'`, `ORIGINS['moonshot'] === 'https://api.moonshot.cn'`, `ORIGINS['moonshot-global'] === 'https://api.moonshot.ai'`; `CREDENTIAL_ENV.kimi.apiKeyEnv === 'KIMI_CN_API_KEY'`, `.kimi-global → 'KIMI_GLOBAL_API_KEY'`, `.moonshot → 'MOONSHOT_CN_API_KEY'`, `.moonshot-global → 'MOONSHOT_GLOBAL_API_KEY'`.

- [ ] **Step 1: Extend `src/providers/endpoints.json`**

Add to `origins`: `"kimi": "https://api.kimi.com"`, `"kimi-global": "https://api.kimi.ai"`, `"moonshot": "https://api.moonshot.cn"`, `"moonshot-global": "https://api.moonshot.ai"`. Add to `endpoints`: `"kimi.usage": "/coding/v1/usages"`, `"moonshot.balance": "/v1/users/me/balance"`. Add to `credentials`:
```json
"kimi": { "apiKeyEnv": "KIMI_CN_API_KEY" },
"kimi-global": { "apiKeyEnv": "KIMI_GLOBAL_API_KEY" },
"moonshot": { "apiKeyEnv": "MOONSHOT_CN_API_KEY" },
"moonshot-global": { "apiKeyEnv": "MOONSHOT_GLOBAL_API_KEY" }
```

- [ ] **Step 2: Extend `scripts/capture-fixture.mjs`**

Add beside `glmEndpoints`:
```js
function kimiEndpoints(provider, capability) {
  const path = endpoints[capability];
  if (path === undefined) throw new Error(`unknown Kimi capability: ${capability}`);
  if (capability !== 'kimi.usage') {
    throw new Error(`unsupported Kimi capability: ${capability}`);
  }
  return [{
    url: `${origins[provider]}${path}`,
    auth: { kind: 'bearer', env: credentials[provider].apiKeyEnv },
  }];
}

function moonshotEndpoints(provider, capability) {
  const path = endpoints[capability];
  if (path === undefined) throw new Error(`unknown Moonshot capability: ${capability}`);
  if (capability !== 'moonshot.balance') {
    throw new Error(`unsupported Moonshot capability: ${capability}`);
  }
  return [{
    url: `${origins[provider]}${path}`,
    auth: { kind: 'bearer', env: credentials[provider].apiKeyEnv },
  }];
}
```
and in `specsFor`: `if (provider === 'kimi' || provider === 'kimi-global') return kimiEndpoints(provider, capability);` and `if (provider === 'moonshot' || provider === 'moonshot-global') return moonshotEndpoints(provider, capability);`.

- [ ] **Step 3: Write the contract documents**

`docs/contracts/moonshot.md` — mirror `deepseek.md`'s section layout. Record: endpoint `GET https://api.moonshot.cn/v1/users/me/balance` (global `https://api.moonshot.ai/v1/users/me/balance`), official doc path `platform.kimi.com/docs/api/balance`, `Authorization: Bearer <key>`, response `{"code":0,"data":{"available_balance","voucher_balance","cash_balance"},"scode":"0x0","status":true}`, `available = voucher + cash`, `cash_balance` may be negative, **no currency field** (CN = CNY, global = USD), cross-platform keys are isolated (CN key on api.moonshot.ai → HTTP 401 `{"error":{"message":"Invalid Authentication","type":"invalid_authentication_error"}}`), key shape observed `sk-ms-` + ~48 alphanumerics (docs write a generic `sk-…`), live-verified 2026-12-30 (values redacted in the committed fixture by the sanitizer), capability table (`moonshot.balance` verified), parsing rules (missing amount → `malformed`, never 0; no summing across currencies).

`docs/contracts/kimi.md` — mark the contract **"community-verified, live capture pending (needs an `sk-kimi-…` key)"**. Record: endpoint `GET https://api.kimi.com/coding/v1/usages` (global `https://api.kimi.ai/coding/v1/usages`), `Authorization: Bearer <sk-kimi-…>`, evidence = official `MoonshotAI/kimi-code` repo (`packages/account/src/managed-usage.ts`: `{base}/usages`, default base `https://api.kimi.com/coding/v1`, global `https://api.kimi.ai/coding/v1`) and community parsers (Kayuii/kimi-usage `src/apiService.ts`, Golden0Voyager/kimi-code-usage `vscode-extension/src/api.ts`, pinkpixel/quota `quota-core/src/kimi/local_usage.rs`); the two payload generations (legacy `usage{limit,used,remaining,resetTime}` + `limits[]{window{duration:300,timeUnit:'TIME_UNIT_MINUTE'}, detail{...}}`; current `usages{limit_5h, limit_7d, limit_month_total?, limit_month_code?}` each `{used_ratio (0..1), reset_time}`); `booster_wallet`/`boosterWallet` with `balance.amountLeft` as a 1e6 fixed point of major units and `monthlyChargeLimit.currency`; numeric fields often strings; reset spellings `resetTime`/`reset_at`/`reset_time`; monthly fields grayscale (issue #4046); 403/429 with exhausted copy is the truth when data lags; 404 → no coding plan (official copy "Usage endpoint not available. Try Kimi For Coding."); `sk-kimi-` keys limited to 5 per account; policy issue #2937 is unanswered; **confirm at first capture**: key portability across api.kimi.com/api.kimi.ai, the plan-less key's status code, error-copy language. State that unit tests use synthetic shapes (no fixture committed yet).

Add one line to `docs/contracts/README.md` per file:
`- [Moonshot / Kimi open platform](moonshot.md): balance endpoint verified live (2026-12-30), CN and global hosts, key isolation confirmed.`
`- [Kimi coding plan](kimi.md): usage windows from the official CLI's managed-usage endpoint; community evidence only, live capture pending an sk-kimi- key.`

- [ ] **Step 4: Capture the Moonshot CN fixture**

Ask the maintainer to export the CN platform key into the environment for one command (never into a file or argv):
PowerShell: `$env:MOONSHOT_CN_API_KEY = '<key>'; node scripts/capture-fixture.mjs --provider moonshot --capability moonshot.balance --case standard`
Bash: `MOONSHOT_CN_API_KEY='<key>' node scripts/capture-fixture.mjs --provider moonshot --capability moonshot.balance --case standard`
Expected: `wrote src/test/fixtures/moonshot/balance/standard.json`; the committed `response.data` has all three amounts `0` (sanitizer) and `sourceHost` is `api.moonshot.cn`.

- [ ] **Step 5: Verify and commit**

Run: `npm run guard:fixtures` — expect pass.
```bash
git add src/providers/endpoints.json scripts/capture-fixture.mjs docs/contracts/ src/test/fixtures/moonshot/
git commit -m "docs: record the Kimi and Moonshot contracts and capture the balance fixture"
```

---

### Task 2: `HttpClient` attaches a parsed error body to failed results

**Files:**
- Modify: `src/core/http.ts`, `src/core/http.test.ts`

**Interfaces:**
- Produces: `JsonResult` failure variant becomes `{ readonly ok: false; readonly error: NormalizedError; readonly body?: unknown }` — `body` is the JSON-parsed non-2xx response body when it parses within `maxResponseBytes`, else absent.

- [ ] **Step 1: Write the failing tests** (append inside `describe('HttpClient')` in `src/core/http.test.ts`)

```ts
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
```

- [ ] **Step 2: Run to see them fail**

`node scripts/run-vitest.mjs run src/core/http.test.ts` — expected: the first test fails on the extra `body` (`toEqual` mismatch).

- [ ] **Step 3: Implement**

- `JsonResult` failure variant gains `readonly body?: unknown`; `AttemptFailure` gains `readonly body?: unknown`.
- In `attempt()`, in the `!response.ok` branch after computing `retry`: read and parse the body best-effort —
  `let errorBody: unknown; try { errorBody = JSON.parse(await readBody(response, this.maxResponseBytes)); } catch { errorBody = undefined; }` — and include `...(errorBody === undefined ? {} : { body: errorBody })` on the returned failure (a `ResponseTooLargeError` or non-JSON text leaves `body` absent).
- In `requestJson()`, every failure return propagates `body` with the same conditional spread (`externalAbort` return, non-retryable return, and the `waited === false` abort return has no body).

- [ ] **Step 4: Run tests**

`node scripts/run-vitest.mjs run src/core/http.test.ts` — expect PASS (existing tests unchanged).

- [ ] **Step 5: Commit**

```bash
git add src/core/http.ts src/core/http.test.ts
git commit -m "feat: expose the parsed error body on failed HTTP results"
```

---

### Task 3: Moonshot balance parser

**Files:**
- Create: `src/providers/moonshot/shape.ts`, `src/providers/moonshot/shape.test.ts`

**Interfaces:**
- Produces:
```ts
export interface MoonshotBalance {
  readonly available: number;
  readonly voucher: number;
  readonly cash: number;
}
export function readMoonshotBalance(response: unknown): MoonshotBalance
```

- [ ] **Step 1: Write the failing tests** in `src/providers/moonshot/shape.test.ts`

```ts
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
```

- [ ] **Step 2: Run** `node scripts/run-vitest.mjs run src/providers/moonshot/shape.test.ts` — expected FAIL (module missing).

- [ ] **Step 3: Implement `shape.ts`**

`readMoonshotBalance`: `asRecord(response, 'root')`; throw `new ShapeError('root.code')` unless `root.code === 0 && root.status === true`; `data = asRecord(root.data, 'data')`; return `{ available: requireNumber(data.available_balance, 'data.available_balance'), voucher: requireNumber(data.voucher_balance, 'data.voucher_balance'), cash: requireNumber(data.cash_balance, 'data.cash_balance') }`. Import `asRecord, requireNumber, ShapeError` from `../shape`.

- [ ] **Step 4: Run** — expect PASS.

- [ ] **Step 5: Commit**

```bash
git add src/providers/moonshot/shape.ts src/providers/moonshot/shape.test.ts
git commit -m "feat: parse the Moonshot balance payload"
```

---

### Task 4: Kimi usage parser and quota-exhausted matcher

**Files:**
- Create: `src/providers/kimi/shape.ts`, `src/providers/kimi/shape.test.ts`

**Interfaces:**
- Produces:
```ts
export type KimiWindowId = 'fiveHour' | 'weekly' | 'monthlyTotal' | 'monthlyCode';
export interface KimiWindow {
  readonly window: KimiWindowId;
  readonly remainingPercent: number; // 0..100, remaining share
  readonly resetAt: number | null;   // epoch ms
}
export interface KimiBooster {
  readonly remaining: number;        // amountLeft / 1_000_000, major currency units
  readonly currency: string;
}
export interface KimiUsage {
  readonly windows: KimiWindow[];
  readonly booster: KimiBooster | null;
}
export type KimiExhaustedKind = 'fiveHour' | 'monthly' | 'credit';
export function readKimiUsage(response: unknown): KimiUsage
export function quotaExhaustedKind(body: unknown): KimiExhaustedKind | undefined
```
- `windows` is always ordered `fiveHour, weekly, monthlyTotal, monthlyCode` (only those present).

- [ ] **Step 1: Write the failing tests** in `src/providers/kimi/shape.test.ts`

Synthetic shapes only (no fixture exists yet — label them "community-evidence reconstruction" in test names):

```ts
import { describe, expect, it } from 'vitest';
import { quotaExhaustedKind, readKimiUsage } from './shape';

describe('readKimiUsage', () => {
  it('reads the snake_case usages generation (used_ratio is a used share)', () => {
    const usage = readKimiUsage({
      usages: {
        limit_5h: { used_ratio: 0.1631, reset_time: '2026-12-30T10:00:00.000Z' },
        limit_7d: { used_ratio: 0.5, reset_time: '2027-01-02T00:00:00.000Z' },
      },
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'weekly']);
    expect(usage.windows[0]!.remainingPercent).toBeCloseTo(83.69, 2);
    expect(usage.windows[1]!.remainingPercent).toBe(50);
    expect(usage.windows[0]!.resetAt).toBe(Date.parse('2026-12-30T10:00:00.000Z'));
    expect(usage.booster).toBeNull();
  });

  it('keeps both monthly fields as separate windows in fixed order', () => {
    const usage = readKimiUsage({
      usages: {
        limit_month_code: { used_ratio: 0.1, reset_time: '2027-01-01T00:00:00.000Z' },
        limit_month_total: { used_ratio: 0.2, reset_time: '2027-01-01T00:00:00.000Z' },
        limit_5h: { used_ratio: 0.3, reset_time: '2026-12-30T10:00:00.000Z' },
      },
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'monthlyTotal', 'monthlyCode']);
    expect(usage.windows[1]!.remainingPercent).toBeCloseTo(80, 5);
    expect(usage.windows[2]!.remainingPercent).toBeCloseTo(90, 5);
  });

  it('clamps an out-of-range ratio to 0..100', () => {
    const usage = readKimiUsage({ usages: { limit_5h: { used_ratio: 1.2 }, limit_7d: { used_ratio: -0.1 } } });
    expect(usage.windows[0]!.remainingPercent).toBe(0);
    expect(usage.windows[1]!.remainingPercent).toBe(100);
  });

  it('reads the legacy camelCase usage and limits generation (string numbers)', () => {
    const usage = readKimiUsage({
      usage: { limit: '100', used: '30', remaining: '70', resetTime: '2027-01-01T00:00:00.000Z' },
      limits: [
        {
          window: { duration: 300, timeUnit: 'TIME_UNIT_MINUTE' },
          detail: { limit: '10', used: '4', remaining: '6', resetTime: '2026-12-30T08:00:00.000Z' },
        },
      ],
    });
    expect(usage.windows.map((w) => w.window)).toEqual(['fiveHour', 'weekly']);
    expect(usage.windows[0]!.remainingPercent).toBeCloseTo(60, 5);
    expect(usage.windows[1]!.remainingPercent).toBeCloseTo(70, 5);
    expect(usage.windows[1]!.resetAt).toBe(Date.parse('2027-01-01T00:00:00.000Z'));
  });

  it('reads the booster wallet as major units from the 1e6 fixed point', () => {
    const usage = readKimiUsage({
      usages: { limit_5h: { used_ratio: 0 } },
      booster_wallet: {
        status: 'STATUS_ENABLED',
        balance: { type: 'BOOSTER', amount: 50_000_000, amountLeft: 20_000_000 },
        monthlyUsed: 0,
        monthlyChargeLimit: { currency: 'CNY', priceInCents: '1000' },
        monthlyChargeLimitEnabled: true,
      },
    });
    expect(usage.booster).toEqual({ remaining: 20, currency: 'CNY' });
  });

  it('accepts epoch seconds, epoch millis and reset_at, and drops a missing reset', () => {
    const usage = readKimiUsage({
      usages: {
        limit_5h: { used_ratio: 0.1, reset_time: 1_767_182_400 },
        limit_7d: { used_ratio: 0.1, reset_at: 1_767_182_400_000 },
        limit_month_total: { used_ratio: 0.1 },
      },
    });
    expect(usage.windows[0]!.resetAt).toBe(1_767_182_400_000);
    expect(usage.windows[1]!.resetAt).toBe(1_767_182_400_000);
    expect(usage.windows[2]!.resetAt).toBeNull();
  });

  it('skips entries without a usable ratio and rejects a payload with no known container', () => {
    expect(readKimiUsage({ usages: { limit_5h: {}, limit_7d: { used_ratio: 0.25 } } }).windows).toHaveLength(1);
    expect(() => readKimiUsage({ hello: 'world' })).toThrow();
    expect(() => readKimiUsage(null)).toThrow();
  });
});

describe('quotaExhaustedKind', () => {
  it('classifies the official quota-exhausted copy', () => {
    expect(
      quotaExhaustedKind({ error: { type: 'rate_limit_reached_error', message: "You've reached your 5-hour usage limit. Please try again later." } }),
    ).toBe('fiveHour');
    expect(
      quotaExhaustedKind({ error: { message: "You've reached your monthly usage limit for this billing cycle" } }),
    ).toBe('monthly');
    expect(quotaExhaustedKind({ error: { message: 'Your credit balance is insufficient' } })).toBe('credit');
    expect(
      quotaExhaustedKind({ error: { type: 'exceeded_current_quota_error', message: 'Account balance is insufficient or the account has been disabled' } }),
    ).toBe('credit');
  });

  it('returns undefined for an ordinary authentication refusal or junk', () => {
    expect(quotaExhaustedKind({ error: { type: 'invalid_authentication_error', message: 'Invalid Authentication' } })).toBeUndefined();
    expect(quotaExhaustedKind({ error: { message: 'rate limit reached for requests per minute' } })).toBeUndefined();
    expect(quotaExhaustedKind(undefined)).toBeUndefined();
    expect(quotaExhaustedKind('limit')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run** `node scripts/run-vitest.mjs run src/providers/kimi/shape.test.ts` — expected FAIL.

- [ ] **Step 3: Implement `shape.ts`**

- `readKimiUsage`: `root = asRecord(response, 'root')`; collect windows into a `Map<KimiWindowId, KimiWindow>`; throw `new ShapeError('root.usages')` when none of `usages`, `usage`, `limits` is present on `root`.
  - New generation (when `root.usages` is a non-null object): keys `limit_5h→fiveHour`, `limit_7d→weekly`, `limit_month_total→monthlyTotal`, `limit_month_code→monthlyCode`; each entry's `used_ratio` via `numberOrNull` (skip when null); `remainingPercent = clampPercent((1 - ratio) * 100)` (`clampPercent` from `../../core/capability`); `resetAt = readResetAt(entry.reset_time ?? entry.resetTime ?? entry.reset_at)`.
  - Legacy generation (otherwise, or alongside when `usages` is absent): `root.usage` object → weekly: `remaining/limit * 100` using `numberOrNull`, skip when `limit` null or `<= 0` or `remaining` null; `root.limits` array → entries with `window.duration === 300` (`fiveHour`) and `window.duration === 10080` (`weekly`) from `detail` with the same formula. First window per id wins.
  - Return `{ windows: ORDER.flatMap((id) => collected.has(id) ? [collected.get(id)!] : []), booster }` with `ORDER: KimiWindowId[] = ['fiveHour', 'weekly', 'monthlyTotal', 'monthlyCode']`.
- `readResetAt(value: unknown): number | null` (not exported): non-empty string → `Date.parse` (NaN → null); finite number → `< 1_000_000_000_000 ? value * 1000 : value`; else null.
- Booster: `root.booster_wallet ?? root.boosterWallet` as object → `balance.amountLeft ?? balance.amount_left` via `numberOrNull`; when non-null: `remaining = left / 1_000_000`; currency = `(monthlyChargeLimit ?? monthly_charge_limit)?.currency` when it is a non-empty string, else `'CNY'`. Otherwise `null`.
- `quotaExhaustedKind(body)`: collect `body.error.message`, `body.message`, `body.error.type` (strings only), join + lower-case; empty → undefined. Ordered tests: `/5\s*[- ]?\s*hours?|five[- ]?hour|5\s*小时/` → `fiveHour`; `/month|billing cycle|月度|每月/` → `monthly`; `/credit|balance|extra usage|top[- ]?up|余额|充值/` → `credit`; `/usage limit|quota|额度|上限/` → `fiveHour`; else undefined.

- [ ] **Step 4: Run** — expect PASS.

- [ ] **Step 5: Commit**

```bash
git add src/providers/kimi/shape.ts src/providers/kimi/shape.test.ts
git commit -m "feat: parse the Kimi coding usage payload and exhausted errors"
```

---

### Task 5: Register the Kimi family (`kimi`, `kimi-global`)

**Files:**
- Modify: `src/core/types.ts`, `src/core/settings.ts`, `src/providers/credentialShape.ts`, `src/providers/registry.ts`, `src/presentation/display.ts`, `src/presentation/statusBar.ts`, `src/presentation/tooltip.ts`, `src/presentation/overview/model.ts`, `src/presentation/dashboard/viewModel.ts`, `src/presentation/quickPickFallback.ts`, `src/presentation/onboarding.ts`, `src/presentation/credentials.ts`, `src/presentation/commands.ts`, `src/extension.ts`, `src/localization/messages.ts` + 11 bundles, `package.json`, `package.nls*.json` ×11, `mcp/src/credentials.ts`, `scripts/endpoints.test.ts`
- Create: `src/providers/kimi/provider.ts`, `src/providers/kimi/provider.test.ts`
- Tests updated/added: `src/core/types.test.ts`, `src/core/settings.test.ts`, `src/core/providerOrder.test.ts`, `src/providers/credentialShape.test.ts`, `src/providers/registry.test.ts`, `src/presentation/onboarding.test.ts`, `src/presentation/switcher.test.ts`, `src/presentation/commands.test.ts`, `src/presentation/display.test.ts`, `src/presentation/statusBar.test.ts`, `src/presentation/tooltip.test.ts`, `src/presentation/overview/model.test.ts`, `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/quickPickFallback.test.ts`, `src/presentation/credentials.test.ts`, `mcp/src/quota.test.ts`, `mcp/src/credentials.test.ts`

**Interfaces:**
- Produces:
```ts
// src/providers/kimi/provider.ts
export class KimiProvider implements QuotaProvider {
  constructor(
    readonly id: Extract<ProviderId, 'kimi' | 'kimi-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  );
  get displayName(): string; // 'Kimi' | 'Kimi Global'
}
// capability: { id: 'kimi.usage', titleKey: 'capability.kimi.usage', credential: 'api-key', required: true }

// src/presentation/display.ts
export function kimiQuotaWindows(snapshot: ProviderSnapshot | undefined, t: Translator): QuotaWindowView[];
export function kimiBoosterView(snapshot: ProviderSnapshot | undefined):
  { readonly remaining: number; readonly currency: string } | null;

// src/presentation/credentials.ts
export async function configureKimi(
  store: SecretStore,
  providerId: Extract<ProviderId, 'kimi' | 'kimi-global'>,
  t: Translator,
): Promise<void>;

// src/presentation/onboarding.ts
interface CredentialWriter {
  // ...
  configureKimi(providerId: 'kimi' | 'kimi-global'): Promise<void>;
}
```

- [ ] **Step 1: Write the provider tests** `src/providers/kimi/provider.test.ts` (clone the `deepseek/provider.test.ts` harness: `secretReader`, `httpClient` returning a `JsonResult`).

Cases (assert exact capability state objects):
- declares only `['kimi.usage']`; `connect` not-configured without a key; ready with `{ 'kimi:api-key': 'sk-kimi-test' }` (capabilities `['kimi.usage']`).
- queries only `https://api.kimi.com/coding/v1/usages` with the `Authorization: Bearer sk-kimi-test` header (use the mock `getJson` and record the URL; add a second test for `kimi-global` → `https://api.kimi.ai/coding/v1/usages`); `fetchSnapshot` ignores range.
- 404 → `{ kind: 'unsupported', reason: 'no coding plan on this key' }`.
- 403 with body `{ error: { message: "You've reached your 5-hour usage limit" } }` → `{ kind: 'failed', error: { kind: 'unknown', message: 'error.quotaExhausted.fiveHour' } }`; 429 with monthly copy → `.monthly`; 429/403 with `{ error: { message: 'Your credit balance is insufficient' } }` → `.credit`.
- 403 with `{ error: { message: 'Invalid Authentication' } }` → `{ kind: 'failed', error: { kind: 'auth', message: 'error.auth', status: 403 } }`.
- 200 with a drifted body `{ hello: 'world' }` → `{ kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } }`.
- stored foreign key `{ 'kimi:api-key': 'sk-ms-foreign' }` → failed `{ kind: 'auth', message: 'error.foreignKey.moonshot' }` and `getJson` **not called**.

`src/providers/credentialShape.test.ts` — add: `credentialVendor('sk-kimi-abc') === 'kimi'`; `foreignCredentialVendor('sk-kimi-abc', 'deepseek') === 'kimi'`; `foreignCredentialVendor('sk-0123456789abcdef0123456789abcdef', 'kimi') === 'deepseek'` (the 32-hex DeepSeek shape is not swallowed by `sk-kimi-`).

- [ ] **Step 2: Write the new presentation tests** (in each file's existing style — clone the GLM window tests for the kimi cases):

- `display.test.ts`: `kimiQuotaWindows` maps a snapshot's `kimi.usage` windows to labels (`5 小时`, `每周`, `月度额度`, `月度额度 · Kimi Code`), short labels (`undefined` for fiveHour headline, `周`, `月`, `月Code`), `rolling: true`, and clamps/drops malformed cached entries (non-numeric `remainingPercent`, unknown `window` id) without throwing; `kimiQuotaWindows` on `undefined` snapshot → `[]`. `kimiBoosterView`: returns `{ remaining, currency }`, returns `null` for missing/partial booster.
- `statusBar.test.ts`: kimi segment text starts `KM $(check) 84% ⌚ ... · 周 50% ...` for a linked ok snapshot (use a fixed `now`); a failed `kimi.usage` with `error.quotaExhausted.fiveHour` renders `KM $(error) 已用尽` (English translator: `Exhausted`) with tone `warning`; a stale ok window shows `过期`; the tone follows the tightest window (e.g. 5% → `critical`).
- `tooltip.test.ts`: kimi card contains the capability title row, a `5 小时` row with `▰`/`▱` bar and a countdown cell, and the booster row `¥20.00` when present.
- `overview/model.test.ts`: `buildOverviewItems` with a kimi snapshot yields a node `provider:kimi` whose description is `${tightest.label} ${percent}%`, children include `provider:kimi:window:fiveHour` and `provider:kimi:booster`.
- `dashboard/viewModel.test.ts`: kimi provider has meters for its windows, `details` contains `{ label: 'Booster balance', value: '¥20.00' }` when the booster exists, and the hero can come from kimi when its window is the lowest.
- `quickPickFallback.test.ts`: kimi row description is `${tightest}%`.
- `credentials.test.ts`: `configureKimi` writes `api-key` for `kimi-global`, refuses a foreign key via `validateInput`, and `CLEARABLE_CREDENTIALS` lists both kimi rows.

- [ ] **Step 3: Invert the pinned tests** (today `'kimi'` is the canonical unknown id):
  - `src/core/types.test.ts`: expected ids append `'kimi', 'kimi-global'` (9 items); `isProviderId('kimi')` → `true`; `isProviderId('anthropic')` → `false`.
  - `src/core/settings.test.ts`: default order expects 9 ids; the `['deepseek','kimi','deepseek','qwen']` case → use `['deepseek','anthropic','deepseek','qwen']` expecting `['deepseek','qwen']`; the all-invalid case `['kimi','moonshot']` → `['anthropic','moonshot']` (moonshot is still unknown in this task) expecting the 9-id default.
  - `src/core/providerOrder.test.ts`: reconciled appended lists gain `'kimi','kimi-global'`; length 7 → 9; `parseProviderOrderState(['glm','kimi','glm',7])` → use `'anthropic'` as the unknown id.
  - `src/presentation/onboarding.test.ts`: all-scope offered names append `'Kimi', 'Kimi Global'`; domestic list `['MiniMax CN','DeepSeek','Qwen','GLM','Kimi']`; international list `['MiniMax Global','DeepSeek','QwenCloud','GLM (Z.ai)','Kimi Global']`; add a case that picking `Kimi Global` calls `configureKimi('kimi-global')`. Add `configureKimi: vi.fn()` to every `CredentialWriter` literal in the file.
  - `src/presentation/switcher.test.ts`: default list 9 ids; `src/presentation/commands.test.ts`: add `configureKimi: async () => undefined` to every `registerCommands({...})` handler literal and `'quotaDeck.configureKimi'` to the sorted registered-command assertion; `mcp/src/quota.test.ts`: provider id list 9, `missingCredentials` adds `kimi`, `kimi-global`; `mcp/src/credentials.test.ts`: per-provider env names gain those two env vars.

- [ ] **Step 4: Implement the identity spine and map entries** (typecheck stays broken until the last sub-step; that is expected inside this task):

1. `src/core/types.ts`: `PROVIDER_IDS = [..., 'glm', 'glm-global', 'kimi', 'kimi-global']`.
2. `src/core/settings.ts`: `DEFAULT_ORDER` appends `'kimi', 'kimi-global'`.
3. `src/providers/credentialShape.ts`: `CredentialVendor` adds `'kimi'`; `CREDENTIAL_SHAPES` adds `{ vendor: 'kimi', pattern: /^sk-kimi-/i }` after the DeepSeek entry; `FOREIGN_CREDENTIAL_PROMPT.kimi = 'credentials.foreignKey.kimi'`, `FOREIGN_CREDENTIAL_ERROR.kimi = 'error.foreignKey.kimi'`.
4. `src/providers/kimi/provider.ts`: implement `KimiProvider` per Interfaces. `fetchUsage(fetchedAt, signal)`: missing key → `{ kind: 'unconfigured', reason: 'missing api key' }`; `foreignCredentialVendor(this.apiKey, 'kimi')` before any request → failed `{ kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[foreign] }`; `getJson(origin + ENDPOINTS['kimi.usage'], { bearer, signal })`; on `!ok`: `status === 404` → unsupported `{ kind: 'unsupported', reason: 'no coding plan on this key' }`; `status === 403 || status === 429` and `quotaExhaustedKind(result.body)` → failed `{ kind: 'unknown', message: EXHAUSTED_MESSAGE[kind] }` where `EXHAUSTED_MESSAGE: Record<KimiExhaustedKind, MessageKey> = { fiveHour: 'error.quotaExhausted.fiveHour', monthly: 'error.quotaExhausted.monthly', credit: 'error.quotaExhausted.credit' }`; else failed with `result.error`; on ok: `readKimiUsage(result.body)` → `{ kind: 'ok', fetchedAt, data }`, catch → failed malformed.
5. `src/providers/registry.ts`: `new KimiProvider('kimi', ORIGINS['kimi'], http)`, `new KimiProvider('kimi-global', ORIGINS['kimi-global'], http)` appended after GLM. Update `registry.test.ts` expected ids; add a test that the two instances carry `https://api.kimi.com` / `https://api.kimi.ai`.
6. `mcp/src/credentials.ts`: `kimi: { 'api-key': CREDENTIAL_ENV.kimi.apiKeyEnv }`, `'kimi-global': { 'api-key': CREDENTIAL_ENV['kimi-global'].apiKeyEnv }`.
7. `src/presentation/display.ts`: `PROVIDER_DISPLAY_NAMES.kimi = 'Kimi'`, `'kimi-global': 'Kimi Global'`. Add `kimiQuotaWindows` (validate the cached usage: `windows` array entries with `window` in the four ids, finite `remainingPercent`, `resetAt` number-or-null via `isFiniteTimestamp`; label/shortLabel per Interfaces: fiveHour `tooltip.window.fiveHour` no shortLabel; weekly `tooltip.window.weekly` + `statusBar.window.weekly`; monthlyTotal `dashboard.kimi.monthlyTotal` + `statusBar.kimi.monthlyTotal`; monthlyCode `dashboard.kimi.monthlyCode` + `statusBar.kimi.monthlyCode`; `unlimited: false, blocked: false, quantity: null, rolling: true`) and `kimiBoosterView`.
8. `src/presentation/statusBar.ts`: `SEGMENT_LABEL.kimi = 'statusBar.segment.kimi'`, `.kimiGlobal = 'statusBar.segment.kimiGlobal'`; `SHORT_ERROR_LABEL` adds the three `error.quotaExhausted.*` keys → `'statusBar.error.quotaExhausted'` and `'error.foreignKey.kimi'` → `'statusBar.error.foreignKey'`. `segmentTone`: branch `id === 'kimi' || id === 'kimi-global'` — `pickTightestWindow(kimiQuotaWindows(snapshot, t))`, `quotaTone(...)` or `'warning'`, demote to `'warning'` when stale and positive (clone the GLM branch with `snapshot.capabilities['kimi.usage']`). `renderStatusBarSegments`: branch after GLM — `quotaWindowParts(kimiQuotaWindows(snapshot, t), now, t)`; empty → `unavailableState`; else `{ id, text: `${label} ${STATUS_ICON[tone]} ${parts.join(' · ')}${staleMarker([snapshot.capabilities['kimi.usage']], t)}`, tone }`.
9. `src/presentation/tooltip.ts`: `REGION.kimi = 'tooltip.region.domestic'`, `.kimiGlobal = 'tooltip.region.international'`; `TIP_CAPABILITIES` both → `['kimi.usage']`; `CAPABILITY_TITLE['kimi.usage'] = 'capability.kimi.usage'`; `providerRows` branch before the Qwen branch: when `kimiQuotaWindows(snapshot, t).length > 0`, emit `<tr><td colspan="4">${escapeHtml(t('capability.kimi.usage'))}</td></tr>`, one `quotaWindowRow` per window, a booster row (`dashboard.kimi.booster` → `formatMoney(booster.remaining, booster.currency)`) when `kimiBoosterView` is non-null, then `stateRows(id, snapshot, t)`; otherwise fall through to the existing failure/unsupported/stale tail.
10. `src/presentation/overview/model.ts`: `kimiItem(id: Extract<ProviderId, 'kimi' | 'kimi-global'>, options)` cloned from `glmItem` without the plan/pricing rows: `primaryStatus(snapshot, 'kimi.usage', options.t)`, children = booster row (id `provider:${id}:booster`, label `dashboard.kimi.booster`, description `formatMoney(...)`, muted) when present + `quotaWindowChildren(id, kimiQuotaWindows(snapshot, options.t), options)`; tightest percent sets `state`, `stateLabel`, `description = `${tightest.label} ${percent}%`` exactly like `glmItem`. Dispatch in `buildOverviewItems`: `if (id === 'kimi' || id === 'kimi-global') return kimiItem(id, options);` (the `id === 'kimi'` literal is required by `scripts/provider-contract.test.ts`).
11. `src/presentation/dashboard/viewModel.ts`: `ACCENT.kimi` / `.kimiGlobal` (same new colour pair; must differ from the existing green/blue/orange/fuchsia — suggested `{ light: '#6d5dfc', dark: '#8b7dff' }`); `kimiMeters(snapshot, t, warningThresholdPercent, criticalThresholdPercent, timeZone, now)` = `kimiQuotaWindows(...).map(quotaWindowMeter(...))`, concatenated into the provider's `meters` chain; `HERO_CAPABILITY.kimi = 'kimi.usage'`, `.kimiGlobal = 'kimi.usage'`; `providerDetails`: when `kimiBoosterView(snapshot)` is non-null push `{ label: t('dashboard.kimi.booster'), value: formatMoney(booster.remaining, booster.currency), group: t('capability.kimi.usage') }`.
12. `src/presentation/quickPickFallback.ts`: `tightestPercent` kimi branch `pickTightestWindow(kimiQuotaWindows(snapshot, t))?.remainingPercent ?? undefined`.
13. `src/presentation/onboarding.ts`: `DOMESTIC_PROVIDERS` appends `'kimi'`; `INTERNATIONAL_PROVIDERS` appends `'kimi-global'`; `CHOICES` appends `{ id: 'kimi', label: providerDisplayName('kimi') }`, `{ id: 'kimi-global', label: providerDisplayName('kimi-global') }`; `SUMMARY_PROVIDERS` appends both; dispatch adds `else if (picked.id === 'kimi' || picked.id === 'kimi-global') { await writer.configureKimi(picked.id); }`.
14. `src/presentation/credentials.ts`: `configureKimi` mirroring `configureGlm` (title key `credentials.kimi.apiKey` / `credentials.kimiGlobal.apiKey`, placeholder `credentials.kimi.apiKeyPlaceholder`, prompt `credentials.kimi.apiKeyPrompt` / `credentials.kimiGlobal.apiKeyPrompt`, required `credentials.kimi.apiKeyRequired`, `foreignCredentialMessage(trimmed, 'kimi', t)`; writes `api-key` on `providerId`). `CLEARABLE_CREDENTIALS` appends `{ providerId: 'kimi', credential: 'api-key', labelKey: 'credentials.kimi.apiKey' }` and the `kimi-global` twin.
15. `src/presentation/commands.ts`: `CommandHandlers.configureKimi(): Promise<void>`; `registerCommand('quotaDeck.configureKimi', () => handlers.configureKimi())` + include in the returned disposables array.
16. `src/extension.ts`: `writer.configureKimi: async (providerId) => { await configureKimi(secrets, providerId, t); await reconnect(providerId); await refreshAll(); }`; command handler `configureKimi` asks the region with `showQuickPick([{ label: providerDisplayName('kimi'), id: 'kimi' as const }, { label: providerDisplayName('kimi-global'), id: 'kimi-global' as const }], { title: t('onboarding.chooseProviderAll') })` then `await writer.configureKimi(picked.id)` (clone `configureGlm`); import `configureKimi` from `./presentation/credentials`.
17. `src/localization/messages.ts` + 11 bundles — new keys (zh-CN source values; translate in every bundle):

| Key | zh-CN | en-US |
| --- | --- | --- |
| `statusBar.segment.kimi` | `KM` | `KM` |
| `statusBar.segment.kimiGlobal` | `KG` | `KG` |
| `statusBar.error.quotaExhausted` | `已用尽` | `Exhausted` |
| `statusBar.kimi.monthlyTotal` | `月` | `Mo` |
| `statusBar.kimi.monthlyCode` | `月Code` | `MoCode` |
| `error.quotaExhausted.fiveHour` | `5 小时额度已用尽` | `5-hour quota exhausted` |
| `error.quotaExhausted.monthly` | `月度额度已用尽` | `Monthly quota exhausted` |
| `error.quotaExhausted.credit` | `额度余额不足` | `Credit balance insufficient` |
| `error.foreignKey.kimi` | `密钥属于 Kimi 编码套餐，请改用「配置 Kimi」` | `The key belongs to Kimi Coding Plan. Use "Configure Kimi".` |
| `capability.kimi.usage` | `Kimi 编码套餐额度` | `Kimi Coding Plan quota` |
| `dashboard.kimi.monthlyTotal` | `月度额度` | `Monthly quota` |
| `dashboard.kimi.monthlyCode` | `月度额度 · Kimi Code` | `Monthly quota · Kimi Code` |
| `dashboard.kimi.booster` | `加油包余额` | `Booster balance` |
| `credentials.kimi.apiKey` | `Kimi — 编码套餐 API Key` | `Kimi — Coding Plan API key` |
| `credentials.kimiGlobal.apiKey` | `Kimi Global — 编码套餐 API Key` | `Kimi Global — Coding Plan API key` |
| `credentials.kimi.apiKeyPlaceholder` | `粘贴完整 API Key（必填，通常以 sk-kimi- 开头）` | `Paste the full API key (required, usually starts with sk-kimi-)` |
| `credentials.kimi.apiKeyPrompt` | `在 www.kimi.com/code/console 创建编码套餐 API Key。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。` | `Create and copy it at www.kimi.com/code/console. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.` |
| `credentials.kimiGlobal.apiKeyPrompt` | `在 www.kimi.ai 的 Kimi Code Console 创建编码套餐 API Key。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。` | `Create and copy it at the Kimi Code Console on www.kimi.ai. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.` |
| `credentials.kimi.apiKeyRequired` | `请填写 API Key；它用于查询 Kimi 编码套餐额度。` | `Enter an API key; it is used to query the Kimi Coding Plan quota.` |
| `credentials.foreignKey.kimi` | `这看起来是 Kimi 编码套餐的密钥（sk-kimi- 开头）。请改用「配置 Kimi」保存它。` | `This looks like a Kimi Coding Plan key (starts with sk-kimi-). Use "Configure Kimi" to store it.` |

18. `package.json`: add command `quotaDeck.configureKimi` (title `%command.configureKimi.title%`, category `QuotaDeck CN`) + its `commandPalette` entry; `primaryProvider.enum` appends `"kimi", "kimi-global"` with matching `enumDescriptions` placeholders `%config.primaryProvider.kimi%`, `%config.primaryProvider.kimiGlobal%`; `providerOrder.items.enum` and `default` append `"kimi", "kimi-global"`; `maxItems` **7 → 9**.
19. `package.nls*.json` ×11: add `command.configureKimi.title` (en `Configure Kimi Coding Plan (API Key)`, zh-cn `配置 Kimi 编码套餐（API Key）`), `config.primaryProvider.kimi` (`Kimi Coding Plan quota.` / `Kimi 编码套餐额度。`), `config.primaryProvider.kimiGlobal` (`Kimi Coding Plan quota (international).` / `Kimi 编码套餐额度（国际版）。`).
20. `scripts/endpoints.test.ts`: add `'src/providers/kimi/provider.ts'` to `providerSources`; add assertions `ORIGINS['kimi'] === 'https://api.kimi.com'`, `ORIGINS['kimi-global'] === 'https://api.kimi.ai'`, `ENDPOINTS['kimi.usage'] === '/coding/v1/usages'`.

- [ ] **Step 5: Run the gates**

`npm run typecheck` → clean. `npm test` → all pass. `npm run check:i18n` and `npm run check:locales` → pass. `npm --prefix mcp test` → pass.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add the Kimi coding plan quota provider"
```

---

### Task 6: Register the Moonshot family (`moonshot`, `moonshot-global`)

**Files:**
- Modify: `src/core/types.ts`, `src/core/settings.ts`, `src/providers/credentialShape.ts`, `src/providers/registry.ts`, `src/presentation/display.ts`, `src/presentation/statusBar.ts`, `src/presentation/tooltip.ts`, `src/presentation/overview/model.ts`, `src/presentation/dashboard/viewModel.ts`, `src/presentation/quickPickFallback.ts`, `src/presentation/onboarding.ts`, `src/presentation/credentials.ts`, `src/presentation/commands.ts`, `src/extension.ts`, `src/localization/messages.ts` + 11 bundles, `package.json`, `package.nls*.json` ×11, `mcp/src/credentials.ts`, `scripts/endpoints.test.ts`, `scripts/settings.test.ts`
- Create: `src/providers/moonshot/provider.ts`, `src/providers/moonshot/provider.test.ts`
- Tests updated/added: same pinned-test files as Task 5 (`types.test.ts`, `settings.test.ts`, `providerOrder.test.ts`, `registry.test.ts`, `onboarding.test.ts`, `switcher.test.ts`, `commands.test.ts`, `statusBar.test.ts`, `tooltip.test.ts`, `overview/model.test.ts`, `dashboard/viewModel.test.ts`, `quickPickFallback.test.ts`, `credentials.test.ts`, `mcp/src/quota.test.ts`, `mcp/src/credentials.test.ts`) plus `display.test.ts`

**Interfaces:**
- Produces:
```ts
// src/core/settings.ts
export interface Settings { /* ... */ readonly moonshotWarningAmount: number; readonly moonshotCriticalAmount: number; }
export const DEFAULT_MOONSHOT_WARNING_AMOUNT = 10;
export const DEFAULT_MOONSHOT_CRITICAL_AMOUNT = 3;

// src/providers/moonshot/provider.ts
export class MoonshotProvider implements QuotaProvider {
  constructor(
    readonly id: Extract<ProviderId, 'moonshot' | 'moonshot-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  );
  get displayName(): string; // 'Moonshot' | 'Moonshot Global'
}
// capability: { id: 'moonshot.balance', titleKey: 'capability.moonshot.balance', credential: 'api-key', required: true }

// src/presentation/display.ts
export interface MoonshotBalanceView {
  readonly currency: string; // 'CNY' for moonshot, 'USD' for moonshot-global
  readonly available: number;
  readonly voucher: number | null;
  readonly cash: number | null;
}
export function moonshotBalanceView(
  providerId: 'moonshot' | 'moonshot-global',
  snapshot: ProviderSnapshot | undefined,
): MoonshotBalanceView | undefined;

// src/presentation/statusBar.ts — new trailing params (defaults keep existing callers working)
// segmentTone(..., moonshotWarningAmount, moonshotCriticalAmount)
// renderStatusBarSegments(..., criticalThresholdPercent, moonshotWarningAmount = DEFAULT_MOONSHOT_WARNING_AMOUNT, moonshotCriticalAmount = DEFAULT_MOONSHOT_CRITICAL_AMOUNT)
// renderStatusBarText(... same tail ...)
// StatusBarPresenter.update(... same tail ...)

// src/presentation/credentials.ts
export async function configureMoonshot(
  store: SecretStore,
  providerId: Extract<ProviderId, 'moonshot' | 'moonshot-global'>,
  t: Translator,
): Promise<void>;
```

- [ ] **Step 1: Provider tests** `src/providers/moonshot/provider.test.ts`:
- declares only `['moonshot.balance']`; not-configured without key; ready with a key; `kimi:api-key`-style foreign check: stored `'sk-kimi-foreign'` → failed `{ kind: 'auth', message: 'error.foreignKey.kimi' }` with `getJson` **not called**.
- queries `https://api.moonshot.cn/v1/users/me/balance` for `moonshot` and `https://api.moonshot.ai/v1/users/me/balance` for `moonshot-global`, with `Authorization: Bearer <key>`; parses the Task 3 shape; 200 drifted body → failed malformed; failed request (401 auth) → `{ kind: 'failed', error: { kind: 'auth', message: 'error.auth', status: 401 } }`.
- `credentialShape.test.ts`: `credentialVendor('sk-ms-abc') === 'moonshot'`; `foreignCredentialVendor('sk-ms-abc', 'kimi') === 'moonshot'`; `foreignCredentialVendor('sk-kimi-abc', 'moonshot') === 'kimi'`.

- [ ] **Step 2: Settings tests** (`src/core/settings.test.ts`, mirror the DeepSeek amount-clamp tests at the end of the file): defaults 10 and 3; seeded values read back; negative clamped to 0; a critical value above warning is pulled down to warning; warning 0 keeps critical unchanged.

- [ ] **Step 3: Presentation tests**

- `display.test.ts`: `moonshotBalanceView('moonshot', snapshot)` → `{ currency: 'CNY', available, voucher, cash }`; `'moonshot-global'` → `USD`; partial cached data (no voucher/cash) → `voucher: null, cash: null`; missing `available` → `undefined`; undefined snapshot → `undefined`.
- `statusBar.test.ts`: moonshot segment text `MS $(dashboard) ¥65.00`; global `MSG $(dashboard) $65.00`; balance ≤ `moonshotWarningAmount` → `warning`, ≤ `moonshotCriticalAmount` → `critical`, above both → `positive`; passing `moonshotWarningAmount`/`moonshotCriticalAmount` overrides the defaults positionally (call `renderStatusBarSegments` with the full argument list); stale shows `过期`; failed shows `认证失败` marker.
- `tooltip.test.ts`: moonshot card shows the three rows 可用余额/代金券余额/现金余额 with `¥` and the `CNY` label; voucher null → row absent.
- `overview/model.test.ts`: `provider:moonshot` node description `CNY ¥65.00`, children `provider:moonshot:balance:available` etc.
- `dashboard/viewModel.test.ts`: moonshot `accountValue` is `{ key: 'balance', label: '账户余额', value: '¥65.00' }`; `details` rows available/voucher/cash; a moonshot amount does not enter the hero.
- `quickPickFallback.test.ts`: moonshot row description `¥65.00`.
- `credentials.test.ts`: `configureMoonshot` writes `api-key` for `moonshot-global`; refuses `sk-kimi-…`; `CLEARABLE_CREDENTIALS` lists both moonshot rows.

- [ ] **Step 4: Invert the pinned tests to 11 ids** (same pattern as Task 5): `types.test.ts` (append `'moonshot', 'moonshot-global'`, unknown example stays `'anthropic'`); `settings.test.ts` default order 11 ids and the now-valid `'moonshot'` no longer appears in unknown-id cases (`['anthropic','moonshot-legacy']` → default 11 ids); `providerOrder.test.ts` appended lists gain `'moonshot', 'moonshot-global'`, length 9 → 11; `onboarding.test.ts` all-scope names append `'Moonshot', 'Moonshot Global'`, domestic `[...,'Moonshot']`, international `[...,'Moonshot Global']`, add a pick test calling `configureMoonshot('moonshot-global')` and `configureMoonshot: vi.fn()` in every writer literal; `switcher.test.ts` 11 ids; `commands.test.ts` adds `configureMoonshot: async () => undefined` to every handler literal and `'quotaDeck.configureMoonshot'` to the sorted registered-command assertion; `mcp/src/quota.test.ts` 11 ids and missing creds add `moonshot`, `moonshot-global`; `mcp/src/credentials.test.ts` env names; `scripts/settings.test.ts` property key list adds `'quotaDeck.statusBar.moonshotWarningAmount'` and `'quotaDeck.statusBar.moonshotCriticalAmount'`.

- [ ] **Step 5: Implement**

1. `src/core/types.ts` `PROVIDER_IDS` appends `'moonshot', 'moonshot-global'`; `DEFAULT_ORDER` appends both.
2. `src/core/settings.ts`: interface + defaults `DEFAULT_MOONSHOT_WARNING_AMOUNT = 10`, `DEFAULT_MOONSHOT_CRITICAL_AMOUNT = 3`; `readSettings()` reads `statusBar.moonshotWarningAmount` / `statusBar.moonshotCriticalAmount` with the same clamp block as DeepSeek (warning clamped ≥ 0; critical pulled down to warning only when warning > 0) and returns both fields.
3. `src/providers/credentialShape.ts`: vendor `'moonshot'`, pattern `/^sk-ms-/i`, maps `credentials.foreignKey.moonshot` / `error.foreignKey.moonshot`.
4. `src/providers/moonshot/provider.ts`: mirror `DeepSeekProvider`; pre-send `foreignCredentialVendor(this.apiKey, 'moonshot')` check; `getJson(origin + ENDPOINTS['moonshot.balance'], { bearer, signal })`; ok → `readMoonshotBalance(result.body)`; catch → malformed; `!ok` → `{ kind: 'failed', error: result.error }`.
5. `src/providers/registry.ts`: `new MoonshotProvider('moonshot', ORIGINS['moonshot'], http)`, `new MoonshotProvider('moonshot-global', ORIGINS['moonshot-global'], http)` appended; update `registry.test.ts` ids and add the origins test (`https://api.moonshot.cn` / `https://api.moonshot.ai`).
6. `mcp/src/credentials.ts`: `moonshot` / `'moonshot-global'` entries with their `apiKeyEnv`.
7. `src/presentation/display.ts`: `PROVIDER_DISPLAY_NAMES` adds `moonshot: 'Moonshot'`, `'moonshot-global': 'Moonshot Global'`; `moonshotBalanceView` (per Interfaces: currency by provider id; validate `available` is a finite number else `undefined`; `voucher`/`cash` finite number else `null`).
8. `src/presentation/statusBar.ts`: `SEGMENT_LABEL` two entries (`statusBar.segment.moonshot`, `statusBar.segment.moonshotGlobal`); `SHORT_ERROR_LABEL` `'error.foreignKey.moonshot' → 'statusBar.error.foreignKey'`; `segmentTone` — extend the `id === 'deepseek'` branch to `id === 'deepseek' || id === 'moonshot' || id === 'moonshot-global'`: capability id `deepseek.balance` vs `moonshot.balance`, view `deepSeekBalance(snapshot)` vs `{ currency, amount: available }` from `moonshotBalanceView`, thresholds `deepseekWarningAmount/deepseekCriticalAmount` vs the two moonshot args. Add trailing `moonshotWarningAmount` / `moonshotCriticalAmount` params to `segmentTone`, `renderStatusBarSegments`, `renderStatusBarText`, `StatusBarPresenter.update` (defaults `DEFAULT_MOONSHOT_WARNING_AMOUNT` / `DEFAULT_MOONSHOT_CRITICAL_AMOUNT`). `renderStatusBarSegments` moonshot branch: when `snapshot.capabilities['moonshot.balance']` is ok/stale → `{ id, text: `${label} ${STATUS_ICON.neutral} ${formatBalance({ currency, amount: available })}${staleMarker([state], t)}`, tone }` (no pricing flame); else `unavailableState`.
9. `src/extension.ts` `updateStatusBar()`: append `settings.moonshotWarningAmount, settings.moonshotCriticalAmount` after `settings.criticalThresholdPercent`.
10. `src/presentation/tooltip.ts`: `REGION.moonshot = 'tooltip.region.domestic'`, `.moonshotGlobal = 'tooltip.region.international'`; `TIP_CAPABILITIES` both `['moonshot.balance']`; `CAPABILITY_TITLE['moonshot.balance'] = 'capability.moonshot.balance'`; `providerRows` branch before the Qwen branch: with a view, three rows (`dashboard.moonshot.availableBalance`, `.voucherBalance`, `.cashBalance`) each `<tr><td>label</td><td>formatMoney(amount, view.currency)</td><td class="t-muted">currency</td><td></td></tr>`, then `stateRows`; without a view fall through to the existing tail.
11. `src/presentation/overview/model.ts`: `moonshotItem(id, options)` cloned from `deepSeekItem` without the pricing child: `primaryStatus(snapshot, 'moonshot.balance', options.t)`, children one row per present amount (`provider:${id}:balance:available|voucher|cash`, label `dashboard.moonshot.*`), description `currencySummary(view.available, view.currency)` when positive else `stateDescription(status)`. Dispatch `if (id === 'moonshot' || id === 'moonshot-global') return moonshotItem(id, options);`.
12. `src/presentation/dashboard/viewModel.ts`: `ACCENT.moonshot` / `.moonshotGlobal` (new pair, e.g. `{ light: '#a25a2a', dark: '#c97a45' }`, distinct from existing colours); `providerBalance(id, snapshot)` gains the id: when `capabilityValue<MoonshotBalance>(snapshot, 'moonshot.balance')` exists return `formatMoney(available, id === 'moonshot' ? 'CNY' : 'USD')`; `providerAccountValue` passes `id` (do **not** add moonshot to the null list); `providerDetails` adds the three rows grouped `t('dashboard.accountBalance')` (available always; voucher/cash when non-null); leave `hoursLabel`/`hoursState`/`note` null.
13. `src/presentation/quickPickFallback.ts`: `providerBalance` branch for moonshot → `formatMoney(view.available, view.currency)`.
14. `src/presentation/onboarding.ts`: `configureMoonshot(providerId: 'moonshot' | 'moonshot-global')`; domestic appends `'moonshot'`, international appends `'moonshot-global'`; `CHOICES`/`SUMMARY_PROVIDERS` append both; dispatch `else if (picked.id === 'moonshot' || picked.id === 'moonshot-global') { await writer.configureMoonshot(picked.id); }`.
15. `src/presentation/credentials.ts`: `configureMoonshot` mirroring `configureGlm` with keys `credentials.moonshot.apiKey` / `credentials.moonshotGlobal.apiKey`, `credentials.moonshot.apiKeyPlaceholder`, prompts `credentials.moonshot.apiKeyPrompt` / `credentials.moonshotGlobal.apiKeyPrompt`, required `credentials.moonshot.apiKeyRequired`, vendor `'moonshot'`; `CLEARABLE_CREDENTIALS` appends both with labelKeys `credentials.moonshot.apiKey` / `credentials.moonshotGlobal.apiKey`.
16. `src/presentation/commands.ts` + `src/extension.ts`: `configureMoonshot` handler mirroring `configureGlm` (region picker `providerDisplayName('moonshot')` / `('moonshot-global')`); writer method like `configureGlm`.
17. `src/localization/messages.ts` + 11 bundles — keys:

| Key | zh-CN | en-US |
| --- | --- | --- |
| `statusBar.segment.moonshot` | `MS` | `MS` |
| `statusBar.segment.moonshotGlobal` | `MSG` | `MSG` |
| `error.foreignKey.moonshot` | `密钥属于 Moonshot 开放平台，请改用「配置 Moonshot」` | `The key belongs to the Moonshot platform. Use "Configure Moonshot".` |
| `capability.moonshot.balance` | `账户余额` | `Account balance` |
| `dashboard.moonshot.availableBalance` | `可用余额` | `Available balance` |
| `dashboard.moonshot.voucherBalance` | `代金券余额` | `Voucher balance` |
| `dashboard.moonshot.cashBalance` | `现金余额` | `Cash balance` |
| `credentials.moonshot.apiKey` | `Moonshot — API Key（中国大陆）` | `Moonshot — API key (Mainland China)` |
| `credentials.moonshotGlobal.apiKey` | `Moonshot — API Key（国际版）` | `Moonshot — API key (International)` |
| `credentials.moonshot.apiKeyPlaceholder` | `粘贴完整 API Key（必填，通常以 sk-ms- 开头）` | `Paste the full API key (required, usually starts with sk-ms-)` |
| `credentials.moonshot.apiKeyPrompt` | `在 platform.moonshot.cn → API Keys 创建并复制。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。` | `Create and copy it at platform.moonshot.cn → API Keys. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.` |
| `credentials.moonshotGlobal.apiKeyPrompt` | `在 platform.moonshot.ai → API Keys 创建并复制（两个平台的 Key 不通用）。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。` | `Create and copy it at platform.moonshot.ai → API Keys (keys are not shared between the two platforms). The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.` |
| `credentials.moonshot.apiKeyRequired` | `请填写 API Key；它用于查询账户余额。` | `Enter an API key; it is used to query the account balance.` |
| `credentials.foreignKey.moonshot` | `这看起来是 Moonshot 的 API 密钥（sk-ms- 开头）。请改用「配置 Moonshot」保存它。` | `This looks like a Moonshot API key (starts with sk-ms-). Use "Configure Moonshot" to store it.` |

18. `package.json`: command `quotaDeck.configureMoonshot` + palette entry; `primaryProvider` enum/enumDescriptions append `"moonshot", "moonshot-global"` with `%config.primaryProvider.moonshot%` / `%config.primaryProvider.moonshotGlobal%`; `providerOrder` enum/default append both; `maxItems` **9 → 11**; new properties (clone the DeepSeek amount pair, order 74 and 75):
```json
"quotaDeck.statusBar.moonshotWarningAmount": {
  "type": "number", "minimum": 0, "default": 10, "scope": "window",
  "order": 74, "markdownDescription": "%config.moonshotWarningAmount.description%"
},
"quotaDeck.statusBar.moonshotCriticalAmount": {
  "type": "number", "minimum": 0, "default": 3, "scope": "window",
  "order": 75, "markdownDescription": "%config.moonshotCriticalAmount.description%"
}
```
19. `package.nls*.json` ×11: `command.configureMoonshot.title` (en `Configure Moonshot Balance (API Key)`, zh-cn `配置 Moonshot 余额（API Key）`), `config.primaryProvider.moonshot` / `config.primaryProvider.moonshotGlobal`, `config.moonshotWarningAmount.description`, `config.moonshotCriticalAmount.description` (cloned from the DeepSeek descriptions with Moonshot and the displayed currency amount; mention the CN balance is CNY and the global USD).
20. `scripts/endpoints.test.ts`: add `'src/providers/moonshot/provider.ts'` to `providerSources`; assert `ORIGINS.moonshot === 'https://api.moonshot.cn'`, `ORIGINS['moonshot-global'] === 'https://api.moonshot.ai'`, `ENDPOINTS['moonshot.balance'] === '/v1/users/me/balance'`.

- [ ] **Step 6: Run the gates** — `npm run typecheck`, `npm test`, `npm run check:i18n`, `npm run check:locales`, `npm --prefix mcp test` all pass.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add the Moonshot open-platform balance provider"
```

---

### Task 7: Quota-exhausted stale wording

**Files:**
- Modify: `src/presentation/display.ts`, `src/presentation/display.test.ts`, `src/localization/messages.ts` + 11 bundles

**Interfaces:**
- Produces:
```ts
export type QuotaExhaustedReason =
  | 'error.quotaExhausted.fiveHour'
  | 'error.quotaExhausted.monthly'
  | 'error.quotaExhausted.credit';
export function isQuotaExhausted(reason: string | undefined): reason is QuotaExhaustedReason;
```

- [ ] **Step 1: Failing tests** in `display.test.ts`:
- `staleStateLabel([{ kind: 'stale', fetchedAt: '...', data: null, reason: 'error.quotaExhausted.fiveHour' }], t)` === `t('state.quotaExhausted')`.
- `staleStateMessage([same], t)` === `t('error.quotaExhausted.fiveHour')`.
- sign-in expired wins when both appear (existing precedence unchanged).
- a stale state with `reason: 'error.network'` still returns `t('state.stale')` for both.
- `isQuotaExhausted('error.quotaExhausted.monthly')` true; `'error.network'` false.

- [ ] **Step 2: Run** `node scripts/run-vitest.mjs run src/presentation/display.test.ts` — expect FAIL.

- [ ] **Step 3: Implement**

`display.ts`: add `QuotaExhaustedReason` + `isQuotaExhausted`; in `staleStateLabel` after the sign-in check return `t('state.quotaExhausted')` when any stale state's reason is quota-exhausted; in `staleStateMessage` after the sign-in check return `t(firstExhaustedReason)` (the typed literal is a `MessageKey`). Existing `signInExpired` priority stays first.

`messages.ts` + 11 bundles: `state.quotaExhausted` — zh-CN `额度已用尽`, en-US `Quota exhausted` (translate per bundle).

- [ ] **Step 4: Run** — expect PASS. Confirm `tooltip.ts`, `overview/model.ts` and `dashboard/viewModel.ts` already route through these helpers (they do: `stateRows`, `primaryStatus`, `buildDashboardModel` `stateLabel`/`message`).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: name quota exhaustion when a cached quota goes stale"
```

---

### Task 8: MCP package prose and docs

**Files:**
- Modify: `mcp/src/server.ts`, `mcp/README.md`, `mcp/package.json` (version `0.1.11`, keywords add `kimi`, `moonshot`)

- [ ] **Step 1:** `mcp/src/server.ts`: the `get_quota` tool description names the providers — change "...MiniMax CN/Global, DeepSeek, Qwen and GLM..." to include Kimi and Moonshot (matching the actual ids: MiniMax CN/Global, DeepSeek, Qwen/QwenCloud, GLM/GLM (Z.ai), Kimi/Kimi Global, Moonshot/Moonshot Global).
- [ ] **Step 2:** `mcp/README.md`: add `KIMI_CN_API_KEY`, `KIMI_GLOBAL_API_KEY`, `MOONSHOT_CN_API_KEY`, `MOONSHOT_GLOBAL_API_KEY` wherever `DEEPSEEK_API_KEY` is listed (per-provider credential table, examples, `provider` enum row).
- [ ] **Step 3:** `mcp/package.json`: `"version": "0.1.11"` and keywords add `kimi`, `moonshot`. Update `mcp/package-lock.json`'s root version to match (edit the two `"version"` fields for the package, or run `npm --prefix mcp install --package-lock-only`).
- [ ] **Step 4:** Run `npm --prefix mcp run typecheck` and `npm --prefix mcp test` — pass.
- [ ] **Step 5: Commit**

```bash
git add mcp/
git commit -m "docs(mcp): describe the Kimi and Moonshot providers and bump the package"
```

---

### Task 9: Release copy, docs and version bump

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `CHANGELOG.md`, `package.json`, `package-lock.json`, `package.nls*.json` ×11, `scripts/screenshot-demo.ts` (optional demo rows)

- [ ] **Step 1: Manifest display copy** (`package.nls*.json` ×11): update `extension.displayName` (front-load the five product names: `MiniMax DeepSeek Qwen GLM Kimi Quota Monitor, Balance Monitor & Usage Tracker — QuotaDeck CN`), `extension.description`, `walkthrough.description`, `walkthrough.step.connect.content`, `walkthrough.step.connect.description` to mention Kimi and Moonshot in every translation. Note: the Marketplace renders `displayName` from `package.nls.json`; keep it under the Marketplace 128-character cap (count before naming Kwai: the old string is 96 chars; the new one is 101 — fine). Localize `extension.description` differently from English in each bundle (`scripts/locales.test.ts` asserts non-equality).
- [ ] **Step 2: `README.md`** (one bilingual file, English half first): supported-provider table/sections gain Kimi Coding Plan (`kimi` / `kimi-global`, `sk-kimi-…`, configure command `Configure Kimi Coding Plan`) and Moonshot balance (`moonshot` / `moonshot-global`, `sk-ms-…`, configure command `Configure Moonshot Balance`), the four env vars for the MCP server, the two `moonshotWarningAmount` settings and a note that Kimi coding-plan quota is shown as 5-hour / weekly / monthly windows + booster balance.
- [ ] **Step 3: `CLAUDE.md`**: architecture narrative "four folders, seven providers" → eleven providers (add "MoonshotProvider for both moonshot and moonshot-global, KimiProvider for both kimi and kimi-global"); `deepseek/` note unchanged; document the `kimi`/`moonshot` family split (windows vs balance) and that Kimi's `used_ratio` is a used share inverted at parse time.
- [ ] **Step 4: `CHANGELOG.md`**: new `## 0.4.47 — 2026-12-30` section with an **English summary paragraph first**, then Chinese bullets in the established style (new providers, endpoints, settings, commands, nls, tests, MCP note).
- [ ] **Step 5: Version bump**: `npm version 0.4.47 --no-git-tag-version` (moves `package.json` + `package-lock.json` together; `CHANGELOG.md`'s heading must read `0.4.47`).
- [ ] **Step 6: Optional screenshots**: add a `kimi` and a `moonshot` demo snapshot to `scripts/screenshot-demo.ts` (and `demoConfigured()`), run `npm run screenshots` if Chrome is present; skip if not — do not commit partial regenerated PNGs.
- [ ] **Step 7: Final gates** (checked off only with real output): `npm run typecheck`, `npm test`, `npm --prefix mcp test`, `npm run check:locales`, `npm run check:i18n`, `npm run guard:fixtures`, `npm run build`, `npm run guard:package`.
- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore(release): v0.4.47 Kimi and Moonshot quota"
```

---

## Self-review notes

- Spec §Decisions mapped: identity/registration → Tasks 5–6 (incl. `maxItems`); provider modules → Tasks 3–6; failure semantics (403/429 matcher, 404 unsupported, stale naming) → Tasks 2, 4, 5, 7; surfaces → Tasks 5–6; http change → Task 2; localization → Tasks 5–7 (11 bundles + 11 nls); pinned-test inversion → Tasks 5–6; MCP → Tasks 5, 6, 8; capture/fixtures → Task 1 (moonshot live), Task 4 (kimi synthetic only); phasing/release → Tasks 8–9.
- Kimi coding contract is shipped **code-complete but verification-gated** per the design: Task 1 records the community evidence, no kimi fixture is committed; the maintainer decides at release whether to hold the kimi family until an `sk-kimi-` capture lands.
- Refinement over the spec: the exhausted-copy matcher applies to **403 and 429** (the official API reference documents 429 for the same copy; the official client changeset cites 403).
- Every count reference (`maxItems`, default-order length, provider lists, locale bundles) is updated in the same task that adds the ids, so the suite never lands half-migrated.
