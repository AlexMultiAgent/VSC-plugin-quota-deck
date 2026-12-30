# QuotaDeck CN

Read-only VS Code extension (`alexmultiagent.quota-deck`) that shows MiniMax / DeepSeek / Qwen /
GLM / Kimi / Moonshot quota, balance, usage and reset windows in the status bar, a hover tooltip, an Activity Bar
overview tree, and an optional dashboard. It never proxies model requests and never provides chat
completion.

## Commands

Node ≥ 22.14 and a local Chrome install (only `npm run screenshots` needs Chrome). Run
`npm install` once at the repo root; the MCP package keeps its own lockfile.

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # oxlint src mcp/src scripts (.oxlintrc.json)
npm test                 # vitest run via scripts/run-vitest.mjs
npm run test:coverage    # vitest with v8 coverage → coverage/ (CI reports it on pull requests)
npm run test:watch       # vitest in watch mode via scripts/run-vitest.mjs
npm run build            # esbuild → dist/extension.js + dist/webview.js
npm run watch            # rebuild both bundles on change
npm run icon             # regenerate media/icon.png from scripts/make-icon.mjs
npm run banner           # regenerate media/banner.png from scripts/make-banner.mjs
npm run screenshots      # regenerate media/screenshots/*.png from the real renderers (needs local Chrome)
npm run check:locales    # package.nls*.json key parity + manifest %placeholder% resolution
npm run check:i18n       # production sources must not contain hardcoded Chinese UI text
npm run guard:fixtures   # committed fixtures: no secret-shaped or non-zero financial values
npm run guard:package    # shipped files: no secrets, no absolute local paths, activity-bar icon present
npm run package          # build → locale/i18n checks → guard:fixtures → release-gate → vsce package → guard:package

