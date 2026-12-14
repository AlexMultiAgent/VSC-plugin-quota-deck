# GLM verified contract

Probed 2026-12-11 against `https://open.bigmodel.cn` with a real GLM API key
(`GLM_API_KEY`).

**What was measured.** The response envelope, the three authentication codes,
and the absence of any key-accessible pay-as-you-go balance endpoint.

**What was not measured.** The success payload. The account used for the probe
has no GLM Coding Plan, so `data.limits[]` was never observed on the wire.
Its shape comes from the vendor's ZCode integration document and from two
independent third-party implementations that agree with each other. The parser
is written against that cross-check, and the values below are the ones to
re-verify the moment an account with a plan is available.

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

## What the API key can and cannot reach (probed 2026-12-11)

| Route | Result with the API key |
| --- | --- |
| `GET /api/monitor/usage/quota/limit` | 200 with the envelope above |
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

The console's own `bigmodel.cn/api/biz/*` namespace answers only for a browser
session; to an API key it answers `{"code":404,"msg":"接口不存在: …"}`. The
extension never requests a browser session, so **there is no balance row for
GLM at all** — not a zero, not a dash. The dashboard says where the
pay-as-you-go balance is readable instead.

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
