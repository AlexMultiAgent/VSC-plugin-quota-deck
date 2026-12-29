# MiniMax M Plan Compatibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give `minimax.plan` a three-link fallback chain (old endpoint → `token_plan/remains` → `remains_percent`), a `remains_percent` parser with the verified `(total − used) / total` inversion, and server-declared weekly-total / 5-hour-boost display rows.

**Architecture:** The provider's `fetchPlan` walks a per-region link list; every link normalises to the existing `MiniMaxPlan` so the four surfaces only gain two optional display fields (`weeklyTotalPercent`, `intervalBoostPermille`). Envelope rejections never fall through; HTTP/shape failures do.

**Tech Stack:** TypeScript 7 (strict), Vitest 5 via `scripts/run-vitest.mjs`, esbuild.

**Spec:** `docs/superpowers/specs/2026-12-30-minimax-m-plan-design.md` (read it first; the live-probe evidence and the inversion cross-check live there).

## Global Constraints

- Tests only via `node scripts/run-vitest.mjs run <path>` or `npm test`; typecheck via `npm run typecheck`.
- New runtime strings are `MessageKey`s in `src/localization/messages.ts` AND all eleven bundles; `npm run check:locales` / `npm run check:i18n` must pass.
- Never substitute 0 for a missing number; the `-1` count sentinels read as "no usable counts".
- Credentials only via env vars for capture (`MINIMAX_CN_TOKEN_PLAN`), never files/argv/tests; the key the maintainer pasted this session is used through the environment only.
- The inversion formula is **remaining = (total − used) / total × 100** from the row's own `total_percent` — never `100 − used` (live cross-check: used 41 % / total 150 % ↔ remaining 72 %).
- Envelope rejections (`base_resp.status_code` ≠ 0, HTTP 200) return `auth` immediately and never trigger the next link.
- CHANGELOG bullets ride the unreleased `## 0.4.47` section; no version bump.
- Final state: `npm run typecheck`, `npm test`, `npm run check:locales`, `npm run check:i18n`, `npm run guard:fixtures` all green.

## Review Focus

Five inputs the spec implies; each gets a test in its owning task.

1. **A wrong/missing `total_percent` must not produce `100 − used`**: percent rows with a missing or unparseable total yield `remainingPercent: null` (window dropped), never a 100-minus value. → Task 2 (`shape.test.ts`).
2. **The `-1` count sentinels** must read as count-free (percentage path), while the video row's explicit `total/used/remains` triple still computes counts. → Task 2 (`shape.test.ts`).
3. **An envelope rejection must not make a second HTTP call** (the same key fails every link). → Task 3 (`provider.test.ts`).
4. **All-links-fail attribution**: the last link's HTTP error is reported verbatim; all-shape failures collapse to `malformed`; `minimax-global` keeps a single link (no CN-host fallback). → Task 3 (`provider.test.ts`).
5. **Old cached plans** (no `weeklyTotalPercent` / `intervalBoostPermille`) render exactly as before; a present `weeklyTotalPercent` prefers the server total and the multiplier suffix only renders with a boost. → Task 4 (`tooltip.test.ts`, `viewModel.test.ts`).

---

### Task 1: Endpoints, live fixtures and the contract update

**Files:**
- Modify: `src/providers/endpoints.json`, `docs/contracts/minimax.md`
- Create: `src/test/fixtures/minimax-cn/tokenPlanRemains/standard.json`, `src/test/fixtures/minimax-cn/remainsPercent/standard.json` (captured)

**Interfaces:**
- Produces: `ORIGINS['minimax-api'] === 'https://api.minimaxi.com'`, `ORIGINS['minimax-backend'] === 'https://api.minimax.cn'`, `ENDPOINTS['minimax.tokenPlanRemains'] === '/v1/token_plan/remains'`, `ENDPOINTS['minimax.remainsPercent'] === '/backend/account/token_plan/remains_percent'`. (`scripts/capture-fixture.mjs` needs **no** change: `minimaxEndpoints` is generic over `endpoints[capability]`.)

- [ ] **Step 1: Extend `src/providers/endpoints.json`**

Add to `origins`: `"minimax-api": "https://api.minimaxi.com"`, `"minimax-backend": "https://api.minimax.cn"`. Add to `endpoints`: `"minimax.tokenPlanRemains": "/v1/token_plan/remains"`, `"minimax.remainsPercent": "/backend/account/token_plan/remains_percent"`. No `credentials` change (same `MINIMAX_CN_TOKEN_PLAN`).

