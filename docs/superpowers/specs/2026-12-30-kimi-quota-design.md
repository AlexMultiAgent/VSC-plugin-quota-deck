# Kimi (Moonshot AI) quota integration — 2026-12-30

Add Kimi quota monitoring to QuotaDeck as **two provider families**, rendered
through the existing surface templates so the style matches the current
providers by construction:

| family | provider ids | endpoint | credential |
| --- | --- | --- | --- |
| Kimi coding plan (编码套餐) | `kimi`, `kimi-global` | `GET {api.kimi.com\|api.kimi.ai}/coding/v1/usages` | coding-plan API key, `sk-kimi-…` |
| Moonshot open platform balance | `moonshot`, `moonshot-global` | `GET {api.moonshot.cn\|api.moonshot.ai}/v1/users/me/balance` | platform API key, `sk-ms-…` |

Status: scope picked by the maintainer (both families, four ids). The
moonshot balance contract is **live-verified** (2026-12-30, maintainer's CN
key; values redacted here). The kimi coding contract is
**community-verified, live capture pending** until an `sk-kimi-` key is
available — see Phasing.

## Intent and why

Marketplace research (2026-12-30) shows Kimi quota is a proven category:
Kimi Usage (Kayuii, ~5.7k installs), Kimi Code Usage (Golden0Voyager, ~4k)
and Kimi Code 仪表盘 (~3.8k) all read the coding-plan usage endpoint; a
smaller one (pantsari, ~70) reads the open-platform balance endpoint.
QuotaDeck renders provider snapshots on four surfaces through one
coordinator snapshot, so new providers inherit the existing style: the
coding family becomes MiniMax-style quota windows (five-hour headline,
周/月 short labels, countdowns, threshold colours), the balance family
becomes DeepSeek-style amount rows (amount thresholds, currency label).
No new UI design is required or wanted.

## Goals

- Four providers registered end to end: status bar, tooltip, Activity Bar
  tree, dashboard, Quick Pick fallback, connection report, onboarding in
  both scopes, clear-credential, switcher, MCP env support.
- `docs/contracts/moonshot.md` (live-verified) and
  `docs/contracts/kimi.md` (community evidence cited, live capture
  pending) added to the contract index.
- Captured fixtures under `src/test/fixtures/` via
  `scripts/capture-fixture.mjs` (extended with both families), sanitized
  by the existing pipeline.

## Non-goals

