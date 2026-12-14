# QuotaDeck CN — GLM (Zhipu BigModel) Coding Plan quota

> **Status.** Design approved 2026-12-11; revised the same day after a four-part audit of the
> existing providers' presentation style, which found sixteen places where the first draft would
> have rendered GLM differently from MiniMax, DeepSeek and Qwen. Every one of them is folded in
> below and listed in §6. The response contract was probed live against
> `https://open.bigmodel.cn` with a real GLM API key; the measured findings are recorded in
> [`docs/contracts/glm.md`](../../contracts/glm.md) and take precedence over this document.
>
> **Boundary.** The account used for the probe has no GLM Coding Plan, so the *success* path
> (`data.limits[]`) was never observed on the wire. Its shape comes from the vendor's own ZCode
> integration document and from two independent third-party implementations that agree with each
> other. Everything the probe did measure — the response envelope, the authentication codes, the
> absence of any key-accessible balance endpoint — is measured, and the sections below say which
> is which.

## 1. Context

QuotaDeck CN monitors four accounts today: MiniMax (China and Global), DeepSeek and Qwen. The
extension reads account data only; it never proxies a model request and never holds a browser
session.

GLM (智谱 / Zhipu BigModel) sells a **Coding Plan** with a 5-hour credit pool, a weekly credit pool
and a separate monthly allowance for MCP tool calls. The plan's remaining quota is readable with a
plain API key over HTTP, with no OAuth flow and no console session — the same credential model the
extension already uses for DeepSeek.

### 1.1 What the live probe established

Probed on 2026-12-11 with a real GLM API key against `https://open.bigmodel.cn`:

| Request | HTTP | Body |
| --- | --- | --- |
| `GET /api/monitor/usage/quota/limit`, bare key | 200 | `{"code":500,"msg":"当前用户不存在coding plan","success":false}` |
| the same with `Bearer <key>` | 200 | identical |
| the same with a garbage key | 200 | `{"code":1000,"msg":"身份验证失败。","success":false}` |
| the same with no `Authorization` header | 200 | `{"code":1001,"msg":"Header中未收到Authorization参数…"}` |
| `GET /api/paas/v4/models`, `Bearer <key>` | 200 | 13 model descriptors — the key itself is valid |

Four consequences:

1. **The key is valid; the account simply has no plan.** The refusal is a business-level answer, not
   an authentication failure, so the same key would read the quota of an account that has one.
2. **Errors arrive inside an HTTP 200.** The envelope carries `code`, `msg` and `success`; the
   transport status says nothing about the outcome. This is the MiniMax `base_resp.status_code`
   trap again, in a different shape.
3. **`code:1000` and `code:1001` mean authentication.** A garbage key produces `1000`; a missing
   header produces `1001`. A valid key on a planless account produces neither.
4. **`code:500` is overloaded.** It covers "no Coding Plan", `?type=99` ("System error") and a
   wrong method ("Parameter validation failed"). No `code` separates them.

### 1.2 What the probe ruled out

GLM exposes **no key-accessible balance endpoint** for pay-as-you-go accounts. Every candidate
returned 404 or `{"code":404,"msg":"接口不存在: …"}`:

| Path | Result |
| --- | --- |
| `/api/paas/v4/users/me/balance` | 404 (on both `open.bigmodel.cn` and `api.z.ai`) |
| `/api/paas/v4/user/balance` | 404 |
| `/api/paas/v4/account/balance` | 404 |
| `/api/paas/v4/billing/balance` | 404 |
| `/api/paas/v4/finance/balance` | 404 |
| `/api/paas/v4/user/amount` | 404 |
| `/api/paas/v4/users/balance` | 404 |
| `/api/paas/v4/users/me` | 404 |
| `/api/paas/v4/amount` | 404 |
| `/api/billing` | 404 |
| `/api/monitor/usage/quota/balance` | 404 |
| `/api/monitor/account/balance` | 404 |
| `/api/monitor/usage/balance` | 404 |
| `/api/v1/balance`, `/api/balance` | 404 |

The console's own `bigmodel.cn/api/biz/*` namespace does answer, but only for a browser session —
its routes answer `{"code":404,"msg":"接口不存在: /user/balance"}` to an API key. Reaching it would
require a Cookie, which the product's invariants forbid.

So GLM contributes a **quota** capability and no balance capability. The extension shows no
balance row at all for GLM — not a zero, not a dash, not a currency-less placeholder — and the
provider card carries the same console-only note the other three carry, naming where the
pay-as-you-go balance is readable instead. MiniMax's credits row
(`dashboard.minimax.creditsConsoleOnly`) is the precedent for that wording: a value the platform
does not expose is named as console-only, never as zero.

## 2. Scope

**In scope.** One new provider, `glm`, with one capability, `glm.plan`, carrying the Coding Plan's
remaining quota: the 5-hour credit pool, the weekly credit pool and the monthly MCP/tool
allowance.

**Also in scope.** The **quota-window template** of §6.0: the window rendering that MiniMax and
GLM share is extracted into one module, MiniMax is migrated onto it, and a machine-checked
provider contract (§6.7) plus a written checklist make the next provider a template application
rather than a hunt through four surfaces.

**Out of scope.**

- *A pay-as-you-go balance.* No endpoint reaches it (§1.2).
- *A second region.* MiniMax has `minimax-cn` and `minimax-global` because it has two genuinely
  separate account systems with separate keys. GLM does not: the vendor's ZCode document states
  that one key queries both `open.bigmodel.cn` and `api.z.ai`, and the probe confirmed the China
  key is accepted by the international host as well. A second provider id would make the user
  paste the same key twice to read the same quota.
- *Per-model usage, credit-usage activity and token trends.* Those live behind
  `/api/monitor/credit-usage/*` and need a plan this account does not have; they are the
  usage-detail charts, not the quota limit, and §4.5 of the product design
  (`docs/superpowers/specs/2026-11-16-quota-deck-cn-design.md`) gates them.

## 3. Credential

A GLM API key is `<id>.<secret>`: 32 lowercase hex characters, a dot, then 16+ alphanumeric
characters. The vendor's JWT example splits the key on the dot, and the official HTTP documentation
uses the same `<id>.<secret>` form.

