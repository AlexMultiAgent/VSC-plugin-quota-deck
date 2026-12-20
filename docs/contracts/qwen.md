# Qwen / Model Studio contract inventory

Checked on 2026-11-20.

This document separates sources used by the extension from stronger Qwen /
Model Studio sources that are available but not yet integrated. Listing a
source here does not claim that its live response shape has been verified in
this implementation environment.

## Source inventory

| Source | Capability | Credential | Status |
| --- | --- | --- | --- |
| Qianwen management API `BssOpenAPI-V3.GetFundAccountAvailableAmount` | Account available, cash, credit, and quota-limit amounts | Qianwen management access token from `t.qianwenai.com` | Integrated as `qwen.accountBalance`; live-captured |
| Qianwen management API (OAuth device flow) | Personal Token Plan usage window and subscription | Qianwen management access token from `t.qianwenai.com` | Integrated as `qwen.tokenPlan` / `qwen.tokenPlanSubscription`; live-captured |
| Model Studio Usage API `GET /usage/summary` | Usage totals for a selected period | Not yet verified | Candidate runtime source |
| Model Studio Usage API `GET /usage/trend` | Usage time series for a selected period | Not yet verified | Candidate runtime source |
| Model Studio CLI `bl quota show` | Account quota inspection from a terminal | User-installed CLI session | Diagnostic/reference only |
| Bailian CLI `bailian-cli` (`bl`) | QwenCloud international personal Token Plan windows (`usage token-plan` and console-gateway fallback) | Local `bl` console login (stored by the CLI, never read by the extension) | Integrated as `qwen.tokenPlan` for `qwen-global`; CLI contract not live-verified here |

The balance query uses the Qianwen CLI flat API at
`https://cli.qianwenai.com/data/v2/api.json`, authenticated by the same
management token as the Token Plan. The Usage API and CLI entries do not add
any runtime network request in the current version. The former Alibaba Cloud
AccessKey `QueryAccountBalance` path is retired.

## Why the usage sources are stronger

The integrated balance query describes the Alibaba Cloud account. It cannot
show how many tokens a Qwen model consumed, which models were used, or how
usage changed over time. The public `/usage/summary` and `/usage/trend`
endpoints can provide those dimensions and are therefore a stronger future
basis for the Qwen dashboard than the balance-only capability.

`bl quota show` can be useful when manually checking quota behavior or
capturing a fixture. The domestic `qwen` provider still does not depend on it
at runtime: it requires a separately installed CLI, imports an external
authentication context, and makes error handling and support harder.

**Exception — QwenCloud (`qwen-global`).** The international personal Token Plan has no usable
API-key quota path: a personal `sk-sp-…` key is rejected with
`BailianGateway.Login.NotLogined` by the quota endpoints. The QwenCloud provider therefore takes
the official CLI route: it requires a locally installed `bailian-cli` (`npm install -g
bailian-cli`) signed in with `bl auth login --console --console-site international`, and the
extension runs that CLI with `execFile` and parses its JSON output. This is the one provider that
depends on a separately installed CLI at runtime.

## Integration gates

Before any Usage API capability changes from candidate to integrated, capture
and sanitize representative responses for all supported periods, then confirm:

- the API origin and authentication method;
- exact query parameters, timezone handling, and allowed range values;
- field names and units for request, token, model, and cost totals;
- pagination, rate limits, and empty-period behavior;
- whether the endpoint reports free quota, paid usage, or both;
- whether the endpoint is reachable with the management token rather than a RAM AccessKey.

Until those checks pass, the dashboard must not turn candidate usage data into
zeros or present it as live account usage.

## capability status

| Capability | Status |
| --- | --- |
| `qwen.accountBalance` | Implemented; live-captured 2026-11-20 |
| `qwen.tokenPlan` | Implemented; live-captured 2026-11-20 |
| `qwen.tokenPlanSubscription` | Implemented; live-captured 2026-11-20 |
| `qwen.usageSummary` | Candidate; not implemented |
| `qwen.usageTrend` | Candidate; not implemented |
| `qwen.quotaCli` | Reference only; not implemented |

## Account balance (management login)

`POST https://cli.qianwenai.com/data/v2/api.json` with
`Authorization: Bearer <management access token>` and a JSON body:

```json
{ "product": "BssOpenAPI-V3", "action": "GetFundAccountAvailableAmount",
  "region": "cn-beijing", "params": {} }
```

The flat envelope is `{ code: "200", data: { …fields } }`. The extension reads:

| Response field | Display |
| --- | --- |
| `AvailableAmount` | 可用余额 |
| `CashAmount` | 可用现金 |
| `CreditAmount` | 信控额度 |
| `AvailableCreditAmount` | 可用信控额度 (nullable in the parser for older payloads) |
| `QuotaAmount` | 额度上限 (nullable) |
| `QuotaConsumedAmount` | 已用额度 (nullable) |
| `UnclearedAmount` | 未结清金额 (nullable) |
| `UnpaidAmount` | 未支付金额 (nullable) |
| `FundAccountStatus` | 账户状态; `VALID` renders as 正常 |
| `Currency` | Currency label |