# MCP server (separate package, never part of the VSIX)
npm --prefix mcp install
npm --prefix mcp run build
npm --prefix mcp run typecheck
npm --prefix mcp test
npm --prefix mcp run start    # run the MCP server over stdio
(cd mcp && npm publish --registry=https://registry.npmjs.org)   # see Gotchas

node scripts/check-calendar.mjs  # DeepSeek pricing-calendar check (warns at 60 days left)
node scripts/marketplace-audit.mjs  # compare the live Marketplace listing with its search snapshot and rank keywords
node scripts/make-social-preview.mjs  # regenerate .github/assets/social-preview.png (upload by hand)

# CI and release workflows live in `.github/workflows/`: `ci.yml` (typecheck, tests, build,
# locale/i18n checks, fixture and package guards, plus a `coverage` job that posts the coverage
# report on pull requests), `mcp.yml` (the MCP package, including a
# `--once` CLI smoke test of the not-configured path), `codeql.yml`, `dependency-review.yml`
# (dependency review on pull requests), `scorecard.yml`, `calendar.yml` (the pricing-calendar
# warning), `publish.yml` (tag → Marketplace) and `publish-npm.yml` (`mcp-v*` tag → npm via OIDC).
```

`guard:package` reads `dist/extension.js` and `dist/webview.js` and runs `npx vsce ls`; run
`npm run build` first (`npm run package` does). `npm run package` writes
`quota-deck-<version>.vsix` to the repo root and does not publish.
`node scripts/release-gate.mjs --static` runs every gate check except the tag comparison (CI uses
it on `main`); the full gate runs inside `npm run package`. Test files and `src/test/**` do not
ship, so fixture/test-only changes need no version bump.

Pushing a `v*` tag runs `.github/workflows/publish.yml`: it re-runs typecheck, tests and
`npm run package`, publishes through Marketplace Trusted Publishing
(`npx @vscode/vsce@4.1.1 publish --oidc`, no PAT), attaches the VSIX to a GitHub Release, and
publishes to Open VSX with `npx --yes ovsx@1.5.0 publish`. The Marketplace policy must name this
repository and workflow. `ovsx` gets `OVSX_PAT` only via `env:` (never argv) and falls back to
Open VSX OIDC trusted publishing when the secret is absent and the runner supplies an ID token.
Its post-publish scanner can quarantine without failing, and a namespace without an OWNER stays
inactive — verify the Open VSX listing, not the exit code.

Manual publish: `npx vsce publish --packagePath quota-deck-<version>.vsix` with a Marketplace PAT
(`VSCE_PAT`). The public listing lags a successful publish while the gallery validates the VSIX
(measured 4–5 minutes; Open VSX about 2) — verify with
`npx --yes @vscode/vsce@4.1.1 show alexmultiagent.quota-deck` (or gallery `extensionquery`)
before announcing.

`gh` talks to `api.github.com`: `gh run list --workflow=publish.yml` and
`gh run watch <id> --exit-status` confirm the publish job. The git route to `github.com` changes
with the office network (HTTPS first, then SSH forms); see `CLAUDE.local.md`.

## Architecture

Two esbuild bundles, two targets:

| Entry | Output | Platform |
| --- | --- | --- |
| `src/extension.ts` | `dist/extension.js` | node / cjs, `vscode` marked external |
| `src/presentation/dashboard/webview/main.ts` | `dist/webview.js` | browser / iife |

The extension bundle targets `node22`; the manifest requires VS Code `^1.101.0` (Electron 35 /
Node 22.14) and the MCP package requires Node `>=22.14.0`. Raising the floor means updating
`engines.vscode`, `@types/vscode`, `@types/node` and both esbuild targets together.

The webview script is loaded via `webview.asWebviewUri()` — never a raw `file://` path — and
`localResourceRoots` must keep `dist` in scope, or the script silently fails to load.

```text
src/
  core/          provider-agnostic: types, coordinator, scheduler, http, cache, secrets, settings, time,
                 errors, capability (typed reader for capability data), providerOrder, languages
  providers/     one folder per vendor class (six folders, eleven providers — MiniMaxProvider is
                 instantiated for both minimax-cn and minimax-global, GlmProvider for both glm and
                 glm-global, QwenCloudProvider for qwen-global, KimiProvider for both kimi and
                 kimi-global, and MoonshotProvider for both moonshot and moonshot-global); each
                 owns its endpoints, credentials, request signing and parsers
                 endpoints.json is the single source for every endpoint and credential env var
                 endpoints.ts = typed view over that JSON; registry.ts = buildProviders()
                 shape.ts = vendor-neutral primitives; <vendor>/shape.ts = raw payload shapes
                 glm/ also has period.ts (the Coding Plan peak window, Mon–Fri 14:00–18:00 Beijing,
                 computed from the clock — the display counterpart of deepseek/pricing.ts)
                 deepseek/ also has usage.ts (raw) and aggregate.ts (higher level), but they are no
                 longer wired into the provider — DeepSeek fetches deepseek.balance only, and the
                 usage/accountSummary capabilities are retired and stripped from old caches. They
                 are kept for their own unit tests; minimax/, qwen/ and glm/ parse and assemble
                 inside shape.ts + provider.ts, and glm/ owns the Coding Plan quota; qwen/auth.ts
                 parses the management device flow and stored token, qwen/login.ts runs it;
                 qwen/blcli.ts wraps the official bailian-cli (`bl`) for qwen-global and
                 qwen/globalProvider.ts assembles its Token Plan capability
                 kimi/ and moonshot/ are the two Kimi-side families: kimi/ owns the coding-plan
                 usage (kimi.usage: 5-hour, weekly and the grayscale monthly windows; used_ratio
                 is a used share, inverted at parse time; a 403/429 carrying quota-exhausted
                 copy becomes error.quotaExhausted.*, a 404 becomes unsupported) and moonshot/
                 owns the open-platform balance (moonshot.balance: available / voucher / cash,
                 no currency field — the provider id labels CNY or USD at display time)
                 credentialShape.ts = the cross-vendor credential shapes, so a key pasted into the
                 wrong provider's prompt is refused at the input box and named in the failure message
  presentation/  statusBar, tooltip, quotaWindow, overview/ (Activity Bar tree), onboarding, welcome, commands,
                 credentials, qwenLogin, qwenCloudSetup, switcher, help, health, labels, display, quotaTone,
                 quickPickFallback, timeZonePicker, dashboard/
  localization/  messages.ts (key registry) + eleven bundles (en-us … az-az) + index.ts (resolver)
  test/          __mocks__/vscode.ts, fixtures/, helpers/
```

Layering rules: `core` knows nothing about any vendor. Within an adapter, `shape.ts` is the only
place that knows a raw payload shape, `provider.ts` assembles capabilities over the endpoints, and
`usage.ts` / `aggregate.ts` (DeepSeek only) build higher-level values. `presentation` consumes
normalized snapshots and never touches endpoints, secrets, or raw payloads.

The status bar, hover tooltip, Activity Bar tree (`presentation/overview/`) and dashboard all
render the *same* coordinator snapshot. `refreshAll()` is the main paint path, but the startup
block after `scheduler.start()` paints every surface from cache before the first refresh,
`switchProvider` repaints only the status bar and tooltip, and `openDashboard` repaints the
dashboard before refreshing. A new surface needs a paint line in `refreshAll()` **and** in the
startup cache block, or it stays empty and then lags.

When the dashboard cannot be opened at all, `openDashboard` degrades to a Quick Pick built by
`buildFallbackItems()` (`presentation/quickPickFallback.ts`): each provider is listed with its
balance, or with its tightest window, or with `—` when it has no value yet.

The configure flow has two named entries: `quotaDeck.configureProviders` runs
`runOnboarding(..., 'domestic')` (MiniMax CN, DeepSeek, Qwen, GLM, Kimi, Moonshot) and
`quotaDeck.configureProvidersInternational` runs `runOnboarding(..., 'international')`
(MiniMax Global, DeepSeek, QwenCloud, GLM (Z.ai), Kimi Global, Moonshot Global); DeepSeek appears
in both. Each Quick Pick item carries an `onboarding.describe.*` product-line description
(resolved through the translator) because Kimi (coding plan, `sk-kimi-`) and Moonshot (open
platform, `sk-ms-`) are two products of one vendor with separate keys. `runOnboarding(writer,
t, configured, scope)` filters the Quick Pick and pending summary by scope, and "Configure
another" keeps it; `'all'` is used only by the `openDashboard` no-credential gate. Both entries
appear in the command palette, dashboard action row (`dashboard.configureProviders*` →
`configure`/`configureInternational`), first-run notification (`welcome.*`) and empty tree
(`configureProviders*` in `overview/provider.ts`) — a third surface must wire all four.
`quotaDeck.configureGlm` asks BigModel vs Z.ai like `configureMiniMax` asks the region.

The `quotaDeck.checkConnection` output channel is on-demand: it refreshes first, then rewrites its
diagnostic report. It is not one of the continuously painted surfaces and needs no startup paint.

Each surface renders that snapshot through its own derived view model:
`presentation/overview/model.ts` (`buildOverviewItems`) and
`presentation/dashboard/viewModel.ts` (`buildDashboardModel`) turn the snapshot into display
records, and `dashboard/webview/render.ts` turns the dashboard model into DOM. A derived value
belongs in the view model, not in the surface. The dashboard model carries `lastUpdated` (the
newest provider fetch time, formatted in `quotaDeck.timeZone`) and the webview renders it in the
action row. The dashboard's refresh action calls `scheduler.refreshNow(true)` to bypass the 2 s
manual debounce: an explicit click must always produce a new state, or a visible loading state
that clears when that state arrives.

`quotaDeck.statusBar.providerOrder` decides **which** providers appear and in what order — the
four painted surfaces and the connection-check report filter by it, so removing a provider from
the list hides it everywhere. It is not an ordering-only preference.

A stored order that predates a provider would hide that provider silently, so the extension
reconciles the two: a registered provider the order does not mention is appended once, and the
order is written back to the level the user set it at. The appended list is persisted in
`globalState` (`quotaDeck.providerOrder.appended`) and doubles as the list of rejected providers —
a provider the user removes after it was appended is not offered again, so the second removal is
the last one. `reconcileProviderOrder()` in `src/core/providerOrder.ts` owns the rule; the state
is read in `src/extension.ts`. A provider that arrives in a later release therefore shows up even
for a user who never touched the setting, and one that the user had removed on purpose comes
back once — the user removes it again and it stays hidden.

`quotaDeck.statusBar.primaryProvider` re-orders one surface only: in `all` mode its segment is
moved to the front of the status bar, while the tooltip, the tree and the dashboard keep
`providerOrder`. It also picks which MiniMax region occupies the single MiniMax slot, but only
among the regions `providerOrder` still lists — a region removed from the order is never
reintroduced merely because it has a credential. In `focused` mode the status bar shows the
primary only when `providerOrder` still lists it, and the `Switch Provider` picker offers only
the providers in that order. `visibleProviderIds()` in `src/presentation/statusBar.ts` owns the
display rules.

The MiniMax status-bar segment prints the five-hour pool as the headline
(`MM ⚠ 12% ⌚ 3h0m · 周 81%`) and takes icon/colour from the tighter window. The five-hour pool has
**no** short label; the weekly window keeps `周` / `Week` to say which pool it is. A window view
without `shortLabel` is a bare share (`quotaWindowParts`); a positional order is fixed in the
parser — GLM's `data.limits[]` arrives in server order, so `readGlmPlan` sorts
`fiveHour, weekly, toolMonthly`. The tooltip and dashboard spell out `5 小时` / `每周`. Each
displayed window carries its reset countdown after the percentage with the tooltip clock glyph
(`$(clock) 4m`): the hover card keeps the compact form (`src/presentation/tooltip.ts`), the
dashboard spells it out (`下次重置 <instant> · 剩余 4小时26分钟`, `dashboard/viewModel.ts`), and
the Activity Bar tree shows the absolute reset instant only (`overview/model.ts`) — not a
countdown surface. Paint-time `now` drives it (tests pass a fixed clock), so precision follows
`refreshIntervalSeconds`. The **weekly** window is the exception (fixed calendar boundary, so no
segment countdown; other surfaces show the reset); the **Qwen** segment has no countdown at all.
Staleness: status bar uses `statusBar.stale` (`过期` / `Stale`), other surfaces use `state.stale`
(`数据已过期`). Expired sign-in gets `state.loginExpired` (`登录已过期`) in
tooltip/tree/dashboard/connection report, `state.loginExpiredHint` (plus what to do) in the
tooltip row and dashboard message, and `statusBar.staleLoginExpired` (`🔑过期`) in the status bar;
`staleStateLabel()` and `staleStateMessage()` in `src/presentation/display.ts` share the checks
(`reason` is the `MessageKey` of the replacing error). A failed primary quota without a usable
percentage uses the `warning` tone and an error icon, never healthy green.

**The capabilities beside a provider's primary quota degrade independently.** A failed or stale
Qwen account balance / Token Plan subscription, or MiniMax subscription / account balance, keeps
its segment from reading green (`segmentTone()` demotes a positive tone to `warning`), a failed
one appends its `shortErrorLabel()` to the segment text and switches the icon to `$(error)`,
and the stale marker covers the whole set. The Activity Bar node aggregates the same set in
the order failed > stale > quota tone (`miniMaxItem()` and `qwenItem()` in
`overview/model.ts`), and a failed MiniMax sibling — which carries no value to list — gets its
own failed row (`FAILED_SIBLING_ROWS`), so a live window never reads as the whole provider
being healthy.

VS Code supports one colour and one background per status bar item, so `StatusBarPresenter` creates
one item per visible provider segment (`renderStatusBarSegments` supplies each segment's tone). Each
item gets that provider's own tooltip from `refreshTooltip()` (`renderTooltip` with `[id]`); the
cross-provider summary lives in the Activity Bar overview and the dashboard. Do not merge the
segments back into a single item: a critical MiniMax window would then repaint DeepSeek and Qwen red
as well. Per-provider tooltips also keep hover identities distinct — VS Code keys a hover by the
tooltip's `value`, so identical tooltips would make only one segment hoverable while that hover is
open.

**Status bar font colour answers "how much is left", never the billing period.** All segments use
one three-colour font palette — `charts.green` (positive), `charts.orange` (warning), `charts.red`
(critical) — and never set `backgroundColor`: a critical window must not flash a solid red block,
so severity changes the text colour only (`StatusBarPresenter.apply` in `statusBar.ts`). Peak
hours are carried by a trailing `$(flame)` codicon at the end of the segment, and off-peak adds
nothing: off-peak is the default state of the day, and a codicon inherits the item's foreground
colour, so the glyph carries the period while the colour keeps carrying quota health.

**The balance segments' colour follows the remaining balance.** DeepSeek and Moonshot have no
quota percentage, so they share one pair of amount thresholds:
`quotaDeck.statusBar.balanceWarningAmount` (default 10) turns them orange at or below that
amount and `quotaDeck.statusBar.balanceCriticalAmount` (default 3) turns them red; above both they
stay green. The amount is the displayed balance; `readSettings()` clamps both at
zero and pulls a non-zero critical above warning down to it. Warning 0 disables only the orange
band; critical still works. Peak hours (09:00–12:00 and 14:00–18:00 Beijing working days, from the
pricing calendar) add `$(flame)` to DeepSeek without recolouring; an `unavailable` period still prints its
text label so a missing flame cannot read as off-peak. The tooltip paints the period orange and
marks peak with colored `🔥` (`pricingPeriod` in `src/presentation/tooltip.ts`) and off-peak with
`🌙`, emoji so neither depends on row colour; the dashboard badge colours from `hoursState`.
Amount thresholds apply to the status bar only.

**GLM's billing period is marked the same way.** GLM Coding Plan peak is Monday–Friday
14:00–18:00 Beijing; off-peak settles at half the credit deduction and weekends are fully
off-peak (`docs/contracts/glm.md`; `src/providers/glm/period.ts` is a pure clock computation — no
calendar, expiry or release gate, unlike DeepSeek pricing). The segment keeps quota severity tone
at peak and only appends `$(flame)` (off-peak adds nothing), so a healthy peak window stays green
with a flame instead of an orange warning. The tooltip paints the period row on the GLM card, the
dashboard sets `hoursLabel`/`hoursState` from `glmPeriod`, and the tree lists
`provider:glm:pricing`. `glmPeriod` is carried separately in `DashboardOptions` because the two
vendors' windows differ (DeepSeek adds holidays; GLM does not).

The status bar carries a **short marker**, never a sentence: a failed capability shows one of the
`statusBar.error.*` labels (认证失败 / 登录过期 / 限流 / 超时 / 网络错误 / 响应异常 / 错误 / 无权限 /
密钥不匹配) and the full reason stays in the tooltip and in the Activity Bar tree. `SHORT_ERROR_LABEL` in
`src/presentation/statusBar.ts` maps an error message key to its marker, and an unmapped error
falls back to `state.failed`. A sentence in a status bar item is a sixty-character item that
crowds out every other extension's item.

A fresh install has nothing to show until a credential exists, so the extension prompts once on
the first activation (`showFirstRunWelcome` in `src/presentation/welcome.ts`) and the status bar's
no-data item carries an actionable tooltip. The prompt is fire-and-forget: the configuration runs
from the click handler, never from an `await` on the notification (see Gotchas).

Snapshots are fetched per **range** (`RangeId` in `src/core/time.ts`:
`today | yesterday | last7 | last30 | thisMonth | lastMonth`) through
`coordinator.refreshAll(range)`, `provider.fetchSnapshot(signal, range, timeZone)` and
`SnapshotCache.load/save(providerId, range)` — cache key
`quotaDeck.snapshot.<providerId>.<range>`. Only MiniMax consumes the range; DeepSeek and Qwen
ignore it. Choosing a range in the dashboard calls `selectRange()` in `src/extension.ts`, which
re-runs `refreshAll()`.

`Coordinator.refreshAll()` runs at most one range at a time: a request for another range is
queued, only the latest runs, and waiters on a superseded range adopt the latest result. Within a
run the providers are fetched concurrently, so one slow provider's timeout bounds the round
instead of adding to the others. After each fetch the coordinator converts a per-capability
`failed` state into `stale` using the cached snapshot for the same range, so the last good value
survives and is written back as stale.
`refreshAll()` in `src/extension.ts` keeps a generation counter: an older result arriving after a
newer refresh or a range switch must not paint.

`src/core/cache.ts` persists the **parsed** snapshot in `globalState`, not the raw payload, so a
parse change alters the meaning of every snapshot on disk, and the cache is painted at startup
before the first refresh. Drop what it no longer trusts: `withoutRetiredCapabilities()` for
retired DeepSeek/MiniMax capabilities and `withoutLegacyMiniMaxPlan()` for old count-rule or
scaled-weekly plans (new plans carry `weeklyPercentBasis: 'total'`). A flag derived from other
fields needs no cache rule: derive it at **read** time (`withAvailability()` in
`src/providers/minimax/shape.ts`), so old caches read correctly. Snapshot data is partial at
runtime (hand-built tests, old caches), so readers must tolerate missing fields.

`SnapshotCache.load()` also expires by **age**: a snapshot older than
`DEFAULT_SNAPSHOT_MAX_AGE_MS` (ten minutes) reads back as `stale` with its value and original
`fetchedAt`; an expired cache from a previous session must never paint green as live. Age is
judged at **read** time, so no per-parser rule is needed. `src/extension.ts` floors the limit at
twice the refresh interval so slow-refresh users do not see every snapshot expire.
`SnapshotCache.load()` rejects an entry whose `providerId` differs from the key's provider;
`Coordinator.loadCached()` reads through `loadPrevious()` so one unreadable `globalState` key
cannot blank every provider at startup.

`src/providers/shape.ts` holds the vendor-neutral parsing primitives. Use `requireNumber` when the
provider must have supplied a number (a missing one is contract drift and throws) and
`numberOrNull` when the provider may legitimately omit it. Never substitute `0` for a missing
number.

`src/presentation/display.ts` holds the shared display helpers: `formatMoney` (CNY → `¥`,
USD → `$`, other currencies use their ISO code),
`selectPrimaryCurrency`, `providerDisplayName`, `pickTightestWindow`, `formatDateTime`,
`formatExpiryRemaining`, `formatRemainingDays`, `quotaStateText`, `isSignInExpired` and
`formatWeeklyAllowance`. Use them instead of writing another copy.
`src/presentation/quotaTone.ts` is the shared severity function
(`quotaTone(percent, warningThresholdPercent, criticalThresholdPercent)` →
`positive | warning | critical`) for status bar, tooltip, dashboard and tree. `warning` follows
`quotaDeck.statusBar.warningThresholdPercent` (under `statusBar`; `quotaDeck.warningThresholdPercent`
does not exist), default 10 %, 4–99. `critical` follows
`quotaDeck.statusBar.criticalThresholdPercent`, default 3 % (`CRITICAL_THRESHOLD_PERCENT`), 0–99,
clamped to warning; 0 keeps only a 0 % window red. The critical argument is **required** so a
forgetting surface is a compile error, not a silent 3 % fallback. Only three stages: the old 50 %
yellow `caution` band was unconfigurable and unexpected. Thresholds apply to every percentage,
including Qwen Token Plan windows; pay-as-you-go balances (DeepSeek, Moonshot) use the shared
amount thresholds instead.

The hover tooltip draws its quota track as text, not CSS (VS Code strips much hover styling):
16 cells wide, filled U+25B0 `▰` in the severity colour and empty U+25B1 `▱`, so shape carries the
value. A solid empty cell once made a 3 % window read as 100 %. Both glyphs must have the **same
advance width** in the workbench font; a hollow square does not match the solid one, while `▰`/`▱`
do in every measured stack (system-ui, Segoe WPC, Segoe UI, Consolas, generic sans-serif; `█`/`░`
drift by 30.3 px in system-ui). Measure a candidate pair with headless Chromium's
`canvas.measureText()`, never with font-file metrics — the browser picks fallback fonts per glyph.

An empty window is labelled (`已用尽` / `Exhausted`), and a window held back by another exhausted
window keeps its number plus `受每周额度限制` / `Blocked by weekly quota`. One shared helper,
`quotaStateText()` in `src/presentation/display.ts`, decides this for every quota row, Qwen Token
Plan windows included.

`src/core/capability.ts` reads capability data in a typed way. Presentation code imports the
provider's exported types and reads through `capabilityValue`, never a hand-written `as` cast.

`src/providers/endpoints.json` is the single source for every endpoint URL and credential env
variable; the extension and both capture scripts read it, so an endpoint change cannot leave a
script pointing elsewhere. It is JSON (not `.ts`) so the capture scripts can read it without
importing `src/`. The extension stores Qwen's management token only in Secret Storage; MCP reads
`QWEN_MANAGEMENT_TOKEN` (`qwen.managementTokenEnv`). `scripts/endpoints.test.ts` asserts every
endpoint id a provider source mentions exists there. QwenCloud has no env credential either — it
uses the installed `bl`.

QwenCloud (`qwen-global`) is the one provider that runs an external CLI: the user installs and
signs in to official `bailian-cli` (`npm install -g bailian-cli`, `bl auth login --console
--console-site international`), and the extension stores no credential. It probes `bl` on `PATH`
on every `refreshAll()` (`refreshQwenCloudConnection` in `src/extension.ts`) and maps the result to
`qwen.tokenPlan` with `fiveHour`, `weekly`, `monthly` order. `src/providers/qwen/blcli.ts` owns the
fixed argv, JSON parser (`≤ 1` ratio vs `> 1` percentage), auth-error matcher and Windows `.cmd`
shim → `bailian.mjs`; never pass user input or read `~/.bailian/`. The setup dialog
(`presentation/qwenCloudSetup.ts`) opens when onboarding picks QwenCloud or refresh still finds no
working CLI. MCP builds `BailianCli` from `PATH`, so no environment reports it unconfigured. See
`docs/contracts/qwen.md` for the unverified CLI contract.

`mcp/` is a standalone Node package (`quota-deck-mcp`) bundling `src/core`, `src/providers` and the
vscode-free presentation/localization modules it reuses (`dashboard/viewModel`, `display`, `labels`,
`quotaTone`, `localization`) to expose the same snapshots over MCP. Its whole surface is one tool,
`get_quota`, with optional `provider`, `range` and `language` inputs; it returns rendered markdown
and raw JSON side by side. It is excluded from the VSIX by `.vscodeignore`, keeps its own lockfile,
tests and esbuild config, and is not covered by root `typecheck`/`test` — use `npm --prefix mcp …`.
Credentials come from environment variables only (`MINIMAX_CN_TOKEN_PLAN`,
`MINIMAX_GLOBAL_TOKEN_PLAN`, `DEEPSEEK_API_KEY`, `QWEN_MANAGEMENT_TOKEN`, `GLM_API_KEY`,
`ZAI_API_KEY`, `KIMI_CN_API_KEY`, `KIMI_GLOBAL_API_KEY`, `MOONSHOT_CN_API_KEY`,
`MOONSHOT_GLOBAL_API_KEY`, plus local `bailian-cli` on `PATH` for `qwen-global`), never
Secret Storage, and the
bundle must stay free of `vscode` imports; CI greps `mcp/dist/index.js` and fails on one.
`language` names a bundle, not a locale: the eleven bundles (`en-US | zh-CN | zh-TW | ja-JP |
ko-KR | es-ES | fr-FR | pt-BR | nl-NL | tr-TR | az-AZ`); anything else is rejected with the
accepted list rather than falling back to English. `src/core/languages.ts` is the single list;
`mcp/src/languages.ts` imports it, and the tool schema, CLI, setting validation, resolver,
dashboard protocol and webview all read it. `zh-HK`, `zh-MO` and `zh-Hant` are display locales, not
bundles — `resolveLanguage()` maps them to `zh-TW`, as it maps `ja`/`ko`/`es`/`fr`/`pt`/`nl`/`tr`/`az`
prefixes. The bundle records its extension release: `mcp/build.mjs` defines
`__QUOTA_DECK_EXTENSION_VERSION__` from root `package.json`, and `mcp/src/server.ts` exports it as
`EXTENSION_VERSION`. Published tarballs carry only `dist/index.js`, README, LICENSE and NOTICE —
never re-include a source map. `npm publish` reads the current directory (`npm --prefix mcp publish`
would publish the extension), and this machine's registry is a mirror, so name
`--registry=https://registry.npmjs.org`. `mcp/README.md` is the package landing page with install
instructions.

The MCP package has its own version line and tag prefix: `mcp-v<version>` publishes
`quota-deck-mcp@<version>`, and the tag must equal `mcp/package.json` (the workflow rejects a
mismatch), while extension `v*` tags stay the VSIX's business. Publishes go through npm's
**trusted publishing** (OIDC), not a token — see Gotchas.

`src/presentation/dashboard/protocol.ts` validates every host↔webview message against an
exact-key schema, including the webview's range selection; extend it whenever a message shape
changes. It is compiled into **both** bundles: the extension validates webview messages
(`isWebviewMessage`) and the webview validates host messages (`isHostMessage`). A new dashboard
model field touches four places: model interface, validator keys/type check, `viewModel.ts`
builder, and `webview/render.ts`.

The webview owns no translated strings: `presentation/dashboard/locale.ts` builds a
`DashboardLocalization` payload, the panel injects it as `data-` attributes and sends the `locale`
host message, and the webview falls back from attributes to English until it arrives. A new
webview string needs four edits: message key, both bundles, `DashboardLocalization` payload and
protocol validator.

The dashboard registers a `WebviewPanelSerializer` (`onWebviewPanel:quotaDeck.dashboard`);
`DashboardPanel.restore()` reattaches the restored tab, repaints from the current snapshot and
refreshes. Without it a window reload leaves stale DOM and no host listener while other surfaces
keep updating.

**The dashboard's history section hides when the MiniMax ledger holds no usage record.** The
parser sets `hasAnyUsageRecord` on `MiniMaxTokenUsage` for any non-purchase record with a readable
timestamp anywhere in fetched pages; the view model turns that — or the range's
`hasUsageRecords` fallback for pre-0.4.35 caches — into `DashboardModel.hasAnyHistory`, and the
webview renders history only when true. Never switch on the selected range alone: a record outside
the range keeps the section and its range buttons, the only route to a wider range. A failed usage
fetch with no cached value also hides it.

**The dashboard carries a legend under its action row.** Its three quota-colour labels print the
effective thresholds — `warningThresholdPercent` and configured `criticalThresholdPercent`
(defaulting to `CRITICAL_THRESHOLD_PERCENT`) — not literals, so a raised threshold shows the
user's number. Its CSS variables match `.meter-value.is-*`, so a palette change moves both; the
peak/off-peak row appears only when a card carries `hoursLabel` (DeepSeek or GLM). Legend strings
live in `DashboardLabels`, not `DashboardLocalization` (that payload is only pre-model loading
text).

### Marketplace discovery

Search ranking is dominated by the **displayName**; keywords contribute far less. Since **v0.5.4**
the title is brand-first and short: `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi Quota` (50
chars; `zh-CN` `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi 额度监控`), keeping the five
product names (MiniMax, DeepSeek, Qwen, GLM, Kimi) and one category word but dropping the
contiguous `Quota Monitor`, `Balance Monitor` and `Usage Tracker` title phrases. That was a
deliberate product decision — the v0.4.41 SEO title (92 chars) wrapped in the Extensions list and
buried the brand — so expect `<brand> quota` queries to fall back to keyword matches (all five
`<brand> quota` phrases stay in the 64 slots) instead of title matches. v0.5.4 left the keywords
unchanged because the gallery endpoint reset from the office network, so no fresh-index
measurement was possible; do not rotate keywords without a fresh `marketplace-audit.mjs` run.

Measured rules (v0.4.39–v0.4.41 index, when titles still carried the phrases): a title containing
`quota monitor` fills the first 21 slots even with 2 installs; `qwen quota`/`minimax quota` rank
us first because the title names them, while `usage tracker` and `balance monitor` ranked nowhere
because the title said neither. `glm quota` ranks first on title alone; `glm coding plan` loses to
competitors' titles; `minimax quota` is third (a 22 k-install title match beats us); `智谱额度`
returns zero results marketplace-wide, so we own it.

The manifest has **64 keywords** since v0.4.41. Every slot must come from a fresh-index
measurement: drop terms outside the top 50 or already in the title; add measured terms (`llm
quota`, `余额查询`, `额度预警`, `通义千问余额`, `用量统计`, …). Pure Chinese phrases index normally
(`深度求索`, `智谱额度`); a **mixed Chinese-and-Latin query loses its Chinese part** (`千问 api`
returns REST-API test tools, no quota extension), so never spend a slot on one. The gallery text
search can serve a **stale snapshot** (2026-12-17 showed `lastUpdated` 2026-12-03 while detail
showed 2026-12-15, and our entry 0.4.6), making ranks unusable; run
`node scripts/marketplace-audit.mjs` before any keyword change and trust ranks only when it
reports the index fresh. The 64 slots come from the v0.4.39–v0.4.41 measurements; the 2026-12-25
v0.4.44 audit swapped dead slots `deepseek` (outside top 50) and `balance` (rank 27) for the
zero-result `深度求索余额` and `大模型余额监控`.

The Marketplace renders **one** README and does not localize it: the `Details` asset returns the
same `README.md` whatever `Accept-Language` says, and `README.en.md` is never used. Keep
`README.md` one bilingual file with the English half first; screenshots use a source file as
editor background, never prose, so no screenshot mixes one language's chrome with another's prose.

## Invariants

These are product and security rules, not implementation details — do not trade them away.

- **Credentials live only in VS Code Secret Storage** (`context.secrets`) — never settings,
  global state, logs or webview HTML. `scripts/release-gate.mjs` fails `npm run package` if
  `package.json` declares a setting matching `/cookie|secret|password|token|apikey|session/i`.
- **Only API credentials are used — never a browser session.** MiniMax uses a Token Plan key,
  DeepSeek an API key, Qwen only the official management OAuth token for both balance and Token
  Plan. `CREDENTIAL_KINDS` still lists `session-token`/`web-cookie`, but no provider reads them —
  `presentation/credentials.ts` only *deletes* legacy secrets. `management-token` is an OAuth
  access token from the official device flow, obtained only by `quotaDeck.loginQwen`.
- **A credential belongs to one provider; a foreign one is refused.** Shapes (`sk-cp-`/`sk-api-`
  MiniMax, `sk-` + 32 hex DeepSeek, `sk-sp-` Qianwen, 32 hex + `.` + secret GLM, `sk-kimi-` Kimi
  coding plan, `sk-ms-` Moonshot open platform) catch a key
  pasted into the wrong prompt at the input box (`src/providers/credentialShape.ts`), instead of
  storing it and reporting an auth failure for an unconfigured provider. Unrecognised shapes are
  accepted. A stored foreign credential is named in the failure (`error.foreignKey.*`).
- **A failed fetch is a state, not a number.** States are `ok | stale | unconfigured | unsupported
  | failed`; never substitute `0` or `0.00` — the UI must say why. A failed refresh with a previous
  value becomes `stale`, keeping the value and saying it is out of date.
- **Currencies are never added together.** Token counts are currency-independent and may be
  summed; monetary amounts may not. Keep one row per currency and label the currency.
- **Provenance is explicit, and everything shown today is account data.** The tooltip and the
  Activity Bar tree label each card 账户实时数据. No local estimate or token-derived price is
  surfaced, and the credential type is deliberately not shown. A future estimated value must carry
  its own label — never let it borrow the account one.
- **Qwen uses one credential for both the balance and the Token Plan.** `quotaDeck.loginQwen`
  runs the `t.qianwenai.com` device flow with PKCE and stores the OAuth management token. It
  queries the fund account with `BssOpenAPI-V3.GetFundAccountAvailableAmount` at
  `cli.qianwenai.com/data/v2/api.json`, then exchanges the bearer for a console token at the same
  route and queries `cs-data.qianwenai.com` (`consoleSite: "QIANWENAI"`). There is no Alibaba
  Cloud AccessKey path; `access-key-id`/`access-key-secret` are legacy secrets for
  `quotaDeck.clearCredential` to delete. The fund-account response has no `MybankCreditAmount`
  (网商信控额度 retired); `QuotaAmount` supplies 额度上限. An `sk-sp-…` Token Plan key cannot query
  quota, and `per1MonthPercentage` is a **used** ratio in 0..1 (monthly and weekly independent).
  There is no refresh grant: an expired `expiresAt` means re-run login. Model-level quota and
  consumption detail stay console-only (consumption needs separate BSS bill APIs/pagination).
  Verified contracts: `docs/contracts/qwen.md`.
- **DeepSeek only uses the public balance endpoint.** The extension never asks for or forwards a
  platform session token or Cookie. Detailed DeepSeek usage, cost, and account summaries belong on
  `platform.deepseek.com`.
- **The Activity Bar view is a manifest contribution, not a command.** `package.json` declares
  `contributes.viewsContainers.activitybar`, `contributes.views.quotaDeck.overview` and the
  `view/title` menu; the tree itself is `presentation/overview/provider.ts`, registered in
  `src/extension.ts`. `scripts/activity-bar.test.ts` asserts that manifest shape — adding a title
  action means editing the manifest *and* that test.

## Gotchas

- **The hover tooltip's CSS classes are inert.** `t-muted`, `t-failed` and `t-title` have no
  stylesheet — VS Code's hover honours only inline `style` attributes. Header spans also carry
  inline styles or brand, badge and heading run together as plain text. `npm run screenshots`
  renders the real tooltip, so defects show in the listing.
- **The `vscode` module is aliased in tests.** `vitest.config.ts` maps `vscode` →
  `src/test/__mocks__/vscode.ts`, a hand-written mock; add missing APIs there, never import the
  real module. The mock does no schema validation: `get()` returns the raw value, so a wrong-typed
  setting passes tests silently — `readSettings()` must coerce and clamp every value.
- **Vitest 5 must be launched through `scripts/run-vitest.mjs`.** Vitest resolves its runtime
  from cwd while workers load the canonical Windows path; with lowercase-drive cwd (`d:\...`, as
  Git Bash) Node evaluates it twice and every `describe()` fails with `Cannot read properties of
  undefined (reading 'config')`. The wrapper uses `realpathSync.native`; both `npm test` and
  `npm --prefix mcp test` use it, and direct `npx vitest` reproduces the crash.
- **TypeScript 7 has no compiler API entry point.** Its main entry exports only `version`; the
  compiler API is under `typescript/*` (7.1: `typescript/ast`; 7.0: `typescript/unstable/ast`).
  `scripts/check-ui-localization.mjs` scans tokens with `createScanner` — `SyntaxKind.EndOfFileToken`
  is now `SyntaxKind.EndOfFile`. Root `tsconfig.json` needs `"types": ["node"]` because
  TypeScript 7 no longer auto-includes Node globals. No `typescript` 5.x imports in `scripts/`.
- **The checkout is CRLF although the committed blobs are LF.** `core.autocrlf` is on, so a script
  that regex-extracts from a source file must allow `\r?\n`. `capture-screenshots.mjs` required
  `` `;\n `` and `npm run screenshots` failed until it accepted `\r?\n`.
- **Localization is a multi-file edit; no UI text may be hardcoded.** Add each key to
  `src/localization/messages.ts` and all bundles: `en-us.ts`, `zh-cn.ts`, `zh-tw.ts`, `ja-jp.ts`,
  `ko-kr.ts`, `es-es.ts`, `fr-fr.ts`, `pt-br.ts`, `nl-nl.ts`, `tr-tr.ts`, `az-az.ts`.
  `MessageBundle = Record<MessageKey, string>` makes a missing key a compile error.
  `quotaDeck.language` selects the bundle (`auto` follows `vscode.env.language`; `zh-TW`/`zh-HK`/
  `zh-Mo`/`zh-Hant` → Traditional; `ja`/`ko`/`es`/`fr`/`pt`/`nl`/`tr`/`az` prefixes → their bundle;
  otherwise English); any `quotaDeck.*` config change re-resolves the translator and re-runs
  `refreshAll()`. Runtime surfaces use it; manifest strings come from `package.nls*.json` and
  follow the VS Code display language. **Adding a language** also touches `core/languages.ts`
  (`RESOLVED_LANGUAGES`, `Language`, `ResolvedLanguage`, imported by `localization/index.ts`,
  `dashboard/protocol.ts`, `dashboard/webview/main.ts`, `mcp/src/languages.ts`), the
  `localization/index.ts` bundle map and `resolveLanguage` prefix map, the `package.json`
  enum/enumDescriptions and a new `package.nls.<locale>.json` plus runtime bundle.
  `npm run check:i18n` fails on any Chinese string literal in production source;
  `npm run check:locales` validates every `package.nls*.json` against the default bundle, and
  `displayName`/`description` placeholders are pinned by `scripts/locales.test.ts`.
- **The DeepSeek pricing calendar expires.** `scripts/release-gate.mjs` fails when `coverageEnd`
  in `src/providers/deepseek/pricing-calendar.json` is under 30 days out; extend `coverageEnd`
  and `holidays` before it lapses. `.github/workflows/calendar.yml` warns at 60 days and opens or
  updates a maintenance issue; `node scripts/check-calendar.mjs` is the local check. Peak windows
  are UTC Mon–Fri `01:00–04:00` and `06:00–10:00`; weekends and Chinese public holidays are
  off-peak.
- **A version bump is required only when the change ships.** `scripts/release-gate.mjs` checks that
  `package.json`, `package-lock.json` and the newest `## X.Y.Z` heading in `CHANGELOG.md` agree,
  and that `v<version>` either does not exist or still points at HEAD. If the tag is behind HEAD
  it compares commits and fails when a changed file ships (`src/`, `media/`, `package.json`,
  `package-lock.json`, `package.nls*.json`, `README.md`, `CHANGELOG.md`, `LICENSE`, `NOTICE`,
  `esbuild.mjs`, `.vscodeignore`). Docs-only (`CLAUDE.md`, `docs/**`, `scripts/**`, `.github/**`)
  packages as-is; a `package.nls*.json` edit is a shipped change, not docs-only.
- **The `minimatch` override is load-bearing and its floor must rise with advisories.**
  `@vscode/vsce@4.1.1` requires `minimatch@^10.2.6` (vulnerable, GHSA-g3hv-75wg-m249);
  `package.json` overrides it to `^11.0.10` (resolved 11.0.10) for that subtree. Dependabot cannot
  see nested overrides, so its only patch route is downgrading `@vscode/vsce` to 3.9.1, which
  reintroduces the vulnerability; `.github/dependabot.yml` therefore ignores vulnerable minimatch
  ranges (`< 11.0.10`). Raise the floor on any new advisory; CI's `npm audit` uses npm's default
  (`low`) threshold because GHSA-3924-r96c-gp9w is low severity. `scripts/dependencies.test.ts`
  pins the floor, lockfile version and `@vscode/vsce` range.
- **`npm audit` needs a registry that implements the advisories API.** A mirror such as
  `registry.npmmirror.com` answers `[NOT_IMPLEMENTED]` for `/-/npm/v1/security/advisories/bulk`;
  both CI workflows pass `--registry=https://registry.npmjs.org`, and a local run needs the same.
- **The VSIX exclusion lists are manual.** A git-ignored directory still ships unless `.vscodeignore`
  excludes it *and* `scripts/package-contents.mjs` rejects it. Both reject `tmp/`, `tmp-*` and
  `tmp.*` (0.4.7 shipped 12 `tmp/` probes because neither did); a new scratch directory needs both.
  Inspect with `unzip -l quota-deck-<version>.vsix` or, without `unzip` (Git Bash here),
  `npx vsce ls --no-dependencies`.
- **The bot workflows declare permissions per job, and Scorecard declares none at the workflow
  level.** `permissions: {}` at the top of `scorecard.yml` with `security-events: write` and
  `id-token: write` on the job is the required layout: a workflow-level write makes the Scorecard
  API reject the upload ("global perm is set to write") while the workflow stays green and nothing
  publishes. A job-level `permissions:` block *replaces* the workflow-level one, so every job that
  reads the repo repeats `contents: read`.
- **CodeQL scope and versions.** The `paths` input of the `init` step does not exist (codeql-action
  v4 logs `Unexpected input(s) 'paths'` and ignores it); put scope in a config file under
  `.github/codeql/` passed via `config-file:`. Keep the SARIF `category` stable — GitHub keys
  alerts by it, so a rename orphans existing alerts. Every `github/codeql-action` step must run the
  same version (`Loaded a configuration file for version X, but running version Y`);
  `.github/dependabot.yml` groups the `github-actions` ecosystem so they move in one PR.
- **A git pathspec in a job with `working-directory:` resolves relative to that directory.**
  `publish-npm.yml` runs in `mcp`, so `git diff -- src/core` matched `mcp/src/core` and the
  "bundled sources changed" guard never fired. Anchor such pathspecs with `:(top)`.
- **A new presentation module in the MCP bundle must join the watched list.** `publish-npm.yml`
  fails when a module in `mcp/dist/index.js` is missing from `watched` (`display.ts labels.ts
  quotaTone.ts dashboard/viewModel.ts quotaWindow.ts`) — the whole `src/presentation` is too wide
  because the webview renderer and panel are not bundled. Add the module in the same change. The
  workflow compares bundled sources against the previous `mcp-v*` tag, so any change to `src/core`,
  `src/providers`, `src/localization` or a watched module also needs an `mcp/package.json` bump.
- **The dashboard webview only trusts same-origin messages.** The host's message reaches the
  webview with its own origin (`vscode-webview://<id>` desktop, `https://<id>.vscode-cdn.net` in
  vscode.dev) because the relay frame shares it. The check lives in `webview/hostMessages.ts` so it
  can be tested without a DOM.
- **The settings manifest is pinned by a test.** `scripts/settings.test.ts` asserts the exact
  `contributes.configuration.properties` set, that every setting is `scope: 'window'` with a
  `%config.<key>.description%` `markdownDescription`, and that `statusBar.mode` has two
  `enumDescriptions` while `providerOrder` is `uniqueItems`. Adding a setting edits `package.json`
  *and* that test.
- **A registered command is not a reachable command.** `quotaDeck.clearCredential` once had handler,
  dialog and tests but no manifest entry and no caller. A user-reachable command needs both;
  `scripts/commands.test.ts` asserts every `registerCommand(...)` id is contributed with a
  `%command.*.title%` placeholder present in both `package.nls*.json` bundles.
- **`showInformationMessage` / `showErrorMessage` resolve only when dismissed.** The toast
  auto-hiding does not resolve them; awaiting one can stall state changes until the user dismisses
  the notification. `loginQwen` once awaited success before reconnecting the provider, leaving
  every surface on the expired token until dismissal. Fire-and-forget (`void
  vscode.window.showInformationMessage(...)`).
- **The design spec gates the deferred capabilities.** `docs/superpowers/specs/2026-11-16-quota-deck-cn-design.md`
  §4.5 gates `minimax.points`, DeepSeek usage capabilities, dashboard charts and Qwen model
  capabilities behind questions about the *provider*; each gate needs a captured fixture and a
  verified contract in `docs/contracts/` before scheduling. No browser-session credential is
  accepted, so none can be enabled by adding a cookie input.
- **Provider endpoints mix public and web APIs.** Qwen balance and DeepSeek balance use public
  APIs. MiniMax's account endpoints are undocumented web APIs; domestic plan/subscription/usage
  calls are verified (`docs/contracts/minimax.md`), the global host is not. Treat unexpected
  response shapes as contract drift to investigate, not paper over.
- **Never invent a provider payload.** A hand-written payload encodes its author's guess — the
  MiniMax video quota stayed inverted for releases because the "proving" fixture was invented.
  Capture real responses with `scripts/capture-fixture.mjs`, record confirmed semantics in
  `docs/contracts/`, and read the contract before trusting or changing a parser.
- **`current_interval_usage_count` is the count still left, not spent.** MiniMax reports remaining
  count beside `current_interval_remaining_percent`, so a video allowance of 3 with count 3 is 3
  remaining. `readQuota()` in `src/providers/minimax/shape.ts` derives `remaining`, `used` and
  percentage; a Token Plan key reports zero counts and only percentages, which is why
  `remainingPercentSource` exists. Contract: `docs/contracts/minimax.md`.
- **`minimax.points` is a retired capability.** Its endpoint needs a web-session Cookie, so it was
  dropped; `src/core/cache.ts` lists it in `RETIRED_MINIMAX_CAPABILITIES` and strips it from old
  snapshots. Do not reintroduce it without a verified credential.
- **An empty weekly window blocks the 5-hour window.** MiniMax text/voice models need both
  windows, and refreshing the 5-hour window does not restore weekly usage, so weekly 0 blocks the
  5-hour balance. The percentage stays, the row gains `受每周额度限制` / `Blocked by weekly quota`,
  and the status bar shows only the decisive window. The rule lives in `withAvailability()`
  (`src/providers/minimax/shape.ts`) and is derived at read time so old caches read correctly;
  see `docs/contracts/minimax.md`.
- **MiniMax credits, account balance, boosts and unlimited windows are separate concepts.** The
  console's 积分 (credit balance) needs `/backend/account/token_plan_credit` (`balance_breakdown`)
  with a Cookie session and is unreachable with an API key; the subscription's
  `credit_info.total_credit` is a legacy field (0.00 on annual plans) and must not be shown as
  积分 — dashboard/tooltip say the balance is console-only. Account balance comes from
  `/account/query_balance` (available / cash / voucher / credit / owed) with the same Token Plan
  key; there is no currency field, so label CN amounts CNY and global USD.
  `weekly_boost_permille` (1500 = 1.5×) is information only — the server's weekly percentage is
  already the remaining share of the weekly total, so multiplying again produces impossible
  values (`131%` beside a saturated bar). Never scale a quota percentage by the boost;
  `formatWeeklyAllowance()` renders total and multiplier (`周额度上限 150% · 1.5×`). The console's
  base-100 points (`总额 150%`, `已用 29%` → `(150-29)/150 ≈ 80%`) are the share we show; the
  official `MiniMax-AI/cli` multiplies for display (up to 200%) — do not copy. Show the total so
  the share is reconcilable with the console's `used/total` pair. A plan cached before v0.4.10
  holds scaled percentages and is dropped by `src/core/cache.ts` unless `weeklyPercentBasis:
  'total'` on a boosted plan. `current_weekly_status: 3` means unlimited, but when both totals are
  zero and both statuses 3 the model is not in the plan — do not mark unlimited. Unlimited renders
  as 无限 / Unlimited with no meter track, never `0%`/`—`; `pickTightestWindow()` ignores it.
- **MiniMax rejects a credential with HTTP 200.** The refusal lives in `base_resp.status_code`
  (`1004` for a bad key), so `credentialRejection()` in `src/providers/minimax/provider.ts` runs
  before the shape parsers — otherwise a revoked key reads as a malformed response.
- **The MiniMax expiry has an epoch field.** `current_subscribe_end_time` is a locale date
  string such as `"07/06/2027"`, which `Date.parse` resolves to local midnight; read
  `current_subscribe_end_time_ts` instead and render it in `quotaDeck.timeZone`.
- **GLM's `percentage` is the share already used.** MiniMax's
  `current_interval_remaining_percent` is the share *left*; GLM's `percentage` is *spent*, so
  `remainingPercent = 100 - percentage`. Copying another parser without inverting renders a
  20%-used pool as "20% remaining". The credit pools are independent (MiniMax's blocked-5-hour rule
  does not carry over). `readGlmPlan` identifies windows by `unit`/`number`, not `type`: weekly
  arrives as `6/1` on BigModel and `6/7` on Z.ai (`glm-global`).
- **GLM reports errors inside HTTP 200.** The envelope carries `code`, `msg`, `success`; `1000`
  and `1001` are auth codes; `500` means **this key draws on no Coding Plan allowance** — not
  necessarily no plan, because since 2026-10-16 standard and plan keys are separate and a standard
  key bills account balance. Treat it as `unsupported`, not `failed`. There is no key-accessible
  pay-as-you-go balance endpoint, so GLM has no balance row; the dashboard says where the balance
  is readable. The key reaches plan quota, consumption (`/api/monitor/credit-usage/activity`) and
  reset history (`/api/biz/customer-package-reset/list`) — four peer extensions checked 2026-12-14
  use the same routes and none reads a balance (`docs/contracts/glm.md`). GLM refuses a stored
  foreign credential **before** sending it, so a MiniMax key never reaches bigmodel.cn.
- **The npm package is published by OIDC, not a token.** `publish-npm.yml` runs on `mcp-v*`,
  exchanges the runner's GitHub OIDC identity for a short-lived publish credential, and npm adds
  provenance automatically (no `--provenance`, no repo token). Create trust from the CLI:
  `npm trust github <package> --file <workflow>.yml --repo <owner>/<repo> --allow-publish`
  (`--file` is the filename only, and the workflow file must exist). npm requires: the package
  already exists (so the first version is published by hand), 2FA on the account, and a first
  OIDC publish within two days of configuring trust or it expires.
- **Never satisfy an npm one-time password with a recovery code.** npm treats a recovery code as
  `--otp` as account takeover and imposes a **72-hour read-only hold** (publishing/token/package
  settings fail with "temporarily suspended due to a recent security-sensitive action"; sign-in,
  browsing and installs keep working). It lifts by itself; npm emails the UTC lift time. Use the
  browser ceremony: open the printed `https://www.npmjs.com/auth/cli/...` URL, complete the
  passkey/authenticator prompt, and the CLI picks it up. A recovery code used or pasted is burned
  and must be regenerated behind Account → Modify 2FA.
- **Generated media — never hand-edit.** `media/icon.png` (`npm run icon`, deterministic, must be
  128 × 128 or the release gate fails), `media/banner.png` (`npm run banner`, 1200×800, README
  lead image; the Marketplace has no per-extension banner asset — `galleryBanner` takes only
  `color`/`theme`, so the hero lives in the README), and `media/screenshots/*.png`
  (`npm run screenshots`, re-renders all six PNGs through the real tooltip/dashboard/tree
  renderers with demo data; re-run after rendered-surface changes). The hover demo
  `media/screenshots/hover-demo.zh-CN.gif` is a ScreenToGif recording (static frames merged,
  amounts/plan/expiry/timestamps masked); `npm run screenshots` does not touch it — replace only
  when the hover layout changes.
- **The GitHub social preview is generated but uploaded by hand.** `node
  scripts/make-social-preview.mjs` writes `.github/assets/social-preview.png` (1280×640); GitHub
  has no API for it, so upload via Settings → General → Social preview. Its layout is its own,
  sharing mark/palette with `scripts/make-banner.mjs`.
- **`media/activity-bar.svg` is hand-authored; only `media/icon.png` is generated.** `npm run icon`
  touches only the PNG. The glyph is theme-aware (`currentColor`); `scripts/activity-bar.test.ts`
  pins the viewBox, two path fragments and bounds rule.
- **`contributes.welcome` is not a contribution point.** VS Code registers `viewsWelcome` and
  `walkthroughs`; an unknown point logs "Unknown contribution point" and is ignored. The empty
  Activity Bar tree uses `viewsWelcome` gated on the `quotaDeck.unconfigured` context key (set in
  `src/extension.ts`); the welcome page uses `walkthroughs`.
- **Dates and time zones.** Validate user-supplied `quotaDeck.timeZone` through
  `resolveTimeZone()` in `src/core/time.ts` before it reaches `Intl` (`auto` and unknown values →
  `systemTimeZone()`, never a hard-coded city). The setting stays free text because a manifest
  enum cannot list IANA zones; the real chooser is `quotaDeck.pickTimeZone`
  (`src/presentation/timeZonePicker.ts`), whose handler calls `coordinator.setTimeZone()` and
  repaints like `onDidChangeConfiguration`. Use `hourCycle: 'h23'`, not `hour12: false` (which
  can render midnight as 24 and breaks `zonedParts()`), and assemble dates with
  `formatToParts()`, not `format()` (ICU-dependent output). DeepSeek pricing mixes calendars
  deliberately: Shanghai date decides holiday/coverage, UTC minute-of-day decides peak, and the
  **UTC** weekday (`getUTCDay()`) decides weekends — not the Shanghai date, which makes
  Sunday 16:00 UTC a Monday in Shanghai.
- **`scripts/` is outside `tsconfig.json`'s `include`.** `npm run typecheck` only checks `src/**`,
  so a type error in a script passes both typecheck and vitest.
- **oxlint is the linter; typescript-eslint cannot run on TypeScript 7.1.** `typescript-eslint`
  8.79 declares `typescript >=4.8.4 <6.1.0` as a peer dependency, so the project lints with
  `oxlint` (standalone TS parser). `.oxlintrc.json` enables the `correctness`, `suspicious` and
  `perf` categories as errors and disables five rules with their reasons recorded in
  `CONTRIBUTING.md` (`eslint/no-await-in-loop`, `oxc/no-map-spread`,
  `unicorn/consistent-function-scoping`, `unicorn/no-array-sort`,
  `unicorn/require-post-message-target-origin`), plus allows the three esbuild globals and
  `__reset`. `npm run lint` covers `src mcp/src scripts` and runs in `ci.yml` and `publish.yml`.
  `tsconfig.json`'s `lib` is ES2023 so `Array.prototype.findLast` types resolve.
- **The project documents behind the OpenSSF Silver badge are root Markdown files.**
  `GOVERNANCE.md`, `ROADMAP.md`, `ARCHITECTURE.md` and `docs/ASSURANCE_CASE.md` are cited from
  `.bestpractices.json`; they are listed in `.vscodeignore` so they do not ship in the VSIX.
  `SECURITY.md` holds the security requirements and release-verification steps; `CONTRIBUTING.md`
  holds the coding standards, testing policy and contribution licensing.
- **The coordinator's provider timeout must outlast the HTTP client's retries.**
  `HttpClient` allows `HTTP_TIMEOUT_MS` (30 s) per attempt with `HTTP_MAX_ATTEMPTS` (3) and a
  1 s/2 s backoff (93 s worst case); `PROVIDER_TIMEOUT_MS` (98 s) is derived from those constants
  in `src/extension.ts` so the coordinator's abort never reaches the client as an external abort
  while a retry is still available — an external abort ends `requestJson()` without retrying and
  paints a slow vendor as stale every round. The coordinator fetches providers in parallel, so
  one provider's budget bounds the whole round, under the webview's 120 s `LOADING_TIMEOUT_MS`.
  `src/extension.test.ts` pins the inequality and a timed-out first attempt retrying to a live
  balance.
- **The refresh interval is seconds-only.** `quotaDeck.refreshIntervalSeconds` (default 30 s,
  clamped 15–3600) drives `Scheduler`; `readSettings()` coerces and clamps it. The deprecated
  `quotaDeck.refreshIntervalMinutes` (0.4.7) was removed from the manifest in 0.4.8 and is not
  read. Scheduled ticks pause while unfocused (`pauseWhenUnfocused`, default true), and refocus
  catch-up fires only once data is older than the interval.
- **An already-aborted `AbortSignal` never fires its `abort` listener.** In `src/core/http.ts` the
  `signal.aborted` check must come before `addEventListener('abort', …)`, or the request hangs.
- **Every status-bar repaint goes through `updateStatusBar()` in `src/extension.ts`.** It passes
  the settings fields `statusBar.update()` reads from one place. Positional call sites once
  missed `criticalThresholdPercent` on primary-provider switch, leaving the segment at the 3%
  default until the next refresh. A new `statusBar.update()` argument belongs in that helper.
- **An installed extension runs its old bundle until the window reloads.**
  `code --install-extension quota-deck-<version>.vsix` only stages files; the running extension
  host keeps its previous version until "Developer: Reload Window". Check the install path in
  `CLAUDE.local.md` when fresh code looks like a no-op.
- **To tell a stale surface from a stale fetch, read the extension cache.** Parsed snapshots live
  in global state as JSON keyed `quotaDeck.snapshot.<providerId>.<range>`: if `fetchedAt` is
  current but a surface shows old numbers, that surface did not paint; if the cache is old too,
  the fetch is the problem. Cache location: `CLAUDE.local.md`.
- **The OpenSSF Best Practices self-attestation lives in `.bestpractices.json`.** The badge app
  reads the file from the default branch of the repository and pre-fills its edit form from it,
  so keep cited file/workflow paths accurate; `scripts/bestpractices.test.ts` checks it against
  the badge app's Passing (`CRITERIA`) and Silver (`SILVER_CRITERIA`) criteria snapshots and that
  every cited repository path exists. Editing the file does not update the live entry
  (registered by hand at <https://www.bestpractices.dev>, project 18386, passing since
  2026-12-19): push it to `main`, open the section's edit page while logged in as the owner,
  review the highlighted proposals and click **Save** (the "Save (and continue) 🤖" button
  re-runs automation after a later file change). A new release makes the version justifications
  stale. `node scripts/bestpractices-proposal.mjs` (diffs metadata + justifications against
  `/projects/18386.json`) prints proposal URLs for fields the repo file cannot update; each URL
  must be opened and saved one at a time. Both the script and `.bestpractices.json` are excluded
  from the VSIX. A criterion's fields are only accepted on its level's edit page: Passing criteria
  on `/passing/edit`, Silver criteria (including `build_repeatable`) on `/silver/edit`; a proposal
  for a field outside the current section is silently ignored. `achieve_passing` is status-only
  in the badge app (no `_justification` column; `STATUS_ONLY_CRITERIA` in the test keeps only
  `achieve_passing_status`). A no-op save leaves `updated_at` unchanged, so compare it in the
  live JSON to confirm a save landed. When bestpractices.dev is slow or unreachable, save the
  JSON to `tmp/live.json` (`curl --max-time 150`) and run the script with `--live-file
  tmp/live.json`. The README badges use the dynamic `/projects/18386/badge` URL, which renders
  the current level (Silver) without edits.
- **Coverage output is local-only scratch.** `npm run test:coverage` writes `coverage/`
  (`coverage-summary.json`, `coverage-final.json` for CI's
  `davelosert/vitest-coverage-report-action` job). It is git-ignored, excluded by `.vscodeignore`
  and rejected by `scripts/package-contents.mjs`; never commit or package it.

## Fixtures

`src/test/fixtures/<provider>/<capability>/<case>.json`; pipeline capture → sanitize → annotate →
review → guard:

```bash
node scripts/capture-fixture.mjs --provider deepseek --capability deepseek.balance --case standard
npm run guard:fixtures
```

Credentials come only from environment variables (`DEEPSEEK_API_KEY`, `MINIMAX_CN_TOKEN_PLAN`,
`MINIMAX_GLOBAL_TOKEN_PLAN`, `GLM_API_KEY`, `ZAI_API_KEY`, `KIMI_CN_API_KEY`,
`KIMI_GLOBAL_API_KEY`, `MOONSHOT_CN_API_KEY`, `MOONSHOT_GLOBAL_API_KEY`), never files or argv.
`scripts/capture-fixture.mjs` is dev-only, never imported from `src/`; it covers MiniMax, DeepSeek,
GLM (both `glm` and `glm-global`), Kimi (`kimi.usage` only) and Moonshot (`moonshot.balance` only),
sends a bearer Token Plan key for `minimax.plan`,
`minimax.subscription` and `minimax.tokenUsage`, and the raw API key (no `Bearer` prefix, matching
the vendor client) for `glm.plan` (`headersFor()` supports `bearer` and `raw`). Qwen fixtures come
from `scripts/capture-qwen-fixtures.mjs` (official OAuth device flow once, opens the verification
URL, writes fund-account and both Token Plan fixtures; access token stays in memory, console token
redacted). Never hand-write a Qwen fee payload or reuse a token response as fixture. QwenCloud
(`qwen-global`) has no fixture yet — its CLI contract is not live-verified; no hand-written fixture.

Sanitization preserves structure but zeroes financial fields (`balance|cost|amount|cash` → `0`/
`0.00`) and redacts secret-shaped values. Plan price tags (`*_price_tag`, `instruction`) are public
list prices, not account data, so `price` is not in the field list and subscriptions keep them.
`scripts/sanitize.mjs` does both; `scripts/secret-patterns.mjs` shares credential patterns with the
shipped-files guard, so one addition covers fixtures and VSIX. Fixtures prove *shape*, never real
balances.

## Testing

Vitest runs `src/**/*.test.ts` and `scripts/**/*.test.ts` with each test colocated beside its
source. Tests use no real credentials and no live provider account — mock `fetch` and drive
providers through fixtures. Run via `npm test` / `npm --prefix mcp test` (both use
`scripts/run-vitest.mjs`; see Gotchas). Root `include` does not reach `mcp/src`, so MCP tests only
run under `npm --prefix mcp test`.

`tsconfig.json` is strict plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; index
access and optional assignment need explicit handling.

## Commits

Every commit is authored by AlexMultiAgent only. Never add a `Co-Authored-By:` trailer naming
Claude or any other assistant — GitHub lists trailer authors as repository contributors.

Conventional prefixes: `feat:`, `fix:`, `docs:`, `refactor:`, and `chore(release): vX.Y.Z` for
version bumps.

`CHANGELOG.md` opens each release section with an English summary from 0.4.24 on (earlier entries
are Chinese-only); the release gate reads the newest `## X.Y.Z` heading, which must match the
version exactly.

Release tags are annotated `vX.Y.Z` on the commit writing that version's `CHANGELOG.md` section.
The version bump is `npm version X --no-git-tag-version` (moves `package.json` and
`package-lock.json` together; all three must agree). If release content changes after the bump,
regroup commits before tagging (`git reset --soft HEAD~n`, then fix → docs → `chore(release)`);
the tag must land on the changelog commit and the release gate compares the tag with `HEAD`.

## Reference

- `docs/superpowers/specs/` — design specs:
  - `2026-11-16-quota-deck-cn-design.md` — product design, deferred capabilities and gates (§4.5);
    where it disagrees with code, code wins.
  - `2026-11-17-quota-deck-icon-design.md` — generated marketplace icon
  - `2026-11-18-quota-deck-activity-bar-design.md` — Activity Bar overview intent
  - `2026-11-20-qwen-token-plan-design.md` — Qianwen device flow, credential route, dropped AK/SK
  - `2026-11-23-quota-deck-tooltip-reset-countdown-design.md` — countdown semantics (§4–§5 wording
    superseded in v0.4.2; the rest holds)
  - `2026-12-04-quota-display-fixes-design.md` — weekly percentage and status-bar countdowns
  - `2026-12-11-quota-deck-glm-design.md` — GLM Coding Plan integration
  - `2026-12-11-mcp-zh-tw-language-design.md` — MCP `language` input names a bundle, not a locale
  - `2026-12-19-tone-thresholds-dashboard-legend-design.md` — thresholds and dashboard legend
  - `2026-12-25-critical-threshold-design.md` — configurable critical threshold, DeepSeek zero-warning
- `docs/contracts/` — verified response contract per provider; read before changing a parser
- `docs/superpowers/plans/` — historical plans (structure has drifted)
- `MiniMax-AI/cli` (`src/output/quota-table.ts`, `src/utils/quota.ts`) — upstream raw quota fields;
  read with `gh api repos/MiniMax-AI/cli/contents/<path> --jq .content | base64 -d`.