- **`www.kimi.com` web-RPC membership pool** (`/apiv2/*` GetSubscriptionStats
  etc.): requires a browser login JWT + `kimi-auth` cookie — violates the
  repo invariant that only API credentials are used. If the monthly pool
  matters later, the compliant route is the official proposal to expose
  `limit_month_*` for all plans in `/usages` (kimi-code issue #4046).
- **Admin API** (`/v1/admin/organizations/*`): org-certified `sk-admin-*`
  key, T+1 billing data — not a live-quota surface.
- **OAuth device flow / reading the official kimi CLI credential file**
  (`~/.kimi-code/credentials/kimi-code.json`): peers that refresh that
  token risk invalidating the CLI's own refresh token; a static
  `sk-kimi-` key is the safe, invariant-compliant path. Revisit later as
  its own design if demand appears.
- No usage estimates, token-derived prices, or currency conversion
  (provenance invariant: everything shown stays account data).

## Anti-goals

- Never substitute `0` for a missing number (the 403-exhausted rule below
  renders a *failed state with a name*, not a fabricated percentage).
- Never scale a quota percentage by boosters/limits (MiniMax boost lesson).
- Never copy a parser without inverting the used/left ratio — Kimi's
  `used_ratio` is the share **used**; the display shows **remaining**.

## Constraints (repo rules that shape the build)

- Credentials only in Secret Storage; fixtures captured via env vars;
  `check:i18n` forbids hardcoded Chinese in production sources.
- The capability gate: a capability ships only with a captured fixture and
  a verified contract. Moonshot balance satisfies it today. Kimi coding
  does not until an `sk-kimi-` key capture lands — Phasing below.
- `docs/contracts/provider-integration.md` is the wiring authority; this
  document records the decisions and the non-obvious sites.

## Approaches considered

- **A. Both families, four provider ids (picked).** Coding windows are the
  market's dominant use case; the balance endpoint is officially
  documented and nearly free via the DeepSeek template. Region split
  follows the MiniMax/GLM/Qwen precedent (same parser, two origins).
- **B. Coding only** — rejected: the balance piece is the lowest-risk,
  fully documented part; skipping it saves little.
- **C. Balance only** — rejected by the maintainer: misses the use case
  every large peer extension serves.
- **D. One `kimi` provider holding both capabilities with two credential
  kinds** — rejected: breaks the one-credential-per-provider axiom,
  doubles the onboarding prompt, and the two products are separate
  accounts/platforms (keys are not interchangeable; mixing them 401s).
- **E. OAuth/CLI-file credential for the coding family** — deferred (see
  Non-goals).

## Verified contracts

### `moonshot.balance` — live-verified 2026-12-30

- `GET https://api.moonshot.cn/v1/users/me/balance` → 200
  `{"code":0,"data":{"available_balance":…,"voucher_balance":…,"cash_balance":…},"scode":"0x0","status":true}`
  (official docs: platform.kimi.com/docs/api/balance; identical shape on
  api.moonshot.ai). `available = voucher + cash`; `cash_balance` may be
  negative (owed). No currency field in the payload — label CN as CNY and
  global as USD at display time (same rule as MiniMax account balance).
- Cross-platform keys are isolated: the CN key on api.moonshot.ai returns
  401 `{"error":{"message":"Invalid Authentication","type":"invalid_authentication_error"}}`.
- Key shape observed once: `sk-ms-` + ~48 alphanumeric characters.
  Official docs write a generic `sk-…` example. Unrecognised shapes stay
  accepted (only a positive foreign match is refused).

### `kimi.usage` — community-verified; live capture pending

- `GET https://api.kimi.com/coding/v1/usages` (international
  `api.kimi.ai`), `Authorization: Bearer <sk-kimi-…>`. The endpoint is
  proven by the official `MoonshotAI/kimi-code` repository
  (`packages/account/src/managed-usage.ts`: `{base}/usages`,
  `DEFAULT_KIMI_CODE_BASE_URL=https://api.kimi.com/coding/v1`,
  `GLOBAL_KIMI_CODE_BASE_URL=https://api.kimi.ai/coding/v1`) and three
  independent community parsers (Kayuii/kimi-usage `src/apiService.ts`,
  Golden0Voyager/kimi-code-usage `vscode-extension/src/api.ts`,
  pinkpixel/quota `quota-core/src/kimi/local_usage.rs`).
- **Two payload generations coexist.** Legacy camelCase:
  `usage{limit,used,remaining,resetTime}` (weekly, values as strings) and
  `limits[]` with `window{duration:300,timeUnit:"TIME_UNIT_MINUTE"}` for
  the five-hour window. Current snake_case: `usages{limit_5h, limit_7d,
  limit_month_total?, limit_month_code?}` each `{used_ratio, reset_time}`,
  `used_ratio` in 0..1. Detect generation by field presence; tolerate
  missing fields everywhere (partial-snapshot house rule).
- `booster_wallet{status, balance{type:"BOOSTER", amount,
  amountLeft}, monthlyUsed, monthlyChargeLimit{currency:"CNY",
  priceInCents}, monthlyChargeLimitEnabled}` — `amount` is a 1e6
  fixed-point of cents (`FIXED_POINT_CENTS = 1_000_000` in the official
  client). Legacy field names `boosterWallet`/`totalQuota` have appeared;
  `totalQuota` no longer arrives.
- Numeric fields are often **strings**; the reset field is spelled
  `resetTime` / `reset_at` / `reset_time` depending on generation and
  grayscale rollout. Parse money and ratios as decimals (string → number
  without float arithmetic on the raw text where practical).
- **Monthly fields are grayscale** (`limit_month_total` /
  `limit_month_code` only on some plans; official docs state the weekly
  window was removed for personal plans while the API still carries
  `limit_7d` on others) — render what arrives, never invent a window.
- **403 with quota-exhausted copy is the truth when the data lags**
  (official changeset: classify as quota exhausted, not auth). Requires
  the additive http change below plus provider-side matching against the
  official error copy ("5-hour usage limit", "monthly usage limit",
  credit-balance texts) from kimi-code's error reference.
- `sk-kimi-` keys are limited to 5 per account (community README).
- Policy: the official stance on third-party read-only quota clients is
  unanswered (kimi-code issue #2937). We send one read-only GET with the
  user's own key and no browser state; record this in the contract doc.

## Decisions

### Identity and registration

- `PROVIDER_IDS` += `kimi`, `kimi-global`, `moonshot`, `moonshot-global`
  (7 → 11). `DEFAULT_ORDER` appends them in that order.
- `endpoints.json` origins: `kimi` → `https://api.kimi.com`,
  `kimi-global` → `https://api.kimi.ai`, `moonshot` →
  `https://api.moonshot.cn`, `moonshot-global` → `https://api.moonshot.ai`.
  Endpoints: `kimi.usage` → `/coding/v1/usages`, `moonshot.balance` →
  `/v1/users/me/balance`. Credentials: one `apiKeyEnv` per provider —
  `KIMI_CN_API_KEY`, `KIMI_GLOBAL_API_KEY`, `MOONSHOT_CN_API_KEY`,
  `MOONSHOT_GLOBAL_API_KEY` (MiniMax naming style; MCP and the capture
  script reuse them).
- `credentialShape.ts`: new vendors `kimi` (coding family) and `moonshot`
  (balance family). Patterns `/^sk-kimi-/i` and `/^sk-ms-/i`. Keep the
  narrow DeepSeek pattern (`sk-` + 32 hex) **ahead** of the broader
  shapes in `CREDENTIAL_SHAPES`; today the prefixes are disjoint, and the
  ordering rule stays as belt-and-braces.
- `package.json`: `providerOrder.maxItems` **7 → 11** (easy to miss);
  `providerOrder.items.enum` + `enumDescriptions`, `primaryProvider`
  enum + enumDescriptions, two new commands `quotaDeck.configureKimi` /
  `quotaDeck.configureMoonshot` (+ command palette entries).

### Provider modules

- `src/providers/moonshot/` — `shape.ts` parses `data` into
  `{currency-labelled at display time; available, voucher, cash}` with
  `requireNumber`; `provider.ts` mirrors `deepseek/provider.ts`
  (one required capability `moonshot.balance`, foreign-credential
  rejection before sending).
- `src/providers/kimi/` — `shape.ts` parses both payload generations into
  a vendor-neutral view: `windows[] {id: 'fiveHour'|'weekly'|
  'monthlyTotal'|'monthlyCode', usedRatio, remainingPercent, resetAt?}`
  plus `booster {remaining, currency} | undefined`. `provider.ts` exposes
  capability `kimi.usage` and post-processes http failures (see Failure
  semantics below).
- Monthly windows render as **two** window ids when both grayscale fields
  arrive (`limit_month_total` → `monthlyTotal`, `limit_month_code` →
  `monthlyCode`), each labelled by scope (月度全部 / 月度·Kimi Code);
  when only one arrives, one row with the same scope label. Both enter
  `pickTightestWindow` like MiniMax's two pools — either can bind.
- The booster row shows the **remaining** allowance
  (`balance.amountLeft`, converted from the 1e6 fixed-point cents) with
  its currency; the purchased total and the monthly charge limit stay out
  of v1 (contract doc notes them). `parallelLimit` is not quota display
  material and is dropped from the parsed view.

### Failure semantics

- **A 403 whose error body matches quota-exhausted copy** becomes a
  failed state carrying one of three message keys —
  `error.quotaExhausted.fiveHour` / `.monthly` / `.credit` — never auth,
  never a number. The matcher is an ordered pattern list over the
  official error copy; an unmatched 403 keeps today's auth
  classification. The official copy language (EN vs localized) is a
  confirm-at-capture item; `SHORT_ERROR_LABEL` maps all three keys to one
  short marker so the status bar stays one glyph wide.
- **The coordinator's failed→stale demotion is untouched.** When a cached
  value exists, the exhausted reason surfaces through the shared display
  helpers: `staleStateLabel()` / `staleStateMessage()` in
  `presentation/display.ts` name `error.quotaExhausted.*` as the
  replacing reason exactly like `error.qwen.loginExpired` today, so the
  stale row reads 额度已用尽 instead of 数据已过期. The status bar keeps
  its generic 过期 marker in v1 (the tooltip, tree and dashboard carry the
  reason).
- **A 404 means this key has no coding plan** → `unsupported`. Provenance
  is the official client itself: `MoonshotAI/kimi-code` maps the 404 to
  "Usage endpoint not available. Try Kimi For Coding." (an in-band 404
  classification, like GLM's in-band code 500).
- **Confirm at first capture** (recorded in `docs/contracts/kimi.md`):
  whether an `sk-kimi-` key is bound to one host or works on both
  api.kimi.com and api.kimi.ai (the official CLI defaults to the .com
  host, so the scope lists and region badges may need to collapse if keys
  turn out universal), the true status code a plan-less key returns, and
  the error-copy language the matcher must match.
- Both families ignore `range` (DeepSeek precedent).
- UA: `http.ts` sends no User-Agent; peers observed no UA gate on
  `/usages`, and one peer claims otherwise. Verify at capture; if a gate
  appears, add a `headers` option at the call site (already supported).

### Surfaces and display

- Kimi joins the generic window path: a `kimiQuotaWindows()` adapter in
  `display.ts` → `QuotaWindowView`. Segment follows the MiniMax headline
  rule: five-hour pool unlabelled, `周` / `Week` and `月` / `Month` short
  labels on the longer windows. Rolling windows carry countdowns (Kimi's
  reset instants come from the server, so even the 7-day window counts
  down — unlike MiniMax's calendar week). Percentage thresholds
  (`warningThresholdPercent`/`criticalThresholdPercent`) apply unchanged.
- Moonshot joins the balance path: rows 可用 / 代金券 / 现金 with
  `formatMoney` currency labels, `selectPrimaryCurrency` for the primary
  row. Amount thresholds cloned from DeepSeek:
  `statusBar.moonshotWarningAmount` / `statusBar.moonshotCriticalAmount`
  (defaults 10 / 3, same clamping, same "warning 0 disables only orange"
  rule) → `settings.ts`, manifest, nls ×11, `settings.test.ts` exact
  property list.
- Status bar: `SEGMENT_LABEL` ×4 (`KM` / `MS` short markers suggested),
  `segmentTone` and `renderStatusBarSegments` branches: moonshot takes
  the amount-threshold branch (generalize the `id === 'deepseek'` branch
  to an amount-balance branch list), kimi takes the window branch.
  `SHORT_ERROR_LABEL` maps the three exhausted keys to one short marker
  (已用尽), so the status bar stays one glyph wide.
- **Status bar visibility is unchanged by design.**
  `MAX_STATUS_BAR_SEGMENTS` stays 4 and the four new ids append to the
  default order, so out of the box they surface in the tooltip, tree,
  dashboard and Quick Pick but contribute only the `+N` overflow marker in
  the status bar until the user moves them up in `providerOrder` — the
  same position GLM and QwenCloud landed in, keeping the deliberate
  status-bar economy intact.
- Tooltip: `REGION` ×4 (global ids get the existing region badge keys),
  `TIP_CAPABILITIES` ×4, `CAPABILITY_TITLE` ×2, and provider rows: the
  balance-rows fallback reads `'deepseek.balance'` literally today —
  moonshot needs its own branch, kimi renders `quotaWindowRow`s like
  MiniMax/GLM.
- Overview tree: `moonshotItem()` (DeepSeek balance template) and
  `kimiItem()` (window rows template) plus the dispatch —
  `scripts/provider-contract.test.ts` requires literal `id === '…'`.
- Dashboard: `ACCENT` ×4, `providerDetails` branches ×2
  (`dashboard.kimi.*`, `dashboard.moonshot.*` keys), Quick Pick fallback
  branches ×2. Do **not** add moonshot ids to the `providerAccountValue`
  negative list (they have balances, like DeepSeek); kimi has no account
  value (the booster wallet is a plan allowance, shown as a row).

### Additive http change

`JsonResult` failure gains an optional parsed `body?: unknown`, populated
when a non-2xx response body parses as JSON (bounded by
`maxResponseBytes`). Only the kimi provider reads it; every other
provider ignores it. This is the smallest change that lets a provider
classify a 403 by its payload instead of its status alone.

### Localization

`messages.ts` keys (~22, exact names to the builder): two segment labels,
two capability titles, two credential prompt families (title/placeholder/prompt/required ×2 providers), four foreign-key
message keys (`credentials.foreignKey.kimi`/`.moonshot`,
`error.foreignKey.kimi`/`.moonshot`), the three exhausted keys
(`error.quotaExhausted.fiveHour`/`.monthly`/`.credit`), two monthly-window
labels, `dashboard.kimi.*` / `dashboard.moonshot.*` row
labels — each into **eleven** bundles and the matching
`package.nls*.json` manifest strings (two command titles, four
primaryProvider enumDescriptions, two amount-threshold descriptions,
displayName/description/walkthrough provider lists). The `kimi` family
must appear in the domestic scope list and `kimi-global`/
`moonshot-global` in the international scope list (platforms are split,
unlike DeepSeek which appears in both).

### Tests that must invert

Today `'kimi'`/`'moonshot'` are the canonical unknown-id fixtures in the
test suite; once registered they become valid and these assertions must
flip to a junk id (e.g. `'anthropic'`):

- `src/core/types.test.ts` — `isProviderId('kimi')` false; replace the
  unknown-id example with a junk id (e.g. `'anthropic'`).
- `src/core/settings.test.ts` — the `['deepseek','kimi',…]` and
  `['kimi','moonshot']` unknown-id cases; junk ids there too; plus the
  exact settings-property list (two new amount thresholds).
- `src/core/providerOrder.test.ts` — the `['glm','kimi','glm',7]` case;
  reconciled-order length 7 → 11.
- `src/providers/registry.test.ts`, `src/presentation/onboarding.test.ts`
  (7 display names → 11, scope lists), `src/presentation/switcher.test.ts`,
  `mcp/src/quota.test.ts` (ids 7 → 11; env-backed 6 → 10).
- `scripts/endpoints.test.ts` hardcoded source list += both provider files
  (the guard does not reach a new provider otherwise).
- `scripts/settings.test.ts` exact property list.

### MCP

`ENV_KEYS` ×4 (compile-forced), tool-description prose, `mcp/README.md`
credential table + examples, `mcp/package.json` **bump required** (any
bundled-source change) + keywords. CI smoke test (`--provider deepseek`)
unaffected.

### Capture and fixtures

- `scripts/capture-fixture.mjs` `specsFor()` += moonshot and kimi
  branches (bearer auth, one endpoint each). Capture order per house
  rule: contract doc → fixture → parser. The maintainer's CN key
  captured `moonshot/balance/standard` first (sanitizer zeroes the real
  amounts); global-host fixture pending a global key — the parser is
  tested against the CN fixture shape (fields documented identical).
- Kimi fixtures land when an `sk-kimi-` key exists; until then kimi
  unit tests use synthetic shapes labelled as community-evidence
  reconstructions in the contract doc — never presented as captured
  payloads (the invented-MiniMax-video-payload lesson).

## Phasing

1. **Moonshot family (this effort, unblocked):** contract doc → capture
   fixture → build → ship.
2. **Kimi family (built in this effort, verification-gated):** code,
   synthetic-shape tests, contract doc citing community evidence. Per the
   capability gate, the maintainer decides at release: hold the kimi
   family until an `sk-kimi-` capture lands (recommended), or ship it as
   an accepted risk recorded in the contract doc.
3. **Release:** version bump, CHANGELOG, measured marketplace keywords
   (`kimi quota` / `kimi 额度` terms added only per the measurement
   rules), displayName provider list update (now five product names),
   README bilingual update, `npm run screenshots` after rendered-surface
   changes, `CLAUDE.md` provider counts.

## Left to the builder

- Exact MessageKey names, all eleven bundle translations (follow each
  bundle's existing terminology), ACCENT hexes, short-label glyphs,
  parser internals (generation detection, decimal parsing), test layout
  per colocated conventions, and the release-time items in Phasing.