The live capture also returns `AvailableCreditAmount`, `QuotaConsumedAmount`,
`UnclearedAmount`, `UnpaidAmount`, `FundAccountStatus`, and `FundAccountId`. The dashboard
surfaces the first five; `FundAccountId` is not surfaced.
The fund-account response has **no** `MybankCreditAmount`, so the 网商信控额度 row is retired. The
former AccessKey `QueryAccountBalance` response used `AvailableCashAmount` / `QuotaLimit`; those
names are not used by this endpoint.

## Personal Token Plan quota (OAuth management login)

Checked live on 2026-11-20 with the Qianwen AI Platform account used for development.

### Why OAuth, not AK/SK

The 千问AI平台 Token Plan key (`sk-sp-…`) authorizes model calls only. Using it against the quota
backend returns `BailianGateway.Login.NotLogined`. An Alibaba Cloud AK/SK can reach the same
backend, but only after the RAM user is joined to a Bailian workspace; both gateway sites returned
`BailianGateway.Team.NotAuthorised` in this environment, and fixing that requires the
account-modifying `bl workspace init`. The official management OAuth device flow reaches the quota
without a workspace and was verified end to end.

### Flow

1. Device code + PKCE (S256):
   `POST https://t.qianwenai.com/cli/device/code?client_id=<uuid>&code_challenge=<S256>&code_challenge_method=S256`
   → `{ Success: true, Data: { Token, VerificationUrl, ExpiresIn, Interval } }`.
2. Poll:
   `POST https://t.qianwenai.com/cli/device/token?client_id=<uuid>&token=<device>&code_verifier=<verifier>`
   → `Data.Status`, and on `complete` `Data.Credentials.AccessToken` + `ExpireTime`.
3. Console token:
   `POST https://cli.qianwenai.com/data/v2/api.json` with
   `Authorization: Bearer <management access token>` and
   `{ product: "ModelStudioRegional", action: "GenerateCLIAccessToken", region: "cn-beijing",
   params: {}, version: "2026-02-10" }` → `{ code: "200", data: { cliAccessToken } }`.
4. Gateway:
   `POST https://cs-data.qianwenai.com/cli/api.json?action=BroadScopeAspnGateway&product=sfm_bailian&api=<api>`
   with `Authorization: Bearer <cliAccessToken>` and form body
   `params=<json>&region=cn-beijing`. `cornerstoneParam` uses `protocol: "V2"`,
   `console: "ONE_CONSOLE"`, `productCode: "p_efm"`, `switchUserType: 3`,
   `consoleSite: "QIANWENAI"`.

### APIs and fields

| API | Fields |
| --- | --- |
| `zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage` | `per1MonthPercentage` (used ratio 0..1) and `per1MonthResetTime` (epoch ms); legacy plans may return `per1WeekPercentage` / `per1WeekResetTime` |
| `zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/subscription` with `Data.commodityCode = sfm_tokenplansolo_public_cn` | `status: "VALID"`, `specCode` (`lite` / `essential` / `standard` / `pro`), `remainingDays`, `startTime`, `endTime`, `autoRenewFlag`, `instanceCode`; the dashboard shows the tier, expiry, remaining days, start time and auto-renew state |

Live values observed: `per1MonthPercentage = 0.0262…`, `per1MonthResetTime = 1797782400000`,
`specCode = "essential"`, `remainingDays = 30`, `status = "VALID"`.

### Envelope

`{ code: "200", successResponse: true, data: { success: true, errorCode: "",
DataV2: { ret: ["SUCCESS::…"], data: { code: "SUCCESS", success: true, data: { …fields } } } } }`

`ret` was present in the live response; the parser validates it when present and tolerates its
absence. The usage payload has no absolute credit totals in this flow; `quota-config` is a separate
API and is not called.

### Errors

| Signal | Meaning | UI |
| --- | --- | --- |
| `BailianGateway.Login.NotLogined` | The derived console token was rejected | Refresh the console token once and retry; then `error.qwen.loginExpired` |
| `BailianGateway.Team.NotAuthorised` | The account is not authorized for the business space | `error.qwen.tokenPlanForbidden` |
| Any other non-success envelope or field drift | Contract drift | `error.malformed` |
| Missing management token | The user has not signed in | `unconfigured` |
| Expired management token | The stored `expiresAt` has passed | `error.qwen.loginExpired` |

### Credentials and storage

The management access token and `ExpireTime` are stored as JSON in VS Code Secret Storage under
`qwen` / `management-token`. The token is never logged, shown, or written elsewhere. The official
CLI has no refresh grant; an expired token means the user re-runs
`QuotaDeck CN: 登录千问AI平台`. The same token queries the account balance and the Token Plan, so
both capabilities fail together when it expires. Legacy `access-key-id` / `access-key-secret`
secrets are no longer read; the login flow deletes them, and `quotaDeck.clearCredential` can
delete any that remain.