The key is an ordinary API key, **not** a plan-scoped credential like MiniMax's `sk-cp-` key: the
probe authenticated a pay-as-you-go key against the quota endpoint successfully. It read "no
plan" because *the account* has no plan, not because the key was the wrong kind.

Therefore:

- The credential kind is the existing **`api-key`**; no new `CREDENTIAL_KINDS` entry is added.
- The secret lands in `quotaDeck.glm.apiKey`. `secretKey()` in `src/core/secrets.ts` uses the
  provider id verbatim for every provider except MiniMax, so that file needs no change.
- The environment variable for the MCP server is `GLM_API_KEY`, declared in
  `src/providers/endpoints.json` under `credentials.glm.apiKeyEnv`.

### 3.1 Foreign-key refusal

`src/providers/credentialShape.ts` gains a GLM shape:

```regex
/^[0-9a-f]{32}\.[A-Za-z0-9]{16,}$/i
```

It cannot collide with the three existing shapes: MiniMax's keys start `sk-cp-`/`sk-api-`, Qwen's
start `sk-sp-`, and DeepSeek's is `sk-` followed by 32 hex characters with no dot. A GLM key pasted
into another provider's prompt is therefore refused by name, and a MiniMax/DeepSeek/Qwen key pasted
into GLM's prompt is refused too.

`FOREIGN_CREDENTIAL_PROMPT` and `FOREIGN_CREDENTIAL_ERROR` gain a `glm` entry, which requires the
matching message keys in all three bundles.

**GLM refuses a stored foreign credential before it sends anything.** The other three providers
name the foreign key when the request fails, which means the key has already travelled to the wrong
vendor's server. GLM checks the stored key against the shape table first and answers
`error.foreignKey.*` without a request — a MiniMax key stored under GLM is never forwarded to
bigmodel.cn. The prompt already refuses such a key, so this path only fires for a credential stored
by an older build or synced in; it is a stricter reading of the same invariant, not a different
behaviour the user sees in the normal flow.

## 4. Response contract

### 4.1 The envelope

```jsonc
{
  "code": 200,          // 200 | 1000 (auth failed) | 1001 (no Authorization) | 500 (other)
  "msg": "操作成功",
  "success": true,
  "data": { "level": "lite", "limits": [ /* … */ ] }
}
```

`data.level` is the plan tier: `lite`, `pro` or `max`.

### 4.2 Identifying the windows

`data.limits[]` entries carry `type`, `unit`, `number`, `usage`, `currentValue`, `remaining`,
`percentage` and `nextResetTime`.

**`type` is not a usable discriminator.** The vendor's own document and the third-party
implementations disagree about it: `TOKENS_LIMIT` and `CREDIT_LIMIT` describe the same credit pool
under different plan generations, and one account's tool allowance comes back as `CREDIT_LIMIT`
where another's comes back as `TIME_LIMIT`. The `unit`/`number` pair, by contrast, is stable across
every source and every plan shape.

| `unit` | `number` | Window | Meaning |
| --- | --- | --- | --- |
| 3 | 5 | `fiveHour` | 5-hour credit pool |
| 6 | 1 | `weekly` | weekly credit pool |
| 5 | 1 | `toolMonthly` | monthly MCP / tool-call allowance |

The 5-hour pool is a *rolling* window — it resets five hours after the request that consumed it —
so it carries a meaningful countdown. The weekly pool runs on a fixed seven-day cycle from the
purchase date, so a countdown would only widen the segment, exactly like MiniMax's weekly window.

### 4.3 The percentage is inverted

**`percentage` is the share already used, not the share left.** This is the single most dangerous
difference from MiniMax, whose `current_interval_remaining_percent` is the share left. Copying the
MiniMax parser unchanged would render a 20%-used pool as "20% remaining" — the exact inverse, and
it would look entirely plausible.

```text
remainingPercent = 100 - percentage
```

The vendor's own client performs the same inversion, so the number the extension shows matches the
number the GLM console shows.

When `percentage` is absent, the share is computed from the counts:
`remaining / usage * 100`. The parser records which of the two it used in
`remainingPercentSource` (`'field' | 'computed' | null`), mirroring MiniMax's window shape, so a
snapshot can be inspected rather than trusted blindly.

**The share is clamped to 0..100.** A server that reported `percentage: 140` would otherwise
produce `remainingPercent: -40`, and the tooltip's value cell prints the number it is given
without clamping — MiniMax clamps in its parser and Qwen clamps where it reads. GLM clamps in its
parser, the same place, so every surface receives a share the bar can draw.

### 4.4 Missing numbers stay missing

A missing `remaining`, `usage` or `percentage` is **unknown**, never zero. `requireNumber` throws
for a number the provider must have supplied and `numberOrNull` returns `null` for one it may
legitimately omit — the rule the whole codebase already follows, and the reason a GLM plan cannot
show `¥0.00` or `0%` for something the server did not say.

`usage === 0` is not a zero-quota window: it is a plan shape that reports only percentages, so
such an entry is read through `percentage` alone. With neither a percentage nor a usable
denominator, the percentage stays `null` — the entry is shown as unknown, not as `0 %`.

A `unit`/`number` combination the extension does not know is **skipped, not rejected**. The server
adding a window type must not make the whole provider fail. A `limits` array that is missing or is
not an array *is* contract drift and becomes a `malformed` failure.

The one case that is drift rather than a new window: a **non-empty `limits` array in which no entry
was recognized**. That means the extension's window table does not match the server's plan shape,
so it would paint an empty quota card — a silent wrong answer. It becomes a `malformed` failure
with the reason "no known quota window in the response", which is what a user can act on.

### 4.5 No cross-window blocking

MiniMax marks the 5-hour window as blocked when the weekly pool is empty, because MiniMax's text
and voice models need both windows to have quota. GLM's two credit pools are independent
allowances and the vendor documents no such coupling, so **the rule is not carried over**. Applying
it would hide a usable number behind a claim the contract does not support.

### 4.6 Error mapping

| Condition | Capability state | Surface wording |
| --- | --- | --- |
| `code:200` | `ok` | the parsed plan |
| `code:1000`, `code:1001` | `failed` / `auth` | 认证失败 (authentication failed) |
| `code:500` | `unsupported` | 不支持 (not supported) |
| HTTP failure | `failed` / normalized | the existing error wording |
| unparsable body | `failed` / `malformed` | 响应异常 (malformed) |

