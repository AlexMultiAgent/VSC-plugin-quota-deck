# GLM verified contract

Probed 2026-12-11 and re-probed 2026-12-14 against `https://open.bigmodel.cn`
with a real GLM API key (`GLM_API_KEY`).

**What was measured.** The response envelope, the three authentication codes,
and the absence of any key-accessible pay-as-you-go balance endpoint.

**What was not measured.** The success payload. The account used for the probe
has no GLM Coding Plan, so `data.limits[]` was never observed on the wire.
Its shape comes from the vendor's ZCode integration document and from two
independent third-party implementations that agree with each other. The parser
is written against that cross-check, and the values below are the ones to
re-verify the moment an account with a plan is available.

## Which key is which

The vendor's own announcement of 2026-10-16 (*API Key 分类管理说明*, in
`docs.bigmodel.cn/cn/coding-plan/notice/api-key-management`) names three key
classes, and the class decides which pool a call is charged against:

| Key class | Charged against |
| --- | --- |
| 标准 API Key (standard) | the account balance or an ordinary resource pack — **never** a Coding Plan allowance |
| 个人套餐 API Key (personal plan) | the personal plan's credits |
| 团队套餐 API Key (team plan) | the team plan's seats |

Keys created before that date stay as **兼容 Key**, and for those the *endpoint*
decides the pool. The announcement's own example: a standard key used inside a
coding tool still bills the account balance even when the account owns a
Coding Plan.

Two consequences for this contract:

- The plan entitlement reported by `glm.plan` follows the **key**, not only the
  account. A key that is not a plan key reads `code: 500`
  (`当前用户不存在coding plan`) even on an account that owns a plan, because the
  plan's credits are not what that key draws on.
- The Coding Plan's model calls use a different base path — the quick-start page
  documents `/api/coding/paas/v4` (and an Anthropic-compatible `/api/anthropic`)
  — while the quota endpoint stays on `/api/monitor/usage/quota/limit`. Probed
  2026-12-14: `/api/coding/monitor/usage/quota/limit` and
  `/api/coding/usage/quota/limit` both answer
  `{"code":500,"msg":"404 NOT_FOUND"}`, and `/api/coding/paas/v4/models` answers
  the model list. So there is one quota endpoint, and it is account-scoped.

The detailed billing — 用量统计, 费用明细 — lives in the console
(`docs.bigmodel.cn/cn/coding-plan/usage-notes` sends the reader to 套餐概览,
用量统计 and 费用账单), which the extension never reaches: it holds no browser
session.

## glm.plan

Endpoint: `GET https://open.bigmodel.cn/api/monitor/usage/quota/limit`

Authentication: `Authorization: <id>.<secret>` — the **bare** key, without a
`Bearer` prefix, which is what the vendor's client sends. The prefix form is
accepted by the same host, but the bare form is the documented one.

Key shape: 32 lowercase hex characters, a dot, then 16 or more alphanumeric
characters. Recognised in `src/providers/credentialShape.ts`.

### The envelope

```jsonc
{
  "code": 200,          // 200 | 1000 | 1001 | 500
  "msg": "…",
  "success": true,
  "data": { "level": "lite", "limits": [ /* … */ ] }
}
```

The outcome arrives inside an HTTP 200: the transport status says nothing.

### The codes

| Code | Meaning | The extension's state |
| --- | --- | --- |
| 200 | the plan | `ok` |
| 1000 | the credential is not accepted | `failed` / `auth` |
| 1001 | no `Authorization` header | `failed` / `auth` |
| 500 | the account has no Coding Plan | `unsupported` |

`500` is overloaded — it also covers a server error and a wrong method — and
the extension cannot tell those apart without reading the server's Chinese
`msg`. It reports the generic "not supported".

### The windows

`data.limits[]` entries carry `type`, `unit`, `number`, `usage`,
`currentValue`, `remaining`, `percentage` and `nextResetTime`.

`type` is not a usable discriminator: `CREDIT_LIMIT` and `TOKENS_LIMIT`
describe the same credit pool under different plan generations, and the tool
allowance comes back as either. The `unit`/`number` pair is stable.

| `unit` | `number` | Window |
| --- | --- | --- |
| 3 | 5 | 5-hour credit pool |
| 6 | 1 | weekly credit pool |
| 5 | 1 | monthly MCP / tool-call allowance |

### The percentage is the share already used

`percentage` is the share **spent**. `remainingPercent = 100 - percentage`,
clamped to 0..100. The vendor's own client performs the same inversion. When
`percentage` is absent the share is computed as `remaining / usage * 100`.

### The refill instant

`nextResetTime` is Unix milliseconds. A value below ten billion is read as
seconds and scaled, so a server that switches units produces a 1970 date
rather than a plausible one.

### The two pools are independent

The 5-hour pool and the weekly pool are separate allowances. Nothing in the
vendor's documentation couples them, so the extension does **not** carry over
MiniMax's rule that an empty weekly window holds the 5-hour window back.

## What the API key can and cannot reach

Probed 2026-12-11 and re-probed 2026-12-14. Every row below was measured with a
standard (pay-as-you-go) key.