### Capture

`scripts/capture-qwen-fixtures.mjs` performs the device flow once and writes three fixtures under
`src/test/fixtures/qwen/`: the fund-account response (`accountBalance`), plus both Token Plan
fixtures. The committed fixtures were captured this way; for the Token Plan fixtures `steps[0]` is
the `GenerateCLIAccessToken` response with `data.cliAccessToken` redacted, and `response` is the
gateway response.

## QwenCloud (international personal Token Plan)

Provider id `qwen-global` (display name `QwenCloud`, status-bar tag `QC`) reuses the
`qwen.tokenPlan` capability id and display shape (`windows: { cycle, usedRatio, resetAt }[]`) but
reads QwenCloud through the official Bailian CLI (`bailian-cli`, command `bl`) instead of a Qianwen
AI platform OAuth token. It is the explicit exception to the "no runtime CLI dependency" rule
above. This contract has **not** been verified against a live QwenCloud account in this
repository; no QwenCloud fixture exists, so the fields and behaviours below are documented
expectations taken from the CLI and the community reference implementation
(`facundomv01/pi-qwencloud-quota`), not a captured response.

### Command

The extension resolves `bl` on `PATH` and spawns it with `execFile`, fixed argv, no shell and a
15-second timeout (`src/providers/qwen/blcli.ts`):

```text
bl usage token-plan --output json --console-region ap-southeast-1 --console-site international
```

When that command exits without a parseable window (monthly-only accounts can return an empty
table), it falls back to the console gateway:

```text
bl console call --api zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage --data {} --output json --console-region ap-southeast-1 --console-site international
```

The API id in the fallback is derived from `ENDPOINTS['qwen.tokenPlanUsage']` in
`src/providers/endpoints.json`, so the CLI fallback and the domestic provider cannot drift. The
gateway is the international host (`bailian-singapore-cs.alibabacloud.com`,
`IntlBroadScopeAspnGateway`); the extension itself makes no HTTP request for QwenCloud.

### Fields and percentage rule

The parser walks the JSON at any depth and reads only these numeric keys:

| Key | Window |
| --- | --- |
| `per5HourPercentage` / `per5HourResetTime` | `fiveHour` |
| `per1WeekPercentage` / `per1WeekResetTime` | `weekly` |
| `per1MonthPercentage` / `per1MonthResetTime` | `monthly` |

`ResetTime` values are epoch milliseconds; a non-integer or negative value becomes `null` rather
than being shown as a date.

The percentage field is a used ratio. Following the reference community implementation, a value
`0..1` is treated as a fraction and a value `> 1` as an already-scaled percentage, which makes
exactly `1` read as 100 % used. That boundary is ambiguous in provider output (a `1` could mean
1 % or 100 %); the rule matches the only existing implementation and lives in one function,
`parseQwenCloudWindows()`. Values are clamped to `0..1` after conversion.

### Authentication and errors

The CLI owns the console login (under `~/.bailian/`). The extension never reads or stores that
state and saves nothing in VS Code Secret Storage for `qwen-global`; `connect()` reports ready
only when `bl` resolves on `PATH`, and the connection is probed again on every refresh. A
missing CLI makes the capability `unconfigured` with reason `bailian-cli not found`. An aborted
signal or a killed/timed-out process maps to `error.timeout`. If either command fails with an
auth-like stderr (`NotLogined`, `not logged in`, `login`, `unauthorized`, `expired`, `401`, `登录`,
…) — or if a command succeeds but yields no windows — the capability fails with
`error.qwenCloud.loginRequired`. Any other failure maps to `error.qwenCloud.cliFailed`. Error
text from stderr is never copied into the snapshot or UI; only the message key is stored.

### Windows

`execFile` cannot start a `.cmd` shim with `shell: false` (CreateProcess does not apply
`PATHEXT`). On Windows the resolver locates `bl.cmd`/`bl` through `PATH` and `PATHEXT`, then runs
`<npm-dir>/node_modules/bailian-cli/dist/bailian.mjs` with the current Node executable instead. A
`.exe` or `.mjs` entry is launched directly; a shim whose `bailian.mjs` entry is missing resolves
to not configured rather than being executed through a shell.

### Not adopted

The team/seat route (`GetSubscriptionStats` on
`modelstudio.ap-southeast-1.aliyuncs.com` with a read-only RAM AK/SK) returns no data for
personal plans and is not implemented. A self-hosted OAuth client for the console is also out of
scope: the user signs in once with the official CLI.

### Capability status

| Capability | Status |
| --- | --- |
| `qwen.tokenPlan` on `qwen-global` | Implemented; CLI contract not live-verified |