`code:500` becoming `unsupported` rather than `failed` is a deliberate reading: "this account cannot
use this capability" is the honest description of an account without a Coding Plan, and it is not
the same claim as "the request failed". The generic `state.unsupported` wording is used because the
extension cannot tell "no plan" from "System error" without reading `msg`, and reading the server's
Chinese message would mean writing Chinese into a production source — which `npm run check:i18n`
forbids. The precise cause is recorded in the contract document instead.

The `unsupported` state is not reconciled against the cache the way a `failed` state is
(`src/core/coordinator.ts` carries `failed` states forward as `stale`), so an account without a
plan stays "not supported" instead of being masked by a stale reading. When the account does get a
plan, the next refresh reads it normally.

## 5. Provider module

`src/providers/glm/`, following the same two-file shape as the MiniMax adapter: `shape.ts` owns the
raw payload and `provider.ts` assembles the capability.

### 5.1 `shape.ts`

```ts
export interface GlmWindow {
  readonly window: 'fiveHour' | 'weekly' | 'toolMonthly';
  readonly remainingPercent: number | null;
  readonly remainingPercentSource: 'computed' | 'field' | null;
  readonly resetAt: number | null;
  readonly total: number | null;      // usage
  readonly used: number | null;       // currentValue
  readonly remaining: number | null;
}

export interface GlmPlan {
  readonly level: string | null;       // 'lite' | 'pro' | 'max'
  readonly windows: GlmWindow[];
}
```

`readGlmPlan(response)` parses the envelope and returns the plan, or throws a `ShapeError` for
contract drift.

`nextResetTime` is Unix **milliseconds** in the vendor's document, and it is normalized the way
MiniMax's `asTimestamp()` does it — a value below 10 000 000 000 is read as seconds and scaled —
so a server that switches units produces a wrong countdown only in the year 1970 rather than a
plausible-looking date. `resetAt` is therefore always milliseconds, matching every other window in
the extension.

The `level` is a plain string from the server, not a closed enum: the server may add a tier, and
the extension renders whatever string arrives rather than dropping the row.

**The percentage is read with `readBoundedNumber(value, 0, 100)`, not `remainingPercentFromRatio`.**
The shared helper takes a *used ratio* in 0..1 and returns the share that is left; GLM's
`percentage` is the used share in 0..100. Handing it to `remainingPercentFromRatio` directly reads
as `undefined` — the value is silently lost, not rejected — so the parser bounds the raw field
instead and inverts it itself. A percentage outside 0..100 is contract drift and reads as absent,
which is what §4.4 asks for.

The parser writes the inverted share into `remainingPercent`, so the surfaces read it directly
instead of inverting a second time.

`GlmWindow` is the *parsed* shape and stays in the provider module; the shared `QuotaWindowView`
of §6.1 is what the surfaces consume, and `glmQuotaWindows(snapshot, t)` converts between them.
The conversion is where the two labels come from — `label` from `tooltip.window.*` and
`shortLabel` from `statusBar.window.*` — and where `unlimited: false` and the `rolling` flag are
set.

### 5.2 `provider.ts`

`GlmProvider` implements `QuotaProvider`:

- `id` is `'glm'`, `displayName` is `'GLM'`.
- `getCapabilities()` returns the single `glm.plan` capability.
- `connect(secrets)` reads the `api-key` secret; without one the provider is `not-configured`.
- `fetchSnapshot(signal, range, timeZone)` performs one `GET` against
  `https://open.bigmodel.cn/api/monitor/usage/quota/limit` with the key in the `Authorization`
  header, and maps the envelope per §4.6 onto a single `glm.plan` capability. The range is
  ignored, as it is for DeepSeek and Qwen: a Coding Plan quota has no day/week/month dimension.

The `Authorization` header carries the **bare key**, as the vendor's ZCode client sends it. The
probe showed the bare key and the `Bearer` form are accepted alike on this host, but the bare form
is what the vendor documents, so it is what the extension sends.

`src/providers/endpoints.json` gains the origin and the endpoint:

```json
{
  "origins": { "glm": "https://open.bigmodel.cn" },
  "endpoints": { "glm.plan": "/api/monitor/usage/quota/limit" },
  "credentials": { "glm": { "apiKeyEnv": "GLM_API_KEY" } }
}
```

`src/providers/registry.ts` instantiates it.

## 6. Presentation

The four painted surfaces all read the same coordinator snapshot, and a new provider has to be
wired into each of them plus the fallback path.

### 6.0 The quota-window template

Adding GLM showed where the cost is. The repository already has half a template: every
`Record<ProviderId, …>` map — `SEGMENT_LABEL`, `REGION`, `TIP_CAPABILITIES`, `CAPABILITY_TITLE`,
`PROVIDER_DISPLAY_NAMES`, `ACCENT`, `FOREIGN_CREDENTIAL_PROMPT`, `FOREIGN_CREDENTIAL_ERROR`,
`DEFAULT_ORDER`, `ENV_KEYS` — is keyed by provider id, so the type system refuses a new provider
that is missing from any of them. The shared helpers are generic too: `pickTightestWindow`,
`quotaStateText`, `quotaTone`, `formatCompactDuration`.

What is **not** a template is the behaviour: each surface dispatches on the provider id, and a
dispatch that forgets a branch does not fail to compile — it silently renders another provider.
`buildOverviewItems()` ends in an `else` that means "Qwen", so a new id would be drawn as Qwen.

A full descriptor covering every provider is not achievable and not worth attempting: DeepSeek
reports a balance, Qwen reports a balance plus an OAuth subscription, MiniMax reports windows plus
models plus a subscription plus a weekly allowance multiplier. One descriptor that fits all three
is the current code written as data.

What **is** achievable, and what GLM needs, is the shape the majority of providers share: a
provider that reports **quota windows** — MiniMax's two credit pools, GLM's three Coding Plan
pools, and every future "how much is left in this window" provider. Those render identically on
all four surfaces, so that rendering is extracted once into `src/presentation/quotaWindow.ts`, and
a new quota-window provider becomes a parser, a provider class and a ten-line adapter.

