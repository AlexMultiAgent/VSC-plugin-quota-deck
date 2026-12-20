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
| 6 | 7 | weekly credit pool (Z.ai and newer credit plans report seven days) |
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

## Billing periods (peak / off-peak)

The Coding Plan settles model calls against its credit pools at rates that
depend on the time of day. From the vendor's plan overview
(`docs.bigmodel.cn/cn/coding-plan/overview.md`, read 2026-12-14):

- **高峰时段 (peak)**: Monday–Friday 14:00–18:00, Beijing time (UTC+8). A call
  draws credits at the base coefficient.
- **非高峰时段 (off-peak)**: everything else — evenings, nights, and **all of
  Saturday and Sunday**. A call is settled at **50 % of the base** deduction,
  so a credit pool lasts twice as long.
- The rule names **no public-holiday exception**, so unlike DeepSeek's pricing
  there is no holiday table, no coverage window, and nothing to expire: the
  period is a pure clock computation in `src/providers/glm/period.ts`, not a
  calendar file.
- The revision notice (`coding-plan/notice/usage-revision.md`, the 2026-07-30
  改版) additionally lists **per-model** coefficients — GLM-5.4 "非高峰 0.67 /
  高峰 2", GLM-5.3 "1 / 3", GLM-5.3-Flash "0.2 / 0.6" — which rescale what one
  call costs for that model. They are consumption policy per model, not quota
  data, and the extension does not surface them: the pools' percentages are
  already the server-side truth after whatever coefficient applied.
- The quota API reports no period field. The period is computed from the clock
  at paint time, the same way `providers/deepseek/pricing.ts` computes
  DeepSeek's, and surfaces must not disagree: the status bar keeps the quota
  severity tone at peak and only appends `$(flame)` (off-peak adds nothing), so
  a healthy window at peak stays green rather than reading as a low-quota
  warning; the tooltip paints the same period on the GLM card, and the
  dashboard badge colours it through `hoursState`.

## Z.ai (`glm-global`)

Z.ai is the second platform for the same GLM Coding Plan, shipped as its own provider
id `glm-global` beside Zhipu BigModel (`glm`). Each platform keeps its own origin
and its own stored API key, so the two accounts can be watched side by side.

| | BigModel (`glm`) | Z.ai (`glm-global`) |
| --- | --- | --- |
| Origin | `https://open.bigmodel.cn` | `https://api.z.ai` |
| Endpoint | `GET /api/monitor/usage/quota/limit` | `GET /api/monitor/usage/quota/limit` |
| Extension credential slot | `glm` / `api-key` | `glm-global` / `api-key` |
| MCP environment variable | `GLM_API_KEY` | `ZAI_API_KEY` |
| Display name | `GLM` | `GLM (Z.ai)` |
| Status bar label | `GLM` | `Z.ai` |

The Z.ai response is read by the same `readGlmEnvelope` / `readGlmPlan` parser under
the same `glm.plan` capability id. The parser keys windows by `unit`/`number`, not
by `type`, and accepts the weekly window both as `6/1` (BigModel) and `6/7` (Z.ai
and newer credit plans), so either `TOKENS_LIMIT` or `CREDIT_LIMIT` rows read the
same way. `data.level` is optional — Z.ai responses seen in public implementations
omit it — and a missing level reads as `null`.

The peak/off-peak rule is shared (`src/providers/glm/period.ts`): Z.ai's official
coding-plan overview (`docs.z.ai/devpack/overview`, read 2026-12-20) states the
same window — Monday–Friday 14:00–18:00 Singapore Standard Time (UTC+8) — and the
same 50 % off-peak credit rate.

**What was measured.** Nothing on the wire for Z.ai. No Z.ai key was available in
this repository, so this part of the contract rests on the vendor's own plugin and
public documentation, cross-checked against peer implementations (read 2026-12-20):

- The vendor plugin `zai-org/zai-coding-plugins`
  (`plugins/glm-plan-usage/skills/usage-query-skill/scripts/query-usage.mjs`) picks
  the platform from `ANTHROPIC_BASE_URL` (`https://api.z.ai/api/anthropic` versus
  `https://open.bigmodel.cn/api/anthropic` / `dev.bigmodel.cn`) and calls
  `<origin>/api/monitor/usage/quota/limit` with `Authorization: <token>` — the raw
  `ANTHROPIC_AUTH_TOKEN`, without a `Bearer` prefix. It reads `model-usage` and
  `tool-usage` with the same header; this extension calls only `quota/limit`.