- [ ] **Step 2: Capture both fixtures** (key via env var only, never a file)

```bash
MINIMAX_CN_TOKEN_PLAN='<key>' node scripts/capture-fixture.mjs --provider minimax-cn --capability minimax.tokenPlanRemains --case standard
MINIMAX_CN_TOKEN_PLAN='<key>' node scripts/capture-fixture.mjs --provider minimax-cn --capability minimax.remainsPercent --case standard
```
Expected: `wrote src/test/fixtures/minimax-cn/tokenPlanRemains/standard.json` and `.../remainsPercent/standard.json`; both keep `base_resp.status_code: 0` (not a financial field — untouched by the sanitizer).

- [ ] **Step 3: Update `docs/contracts/minimax.md`**

Append a section "The M Plan generation and the two new query paths" recording: the two new hosts and their envelopes (HTTP 200 + `base_resp` 1004 / 1016 on rejection — same body-level rule); `token_plan/remains` is payload-isomorphic to `coding_plan/remains`; `remains_percent`'s schema (`-1` count sentinels, explicit `total/used/remains` triple on counted rows, string `used_percent`/`total_percent` with **used** semantics, no `weekly_boost_permille`); **the inversion `remaining = (total − used) / total`** with the live cross-check (used 41 % / total 150 % ↔ old endpoint remaining 72 %; `100 − used` would read 59 %); `interval_boost_permille` pending-observation with **both lookup positions** (general row beside `weekly_boost_permille`, then plan root, including the `interval_boost_permill` spelling); global-host fallbacks unverified (need a global key). Capability table: `minimax.plan` verified on all three paths (CN).

- [ ] **Step 4: Pin the new endpoints in `scripts/endpoints.test.ts`**

In the `names an origin for every provider` test add:
```ts
expect(ORIGINS['minimax-api']).toBe('https://api.minimaxi.com');
expect(ORIGINS['minimax-backend']).toBe('https://api.minimax.cn');
expect(ENDPOINTS['minimax.tokenPlanRemains']).toBe('/v1/token_plan/remains');
expect(ENDPOINTS['minimax.remainsPercent']).toBe('/backend/account/token_plan/remains_percent');
```

- [ ] **Step 5: Verify and commit**

Run: `npm run guard:fixtures` — expect pass.
```bash
git add src/providers/endpoints.json docs/contracts/minimax.md src/test/fixtures/minimax-cn/ scripts/endpoints.test.ts
git commit -m "docs: record the MiniMax M Plan query paths and capture both fixtures"
```

---

### Task 2: `readMiniMaxRemainsPercent` and the two optional plan fields

**Files:**
- Modify: `src/providers/minimax/shape.ts`
- Test: `src/providers/minimax/shape.test.ts`

**Interfaces:**
- Consumes: `asRecord`, `numberOrNull`, `withAvailability`, `readQuota` (existing, same file).
- Produces:
```ts
// MiniMaxPlan gains two optional-normalised fields (null on every existing path):
export interface MiniMaxPlan {
  // ...existing fields...
  readonly weeklyTotalPercent: number | null;   // server-declared weekly total, e.g. 150
  readonly intervalBoostPermille: number | null; // 5-hour boost, dark until a payload carries it
}
// MiniMaxPlanDraft gains the same two optional fields.
export function readMiniMaxRemainsPercent(response: unknown): MiniMaxPlan
```

- [ ] **Step 1: Write the failing tests** in `src/providers/minimax/shape.test.ts`

Fixture-shaped payload (live probe reconstruction, percentages as strings):