**Who adopts it in this release.** MiniMax (its two credit windows) and GLM (its three windows).
DeepSeek has no windows. Qwen keeps its own branch: its status bar segment is composite — a
balance *and* a plan percentage — and migrating it would rewrite the segment from `套餐 87%` to
`每月 87%`, a visible change this release does not make. Qwen's tooltip, tree and dashboard rows
are left alone for the same reason.

**What moves into `src/presentation/quotaWindow.ts`.**

| Moved | From |
| --- | --- |
| `QuotaWindowView` (the type) | new |
| `tightestQuotaWindow()` | replaces `pickTightestWindow` for window providers |
| `quotaWindowParts()` | `miniMaxWindowParts()` in `statusBar.ts` |
| `quotaWindowRow()`, and with it `bar()`, `quotaValue()`, `resetCell()`, `quotaStateSuffix()` | `tooltip.ts` |
| `quotaWindowMeter()`, and with it `resetLabel()` | `dashboard/viewModel.ts` |

**What stays where.** The tree's `OverviewItem` construction stays in `overview/model.ts`, because
its `state` is an `OverviewState` and not a `QuotaTone`; the tree maps the shared window onto its
own item type in a dozen lines. The four per-provider dispatches stay, because they are the
provider-specific part. `QuotaMeter` moves into the shared module and is re-exported from
`dashboard/viewModel.ts`, so nothing else has to change.

**Two labels, not one.** The status bar prints `5h` and `周` (`statusBar.window.*`, compact, so
the segment stays narrow); the tooltip, the tree and the dashboard print `5 小时` and `每周`
(`tooltip.window.*`, spelled out). One label would break one of them, so the view carries both:
`label` and `shortLabel`.

**`rolling`.** A window that resets a fixed time after the request that consumed it *rolls*; a
window on a fixed calendar boundary does not. The status bar shows a countdown only for a rolling
window, because the weekly pool's countdown would only widen the segment. The tooltip, the tree
and the dashboard show the refill instant for every window, rolling or not.

### 6.1 The shared window view (`src/presentation/quotaWindow.ts`)

```ts
/**
 * An allowance counted in calls rather than in a share of a quota.
 *
 * GLM's monthly MCP allowance is "12 of 500 calls left", not a percentage of
 * anything. It is printed as a count and never drawn as a track, so it
 * carries the ready-made text — the surfaces would otherwise have to format
 * the unit differently per locale, and a unit is a word.
 */
export interface QuotaWindowQuantity {
  /** How much is left. */
  readonly remaining: number;
  /** How much there was in total. */
  readonly total: number;
  /** The value as it should be printed, e.g. `120/500 次`. */
  readonly label: string;
}

export interface QuotaWindowView {
  /** Stable identity of the window within its provider. */
  readonly key: string;
  /** The spelled-out label the tooltip, the tree and the dashboard print. */
  readonly label: string;
  /** The compact label the status bar prints. */
  readonly shortLabel: string;
  /** The share that is left, 0..100, or null when the provider did not say. */
  readonly remainingPercent: number | null;
  /** The allowance, when this window is counted rather than shared. */
  readonly quantity: QuotaWindowQuantity | null;
  /** A window with no limit has no percentage and no track. */
  readonly unlimited: boolean;
  /** Another window's empty quota holds this one back. */
  readonly blocked: boolean;
  /** When the window refills, in epoch milliseconds. */
  readonly resetAt: number | null;
  /** Whether a countdown to the refill means anything. */
  readonly rolling: boolean;
}
```

**A window is either a share or a count, never both.** `remainingPercent` and `quantity` are
mutually exclusive: a share window carries a percentage and no quantity, a count window carries a
quantity and no percentage, and a window the provider said nothing about carries neither. A count
window has no share, so it is omitted from the status bar and excluded from
`pickTightestWindow` by construction.

**The shared builders are defensive about the percentage.** Two rules, both learned from the audit:

- **A missing field is unknown, not zero.** The check is `Number.isFinite`, not `=== null`, because
  a snapshot cached by an older version may omit the field entirely. `Math.round(undefined)` is
  `NaN`, and `quotaTone(undefined)` is `positive` — an unknown share would render as "NaN %" on a
  green bar, which is the worst possible answer.
- **The printed share is clamped, not only the track.** `bar()` clamps its input, so a share of 150
  drew a full green bar; the number beside it printed "150 %". The share is clamped once, after
  the null check, so the number and the bar always agree. `clampPercent(null)` returns `0`, so the
  clamp must never run on the unknown branch.

`glmQuotaWindows(snapshot, t)` builds the GLM windows and `miniMaxQuotaWindows(snapshot, t)`
builds MiniMax's. Each lives in its own provider module, so the shared module stays free of
vendor types. GLM's windows carry `unlimited: false` — the Coding Plan has no unlimited concept —
which is what lets them go straight into `pickTightestWindow`, the shared helper that already
ignores unlimited windows and windows with an unknown percentage.

Two rules the shared helpers must not break, both learned from the audit:

- **`null` is never clamped.** `clampPercent(null)` returns `0`, so a helper that clamps what it
  is given would render "unknown" as "exhausted". The helpers check for `null` first and the
  clamp happens on a number that exists.
- **The tightest-window comparison is over a chosen set.** `pickTightestWindow` treats every
  window it is given alike, so the caller filters first: GLM's MCP allowance is not a share of a
  credit pool and must not compete with the two credit windows for the tone.

**`null` never becomes zero.** `clampPercent(null)` returns `0`, so a shared helper that clamps
what it is given would render "unknown" as "exhausted". The shared helpers take the percentage
they are given and check it for `null` first; the clamp happens on a number that exists.

### 6.2 Status bar (`src/presentation/statusBar.ts`)

- `SEGMENT_LABEL` gains `glm: 'statusBar.segment.glm'` → `GL`.
- `segmentTone()` gains a GLM branch that tones on the **tightest of the two credit windows**. The
  MCP allowance is excluded: it counts tool calls, not credits, so a percentage of it does not
  belong in the same comparison.
- `renderStatusBarSegments()` gains a GLM branch that renders the shared
  `quotaWindowParts()` — `5h X% · 周 Y%`, with the countdown on the 5-hour window only.

The branch has three outcomes, in the order they are checked:

| State | Segment |
| --- | --- |
| the plan is readable | `GL $(check) 5h 42% · 周 88%` |
| the plan is out of date | the same, plus the `过期` marker — via `staleMarker([snapshot.capabilities['glm.plan']], t)`, as every other provider does |
| the capability is `unsupported` (no plan) | `GL $(circle-slash) 不支持` — via `unavailableState()`, the same wording every other unsupported capability uses |
| the capability is `failed` | `GL $(error) 认证失败` — via `shortErrorLabel()`, so the segment carries a marker and the full reason stays in the tooltip and the tree |

The icon is `STATUS_ICON[quotaTone(tightest)]`, the same window the segment's colour comes from —
an icon and a colour that disagree would say two different things about the same number.

**The `5h` label stays, next to the countdown.** They look redundant and are not: the label is
the window's *rule* — this pool runs five hours at a time — and the clock is its *state* — two
hours and fifty-four minutes to refill. A rolling window's countdown never says how long the
window is, so dropping the label would leave the segment stating the state and losing the rule.
It would also leave the two percentages separated by `·` identified only by which one carries an
icon, and the "5 hours" is what tells the reader that this is the short pool rather than the
weekly one. The saving would be three characters; the cost is the rule. The status bar keeps the
label, the hover card and the tree keep the spelled-out `5 小时`, and the same shape applies to
GLM: `GL ✓ 5h 42% 🕐 1h20m · 周 88%`.

**An unknown percentage is not a zero.** A window the server did not report a percentage for is
**omitted** from the segment, exactly as MiniMax omits it; a genuinely exhausted window shows
`0%`, exactly as MiniMax shows `周 0%`. The `—` placeholder belongs to a missing *balance*, not to
a missing percentage, and printing `0%` for an unknown would claim the account has nothing left.

`SHORT_ERROR_LABEL` gains `'error.foreignKey.glm': 'statusBar.error.foreignKey'`, so a foreign
key stored as GLM's shows the same `密钥不匹配` marker as the other three providers rather than
falling back to the generic `state.failed`.

**The segment cap moves from 3 to 4.** MiniMax's two ids already share one status-bar slot, so
today four provider ids occupy exactly three slots. GLM adds a fourth family, and at the old cap
one of the four would be pushed off the bar and shown as a `+1` badge. The `config.statusBarMode`
descriptions in `package.nls*.json` — two of the three, `config.statusBarMode.description` and
`config.statusBarMode.all` — say "at most three segments" and are updated with it.

### 6.3 Hover card (`src/presentation/tooltip.ts`)

`REGION` gains `glm: ''` (no region split). `TIP_CAPABILITIES` and `CAPABILITY_TITLE` gain the GLM
entries. `providerRows()` gains a GLM branch that renders, in this order:

1. a **section header row** — `<tr><td colspan="4">capability.glm.plan</td></tr>` — because
   MiniMax emits one for its plan and Qwen emits `dashboard.qwen.tokenPlanSection` for its Token
   Plan; a card with two kinds of rows and no heading reads as one undifferentiated list,
2. the **plan** row (`dashboard.glm.planName`) — the label MiniMax and Qwen use for the
   same kind of row,
3. the 5-hour and weekly windows as the shared `quotaWindowRow()` — bar, percentage, state
   marker, and the **compact** countdown (`$(clock) 4m`), which is what `resetCell()` renders in
   every other provider's hover card,
4. the **monthly MCP allowance** row, with its call counts instead of a percentage, because it is
   a different quantity.

The two credit windows carry the shared `quotaStateSuffix(false, percent, t)` marker, so a window
at `0%` reads `已用尽` rather than showing a bare `0%`. The `blocked` argument is always `false`
(§4.5), so `受每周额度限制` never appears for GLM.

The MCP row is **not** a quota bar: the bar and the state marker are both percentage-shaped, and a
share of tool calls is neither. The row is the label, the counts as the value
(`quotaValue('120/500')`, with `tooltip.times` for the unit), and the reset cell — no track, no
percentage, no state marker.

The weekly window's countdown appears here even though the status bar omits it: the hover card is
wide, and every other provider shows the refill instant for every window.

**A provider whose only capability is unsupported still gets a card.** `hasUsableConfiguration()`
currently drops a provider whose capabilities are all `unconfigured` or `unsupported`, so a GLM
account without a Coding Plan would have no hover card at all while its status bar segment read
`GL ⊘ 不支持`. The card has to agree with the segment. The filter therefore admits a provider
that has an `unsupported` capability — which changes no existing provider, because none of them
ever reports `unsupported` — and the card's existing fallback row renders `state.unsupported`.

**The counts are not money.** A GLM window's `usage` / `remaining` are plan credits for the credit
pools and tool calls for the MCP allowance — never a currency amount. They are rendered without a
currency symbol, are never summed with another provider's balance, and never appear in a
currency-labelled row. That is the codebase's "currencies are never added together" rule, and it
is why the GLM rows carry no `formatMoney` call at all.

### 6.4 Activity Bar tree (`src/presentation/overview/model.ts`)

A new `glmItem()` builds the provider node with one child per window.
`buildOverviewItems()` dispatches to it **explicitly** — the current `else` branch falls through to
`qwenItem()`, so a new id must not be allowed to inherit Qwen's rendering.

The tree is **not** a countdown surface: every existing tree child carries the *absolute* refill
instant (`tooltip.resetAt` plus the zoned time) in its tooltip, and MiniMax's window children do
the same. The GLM children do the same. The design's earlier draft said the 5-hour child carries
"the countdown"; that was wrong, and it contradicts both the code and the repository's own
documentation.

Each window child follows MiniMax's shape exactly: the label, a description of
`剩余 X% · 已用 Y%` (`tooltip.remaining` / `tooltip.used`), the quota state label, and the
absolute refill instant in the tooltip. Three rules come from the audit:

- the node's own tone comes from the **tightest of the 5-hour and weekly credit pools**; the MCP
  allowance is excluded, exactly as it is in the status bar,
- `blocked` is always `false` — GLM's pools are independent (§4.5) — so the shared
  `quotaStateText(blocked, percent, t)` never reports `受每周额度限制`,
- a window whose percentage the server did not supply is **skipped**, never drawn as `0 %`.

The third window needs its own label: the tree's `windowLabel()` maps everything that is not
`weekly` to `5 小时`, so the MCP allowance would be labelled "5 小时". GLM uses its own label
function, and the monthly MCP row is labelled `dashboard.glm.mcpQuota`.