- The endpoint is internal: it is not in Z.ai's public API reference and is used by
  the subscription UI and official tooling (OpenUsage's provider notes and
  ai-usage-bar's z.ai spike both say so). It can change without notice.
- Separate keys per platform are the norm: OpenUsage, ai-usage-bar and
  opencode-glm-quota read `ZAI_API_KEY` for `api.z.ai` (some falling back to
  `GLM_API_KEY`), opencode-glm-quota reads `ZHIPU_API_KEY` for BigModel, and
  sagez.glm-plan-usage asks for a `baseUrl` plus one key for the chosen platform.
  That matches this extension's two credential slots.
- Peer auth headers disagree: the vendor plugin, sagez.glm-plan-usage and
  opencode-glm-quota send the bare key; j4rviscmd.vscode-zai-usage, OpenUsage and
  `demartis.vscode-zai-usage-plus` send `Bearer <key>`. The bare form is the one
  the vendor plugin sends and the one this extension sends; `api.z.ai` is evidently
  tolerant of both, as `open.bigmodel.cn` is.
- Peers describe two weekly markers and two limit types: OpenUsage and ai-usage-bar
  report `unit: 6, number: 7` alongside `unit: 6, number: 1`, and newer credit
  plans return `CREDIT_LIMIT` rows with the same `unit`/`number` pairs as
  `TOKENS_LIMIT`. The parser accepts both.

The first capture with a real Z.ai key should confirm the envelope against
`scripts/capture-fixture.mjs --provider glm-global` — in particular whether an auth
failure arrives as HTTP 401/403 (handled by the transport check) or as
`success: false` inside HTTP 200 with a code other than 1000/1001 (which would
currently surface as malformed).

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

### Data completeness against the peers (2026-12-14)

What the peers show that this extension does not, and what adopting it needs:

| Data | Who shows it | Route | Adoption status |
| --- | --- | --- | --- |
| Per-model usage (credits/tokens per model over a range) | Safphere, sagez | `/api/monitor/usage/model-usage` | not adopted — answered `code: 500` to our standard key, so the shape is unverified; needs a capture with a **plan** key before any parser is written |
| Per-tool usage (MCP/tool calls per tool) | Safphere, sagez | `/api/monitor/usage/tool-usage` | same as model-usage |
| Daily consumption totals (credits/tokens/MCP calls per day) | sagez | `/api/monitor/credit-usage/activity` | reachable even with a standard key (200), but a capture is still the gate; it is consumption history, which the extension deliberately does not yet render for any provider |
| Reset history (`lastFiveHourResetTime` / `lastWeekResetTime`) | RichardBeech | `/api/biz/customer-package-reset/list` | not adopted — the plan response already carries each window's next reset instant, so the history adds little |

What this extension shows that none of the four peers do: the two credit
pools **and** the MCP allowance in one normalized window model, per-provider
status bar segments with per-provider tooltips, the Activity Bar overview, the
dashboard, bilingual UI with a stale/failed state language (a failed fetch is
a state, not a zero), the foreign-credential refusal at the input box, and the
same snapshots exposed over MCP. The peers are single-provider surfaces that
print one plan's numbers; none of them carries the state model.

The design spec gates a new capability behind a captured fixture and a
verified contract update (§4.5). The account that held the probe key had no
Coding Plan at probe time, so the plan-key-only routes above could not be
captured; the moment an account with a plan is available,
`scripts/capture-fixture.mjs` can record `model-usage` / `tool-usage` /
`credit-usage` shapes and the capabilities can be scheduled.

## capability status

| Capability | Status | Reason |
| --- | --- | --- |
| `glm.plan` (`glm`) | cross-checked | the envelope and the codes are measured; the success payload is not |
| `glm.plan` (`glm-global`) | cross-checked | vendor plugin and docs agree on endpoint, bare key and weekly markers; not probed with a real Z.ai key |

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
# or, for the Z.ai platform:
export ZAI_API_KEY=…
node scripts/capture-fixture.mjs --provider glm-global --capability glm.plan --case standard
npm run guard:fixtures
```

Until an account with a Coding Plan is available, the capture returns the
`code: 500` body and the script refuses to write it.