```ts
describe('readMiniMaxRemainsPercent', () => {
  const payload = {
    model_remains: [
      {
        model_name: 'general',
        current_interval_total_count: -1,
        current_interval_used_count: -1,
        current_interval_remains_count: -1,
        current_interval_used_percent: '100%',
        current_interval_total_percent: '100%',
        current_interval_status: 2,
        current_weekly_total_count: -1,
        current_weekly_used_percent: '41%',
        current_weekly_total_percent: '150%',
        current_weekly_status: 1,
      },
      {
        model_name: 'video',
        current_interval_total_count: 3,
        current_interval_used_count: 0,
        current_interval_remains_count: 3,
        current_interval_used_percent: '0%',
        current_interval_total_percent: '100%',
        current_interval_status: 1,
        current_weekly_total_count: 21,
        current_weekly_used_count: 0,
        current_weekly_remains_count: 21,
        current_weekly_used_percent: '0%',
        current_weekly_total_percent: '100%',
        current_weekly_status: 1,
      },
    ],
    base_resp: { status_code: 0, status_msg: 'success' },
  };

  it('computes remaining from (total − used) / total, never 100 − used', () => {
    const plan = readMiniMaxRemainsPercent(payload);
    const weekly = plan.windows.find((w) => w.window === 'weekly');
    expect(weekly?.remainingPercent).toBeCloseTo((150 - 41) / 150 * 100, 5); // ≈72.667, matches the live 72
    expect(weekly?.remainingPercentSource).toBe('field');
    const fiveHour = plan.windows.find((w) => w.window === 'fiveHour');
    expect(fiveHour?.remainingPercent).toBe(0);
    expect(plan.windows.map((w) => w.window)).toEqual(['fiveHour', 'weekly']);
  });

  it('reads the video counts from the explicit remains triple', () => {
    const plan = readMiniMaxRemainsPercent(payload);
    const video = plan.models.find((m) => m.model === 'video');
    expect(video).toMatchObject({ total: 3, remaining: 3, used: 0, remainingPercent: 100 });
    const general = plan.models.find((m) => m.model === 'general');
    expect(general).toMatchObject({ total: null, remaining: null, used: null });
  });

  it('extracts the server weekly total and a boost from either lookup position', () => {
    expect(readMiniMaxRemainsPercent(payload).weeklyTotalPercent).toBe(150);
    expect(readMiniMaxRemainsPercent(payload).intervalBoostPermille).toBeNull();
    const rowBoost = readMiniMaxRemainsPercent({
      model_remains: [{ ...payload.model_remains[0], current_interval_boost_permille: 1200 }, payload.model_remains[1]],
    });
    expect(rowBoost.intervalBoostPermille).toBe(1200);
    const rootBoost = readMiniMaxRemainsPercent({
      model_remains: payload.model_remains,
      interval_boost_permill: 1300,
    });
    expect(rootBoost.intervalBoostPermille).toBe(1300);
  });

  it('keeps the unlimited and not-in-plan status rules', () => {
    const plan = readMiniMaxRemainsPercent({
      model_remains: [
        { ...payload.model_remains[0], current_interval_status: 3 },
        payload.model_remains[1],
      ],
    });
    expect(plan.windows[0]?.unlimited).toBe(true);
    const absent = readMiniMaxRemainsPercent({
      model_remains: [{
        model_name: 'general',
        current_interval_total_count: 0,
        current_interval_used_percent: '0%',
        current_interval_total_percent: '0%',
        current_interval_status: 3,
        current_weekly_total_count: 0,
        current_weekly_used_percent: '0%',
        current_weekly_total_percent: '0%',
        current_weekly_status: 3,
      }],
    });
    expect(absent.windows[0]?.unlimited).toBe(false);
    expect(absent.windows[0]?.remainingPercent).toBeNull();
  });

  it('drops a window whose total_percent is missing and rejects a drifted payload', () => {
    const plan = readMiniMaxRemainsPercent({
      model_remains: [{
        model_name: 'general',
        current_interval_used_percent: '30%',
        current_weekly_used_percent: '41%',
        current_weekly_total_percent: '150%',
        current_interval_status: 1,
        current_weekly_status: 1,
      }],
    });
    expect(plan.windows.map((w) => w.window)).toEqual(['weekly']);
    expect(() => readMiniMaxRemainsPercent({ base_resp: { status_code: 0 } })).toThrow();
  });
});
```

Also add to the existing `readMiniMaxPlan` describe: a plan parsed from the old endpoint carries `weeklyTotalPercent: null` and `intervalBoostPermille: null`.

- [ ] **Step 2: Run** `node scripts/run-vitest.mjs run src/providers/minimax/shape.test.ts` — expected FAIL (function missing).

- [ ] **Step 3: Implement in `src/providers/minimax/shape.ts`**