| Route | Result with the API key |
| --- | --- |
| `GET /api/monitor/usage/quota/limit` | 200 with the envelope above (`code: 500` on a standard key) |
| `GET /api/monitor/usage/model-usage?startTime=…&endTime=…` | 200, `code: 500` on a standard key |
| `GET /api/monitor/usage/tool-usage?startTime=…&endTime=…` | 200, `code: 500` on a standard key |
| `GET /api/monitor/credit-usage/activity?type=1&startTime=…&endTime=…` | **200**, daily `totalCredits` / `totalTokens` / `mcpCalls` — consumption, not a balance |
| `GET /api/biz/customer-package-reset/list?targetType=PERSONAL` | **200**, `lastFiveHourResetTime` / `lastWeekResetTime` and reset history |
| `GET /api/paas/v4/models` | 200, 13 model descriptors — the key itself is valid |
| `GET /api/paas/v4/users/me/balance` | 404 |
| `GET /api/paas/v4/user/balance` | 404 |
| `GET /api/paas/v4/account/balance` | 404 |
| `GET /api/paas/v4/billing/balance` | 404 |
| `GET /api/paas/v4/finance/balance` | 404 |
| `GET /api/paas/v4/user/amount` | 404 |
| `GET /api/paas/v4/users/balance` | 404 |
| `GET /api/paas/v4/users/me` | 404 |
| `GET /api/paas/v4/amount` | 404 |
| `GET /api/billing` | 404 |
| `GET /api/monitor/usage/quota/balance` | 404 |
| `GET /api/monitor/account/balance` | 404 |
| `GET /api/monitor/usage/balance` | 404 |
| `GET /api/v1/balance`, `GET /api/balance` | 404 |

The `/api/biz/*` namespace is **partially** reachable: `customer-package-reset`
answers 200 to an API key, while a balance route under the same prefix was not
found (`/customer/account/balance`, `/account/get-balance`, `/customer/finance/balance`
all answer `{"code":404,"msg":"接口不存在: …"}`). So "the console namespace is
browser-only" is not a blanket rule — each route has to be tried. What is
consistent is that **no route returns the pay-as-you-go balance**: the key-
accessible data is plan quota, consumption and reset history. The extension
never requests a browser session, so **there is no balance row for GLM at all**
— not a zero, not a dash. The dashboard says where the pay-as-you-go balance is
readable instead.

### What peer extensions do (surveyed 2026-12-14)

Four Marketplace extensions that monitor GLM, unpacked from their VSIX and read:

| Extension | Installs | Routes it calls | Balance? |
| --- | --- | --- | --- |
| `Safphere.glm-usage-vscode` | 1634 | `/api/monitor/usage/quota/limit`, `/usage/model-usage`, `/usage/tool-usage` | no |
| `sagez.glm-plan-usage` | 549 | the same three plus `/api/monitor/credit-usage/activity` | no |
| `RichardBeech.quota-monitor-glm` | 7 | `/api/monitor/usage/quota/limit`, `/api/biz/customer-package-reset/list` | no |
| `demartis.vscode-zai-usage-plus` | 58 | `api.z.ai/api/monitor/usage/quota/limit` (Bearer) | no |

None of them reads a balance. Their whole surface is the plan quota, token
consumption and reset history — the same routes listed above. This is the
strongest available confirmation that the balance is not reachable with an API
key: four independent implementations, one of them with 1600+ installs, all
stopped at the same boundary.

`credit-usage/activity` is the one route this extension does not use yet. It is
key-accessible and returns consumption; it is **not** a balance, and adding it
would be a new capability with its own design (the two credit pools are the
current surface).

## capability status

| Capability | Status | Reason |
| --- | --- | --- |
| `glm.plan` | cross-checked | the envelope and the codes are measured; the success payload is not |

## Endpoints

| Capability | Endpoint |
| --- | --- |
| `glm.plan` | `GET /api/monitor/usage/quota/limit` |

Every endpoint is in `src/providers/endpoints.json`, which the extension and
`scripts/capture-fixture.mjs` both read.

## Parsing rules

These hold whether or not the live shape has been confirmed.

- The outcome lives inside an HTTP 200, so the envelope's `code` decides the
  capability state. `1000` and `1001` are authentication failures; `500` means
  the account has no Coding Plan and becomes `unsupported`, not `failed`.
- `percentage` is the share already used. `remainingPercent = 100 -
  percentage`, clamped to 0..100. Copying a parser from another provider
  without inverting it would render a 20%-used pool as "20% remaining".
- A missing number is unknown, never zero. `usage === 0` means the plan
  reports only percentages, not an exhausted window.
- A window the extension does not recognise is skipped, so a new server-side
  window type does not break the provider. A non-empty `limits` array in which
  *nothing* was recognised is contract drift and becomes `malformed` — an
  empty quota card would be a wrong answer with no way to act on it.
- The 5-hour pool and the weekly pool do not block each other. MiniMax's
  blocking rule is not carried over.
- The MCP allowance counts tool calls, not credits. It is never rendered as a
  percentage of a quota and never competes with a credit pool for a tone.

## Capturing a fixture

```bash
export GLM_API_KEY=…
node scripts/capture-fixture.mjs --provider glm --capability glm.plan --case standard
npm run guard:fixtures
```

Until an account with a Coding Plan is available, the capture returns the
`code: 500` body and the script refuses to write it.