A **plan child** (`dashboard.glm.planName`) is added, because Qwen's tree shows the plan and
GLM's plan would otherwise be only in the dashboard.

### 6.5 Dashboard (`src/presentation/dashboard/viewModel.ts`)

`ACCENT` gains a GLM colour. No test pins the accent values, so the choice is free; it is
**light `#c026d3`, dark `#d946ef`** — a fuchsia that measures a CIE76 ΔE of 67 against DeepSeek
blue and 112 against Qwen orange in the light theme, and 69 / 113 in the dark theme, which is the
same separation the three existing families have from each other (94–114). A violet such as
`#8b5cf6` was measured and rejected: in the dark theme it sits only ΔE 28 from DeepSeek's blue.

`providerDetails()` gains a GLM branch for the plan tier. `providerAccountValue()` returns
`null` for GLM **explicitly**, the way it does for MiniMax — not by accident, because
`providerBalance()` happens to find no balance capability in a GLM snapshot.

`glmMeters()` produces one meter per window, with two rules:

- the **MCP allowance's meter has `percent: null`** and a `valueLabel` of its call counts
  (`12/50 次`). It is a count, not a share of a quota, so it must not be drawn as a quota bar.
  A count meter carries `percent: null`, which is what keeps it out of the `liveQuotas` hero
  computation — the filter already requires a non-null percentage. Without that, the "lowest
  remaining quota" hero would compete a share of tool calls against a share of credits.
- a meter with no share draws **no track at all**. The webview currently draws one whenever
  `unlimited !== true` and fills it with `meter.percent ?? 0`, so a window whose share is unknown
  drew an empty bar beside its "—" — which reads as "0 %", the one thing the whole null discipline
  exists to prevent. The meter carries an explicit `trackless` flag, the webview honours it, and
  `dashboard/protocol.ts`'s allowed-key list gains it.
- the two credit meters carry no `group`, as MiniMax's plan meters do, so they render in the
  provider's unheaded section like every other MiniMax meter.

The provider's `note` is **set**, like the other three. `dashboard.glm.balanceConsoleOnly` says
that the pay-as-you-go balance is readable in the Zhipu console only. A GLM card with no note
while the other three have one reads as an oversight, and the console-only wording is the
established way to say "this platform does not expose it to an API key" — the same rule the
MiniMax credits row follows.

`src/presentation/dashboard/protocol.ts` needs **no** change: the provider record's exact-key list
is unchanged and the validator accepts any id in `PROVIDER_IDS`, which now contains `glm`.

### 6.6 Fallback (`src/presentation/quickPickFallback.ts`)

The dashboard degrades to a Quick Pick when it cannot be opened, and that path reads the DeepSeek
balance and the MiniMax windows. A GLM-only account therefore shows `—` there today.

The GLM branch reads `glm.plan` — **not** `windows(snapshot)`, which is the MiniMax reader — and
reports the tightest of the 5-hour and weekly credit pools. The MCP allowance is excluded, for
the same reason as everywhere else. A window whose percentage is unknown reads `—`, not `0 %`;
the existing `Math.round(window.remainingPercent ?? 0)` would print `0%` and claim the account
has nothing left.

### 6.7 The provider contract guard

The type system catches a provider id missing from a `Record<ProviderId, …>` map. It cannot catch
a missing behavioural branch, and that is exactly how a new provider ends up drawn as another one.

`scripts/provider-contract.test.ts` closes that gap and runs in CI with the rest of the suite. It
asserts:

- every id in `PROVIDER_IDS` appears in every provider-keyed map — the segment labels, the
  tooltip's region / capability tables, the display names, the dashboard accents, the credential
  shape records, the default order, the MCP environment variables, and the manifest's
  `providerOrder` / `primaryProvider` enums,
- every id has an explicit branch in `buildOverviewItems()` — the `else` that currently means
  "Qwen" is removed, so an unhandled id is a type error rather than a silent rendering,
- every capability id a provider declares has a title key, and every capability title key exists
  in all three bundles,
- every `registerCommand` id is contributed in the manifest, which `scripts/commands.test.ts`
  already asserts.

`docs/contracts/provider-integration.md` records the same list in prose: the files to touch, the
message-key families, the tests to update, and the two rules that are easy to get wrong — the
inverted percentage and the cross-window blocking.

## 7. Configuration, commands and onboarding

| Surface | Change |
| --- | --- |
| `src/core/types.ts` | `PROVIDER_IDS` gains `'glm'` |
| `src/core/settings.ts` | `DEFAULT_ORDER` gains `'glm'` |
| `package.json` | `providerOrder` enum gains `glm`, `maxItems` 4 → 5, default gains `glm`; `primaryProvider` enum gains `glm` |
| `package.nls*.json` | `config.primaryProvider.glm`; the three `config.statusBarMode` descriptions mention four segments |
| `src/presentation/commands.ts` | a `configureGlm` handler |
| `package.json` | the `quotaDeck.configureGlm` command and its palette entry |
| `package.nls*.json` | `command.configureGlm.title` in all three bundles |
| `src/presentation/onboarding.ts` | GLM in `CHOICES` and `SUMMARY_PROVIDERS`; a GLM branch in the dispatch |
| `src/presentation/credentials.ts` | `configureGlm()` — the input box, the empty-value check, the foreign-key check, the write |

`scripts/commands.test.ts` requires every registered command to appear in the manifest with a
`%command.*.title%` placeholder present in both `package.nls.json` and `package.nls.zh-cn.json`, and
`npm run check:locales` requires the key in all three bundles.

### 7.1 The manifest's own copy of the provider list

`package.nls*.json` names the providers in the strings a shopper reads first, and those strings
are the marketplace's ranking surface:

- `extension.displayName` — `MiniMax DeepSeek Qwen Quota Monitor & Usage Tracker — QuotaDeck CN`
  becomes `MiniMax DeepSeek Qwen GLM Quota Monitor & Usage Tracker — QuotaDeck CN`. The rule is
  that the product names come first, the category phrases stay contiguous, and the brand name goes
  last where it costs nothing; adding a fourth product name at the front keeps all three.
- `extension.description` — names the providers in prose, in all three bundles.
- `walkthrough.description` and `walkthrough.step.connect.description` — name the providers in
  the getting-started flow, in all three bundles.