- Add `weeklyTotalPercent: number | null; intervalBoostPermille: number | null;` to `MiniMaxPlan` and the same optional fields to `MiniMaxPlanDraft`; `withAvailability` normalises both with `finiteOrNull` (missing → null) and passes them through — the `blocked` derivation is unchanged.
- Local helper `percentValue(value: unknown): number | null`: `numberOrNull` first (numbers pass), then a string matching `/^-?\d+(\.\d+)?%$/` → `Number` of the trimmed text without `%`; else null.
- `readMiniMaxRemainsPercent(response: unknown): MiniMaxPlan`: `asRecord` root; rows = `root.model_remains` (non-array/empty → throw, same message style as `readMiniMaxPlan`); `general` row required. Window remaining per window kind = `(total − used) / total * 100` clamped via the same 0–100 clamp `readQuota` uses, with `remainingPercentSource: 'field'` — computed **only when both percents parse** (missing/unparseable → `null`, window dropped per `readMiniMaxPlan`'s weekly condition). Counts: `readQuota(numberOrNull(total_count), numberOrNull(remains_count), null)` per window — `-1` totals fail the `total > 0` gate so the percentage path takes over. Status fields reuse the exact rules of `readMiniMaxPlan` (`=== 3` unlimited; the not-in-plan check keeps its `=== 0` totals comparison). `weeklyTotalPercent` = `percentValue(general.current_weekly_total_percent)`; `intervalBoostPermille` = `numberOrNull(general.current_interval_boost_permille ?? root.interval_boost_permille ?? root.interval_boost_permill)`. Models mapped like `readMiniMaxPlan` (video counts via the remains triple, weekly percents via the inversion). Return `withAvailability({ windows, models, weeklyBoostPermille: numberOrNull(general.weekly_boost_permille), weeklyTotalPercent, intervalBoostPermille, weeklyPercentBasis: 'total' })`.

- [ ] **Step 4: Run** — expect PASS, and `npm run typecheck` clean.

- [ ] **Step 5: Commit**

```bash
git add src/providers/minimax/shape.ts src/providers/minimax/shape.test.ts
git commit -m "feat: parse the MiniMax remains_percent payload"
```

---

### Task 3: The per-region fallback chain in `fetchPlan`

**Files:**
- Modify: `src/providers/minimax/provider.ts`
- Test: `src/providers/minimax/provider.test.ts`

**Interfaces:**
- Consumes: `readMiniMaxRemainsPercent` (Task 2), `ORIGINS` from `../endpoints`, `ENDPOINTS['minimax.tokenPlanRemains']`, `ENDPOINTS['minimax.remainsPercent']` (Task 1).
- Produces: no signature change — `fetchPlan` keeps returning `Promise<CapabilityState>`; behaviour only.

- [ ] **Step 1: Write the failing tests** in `src/providers/minimax/provider.test.ts` (existing harness; `getJson` mocks keyed by URL)

- **falls back to token_plan/remains when the primary endpoint fails**: first URL (`https://www.minimaxi.com/v1/api/openplatform/coding_plan/remains`) resolves `{ ok: false, error: { kind: 'network', message: 'error.network' } }`, second URL (`https://api.minimaxi.com/v1/token_plan/remains`) returns a valid plan body → snapshot `minimax.plan` is `ok`, and `getJson` was called exactly twice with the two URLs in order.
- **falls back on shape drift**: first two links return HTTP-ok bodies without `model_remains` (`{}`), third URL (`https://api.minimax.cn/backend/account/token_plan/remains_percent`) returns a valid `remains_percent` body → `ok`, three calls.
- **never falls back on an envelope rejection**: primary returns `{ ok: true, body: { base_resp: { status_code: 1004 } } }` → `failed` with `kind: 'auth'`, `getJson` called **once**.
- **attributes the last link's failure**: all three links resolve `{ ok: false, error: { kind: 'timeout', message: 'error.timeout' } }` → `failed` with `error.kind === 'timeout'`; three calls. All three return ok-but-shapeless bodies → `failed` with `kind: 'malformed'`.
- **keeps minimax-global single-link**: construct `MiniMaxProvider('minimax-global', 'https://www.minimax.io', http)` whose only call fails with a network error → `failed`, `getJson` called **once** (no CN-host fallback).

- [ ] **Step 2: Run** `node scripts/run-vitest.mjs run src/providers/minimax/provider.test.ts` — expected FAIL (chain not implemented).

- [ ] **Step 3: Implement**

Rewrite `fetchPlan`: build the link list — always `{ url: `${this.origin}${ENDPOINTS['minimax.plan']}`, read: readMiniMaxPlan }`; **for `minimax-cn` only**, append `{ url: `${ORIGINS['minimax-api']}${ENDPOINTS['minimax.tokenPlanRemains']}`, read: readMiniMaxPlan }` and `{ url: `${ORIGINS['minimax-backend']}${ENDPOINTS['minimax.remainsPercent']}`, read: readMiniMaxRemainsPercent }` (import `ORIGINS`). Walk the links: on `!result.ok` record `{ kind: 'failed', error: this.credentialError(result.error) }` and continue; on a `credentialRejection` body return the auth failure immediately (no further link); on a parse throw record `{ kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } }` and continue; on success return `{ kind: 'ok', fetchedAt, data }`. After the loop return the recorded last failure (fallback `malformed` when the list was somehow empty).

- [ ] **Step 4: Run** — expect PASS; then `npm test` full suite green.

- [ ] **Step 5: Commit**

```bash
git add src/providers/minimax/provider.ts src/providers/minimax/provider.test.ts
git commit -m "feat: fall back across the MiniMax M Plan query paths"
```

---

### Task 4: Weekly-total and 5-hour-boost display rows

**Files:**
- Modify: `src/presentation/tooltip.ts`, `src/presentation/dashboard/viewModel.ts`, `src/localization/messages.ts` + 11 bundles, `CHANGELOG.md`
- Test: `src/presentation/tooltip.test.ts`, `src/presentation/dashboard/viewModel.test.ts`

**Interfaces:**
- Consumes: `MiniMaxPlan.weeklyTotalPercent` / `.intervalBoostPermille` (Task 2), `formatWeeklyAllowance` / `formatWeeklyTotal` / `formatWeeklyBoost` from `display.ts` (existing).
- Produces: message key `dashboard.minimax.intervalAllowance`; rendering rules below.

- [ ] **Step 1: Write the failing tests**

`tooltip.test.ts` (inside the existing MiniMax tooltip describe; plan fixture objects gain the new fields):
- a plan with `weeklyTotalPercent: 150` and no boost renders the `dashboard.minimax.weeklyAllowance` row with value `150%`;
- a plan with `weeklyTotalPercent: 150` **and** `weeklyBoostPermille: 1500` renders `150% · 1.5×`;
- a legacy plan (boost 1500, no `weeklyTotalPercent`) still renders `150% · 1.5×`;
- a plan with `intervalBoostPermille: 1200` renders a second row labelled `dashboard.minimax.intervalAllowance` with value `120% · 1.2×`; a plan without it renders no such row;
- a plan with neither field renders no allowance rows.

`viewModel.test.ts`: the same three weekly cases in `providerDetails` (label `dashboard.minimax.weeklyAllowance`, value strings as above) and the interval row (`group`-less detail, label `dashboard.minimax.intervalAllowance`).

- [ ] **Step 2: Run** both files — expected FAIL.

- [ ] **Step 3: Implement**

Shared rendering rule (write it as one small helper in `src/presentation/display.ts` and use it from both surfaces):
```ts
export function miniMaxAllowanceRows(plan: MiniMaxPlan): Array<{ key: 'weekly' | 'interval'; labelKey: MessageKey; value: string }>
```
- weekly row when `weeklyTotalPercent` is finite → value `${Math.round(weeklyTotalPercent)}%` plus ` · ${formatWeeklyBoost(permille)}` when `weeklyBoostPermille` is finite and ≠ 1000; else the legacy condition (`weeklyBoostPermille` finite and ≠ 1000) → value `formatWeeklyAllowance(permille)`; labelKey `dashboard.minimax.weeklyAllowance` (existing key).
- interval row when `intervalBoostPermille` is finite and ≠ 1000 → value `formatWeeklyAllowance(permille)`; labelKey `dashboard.minimax.intervalAllowance` (new).
Tooltip's `providerRows` replaces its `weeklyBoostPermille` block with a loop over the helper's rows (`<td>` label / `<td>` value / two empty cells); `viewModel.ts` `providerDetails` does the same (label/value details, no group). Add `dashboard.minimax.intervalAllowance` to `messages.ts` + all eleven bundles (zh-CN `5 小时额度上限`, en-US `5-hour allowance`; translate per bundle).

- [ ] **Step 4: Run** — PASS; then the full gate set: `npm run typecheck`, `npm test`, `npm run check:locales`, `npm run check:i18n`, `npm run guard:fixtures`.

- [ ] **Step 5: CHANGELOG + commit**

Add two bullets to `## 0.4.47`: the fallback chain + `remains_percent` parser (mention the `(total − used) / total` rule and the server weekly-total row), and the 5-hour allowance row + the fixtures/contract update.
```bash
git add -A
git commit -m "feat: show the MiniMax server weekly total and 5-hour allowance"
```
