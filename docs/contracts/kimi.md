# Kimi coding plan contract

Status: **community-verified; live capture pending** (needs an `sk-kimi-…`
coding-plan key — the probe account holds only an open-platform `sk-ms-…`
key). The unit tests use synthetic shapes rebuilt from the evidence below;
no captured fixture is committed for this provider until a live capture
lands. Confirm the open questions in the last section at that capture.
Shipped in 0.5.0 by the maintainer's decision as an accepted risk: the
endpoint is proven by the official client's own source and three independent
community parsers, and the family is disabled-until-configured for any
account without a key.

## kimi.usage

Endpoint: `GET https://api.kimi.com/coding/v1/usages` (Mainland China),
`GET https://api.kimi.ai/coding/v1/usages` (international).

Authentication: `Authorization: Bearer <sk-kimi-…>`. A coding-plan API key
(from the Kimi Code Console) and an OAuth access token travel the same
bearer channel; the extension uses the static `sk-kimi-…` key only — no OAuth
device flow and no reading of `~/.kimi-code/credentials/`. Keys are not
interchangeable with the open-platform `sk-ms-…` keys (`platform.kimi.com`),
which answer 401/404 here.

## Evidence

- The official `MoonshotAI/kimi-code` repository
  (`packages/account/src/managed-usage.ts`): `kimiCodeUsageUrl() = {base}/usages`,
  `DEFAULT_KIMI_CODE_BASE_URL = 'https://api.kimi.com/coding/v1'`,
  `GLOBAL_KIMI_CODE_BASE_URL = 'https://api.kimi.ai/coding/v1'`; the managed
  fetch sends `Authorization: Bearer` + `Accept: application/json`.
- Community parsers reading the same route: Kayuii/kimi-usage
  (`src/apiService.ts`), Golden0Voyager/kimi-code-usage
  (`vscode-extension/src/api.ts`), pinkpixel/quota
  (`quota-core/src/kimi/local_usage.rs`, which whitelists exactly the two
  official hosts above).
- The official 404 copy for a key without a coding plan: "Usage endpoint not
  available. Try Kimi For Coding."

## Payload generations (both tolerated)

Two generations coexist (grayscale rollout).

**Current snake_case** — `usages` object:

| Field | Meaning |
| --- | --- |
| `usages.limit_5h` | five-hour rolling window `{used_ratio, reset_time}` |
| `usages.limit_7d` | weekly window `{used_ratio, reset_time}` |
| `usages.limit_month_total` | monthly shared pool — **grayscale**, only some plans (issue #4046) |
| `usages.limit_month_code` | monthly Kimi Code pool — **grayscale** |

`used_ratio` is a **used share in 0..1** (0.1631 = 16.31 % used). The display
shows the remaining share: `remainingPercent = clampPercent((1 - used_ratio) * 100)`.

**Legacy camelCase** — `usage` object and `limits[]` array:

- `usage {limit, used, remaining, resetTime}` — the weekly window.
- `limits[] {window: {duration, timeUnit}, detail: {limit, used, remaining, resetTime}}`
  — a `duration: 300`, `timeUnit: "TIME_UNIT_MINUTE"` entry is the five-hour
  window; `duration: 10080` is weekly. Compute `remaining / limit * 100`.

**Booster wallet** — `booster_wallet` (or legacy `boosterWallet`):

- `balance.amountLeft` (or `amount_left`) is a 1e6 fixed point of major
  currency units (official client: `FIXED_POINT_CENTS = 1_000_000`); the
  extension shows the **remaining** amount (`amountLeft / 1_000_000`).
- `monthlyChargeLimit.currency` (or `monthly_charge_limit`) gives the currency;
  absent → CNY. The purchased total and the monthly charge limit are not shown.

**Value spellings**: numeric fields arrive as strings or numbers; the reset
instant is spelled `resetTime`, `reset_at` or `reset_time` (ISO 8601, or epoch
seconds/millis). An unreadable or missing reset means no countdown, never
NaN. A relative-seconds spelling (`reset_in` / `resetIn` / `ttl`, read by one
community tool) has never been observed; if a payload starts carrying it the
window simply renders without a countdown until the parser learns it.

**Booster wallet rendering rules** (aligned with the official client's
`parseBoosterWallet`): a wallet whose `status` is `STATUS_DISABLED` renders
as absent (not as an empty balance), an enabled or status-less wallet
renders its `amountLeft` remainder, and the currency label falls back to the
provider region (CN → CNY, global → USD) when the payload omits
`monthlyChargeLimit.currency`.

**Request headers**: the extension sends `Accept` + `Bearer` plus a neutral
`User-Agent: quota-deck-cn (quota reader)`. Community tools report a
User-Agent gate (claiming a coding-agent-like UA avoids
`access_terminated_error`), but the official client sends no UA at all and
the gate most likely applies to the chat endpoints only — whether it matters
for `/usages` is a confirm-at-capture item.

`sk-kimi-` keys are limited to 5 per account (community README).

## Failure semantics

- **403 or 429 whose error body matches quota-exhausted copy is the truth when
  the data lags** (official changeset: classify as quota exhausted, not auth).
  The provider maps the copy to one of three message keys —
  `error.quotaExhausted.fiveHour` ("5-hour usage limit"), `.monthly`
  ("monthly usage limit"/"billing cycle"), `.credit` ("credit balance",
  "balance", "extra usage", "top up"). An unmatched 403/429 keeps the normal
  `auth`/`rate-limit` classification.
- **404** → `unsupported`: the key has no coding plan (the official copy
  above).
- Policy: the official stance on third-party read-only quota clients is
  unanswered (kimi-code issue #2937). The extension sends one read-only GET
  with the user's own key and no browser state.

## What is not integrated

- The `www.kimi.com` / `www.kimi.ai` Connect RPC membership pool
  (`/apiv2/*` `GetSubscriptionStats`, `GetUsages`) needs a browser login JWT
  and the `kimi-auth` cookie; the extension never uses a browser session.
- The Admin API and the OAuth device flow are out of scope (see the design
  spec `docs/superpowers/specs/2026-12-30-kimi-quota-design.md`).

## Confirm at first capture

1. Whether an `sk-kimi-…` key is bound to one host or works on both
   `api.kimi.com` and `api.kimi.ai` (the official CLI defaults to the `.com`
   host). If keys are universal, the domestic/international scope split and
   region badges may need to collapse.
2. The true status code a plan-less key returns (404 is taken from the
   official client's message mapping, not observed live).
3. The language of the error copy the quota-exhausted matcher must match.
4. Whether the live payload matches the two generations described above, and
   whether the booster wallet's fixed-point scale is indeed 1e6.

## Endpoints

Every endpoint lives in `src/providers/endpoints.json`, which both the
extension and `scripts/capture-fixture.mjs` read.

| Capability | Endpoint |
| --- | --- |
| `kimi.usage` | `GET https://api.kimi.com/coding/v1/usages` |
| `kimi.usage` (global) | `GET https://api.kimi.ai/coding/v1/usages` |