- `viewsWelcome.contents` and the `quotaDeck.step.connect` walkthrough content — hardcoded English
  prose in the manifest that names the providers. Neither is a `%placeholder%`, so
  `npm run check:locales` will not flag them; they are edited by hand.

### 7.2 The listing art

`scripts/make-banner.mjs` carries a hand-copied `PALETTE` with a provider entry for each of the
three, and `scripts/make-social-preview.mjs` carries the matching provider list. Both gain a GLM
entry with the new accent, and `npm run banner` and `node scripts/make-social-preview.mjs`
regenerate the images — the PNGs are generated and never hand-edited.

The screenshots are generated too, from the real renderers with demo data
(`scripts/screenshot-demo.ts`). The demo order gains GLM, so the status bar and the Activity Bar
tree show a GLM segment, and `npm run screenshots` re-renders all six PNGs.

### 7.3 Marketplace metadata

The keyword list is capped at 30 entries and is at 30 today, so a GLM keyword displaces one. The
rule from the product documentation is that a keyword is only added once a measurement shows the
phrase finds the extension; the pure-Chinese word 智谱 is indexed normally (as 千问 and 深度求索
are), while a mixed Chinese-Latin phrase is not. `token plan` is the one to displace, since GLM's
product is a Coding Plan and the phrase is already covered by the plan-related entries.

The `displayName` keeps the product names at the front and the category phrases contiguous, so
GLM goes **after "Qwen" and before "Quota Monitor"**:
`MiniMax DeepSeek Qwen GLM Quota Monitor & Usage Tracker — QuotaDeck CN`. Appending it at the end
instead would push the product names off the front and break the category phrases' contiguity.

`command.showHelp.message` names the providers in prose and gains GLM in all three bundles, as
does the walkthrough text.

### 7.4 Message keys

`MessageBundle = Record<MessageKey, string>` makes a missing bundle key a compile error, and
`npm run check:i18n` fails the build on any Han character left in a production source — so every
new string is registered in `src/localization/messages.ts` and written in all three bundles. The
complete list:

| Key | `en-us` | `zh-cn` | `zh-tw` |
| --- | --- | --- | --- |
| `statusBar.segment.glm` | `GL` | `GL` | `GL` |
| `capability.glm.plan` | `GLM Coding Plan quota` | `GLM Coding Plan 额度` | `GLM Coding Plan 額度` |
| `dashboard.glm.planName` | `Plan` | `套餐` | `套餐` |
| `dashboard.glm.mcpQuota` | `MCP tool allowance` | `MCP 工具额度` | `MCP 工具額度` |
| `dashboard.glm.balanceConsoleOnly` | `The pay-as-you-go balance is available in the Zhipu console only.` | `按量付费余额需在智谱开放平台查看。` | `按量付費餘額需在智譜開放平台查看。` |
| `credentials.glm.apiKey` | `GLM — API key` | `GLM — API 密钥` | `GLM — API 密鑰` |
| `credentials.glm.apiKeyPlaceholder` | `Paste the full API key (required, id.secret)` | `粘贴完整 API Key（必填，格式为 id.secret）` | `貼上完整 API Key（必填，格式為 id.secret）` |
| `credentials.glm.apiKeyPrompt` | `Create and copy it at bigmodel.cn → API 密钥. The Coding Plan quota needs an account with GLM Coding Plan enabled. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.` | `在 bigmodel.cn → API 密钥 创建并复制。Coding Plan 额度需要该账号已开通 GLM Coding Plan。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。` | `在 bigmodel.cn → API 密鑰 建立並複製。Coding Plan 額度需要該帳號已開通 GLM Coding Plan。已儲存值已預填，直接按 Enter 保留；Ctrl+A 後可重新輸入。` |
| `credentials.glm.apiKeyRequired` | `Enter an API key; it is used to query the GLM Coding Plan quota.` | `请填写 API Key；它用于查询 GLM Coding Plan 额度。` | `請填寫 API Key；它用於查詢 GLM Coding Plan 額度。` |
| `credentials.foreignKey.glm` | `This looks like a GLM API key (id.secret). Use "Configure GLM" to store it.` | `这看起来是 GLM 的 API 密钥（id.secret 格式）。请改用「配置 GLM」保存它。` | `這看起來是 GLM 的 API 密鑰（id.secret 格式）。請改用「配置 GLM」儲存它。` |
| `error.foreignKey.glm` | `The key belongs to GLM. Use "Configure GLM".` | `密钥属于 GLM，请改用「配置 GLM」` | `密鑰屬於 GLM，請改用「配置 GLM」` |
| `command.configureGlm.title` | `Configure GLM` | `配置 GLM` | `配置 GLM` |

The two existing window labels are reused: `tooltip.window.fiveHour` and `tooltip.window.weekly`,
as are `statusBar.window.fiveHour` and `statusBar.window.weekly` for the compact status bar
labels. `error.auth` and `state.unsupported` already exist in all three bundles, so the
authentication failure and the "no plan" answer need no new key.

There is no new "balance" row for GLM — the platform exposes no key-accessible balance (§1.2), so
the extension shows no balance at all rather than an empty or a zero one. The provider card says
where the balance *is* readable instead, in `dashboard.glm.balanceConsoleOnly`.

## 8. The MCP package

`mcp/src/credentials.ts` maps every provider id to its environment variables, so it gains a `glm`
entry pointing at `GLM_API_KEY`. The MCP server then reports GLM quota through the same
`get_quota` tool: `buildProviders()` picks the new provider up, and the dashboard model it renders
is the one §6.5 extends. The tool's own description in `mcp/src/server.ts` enumerates the
environment variables it reads, so it gains `GLM_API_KEY`, and `mcp/README.md` gains the
environment row and the credentials table row.

The published bundle's watched-source list covers `display.ts`, `labels.ts`, `quotaTone.ts` and
`dashboard/viewModel.ts`. The new shared module `src/presentation/quotaWindow.ts` enters the
bundle through `dashboard/viewModel.ts`, so **the list gains `quotaWindow.ts`** — a module that
enters the bundle without being on the list fails the publish, and that is the check working as
intended. `src/providers` is already covered by the bundle-wide pathspec in `publish-npm.yml`.

## 9. Documentation

- `docs/contracts/glm.md` records the measured contract — and it is a **prerequisite** for the
  parser, not a follow-up to it: the envelope, the three authentication
  codes, the absence of a balance endpoint, the behaviour of each host, and — stated plainly — that
  the success payload's shape is cross-checked from the vendor document and two third-party
  implementations rather than observed on this account.
- `docs/contracts/README.md` gains the GLM entry.
- `docs/contracts/provider-integration.md` is the checklist §6.7 refers to: every file to touch,
  the message-key families, the tests to update, and the two traps — the inverted percentage and
  the cross-window blocking rule that must not be copied.
- `README.md` (both language halves) gains the provider, its capability, the credential and the
  console-only note.
- `CLAUDE.md` gains the GLM section: the provider folder, the endpoint, the credential, the
  inverted-percentage trap and the error envelope.
- `CHANGELOG.md` gains the release entry.

## 10. Tests

New:

- `src/providers/glm/shape.test.ts` — window identification by `unit`/`number`; the percentage
  inversion; `remainingPercentSource`; a missing number staying `null`; `usage === 0` read through
  the percentage; an unknown `unit`/`number` skipped; a non-empty `limits` with no known window
  rejected as drift; a missing `limits` array rejected.
- `src/providers/glm/provider.test.ts` — the authentication codes; `code:500` becoming
  `unsupported`; the foreign-key refusal naming GLM; the bare `Authorization` header; no request
  without a configured key.
- `src/presentation/quotaWindow.test.ts` — the shared window helpers: the tightest window, the
  status bar parts, the tooltip row, the dashboard meter. This is the test that makes the
  extraction safe: it pins the output the three surfaces used to produce separately.
- `scripts/provider-contract.test.ts` — the §6.7 guard.

### 10.1 The success-path payload is transcribed, not captured

The repository's rule is that a provider payload is never invented: a hand-written payload only
encodes the guess it was written from, so it cannot catch a misread field. GLM's success path
cannot be captured today, because the probe account has no Coding Plan.

So the GLM tests build their payloads **inline in the test file**, transcribed from the vendor
document's worked example, and **no file is added under `src/test/fixtures/glm/`** until a real
capture exists. A committed fixture would read as proof of the contract when it is proof of
nothing. `loadFixture()` throws when the file is missing, so the GLM tests cannot call it yet.

`scripts/capture-fixture.mjs` gains a GLM branch so that, the day an account with a plan is
available, one command produces `src/test/fixtures/glm/plan/standard.json` — the same
capture → sanitize → annotate → review → `guard:fixtures` pipeline the other providers use. The
GLM tests then read the fixture through `loadFixture()` and the inline payloads go away.
`docs/contracts/glm.md` says which of the two is in force.

Two details of that branch:

- the script's `headersFor()` supports bearer auth only, and GLM sends the **bare** key, so it
  gains a second auth kind that sets `Authorization` without the prefix,
- GLM's business errors arrive inside an HTTP 200, so the script would happily write
  `{"code":500,…}` into a fixture. The GLM branch checks `code` before writing and refuses to
  save a body that is not a success.

The sanitizer already redacts a 32-hex-character `id` field, because it matches
`/[A-Fa-f0-9]{32,}/`. A hand-written fixture that kept one would fail `npm run guard:fixtures`,
so the inline payloads in the test file omit it.

### 10.2 The tests that enumerate the providers

Every test that asserts over the provider set needs the new id:

`src/core/types.test.ts`, `src/core/settings.test.ts`, `src/core/cache.test.ts`,
`src/core/coordinator.test.ts`, `src/core/secrets.test.ts`, `src/providers/registry.test.ts`,
`src/providers/credentialShape.test.ts`, `src/presentation/credentials.test.ts`,
`src/presentation/commands.test.ts`, `src/presentation/display.test.ts`,
`src/presentation/health.test.ts`, `src/presentation/onboarding.test.ts`,
`src/presentation/statusBar.test.ts`, `src/presentation/switcher.test.ts`,
`src/presentation/tooltip.test.ts`, `src/presentation/overview/model.test.ts`,
`src/presentation/overview/provider.test.ts`, `src/presentation/quickPickFallback.test.ts`,
`src/presentation/dashboard/viewModel.test.ts`, `src/presentation/dashboard/protocol.test.ts`,
`src/test/helpers/fixture.test.ts`, `scripts/endpoints.test.ts`, `scripts/commands.test.ts`,
`scripts/settings.test.ts`, `scripts/locales.test.ts`, and the MCP package's
`src/credentials.test.ts` and `src/quota.test.ts`.

`scripts/endpoints.test.ts` needs **two** changes, not one: its endpoint scan reads the provider
sources and matches `/(?:minimax|deepseek)\.[A-Za-z]+/`, so `glm.plan` would not be found; and
`src/providers/glm/provider.ts` is not in the list of files it reads. Both are extended.

The tests that mention a provider id only as an example — `src/providers/minimax/provider.test.ts`,
`src/providers/minimax/shape.test.ts`, `scripts/release-gate.test.ts` — need no change.

## 11. Release

Version 0.4.25. The change ships in the VSIX, so the version bump, the `CHANGELOG.md` section and
the tag move together. The MCP package keeps its own version line: `src/providers` changes, so
`publish-npm.yml` requires the MCP version to move as well before its next publish.

**One release, two commit groups.** The first group is the template extraction of §6.0 — a pure
refactor that changes no rendered output, so every one of the existing tests stays green — and
the second is GLM itself. The groups are separate commits so that a regression in either is
bisectable, but they ship as one version.

## 12. Open items

- **The success path is unobserved on this account.** Every statement in §4.2–§4.5 rests on the
  vendor's ZCode document and two third-party implementations that agree with each other. A plan
  account turns §10's capture script into a one-command capture, and the contract document then
  records what was measured rather than what was cross-checked.
- **The MCP allowance's unit.** `usage`/`currentValue`/`remaining` count tool calls, not credits,
  so it is presented with its counts and never mixed into a percentage comparison with the credit
  pools.
- **`code:500` remains ambiguous.** It is reported as 不支持, which is true for the common case
  and silent about the rare one. Reading `msg` would resolve it and would also tie the extension to
  a Chinese server string, so the extension does not.
