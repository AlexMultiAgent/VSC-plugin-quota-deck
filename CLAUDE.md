# QuotaDeck CN

Read-only VS Code extension (`alexmultiagent.quota-deck`) that shows MiniMax / DeepSeek / Qwen /
GLM quota, balance, usage and reset windows in the status bar, a hover tooltip, an Activity Bar
overview tree, and an optional dashboard. It never proxies model requests and never provides chat
completion.

## Commands

Node ≥ 22.14 and a local Chrome install (only `npm run screenshots` needs Chrome). Run
`npm install` once at the repo root; the MCP package keeps its own lockfile.

```bash
npm run typecheck        # tsc --noEmit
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

`guard:package` reads `dist/extension.js` and `dist/webview.js` and runs `npx vsce ls`, so it is
**not** a standalone check — run `npm run build` first. `npm run package` does this for you.

`npm run package` writes `quota-deck-<version>.vsix` to the repo root; it does not publish.
`node scripts/release-gate.mjs --static` runs every gate check except the tag comparison; CI runs
that form, because on `main` the tag is always behind HEAD. The full gate runs inside
`npm run package`. Test files and `src/test/**` do not count as shipping, so a fixture or test-only
change needs no version bump.
Pushing a `v*` tag runs `.github/workflows/publish.yml`, which re-runs typecheck, tests and
`npm run package`, then publishes that VSIX through Marketplace Trusted Publishing
(`npx @vscode/vsce@4.1.1 publish --oidc`, no PAT) and attaches the same VSIX to a GitHub Release named
after the tag. The publisher's Trusted Publishing policy must name this repository and workflow.
The same job also publishes the VSIX to Open VSX with `npx --yes ovsx@1.5.0 publish`. When
`OVSX_PAT` is set, it passes the namespace-scoped, publishing-only token only through `env:`
(never the command line); when the secret is absent and the runner supplies an OIDC ID token,
`ovsx` falls back to Open VSX trusted publishing automatically. Its post-publish scanner can
quarantine a version without failing the CLI — a new namespace/extension pair stays inactive
until the namespace has an OWNER — so verify the Open VSX listing, not the command's exit code.
Publishing by hand is `npx vsce publish --packagePath quota-deck-<version>.vsix` with a Marketplace
PAT (`VSCE_PAT`). A successful "Publish to the Visual Studio Marketplace" step does not mean the
version is visible: the public listing lags the publish by several minutes while the gallery
validates the VSIX (measured 4–5 minutes; Open VSX appears in about 2). Verify with
`npx --yes @vscode/vsce@4.1.1 show alexmultiagent.quota-deck` (or the
gallery `extensionquery` API) before announcing the release.

`gh` talks to `api.github.com`, so `gh run list --workflow=publish.yml` and
`gh run watch <id> --exit-status` work and are how to confirm the publish job succeeded.
This machine's git route to `github.com` changes with the office network: try HTTPS first and fall
back through the SSH forms. The order, the fallbacks and the local paths live in
`CLAUDE.local.md`, which is not checked in.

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
  providers/     one folder per vendor class (four folders, seven providers — MiniMaxProvider is
                 instantiated for both minimax-cn and minimax-global, GlmProvider for both glm and
                 glm-global, and QwenCloudProvider for qwen-global); each owns its endpoints,
                 credentials, request signing and parsers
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

The status bar, the hover tooltip, the Activity Bar tree (`presentation/overview/`) and the dashboard
all render the *same* coordinator snapshot. `refreshAll()` is the main paint path but not the only
one: the startup block after `scheduler.start()` paints every surface from the cache before the
first refresh, `switchProvider` repaints only the status bar and tooltip, and `openDashboard`
repaints the dashboard before refreshing. A new surface needs a paint line in `refreshAll()` **and**
in the startup cache block, or it stays empty until the first refresh and then lags the rest.

When the dashboard cannot be opened at all, `openDashboard` degrades to a Quick Pick built by
`buildFallbackItems()` (`presentation/quickPickFallback.ts`): each provider is listed with its
balance, or with its tightest window, or with `—` when it has no value yet.

The configure flow is split into two named entries. `quotaDeck.configureProviders` runs
`runOnboarding(..., 'domestic')` (MiniMax CN, DeepSeek, Qwen, GLM) and
`quotaDeck.configureProvidersInternational` runs `runOnboarding(..., 'international')`
(MiniMax Global, DeepSeek, QwenCloud, GLM (Z.ai)). DeepSeek is one global provider, so both
scopes offer it. `runOnboarding(writer, t, configured, scope)` filters the Quick Pick and its
pending-provider summary by scope, and "Configure another" keeps the scope; the default `'all'`
scope is used only by the `openDashboard` no-credential first-run gate. The two entries appear in
the command palette, the dashboard action row (`dashboard.configureProviders` /
`dashboard.configureProvidersInternational` and the `configure` / `configureInternational`
webview messages), the first-run notification (`welcome.configure` /
`welcome.configureInternational`) and the empty overview tree (`configureProviders` /
`configureProvidersInternational` actions mapped in `presentation/overview/provider.ts`). Adding a
third configure surface means wiring all four of those places. `quotaDeck.configureGlm` asks which
platform first (BigModel or Z.ai), the way `configureMiniMax` asks for the MiniMax region.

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

The MiniMax status-bar segment prints the five-hour pool as the segment's headline number
(`MM ⚠ 12% ⌚ 3h0m · 周 81%`) and takes its icon and colour from the tighter of the two windows. The
five-hour pool carries **no** short label: the segment already answers "how much can I use right
now", and naming the obvious number only widens it. The weekly window keeps `周` / `Week`, because
the second number needs to say which pool it is. A window view without a `shortLabel` is printed as
a bare share (`quotaWindowParts`); a window order that the status bar reads positionally is fixed in
the parser — GLM's `data.limits[]` arrives in server order, so `readGlmPlan` sorts it into
`fiveHour, weekly, toolMonthly`. The tooltip and dashboard keep the spelled-out `5 小时` / `每周`.
Each displayed window carries its own reset countdown after the percentage, using the tooltip's
clock glyph (`$(clock) 4m`). The same compact countdown lives in the hover card
(`src/presentation/tooltip.ts`); the dashboard spells the remaining time out instead
(`下次重置 <instant> · 剩余 4小时26分钟`, `dashboard/viewModel.ts`), and the Activity Bar tree keeps the
absolute reset instant only (`overview/model.ts`) — the tree is not a countdown surface. It
is computed from the paint-time `now` (tests pass a fixed clock), so its precision follows
`refreshIntervalSeconds`. The **weekly** window is the exception: it resets on a fixed calendar
boundary, so its countdown would only widen the segment — the tooltip, the dashboard and the tree
still show when the week refills. The **Qwen** segment carries no countdown at all: its plan
remaining is the one number the segment answers, and a second one only widens it. The status bar
marks a stale value with `statusBar.stale` (`过期` / `Stale`); the other surfaces use the longer
`state.stale` (`数据已过期`). An expired sign-in is the one staleness the user can act on, so it
gets its own wording everywhere: `state.loginExpired` (`登录已过期`) in the tooltip, the Activity
Bar tree, the dashboard and the connection report, `state.loginExpiredHint` (the same plus what to
do) in the tooltip row and the dashboard message, and `statusBar.staleLoginExpired` (`🔑过期`) in the
status bar. The `reason` on a `stale` state is the `MessageKey` of the error that replaced it, so a
surface can tell an expired sign-in from a network failure; `staleStateLabel()` and
`staleStateMessage()` in `src/presentation/display.ts` are the shared checks. A segment whose
primary quota capability failed without a usable percentage uses the `warning` tone and an error
icon; it must never read as healthy green.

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

**The DeepSeek segment's colour follows the remaining balance.** DeepSeek has no quota
percentage, so it gets its own amount thresholds: `quotaDeck.statusBar.deepseekWarningAmount`
(default 10) turns the text orange at or below that amount and
`quotaDeck.statusBar.deepseekCriticalAmount` (default 3) turns it red; above both it stays green.
The amount is the primary-currency balance the segment prints (yuan for CNY); `readSettings()`
clamps both at zero and pulls a critical value above a non-zero warning amount down to it. Setting
the warning amount to 0 switches only the orange band off: the critical amount is left alone so
the red warning still works. Peak hours
(09:00–12:00 and 14:00–18:00 Beijing on working days, from the pricing calendar) mark the segment
with `$(flame)` instead of recolouring it; an `unavailable` period (calendar out of coverage)
still prints its text label so a missing flame cannot read as off-peak. The hover tooltip paints
the period orange and marks peak with the colored `🔥` emoji (`pricingPeriod` in
`src/presentation/tooltip.ts`), pairing with `🌙` for off-peak; both period labels stay emoji so
neither depends on the row's text colour (unlike the status bar's `$(flame)` codicon, which
inherits the segment foreground). The dashboard badge takes its colour from `hoursState`; the
amount thresholds apply to the status bar segment only.

**GLM's billing period is marked the same way.** GLM Coding Plan peak is Monday–Friday
14:00–18:00 Beijing time; off-peak settles at half the base credit deduction and weekends are
entirely off-peak (`docs/contracts/glm.md`; `src/providers/glm/period.ts`, a pure clock
computation — no calendar, no expiry, no release gate, unlike DeepSeek's pricing). The segment
keeps the quota severity tone at peak and only appends `$(flame)` (peak-only; off-peak adds
nothing), so a healthy window at peak is still green with a flame rather than an orange warning
that would be indistinguishable from a low-quota warning. The tooltip paints the period row on
the GLM card, the dashboard sets `hoursLabel`/`hoursState` from `glmPeriod`, and the Activity Bar
tree lists a `provider:glm:pricing` row. The dashboard model carries GLM's period separately from
DeepSeek's (`glmPeriod` in `DashboardOptions`): the two vendors' windows differ (DeepSeek adds
holidays; GLM does not), so each surface takes both values and uses the one for the provider it
renders.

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
`today | yesterday | last7 | last30 | thisMonth | lastMonth`). The range flows through
`coordinator.refreshAll(range)`, `provider.fetchSnapshot(signal, range, timeZone)` and
`SnapshotCache.load/save(providerId, range)` — the cache key is
`quotaDeck.snapshot.<providerId>.<range>`, so every range has its own cache entry. Only MiniMax
consumes the range; DeepSeek and Qwen ignore it. Choosing a range in the dashboard calls
`selectRange()` in `src/extension.ts`, which re-runs the whole `refreshAll()`.

`Coordinator.refreshAll()` runs at most one range at a time. A request for another range while a
run is active is queued; only the latest requested range runs, and callers waiting on a superseded
range adopt the latest run's result. After each provider fetch the coordinator converts a
per-capability `failed` state into `stale` using the cached snapshot for the same range, so the
last good value survives the failure and is written back to the cache as stale. `refreshAll()` in
`src/extension.ts` also keeps a generation counter: an older result that arrives after a newer
refresh, or after a range switch, must not paint.

`src/core/cache.ts` persists the **parsed** snapshot in `globalState`, not the raw provider payload.
Changing how a provider parses a field therefore changes the meaning of every snapshot already on
disk, and the cache is painted at startup before the first refresh lands. The cache drops what it no
longer trusts — `withoutRetiredCapabilities()` for retired DeepSeek and MiniMax capabilities,
`withoutLegacyMiniMaxPlan()` for a plan cached under the old count rule or with a scaled weekly
percentage (new plans carry `weeklyPercentBasis: 'total'`) — so a parsing change needs its own rule
there, or a stale number reaches the UI before the first refresh replaces it.

A flag derived from *other* fields needs no cache rule at all: derive it when the snapshot is
**read**, not only when it is parsed, so a snapshot cached before the flag existed still reads
correctly when the cache is painted at startup. `withAvailability()` in
`src/providers/minimax/shape.ts` is the pattern. Snapshot data is also partial at runtime —
hand-built test data and old caches omit fields the type declares — so a reader must tolerate a
missing field instead of trusting the type.

The cache also expires by **age**, not only by failure. `SnapshotCache.load()` reads a snapshot
older than `DEFAULT_SNAPSHOT_MAX_AGE_MS` (ten minutes) back as `stale`, keeping the value and the
original `fetchedAt`. Without it a snapshot from a previous session is painted in green as if it
were live, which is a claim the data cannot support. The age is judged when the snapshot is
**read**, so an old cache on disk reads correctly without a rule per parsing change. The floor in
`src/extension.ts` keeps the limit above twice the refresh interval, so a user who slowed the
refresh down does not watch every snapshot expire.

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
`positive | warning | critical`) used by the status bar, the hover tooltip, the dashboard and the
Activity Bar tree. The `warning` line follows `quotaDeck.statusBar.warningThresholdPercent` (the
setting sits under the `statusBar` group — `quotaDeck.warningThresholdPercent` does not exist),
defaults to 10 %, accepts 4 to 99; the `critical` line follows
`quotaDeck.statusBar.criticalThresholdPercent`, defaults to 3 % (`CRITICAL_THRESHOLD_PERCENT`),
accepts 0 to 99, is clamped to the warning threshold, and at 0 keeps only a 0 % window red. The
critical argument is **required** so a surface that forgets it is a compile error instead of
silently falling back to the old fixed 3 % floor. There is deliberately no fourth stage: the old
50 % yellow `caution` band was neither configurable nor described by the setting, so a window at
45 % read as a warning nobody could tune away. The thresholds apply to every percentage the
extension shows, including the Qwen Token Plan windows; the status bar's DeepSeek balance has its
own amount thresholds and guards (see above) instead of a percentage.

The hover tooltip draws its quota track as text, not CSS: VS Code strips much of the styling in a
hover, and a bar that disappears is worse than a plain one. Every track is 16 cells wide — the
filled part is U+25B0 `▰` in the severity colour, the empty part U+25B1 `▱` — so the *shape* carries
the value even when the colour does not survive. An empty part drawn as a solid block made every
quota level look like a full bar, which is how a 3 % window came to read as 100 %. The two glyphs
must also have the **same advance width** in the font that renders the hover, or every row gets a
different track length: the workbench font is proportional, and Chromium measures U+25A0 `■` at
11.2 px against U+25A1 `□` at 7.9 px and U+25A2 `▢` at 13.0 px — no hollow square matches the solid
one, so a hollow cell always shifts the track. `▰` and `▱` are the matched pair: a parallelogram
and its hollow twin come from the same box in the same font, so they share an advance width in
every stack measured (system-ui, Segoe WPC, Segoe UI, Consolas, generic sans-serif), where `█` and
`░` drift by 30.3 px in the system-ui stack. This is also what the reference MiniMax Status
extension draws. Measure a candidate pair with headless Chromium's `canvas.measureText()`, never
with the font file's own metrics — the browser picks the fallback font per glyph.

An empty window is labelled rather than shown as a bare 0 % (`已用尽` / `Exhausted`), and a window
that another exhausted window holds back keeps its own number and gains a marker
(`受每周额度限制` / `Blocked by weekly quota`). The decision lives in one shared helper,
`quotaStateText()` in `src/presentation/display.ts`, not in each surface. Every quota row uses it,
Qwen Token Plan windows included.

`src/core/capability.ts` reads capability data in a typed way. Presentation code imports the
provider's exported types and reads through `capabilityValue`, never a hand-written `as` cast.

`src/providers/endpoints.json` is the single source for every endpoint URL and credential
environment variable. The extension, `scripts/capture-fixture.mjs` and
`scripts/capture-qwen-fixtures.mjs` all read it, so a changed endpoint can never leave a capture
script pointing at a URL the extension does not call. It is JSON rather than a `.ts` module because
the capture scripts must read it without importing anything from `src/`. Qwen has no environment
credential in the extension: its management token is obtained through the device flow and lives
only in Secret Storage. The MCP package still reads `QWEN_MANAGEMENT_TOKEN`, whose name is the
`qwen.managementTokenEnv` entry in `endpoints.json`. `scripts/endpoints.test.ts` asserts that every
endpoint id a provider source mentions exists in `endpoints.json`. QwenCloud has no environment
credential either: it is configured by installing `bl`.

QwenCloud (`qwen-global`) is the one provider that runs an external CLI. Its quota comes from the
official `bailian-cli` (`bl`) that the user installs and signs in to (`npm install -g bailian-cli`,
`bl auth login --console --console-site international`); the extension stores no credential for it,
probes `bl` on `PATH` on every `refreshAll()` (`refreshQwenCloudConnection` in `src/extension.ts`)
and maps the result to `qwen.tokenPlan` with a `fiveHour`, `weekly`, `monthly` window order.
`src/providers/qwen/blcli.ts` holds the fixed argv, the JSON parser (`≤ 1` ratio vs `> 1`
percentage), the auth-error matcher and the Windows `.cmd` shim → `bailian.mjs` resolution; never
pass user input to the CLI or read `~/.bailian/`. The setup dialog lives in
`presentation/qwenCloudSetup.ts` and is shown when onboarding picks QwenCloud or a refresh still
reports no working CLI. MCP builds a `BailianCli` from the process `PATH`, so a report with no
environment reports `qwen-global` as not configured. See `docs/contracts/qwen.md` for the
unverified CLI contract.

`mcp/` is a standalone Node package (`quota-deck-mcp`) that bundles `src/core`,
`src/providers`, and the vscode-free presentation/localization modules it reuses
(`dashboard/viewModel`, `display`, `labels`, `quotaTone`, `localization`) to expose the same
snapshots over MCP. Its whole surface is one tool, `get_quota`, whose optional `provider`,
`range` and `language` inputs filter the report; it returns the rendered markdown and the raw
JSON side by side. It is excluded from the VSIX by
`.vscodeignore`, keeps its own lockfile, tests and esbuild config, and is not covered by the root
`typecheck`/`test` commands — run `npm --prefix mcp …` for it. It reads credentials from
environment variables only (`MINIMAX_CN_TOKEN_PLAN`, `MINIMAX_GLOBAL_TOKEN_PLAN`,
`DEEPSEEK_API_KEY`, `QWEN_MANAGEMENT_TOKEN`, `GLM_API_KEY`, `ZAI_API_KEY`, plus the local
`bailian-cli` on `PATH` for `qwen-global`, which has no environment variable), never from Secret Storage, and its
bundle must stay free of `vscode` imports. CI greps `mcp/dist/index.js` for a `vscode` import and
fails the build if one appears. Its `language` input names a bundle rather than a locale:
the eleven bundles the extension ships (`en-US | zh-CN | zh-TW | ja-JP | ko-KR | es-ES | fr-FR |
pt-BR | nl-NL | tr-TR | az-AZ`), and a value that names no bundle is rejected with the accepted ones
listed rather than falling back to English. `src/core/languages.ts` is the single list of bundle
identifiers; `mcp/src/languages.ts` imports it, and both the tool's schema and the CLI read it, as
do the setting validation, the runtime resolver, the dashboard protocol and the webview.
`zh-HK`, `zh-MO` and `zh-Hant` are not bundles: they are the display locales VS Code reports, and
the extension's `resolveLanguage()` maps all of them to `zh-TW` (the same prefix mapping sends
`ja`/`ko`/`es`/`fr`/`pt`/`nl`/`tr`/`az` display languages to their bundle). The bundle also records the extension
release it was built from: `mcp/build.mjs` defines `__QUOTA_DECK_EXTENSION_VERSION__` from the root
`package.json`, and `mcp/src/server.ts` exports it as `EXTENSION_VERSION`, so the two packages are
never mistaken for the same build. The npm package is `quota-deck-mcp`; its first version was
published by hand, because npm requires the package to exist before a trusted publisher can be
configured (see Gotchas). The published tarball carries only
`dist/index.js`, the README, the LICENSE and the NOTICE, so a source map must never be re-included.
`npm publish` reads the package in the **current** directory — `npm --prefix mcp publish` would
publish the extension instead — and this machine's npm registry is a mirror, so a publish has to
name `--registry=https://registry.npmjs.org` explicitly.

`mcp/README.md` is the package's own landing page, so it carries the install instructions for the
published package. While the first version was still pending it said the package was not on the
registry; that note was removed in the same change that published it.

The MCP package has its own version line and its own tag prefix: `mcp-v<version>` publishes
`quota-deck-mcp@<version>`, and the tag must equal the version in `mcp/package.json` (the workflow
rejects a mismatch), while the extension's `v*` tags stay the VSIX's business. Its publishes go
through npm's **trusted publishing** (OIDC), not a token — see Gotchas.

`src/presentation/dashboard/protocol.ts` validates every host↔webview message against an
exact-key schema — including the range selection the webview sends back. Extend that validator
whenever a message shape changes. The module is compiled into **both** bundles: the extension
validates what the webview sends (`isWebviewMessage`) and the webview validates what the host
sends (`isHostMessage`). A new dashboard model field therefore touches four places — the model
interface, the validator's key list and type check, the builder in `viewModel.ts`, and the
renderer in `webview/render.ts`.

The dashboard webview owns no translated strings: `presentation/dashboard/locale.ts` builds a
`DashboardLocalization` payload, the panel injects it as `data-` attributes and also sends it as
the `locale` host message, and the webview falls back to those attributes — and finally to
English — until the message arrives. A new webview string needs four edits: the message key, both
bundles, the `DashboardLocalization` payload, and the protocol validator.

The dashboard panel registers a `WebviewPanelSerializer` (`onWebviewPanel:quotaDeck.dashboard`)
and `DashboardPanel.restore()` reattaches the restored tab, repaints it from the current snapshot,
and refreshes. Without it a window reload leaves the restored DOM showing pre-reload values with
no host listener, while the status bar and other surfaces keep updating.

**The dashboard's history section hides when the MiniMax ledger holds no usage record.** The
parser sets `hasAnyUsageRecord` on `MiniMaxTokenUsage` for any non-purchase record with a readable
timestamp, wherever it falls in the fetched pages; the view model turns that — or the range's own
`hasUsageRecords`, the fallback for a snapshot cached before 0.4.35 — into
`DashboardModel.hasAnyHistory`, and the webview renders the history section only when it is true.
The selected range alone must never be the switch: a record outside the range keeps the section
and its range buttons, the only way to reach a wider range. A failed usage fetch with no cached
value also hides the section.

**The dashboard carries a legend under its action row.** The three quota-colour labels print the
effective threshold — `warningThresholdPercent` and the configured `criticalThresholdPercent`
(defaulting to `CRITICAL_THRESHOLD_PERCENT`) — not literals, so a user who raised the threshold
sees their own number. Its CSS variables are the same
ones `.meter-value.is-*` uses, so a palette change moves both; the peak / off-peak row appears only
when a provider card carries an `hoursLabel` (DeepSeek or GLM). Legend strings are model-carried in
`DashboardLabels`, not `DashboardLocalization`: that payload is only the loading-state text shown
before a model arrives.

### Marketplace discovery

The Marketplace's search ranking is dominated by the **displayName**, and the keywords contribute
far less than they look like they should. Measured against the live `extensionquery` API: for
`quota monitor`, the 21 extensions whose title contains that phrase occupy the first 21 slots, and
extensions with 2 installs outrank ones with 40 — so a competitor whose title carries the phrase
beats us regardless of its install count. Two of our own queries are decisive: `quwen quota` and
`minimax quota` rank us first because our title names those products, while `usage tracker` and
`balance monitor` rank us nowhere because our title said neither. Keep the displayName's product names at the front (four since v0.4.41: MiniMax, DeepSeek, Qwen,
GLM) and the category phrases (`Quota Monitor`, `Balance Monitor`, `Usage Tracker`) contiguous in
it; the brand name goes last, where it costs nothing.

The manifest declares **64 keywords** since v0.4.41 (51 from v0.4.36, rotated in v0.4.39–v0.4.41),
so the earlier note that the list was capped at 30 entries and a 31st keyword was dropped no
longer describes `package.json`. Every slot must come from a fresh-index measurement: the
0.4.39–0.4.41 passes dropped terms that ranked outside the top 50 (or were already in the title)
and added measured terms (`llm quota`, `余额查询`, `额度预警`, `通义千问余额`, `用量统计`, …).
Pure Chinese phrases are indexed normally (`深度求索`, `智谱额度`); a **mixed Chinese-and-Latin
query loses its Chinese part**: `千问 api` returns REST-API testing tools and no quota extension
at all, so never spend a keyword slot on a mixed-script phrase.

Measured 2026-12-14 after GLM support: `glm quota` ranks **first on the title alone** — 13
installs beat a 549-install competitor whose title lacks the pair, confirming the title rule for
GLM — while `glm coding plan` ranked nowhere because two competitors carry it in their *titles*,
and `智谱额度` returned **zero results marketplace-wide**, making us its only result the way
`深度求索` did. `minimax quota` is third (a 22 k-install "MiniMax (coding)" title match beats us):
a title match with real installs is not ours to win back with keywords.

On 2026-12-17 the gallery's text search served a **stale snapshot**: across `python`,
`claude code`, `ai`, `quota` and `copilot` the newest `lastUpdated` was 2026-12-03 while the
detail query (`filterType: 7`) returned 2026-12-15, and our search entry still reported 0.4.6 —
so ranks measured that day are unusable. The index was fresh again by 2026-12-21 (the v0.4.39
audit found all 51 keywords inside the top 50), and the current 64 slots come from the
v0.4.39–v0.4.41 fresh-index measurements, with the 2026-12-25 v0.4.44 audit swapping the two
dead slots (`deepseek`, outside the top 50, and `balance`, rank 27) for the zero-result
`深度求索余额` and `大模型余额监控`. `node scripts/marketplace-audit.mjs` compares the
listing's detail record with its search snapshot and ranks the keyword set; run it before any
keyword change and only trust the ranks when it reports the index as fresh.

The Marketplace renders **one** README and does not localize it: the `Details` asset returns the
same `README.md` whatever `Accept-Language` says, and `README.en.md` is never used there. That is
why `README.md` is one bilingual file with the English half first — the English keywords bring
international search traffic, and a Chinese-only landing page loses it. The screenshots carry the
same lesson: their editor background is a source file, not prose, so no screenshot mixes one
language's chrome with another language's prose.

## Invariants

These are product and security rules, not implementation details — do not trade them away.

- **Credentials live only in VS Code Secret Storage** (`context.secrets`). Never in settings, global
  state, logs, or webview HTML. `scripts/release-gate.mjs` fails `npm run package` if `package.json`
  declares any setting matching `/cookie|secret|password|token|apikey|session/i`.
- **Only API credentials are used — never a browser session.** Since v0.2.11 the web-session Cookie
  path is gone: MiniMax uses the Token Plan key, DeepSeek the API key, and Qwen uses only the
  official Qianwen management OAuth token for both its account balance and the Token Plan.
  `CREDENTIAL_KINDS` in `src/core/types.ts` still lists `session-token` and `web-cookie`, but no
  provider reads them — `src/presentation/credentials.ts` only *deletes* the legacy secrets. The
  `management-token` kind is an OAuth access token from the platform's official device flow, not a
  browser cookie, and it is obtained only by the `quotaDeck.loginQwen` command.
- **A credential belongs to one provider, and a foreign one is refused.** The providers issue
  distinguishable keys (`sk-cp-` / `sk-api-` for MiniMax, `sk-` + 32 hex for DeepSeek, `sk-sp-`
  for Qianwen, 32 hex + `.` + a secret for GLM), so a key pasted into the wrong prompt is caught
  at the input box by `src/providers/credentialShape.ts` instead of being stored and later
  reported as an authentication failure for a provider the user never configured — while the
  provider the key really belongs to stays invisible, because it has no credential of its own.
  A key whose shape nobody recognises is always accepted. A stored foreign credential is named in
  the failure message (`error.foreignKey.*`), so an install that already holds one says which
  provider it belongs to.
- **A failed fetch is a state, not a number.** Capability states are `ok | stale | unconfigured |
  unsupported | failed`. Never substitute `0` or `0.00` for missing data — the UI must say why.
  A refresh that fails while a previous value survives becomes `stale`, which keeps the value
  visible and says it is out of date.
- **Currencies are never added together.** Token counts are currency-independent and may be
  summed; monetary amounts may not. Keep one row per currency and label the currency.
- **Provenance is explicit, and everything shown today is account data.** The tooltip and the
  Activity Bar tree label each card 账户实时数据. No local estimate or token-derived price is
  surfaced, and the credential type is deliberately not shown. A future estimated value must carry
  its own label — never let it borrow the account one.
- **Qwen uses one credential for both the balance and the Token Plan.** The management token from
  `quotaDeck.loginQwen` queries the fund account directly with
  `BssOpenAPI-V3.GetFundAccountAvailableAmount` at `cli.qianwenai.com/data/v2/api.json`, then issues
  a console token for the Token Plan calls at `cs-data.qianwenai.com`. There is no Alibaba Cloud
  AccessKey path; `access-key-id` / `access-key-secret` remain only as legacy secrets for
  `quotaDeck.clearCredential` to delete. The fund-account response has no `MybankCreditAmount`, so
  the 网商信控额度 row is retired; `QuotaAmount` supplies the 额度上限 row. An `sk-sp-…` Token Plan
  key cannot query quota. Model-level quota and consumption detail remain console-only and are not
  integrated; consumption detail needs the separate BSS bill APIs and pagination.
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
  stylesheet — VS Code's hover only honours inline `style` attributes, so a `t-muted` row renders
  like a plain one (measured: same foreground colour as the plain row). The header spans carry
  their own inline styles for the same reason: without them the brand, the badge and the heading
  run together as one run of plain text. `npm run screenshots` renders the real tooltip, so a
  defect like that shows up in the listing rather than staying hidden.
- **The `vscode` module is aliased in tests.** `vitest.config.ts` maps `vscode` →
  `src/test/__mocks__/vscode.ts`, a hand-written mock. If new code touches a VS Code API the mock
  does not implement, add it to the mock — do not import the real module.
- **Vitest 5 must be launched through `scripts/run-vitest.mjs`.** Vitest resolves its runtime from
  the process cwd, while the worker loads it through the canonical Windows path. When the cwd uses a
  lowercase drive letter (`d:\...`, as Git Bash does), Node evaluates the runtime twice and every
  `describe()` fails with `Cannot read properties of undefined (reading 'config')`. The wrapper
  launches `node_modules/vitest/vitest.mjs` through `realpathSync.native`; both `npm test` and
  `npm --prefix mcp test` use it. A direct `npx vitest` reproduces the crash on Windows.
- **TypeScript 7 has no compiler API entry point.** Its main entry exports only `version`; the
  compiler API is under `typescript/*` — since 7.1 `typescript/ast` (7.0 called it
  `typescript/unstable/ast`). `scripts/check-ui-localization.mjs` scans string and
  template tokens with `createScanner` — note `SyntaxKind.EndOfFileToken` is now
  `SyntaxKind.EndOfFile`. The root `tsconfig.json` needs `"types": ["node"]` because TypeScript 7 no
  longer auto-includes Node globals. Do not reintroduce a `typescript` 5.x import in `scripts/`.
- **The checkout is CRLF although the committed blobs are LF.** `core.autocrlf` is on, so a script
  that regex-extracts from a source file must allow `\r?\n`. `capture-screenshots.mjs` required
  `` `;\n `` and `npm run screenshots` failed until it accepted `\r?\n`.
- **Localization is a multi-file edit, and no UI text may be hardcoded.** Add the key to
  `src/localization/messages.ts`, then to every bundle: `en-us.ts`, `zh-cn.ts`, `zh-tw.ts`,
  `ja-jp.ts`, `ko-kr.ts`, `es-es.ts`, `fr-fr.ts`, `pt-br.ts`, `nl-nl.ts`, `tr-tr.ts`, `az-az.ts`.
  `MessageBundle = Record<MessageKey, string>` makes a missing bundle key a compile error.
  `quotaDeck.language` selects the bundle (`auto` follows `vscode.env.language`; `zh-TW`, `zh-HK`,
  `zh-Mo` and `zh-Hant` resolve to Traditional, and `ja`/`ko`/`es`/`fr`/`pt`/`nl`/`tr`/`az` prefixes
  resolve to their bundle, with everything else falling back to English); any `quotaDeck.*`
  configuration change re-resolves the translator and re-runs `refreshAll()`. It controls only the
  runtime surfaces (status bar, tooltip, tree, dashboard, MCP); manifest strings (command titles,
  setting descriptions, walkthrough, viewsWelcome) come from `package.nls*.json` and follow the
  VS Code display language. **Adding a language**
  also touches `core/languages.ts` (`RESOLVED_LANGUAGES`, `Language`, `ResolvedLanguage`, the one
  list imported by `localization/index.ts`, `dashboard/protocol.ts`, `dashboard/webview/main.ts`
  and `mcp/src/languages.ts`), the `localization/index.ts` bundle map and `resolveLanguage` prefix
  map, the `package.json` enum/enumDescriptions and a new `package.nls.<locale>.json` plus its
  runtime bundle. `npm run check:i18n` fails the build on any Chinese string literal in a production
  source, so a label written straight into `tooltip.ts` breaks the build. `npm run check:locales`
  validates **every** `package.nls*.json` against the default bundle, and `displayName` /
  `description` are `%extension.displayName%` / `%extension.description%` placeholders pinned by
  `scripts/locales.test.ts`.
- **The DeepSeek pricing calendar expires.** `scripts/release-gate.mjs` fails the build when
  `coverageEnd` in `src/providers/deepseek/pricing-calendar.json` is under 30 days out. Extend
  `coverageEnd` and `holidays` before it lapses. `.github/workflows/calendar.yml` warns at 60 days
  and opens or updates a maintenance issue; `node scripts/check-calendar.mjs` is the same check
  locally. Peak windows are UTC Monday–Friday `01:00–04:00` and `06:00–10:00`; weekends and
  Chinese public holidays are entirely off-peak.
- **A version bump is required only when the change ships.** `scripts/release-gate.mjs` checks that
  the `package.json` version, the `package-lock.json` version and the newest `## X.Y.Z` heading in
  `CHANGELOG.md` agree, and that `v<version>` either does not exist yet or still points at HEAD.
  When the tag is behind HEAD, the gate compares the two commits and fails when a changed file
  ships in the VSIX: `src/`, `media/`, `package.json`, `package-lock.json`, `package.nls*.json`,
  `README.md`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `esbuild.mjs`, `.vscodeignore`.
  A docs-only commit — `CLAUDE.md`, `docs/**`, `scripts/**`, `.github/**` — packages under the
  current version. A `package.nls*.json` edit is a shipped change, not docs-only.
- **The `minimatch` override is load-bearing, and its floor must rise with the advisories.**
  `@vscode/vsce@4.1.1` requires `minimatch@^10.2.6`, which is vulnerable (GHSA-g3hv-75wg-m249).
  `package.json` overrides it to `^11.0.10` (resolved 11.0.10) for that subtree. Dependabot
  cannot see the nested override, so its only route to a patched minimatch is to downgrade
  `@vscode/vsce` to 3.9.1, which reintroduces the vulnerable minimatch; `.github/dependabot.yml`
  therefore ignores the vulnerable minimatch ranges (`< 11.0.10`) rather than the whole
  dependency, so a patched release is not blocked. A new advisory that covers the pinned
  version must raise the floor, and `npm audit` in CI is what reports it — the CI step uses
  npm's default threshold (`low`), because the advisory that motivated the override
  (GHSA-3924-r96c-gp9w) is low severity and `--audit-level=moderate` would pass the very tree
  it exists to protect. `scripts/dependencies.test.ts` pins the floor, the resolved lockfile
  version, and the `@vscode/vsce` range so none of the three can drift silently.
- **`npm audit` needs a registry that implements the advisories API.** A mirror such as
  `registry.npmmirror.com` answers `[NOT_IMPLEMENTED]` for `/-/npm/v1/security/advisories/bulk`;
  both CI workflows pass `--registry=https://registry.npmjs.org`, and a local run needs the same
  flag.
- **The VSIX exclusion lists are manual.** A git-ignored directory is still packaged unless
  `.vscodeignore` excludes it *and* `scripts/package-contents.mjs` rejects it — the two lists are
  independent. The 0.4.7 build shipped 12 `tmp/` probe scripts because `.vscodeignore` lacked
  `tmp/**` and the guard only matched `tmp-` / `tmp.`. Both now reject `tmp/`, `tmp-*` and `tmp.*`;
  a new scratch directory needs an entry in both. Check with `unzip -l quota-deck-<version>.vsix`
  or, where `unzip` is not installed (this machine's Git Bash), `npx vsce ls --no-dependencies`.
- **The bot workflows declare permissions per job, and Scorecard declares none at the workflow
  level.** `permissions: {}` at the top of `scorecard.yml`, with `security-events: write` and
  `id-token: write` on the job, is the layout Scorecard requires: a workflow-level write makes the
  Scorecard API reject the upload ("global perm is set to write"), the workflow still goes green,
  and nothing is published — no badge and no alerts. A job-level `permissions:` block *replaces*
  the workflow-level one rather than extending it, so every job that reads the repository has to
  repeat `contents: read` itself.
- **The `paths` input of the CodeQL `init` step does not exist.** codeql-action v4 logs
  `Unexpected input(s) 'paths'` and ignores the value, so the scope has to live in a configuration
  file (`.github/codeql/`) that is passed through `config-file:`. The `category` of the SARIF upload
  must stay stable across the change: GitHub keys an alert by its category, so a renamed category
  orphans the alerts it already tracks instead of closing them.
- **Every `github/codeql-action` step must run the same version.** Dependabot opens one PR per
  action; merging `init` or `analyze` alone fails the CodeQL job with `Loaded a configuration file
  for version X, but running version Y`. `.github/dependabot.yml` groups the `github-actions`
  ecosystem so all steps move in one PR — keep that group.
- **A git pathspec in a job with `working-directory:` resolves relative to that directory.**
  `publish-npm.yml` runs in `mcp`, so `git diff -- src/core` matched `mcp/src/core` and the
  "bundled sources changed" guard never fired. Anchor such pathspecs with `:(top)`.
- **A new presentation module in the MCP bundle must join the watched list.** `publish-npm.yml`
  fails the publish when a module that entered `mcp/dist/index.js` is missing from its explicit
  `watched` list (`display.ts labels.ts quotaTone.ts dashboard/viewModel.ts quotaWindow.ts`) —
  the whole
  `src/presentation` directory is too wide to watch, because the webview's renderer and its
  panel are not in the bundle. Add the module to that list in the same change that pulls it in.
  The workflow also compares the bundled sources against the previous `mcp-v*` tag, so any change
  to `src/core`, `src/providers`, `src/localization` or a watched module requires an
  `mcp/package.json` bump before the next publish — the watched-list entry alone does not satisfy it.
- **The dashboard webview only trusts same-origin messages.** The extension host's message reaches
  the webview carrying the webview's own origin — `vscode-webview://<id>` on the desktop,
  `https://<id>.vscode-cdn.net` in vscode.dev — because the frame that relays it shares that
  origin. The check lives in `webview/hostMessages.ts` rather than in `main.ts` so that it can be
  tested without a DOM.
- **The settings manifest is pinned by a test.** `scripts/settings.test.ts` asserts the exact set of
  `contributes.configuration.properties`, that every one is `scope: 'window'` with a
  `%config.<key>.description%` `markdownDescription`, and that `statusBar.mode` carries two
  `enumDescriptions` while `providerOrder` is `uniqueItems`. Adding a setting means editing
  `package.json` *and* that test.
- **A registered command is not a reachable command.** `quotaDeck.clearCredential` once had its
  handler, its confirmation dialog and its tests, but was absent from `contributes.commands` and
  invoked by no surface, so no user could reach it. A command the user should reach needs both a
  manifest entry and a call site. `scripts/commands.test.ts` now asserts that every
  `registerCommand(...)` id is contributed with a `%command.*.title%` placeholder present in both
  `package.nls*.json` bundles.
- **`showInformationMessage` / `showErrorMessage` resolve when the notification is dismissed, not
  when it is shown.** The toast auto-hiding after a few seconds does not resolve them; only
  `onDidClose` does, so awaiting one before state-changing work can stall that work until the user
  clears the notification — possibly forever. `loginQwen` once awaited the success message before
  `extension.ts` reconnected the provider and refreshed, so a successful Qianwen sign-in stored the
  new token but left every surface on the old, expired one until the notification was dismissed.
  Fire-and-forget these messages (`void vscode.window.showInformationMessage(...)`).
- **The design spec gates the deferred capabilities.** `docs/superpowers/specs/2026-11-16-quota-deck-cn-design.md`
  §4.5 gates `minimax.points`, the DeepSeek usage capabilities, the dashboard charts and the Qwen
  model capabilities behind questions about the *provider*, not about effort. Each gate needs a
  captured fixture and a verified contract in `docs/contracts/` before the capability is scheduled.
  The extension accepts no browser-session credential, so none of them can be enabled by adding a
  cookie input.
- **Provider endpoints mix public and web APIs.** Qwen account balance and DeepSeek balance use
  public APIs. MiniMax's account endpoints are undocumented web APIs; the domestic plan,
  subscription and usage calls are now verified (`docs/contracts/minimax.md`), but the global host
  is not. Treat an unexpected response shape as contract drift to investigate, not something to
  paper over.
- **Never invent a provider payload.** A hand-written test payload only encodes the guess it was
  written from, so it cannot catch a misread field — the MiniMax video quota stayed inverted
  through several releases because the fixture that "proved" it was invented the same way. Capture
  the real response with `scripts/capture-fixture.mjs`, keep the confirmed semantics in
  `docs/contracts/`, and read that contract before trusting or changing a parser.
- **`current_interval_usage_count` is the count still left, not the count spent.** MiniMax
  reports the remaining count beside `current_interval_remaining_percent` in the same record, so
  a video allowance of 3 with a usage count of 3 is 3 remaining, not 3 spent. `readQuota()` in
  `src/providers/minimax/shape.ts` derives `remaining`, `used` and the percentage from it; a
  Token Plan key reports zero counts and only the percentage fields, which is why
  `remainingPercentSource` exists. The verified contract is in `docs/contracts/minimax.md`.
- **`minimax.points` is a retired capability.** The points endpoint needs a web-session Cookie, so it
  was dropped. `src/core/cache.ts` lists it in `RETIRED_MINIMAX_CAPABILITIES` and strips it from
  snapshots cached before the removal. Do not reintroduce it without a verified credential.
- **An empty weekly window blocks the 5-hour window.** MiniMax's text and voice models need both
  windows to have remaining quota, and refreshing the 5-hour window does not restore the week's
  usage, so a weekly percentage of 0 means the 5-hour balance cannot be spent. The extension marks
  the blocked window instead of hiding its number: the percentage stays, the row gains
  `受每周额度限制` / `Blocked by weekly quota`, and the status bar shows only the window that
  decides what can be used. The rule lives in `withAvailability()` in
  `src/providers/minimax/shape.ts` and is derived at read time, so a snapshot cached before the
  rule existed still reads correctly when the cache is painted at startup. The rule and its
  source are in `docs/contracts/minimax.md`.
- **The Qianwen management token is a device-flow token, not a Token Plan key.** The login command
  uses `t.qianwenai.com` with PKCE, queries the fund account at `cli.qianwenai.com/data/v2/api.json`
  with `BssOpenAPI-V3.GetFundAccountAvailableAmount`, exchanges the OAuth bearer for a console token
  at the same route, then queries `cs-data.qianwenai.com` with `consoleSite: "QIANWENAI"`. The
  official CLI has no refresh grant: an expired `expiresAt` means the user re-runs
  `QuotaDeck CN: 登录千问AI平台`. `per1MonthPercentage` is a **used** ratio in 0..1; monthly and
  weekly are independent. The verified contracts are in `docs/contracts/qwen.md`.
- **MiniMax credits, account balance, boosts, and unlimited windows are separate concepts.** The
  console's 积分 (credit balance) is not reachable with an API key: it comes from
  `/backend/account/token_plan_credit` (`balance_breakdown`), which the console calls with a Cookie
  session. The subscription response's `credit_info.total_credit` is a legacy field (0.00 on annual
  plans) and must not be surfaced as 积分; the dashboard and tooltip say the balance is
  console-only. The account balance comes
  from `/account/query_balance` (available / cash / voucher / credit / owed) with the same Token
  Plan key; the response has no currency field, so the provider labels CN amounts CNY and global
  amounts USD. `weekly_boost_permille` (1500 = 1.5×) reports extra weekly allowance the account was
  granted, but it is information only: the server's weekly percentage is already the remaining share
  of the weekly total, so multiplying it again produces impossible values (a boosted account read
  `131%` beside a saturated 100 % bar). Never scale a quota percentage by the boost;
  `formatWeeklyAllowance()` renders the weekly total and the multiplier beside the weekly row in the
  tooltip and dashboard (`周额度上限 150% · 1.5×`).
  The console reports the weekly allowance in base-100 points — `总额 150%` with a 1.5× boost and
  `已用 29%` leaves `(150 − 29) / 150 ≈ 80 %` — which is the share the extension shows. The official
  `MiniMax-AI/cli` multiplies the percentage for display (up to 200 %); do not copy that as our rule.
  The two displays therefore describe one window in different units — the console's `74% / 150%` is
  the consumed part of the 150-point allowance, and `150 − 74 = 76` points left is
  `76 / 150 ≈ 50.7 %`, the `50 %` the extension shows — so the extension has to show the total the
  share is taken of; a bare percentage is not reconcilable with the console's pair.
  A plan cached before v0.4.10 holds the scaled percentages and is dropped by `src/core/cache.ts`,
  which requires the `weeklyPercentBasis: 'total'` marker on a boosted plan.
  `current_weekly_status: 3` means unlimited, but when both totals are zero
  and both statuses are 3 the model is not in the plan — do not mark that as unlimited. An
  unlimited window renders as 无限 / Unlimited with no meter track, never as `0%` or `—`;
  `pickTightestWindow()` already ignores unlimited windows.
- **MiniMax rejects a credential with HTTP 200.** The refusal lives in `base_resp.status_code`
  (`1004` for a bad key), so `credentialRejection()` in `src/providers/minimax/provider.ts` runs
  before the shape parsers — otherwise a revoked key reads as a malformed response.
- **The MiniMax expiry has an epoch field.** `current_subscribe_end_time` is a locale date
  string such as `"07/06/2027"`, which `Date.parse` resolves to local midnight; read
  `current_subscribe_end_time_ts` instead and render it in `quotaDeck.timeZone`.
- **GLM's `percentage` is the share already used.** MiniMax's
  `current_interval_remaining_percent` is the share *left*; GLM's `percentage` is the share
  *spent*, so `remainingPercent = 100 - percentage`. Copying a parser from another provider
  without inverting it renders a 20%-used pool as "20% remaining", which looks entirely
  plausible. The two credit pools are also independent — MiniMax's rule that an empty weekly
  window holds the 5-hour window back is not carried over. `readGlmPlan` identifies windows by
  `unit`/`number`, not `type`: the weekly pool arrives as `6/1` on BigModel and `6/7` on Z.ai
  (`glm-global`).
- **GLM reports its errors inside an HTTP 200.** The envelope carries `code`, `msg` and
  `success`; `1000` and `1001` are the authentication codes and `500` means **this key draws on no
  Coding Plan allowance** — not necessarily that the account has no plan, because since 2026-10-16
  standard and plan keys are separate and a standard key still bills the account balance. It is
  `unsupported`, not `failed`; ask for a plan key before treating it as a contract failure.
  There is no key-accessible pay-as-you-go
  balance endpoint, so GLM has no balance row at all — the dashboard says where the balance is
  readable instead. The key reaches plan quota, consumption
  (`/api/monitor/credit-usage/activity`) and reset history
  (`/api/biz/customer-package-reset/list`), and four peer GLM extensions checked in 2026-12-14
  use the same routes and none of them reads a balance — see `docs/contracts/glm.md`. GLM also refuses a stored foreign credential **before** sending it, so a
  MiniMax key stored under GLM never reaches bigmodel.cn.
- **The npm package is published by OIDC, not by a token.** `mcp/` reaches npm through npm's
  trusted publishing: `.github/workflows/publish-npm.yml` runs on an `mcp-v*` tag, exchanges the
  runner's GitHub OIDC identity for a short-lived publish credential, and npm generates the
  provenance attestation automatically — no `--provenance` flag and no token in the repository. The
  trust configuration is created from the CLI (`npm trust github <package> --file <workflow>.yml
  --repo <owner>/<repo> --allow-publish`) because there is no Trusted Publisher form in the
  package's settings page; `--file` takes the **filename only**, not a path, and the file must
  already exist in `.github/workflows/`. Three npm rules shape the sequence: the **package must
  already exist** on the registry before a trusted publisher can be configured for it (so the very
  first version is published by hand), the account must have **2FA enabled** for `npm trust` to
  work, and a new configuration must complete its **first OIDC publish within two days** or it
  expires and has to be recreated.
- **Never satisfy an npm one-time password with a recovery code.** npm reads a recovery code used
  as `--otp` as an account-takeover signal and puts the account into a **72-hour read-only hold**:
  publishing, token creation and package settings all fail with "Your account has been
  temporarily suspended due to a recent security-sensitive action", while sign-in, browsing and
  installing keep working. The hold lifts by itself 72 hours after the triggering event and cannot
  be lifted early, and npm states the lift time (UTC) in the email it sends — there is no
  dashboard panel for it. The way to satisfy the requirement is the browser ceremony: run the
  command, open the `https://www.npmjs.com/auth/cli/...` URL it prints, complete the passkey or
  authenticator prompt there, and the CLI picks the result up on its own. A recovery code that was
  used or pasted anywhere is burned and must be regenerated afterwards, behind
  npmjs.com → Account → Modify 2FA.
- **The marketplace icon is generated.** `media/icon.png` comes from `npm run icon`; never
  hand-edit the PNG. The generator is deterministic, so a regeneration that shows a diff means the
  geometry changed. The release gate rejects an icon that is not 128 × 128.
- **The Marketplace screenshots are generated too.** `npm run screenshots` re-renders all six PNGs
  in `media/screenshots/` through the real tooltip, dashboard and tree renderers with demo data.
  The earlier hand-captured screenshots went stale for three weeks — a status bar with a reset
  countdown, a text quota track and a renamed DeepSeek period all shipped while the listing
  still showed the old UI — and a listing's only visual argument cannot drift. Re-run it after
  any change to a rendered surface, and never hand-edit a PNG.
- **The hover demo GIF is recorded, not generated.** `media/screenshots/hover-demo.zh-CN.gif`
  came from a real ScreenToGif recording of hovering the status bar segments in VS Code (cropped
  to the status bar and hover cards, with static frames merged and the amounts, plan tier,
  expiry and timestamps masked). `npm run screenshots` does not
  touch it, so keep it when regenerating the PNGs; replace it with a new recording only when the
  hover card layout changes.
- **`media/banner.png` is generated, like the icon.** It comes from `npm run banner` and is the
  README's lead image (1200×800); the generator is deterministic, so never hand-edit it. The
  Marketplace has **no per-extension banner asset** — `galleryBanner` takes only `color` and
  `theme`, and the listing's media carousel is built from the images in the README — so a hero
  image has to live there.
- **The GitHub social preview is generated but uploaded by hand.** `node scripts/make-social-preview.mjs`
  writes `.github/assets/social-preview.png` (1280×640, GitHub's 2:1 card). GitHub exposes **no API**
  for this image, so it only takes effect after Settings → General → Social preview uploads it.
  The layout is its own, not a crop of the 1200×800 banner; both share the mark and palette from
  `scripts/make-banner.mjs`.
- **`media/activity-bar.svg` is hand-authored; only `media/icon.png` is generated.** `npm run icon`
  regenerates the marketplace PNG and nothing else. The Activity Bar glyph is theme-aware
  (`currentColor`) and `scripts/activity-bar.test.ts` pins the viewBox, the two path fragments and
  the bounds rule, so editing those paths breaks that test until the pinned strings are updated.
- **`contributes.welcome` is not a contribution point.** VS Code registers `viewsWelcome` and
  `walkthroughs`; an unknown point logs "Unknown contribution point" and is ignored. The empty
  Activity Bar tree uses `viewsWelcome` gated on the `quotaDeck.unconfigured` context key (set in
  `src/extension.ts`); the welcome page uses `walkthroughs`.
- **User-supplied time zones must be validated.** `Intl.DateTimeFormat` throws `RangeError` for
  an unknown IANA zone, and `quotaDeck.timeZone` is user-editable — route it through
  `resolveTimeZone()` in `src/core/time.ts` before it reaches `Intl`. It maps the `auto`
  default, and any unrecognized value, to `systemTimeZone()` rather than to a hard-coded city.
  The setting stays free text because a manifest enum cannot list the hundreds of IANA zones; the
  real chooser is the `quotaDeck.pickTimeZone` Quick Pick
  (`src/presentation/timeZonePicker.ts`), whose handler calls `coordinator.setTimeZone()` and
  repaints, the same way the `onDidChangeConfiguration` block does.
- **Use `hourCycle: 'h23'`, not `hour12: false`.** `hour12: false` can render midnight as hour
  `24`, and `zonedParts()` (`src/core/time.ts`) reads that `hour` field.
  `src/providers/deepseek/pricing.ts` deliberately mixes calendars: the **Shanghai date** decides
  the holiday and the coverage window, the **UTC minute-of-day** decides the peak window, and the
  weekend is decided by the **UTC** weekday (`getUTCDay()`) — not by the Shanghai date, which puts
  Sunday 16:00 UTC on a Monday in Shanghai.
- **Assemble dates with `formatToParts()`, not `format()`.** `.format()` output depends on the
  ICU data the runtime ships; `formatToParts()` gives named fields to compose from.
- **`scripts/` is outside `tsconfig.json`'s `include`.** `npm run typecheck` only checks `src/**`,
  so a type error in a script passes both typecheck and vitest.
- **The `vscode` mock does no schema validation.** `workspace.getConfiguration().get()` returns
  the raw configured value, so a wrong-typed setting (e.g. `refreshIntervalSeconds: "5"`) passes
  silently in tests — `readSettings()` must coerce and clamp every value itself.
- **The refresh interval is seconds-only.** `quotaDeck.refreshIntervalSeconds` (default 30 s, clamped
  15–3600) drives `Scheduler`; `readSettings()` coerces and clamps it because the mock does no schema
  validation. The deprecated `quotaDeck.refreshIntervalMinutes` from 0.4.7 was removed from the
  manifest in 0.4.8 and is deliberately not read. Scheduled ticks are also skipped while the window
  is unfocused (`pauseWhenUnfocused`, default true), and the refocus catch-up only fires once the
  data is older than the interval.
- **An already-aborted `AbortSignal` never fires its `abort` listener.** In `src/core/http.ts` the
  `signal.aborted` check must come before `addEventListener('abort', …)`, or the request hangs.
- **Every status-bar repaint goes through `updateStatusBar()` in `src/extension.ts`.** It passes
  the settings fields `statusBar.update()` reads from one place. The call sites used to pass
  them positionally, and the primary-provider switch was missed when `criticalThresholdPercent`
  was added: after a switch the segment fell back to the default 3% red line until the next
  refresh repainted it. A new `statusBar.update()` argument belongs in that helper, never in a
  call site.
- **A snapshot is read back only under the provider that wrote it.** `SnapshotCache.load()`
  rejects an entry whose `providerId` differs from the key's provider (every provider writes its
  own id, so a mismatch is a corrupted or hand-moved entry), and `Coordinator.loadCached()` reads
  through `loadPrevious()`, so one unreadable `globalState` key cannot blank every provider
  painted at startup.
- **An installed extension keeps running its old bundle until the window reloads.**
  `code --install-extension quota-deck-<version>.vsix` only stages the files; the running extension
  host keeps the previous version until "Developer: Reload Window". A stale install makes fresh
  code look like a no-op — `CLAUDE.local.md` has the install path to check.
- **To tell a stale surface from a stale fetch, read the extension's own cache.** The parsed
  snapshots live in VS Code's global state as JSON keyed
  `quotaDeck.snapshot.<providerId>.<range>`. If the cached `fetchedAt` is current but a surface
  still shows old numbers, that surface did not paint; if the cache is old too, the provider fetch
  itself is the problem. `CLAUDE.local.md` has the cache location.
- **The OpenSSF Best Practices self-attestation lives in `.bestpractices.json`.** The badge app
  reads it from the repository root to pre-fill the edit form for the project entry. It is the
  reviewable record of the answers behind the badge, so it must stay in step with the repository:
  a justification that points at a file or workflow that has moved would make the attestation
  wrong. `scripts/bestpractices.test.ts` checks it against a snapshot of the badge app's Passing
  criteria and verifies that every repository path a justification cites still exists; refresh
  that snapshot when the badge app changes its criteria. Editing the file does not reach the live
  entry on its own — the entry is registered by hand at <https://www.bestpractices.dev> (project
  18386, passing since 2026-12-19), and a new release makes the five version justifications
  (`version_unique`, `version_semver`,
  `version_tags`, `release_notes`, `release_notes_vulns`) stale. The file is excluded from the
  VSIX by `.vscodeignore` and `scripts/package-contents.mjs`, and its test lives under `scripts/`
  (not shipped).
- **Coverage output is local-only scratch.** `npm run test:coverage` writes `coverage/` at the
  repository root (`coverage-summary.json` and `coverage-final.json`, which the CI `coverage` job
  feeds to `davelosert/vitest-coverage-report-action`). The directory is git-ignored, excluded
  from the VSIX by `.vscodeignore` and rejected by `scripts/package-contents.mjs`; never commit
  it or let it leak into the package.

## Fixtures

`src/test/fixtures/<provider>/<capability>/<case>.json`. The pipeline is capture → sanitize →
annotate → review → guard:

```bash
node scripts/capture-fixture.mjs --provider deepseek --capability deepseek.balance --case standard
npm run guard:fixtures
```

Credentials come from environment variables only (`DEEPSEEK_API_KEY`, `MINIMAX_CN_TOKEN_PLAN`,
`MINIMAX_GLOBAL_TOKEN_PLAN`, `GLM_API_KEY`, `ZAI_API_KEY`) — never from a file or a command-line argument.
`scripts/capture-fixture.mjs` is dev-only and must never be imported from `src/`.
It covers MiniMax, DeepSeek and GLM (both `glm` and `glm-global`). The script sends a bearer Token Plan key for `minimax.plan`,
`minimax.subscription` and `minimax.tokenUsage`, and the bare API key (no `Bearer` prefix, the form
the vendor's client sends) for `glm.plan`; `headersFor()` supports both `bearer` and `raw` auth.
Qwen fixtures come from `scripts/capture-qwen-fixtures.mjs`, which runs the official OAuth device
flow once, opens the verification URL, and writes the fund-account and both Token Plan fixtures; the
access token stays in memory and the console token is redacted in the fixture. Never hand-write a
Qwen fee payload or reuse a token response as a fixture. QwenCloud (`qwen-global`) has no fixture
yet: its CLI output contract is not live-verified, so do not add a hand-written fixture without a
real capture.

Sanitization preserves structure but zeroes financial fields (`balance|cost|amount|cash` → `0` / `0.00`)
and redacts secret-shaped values. Plan price tags (`*_price_tag`, `instruction`) are public list
prices, not account data, so `price` is deliberately not in that field list and the subscription
fixture keeps them. `scripts/sanitize.mjs` does both, and
`scripts/secret-patterns.mjs` holds the credential patterns it shares with the shipped-files
guard — a pattern added there covers the fixtures and the VSIX at once. Fixtures are therefore
proof of *shape*, never proof of a real balance.

## Testing

Vitest, over `src/**/*.test.ts` and `scripts/**/*.test.ts`, with each test file colocated beside
the source it covers. Tests never use real credentials and never require a live provider account
— mock `fetch` and drive providers through fixtures. Run them through `npm test` /
`npm --prefix mcp test`; both go through `scripts/run-vitest.mjs` (see Gotchas). The root
config's `include` does not reach `mcp/src`, so the MCP package's own tests only run under
`npm --prefix mcp test`.

`tsconfig.json` is strict plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; index
access and optional-property assignment both need explicit handling.

## Commits

Every commit is authored by AlexMultiAgent only. Never add a `Co-Authored-By:` trailer naming
Claude or any other assistant — GitHub parses those trailers and lists the trailer's author as a
repository contributor.

Commit messages use the conventional prefixes the history already uses: `feat:`, `fix:`,
`docs:`, `refactor:`, and `chore(release): vX.Y.Z` for the version bump.

`CHANGELOG.md` opens each release section with an English summary from 0.4.24 on; the entries
before that are Chinese-only. The release gate reads the newest `## X.Y.Z` heading, so the
heading has to match the version exactly.

Release tags are annotated, named `vX.Y.Z`, and placed on the commit that writes that version's
`CHANGELOG.md` section. The version bump is `npm version X --no-git-tag-version`, which moves
`package.json` and `package-lock.json` together — the release gate requires both to agree with the
newest `## X.Y.Z` heading in `CHANGELOG.md`. When the release content changes after the version
bump, regroup the commits before tagging (`git reset --soft HEAD~n`, then re-commit fix → docs →
`chore(release)`):
the tag has to land on the commit that writes that version's `CHANGELOG.md` section, and the release
gate compares the tag with `HEAD`.

## Reference

- `docs/superpowers/specs/2026-11-16-quota-deck-cn-design.md` — the product design: what the
  extension does, what is deferred, and behind which gate (§4.5). Revised against the shipped
  implementation; where it disagrees with the code, the code is right.
- `docs/superpowers/specs/2026-11-17-quota-deck-icon-design.md` — the generated marketplace icon
- `docs/superpowers/specs/2026-11-18-quota-deck-activity-bar-design.md` — intent for the Activity Bar overview
- `docs/superpowers/specs/2026-11-20-qwen-token-plan-design.md` — the Qianwen device flow, the
  approved credential route and why the Alibaba Cloud AK/SK path was dropped
- `docs/superpowers/specs/2026-11-23-quota-deck-tooltip-reset-countdown-design.md` — the countdown
  semantics (§4–§5 wording superseded in v0.4.2; the rest still holds)
- `docs/superpowers/specs/2026-12-04-quota-display-fixes-design.md` — why the weekly percentage is
  the share of the weekly total and where the status-bar countdowns come from
- `docs/superpowers/specs/2026-12-11-quota-deck-glm-design.md` — the GLM Coding Plan integration
- `docs/superpowers/specs/2026-12-11-mcp-zh-tw-language-design.md` — the MCP Traditional Chinese
  input route: the `language` input names a bundle, not a locale
- `docs/superpowers/specs/2026-12-19-tone-thresholds-dashboard-legend-design.md` — the tightened
  warning/critical thresholds and the dashboard legend
- `docs/superpowers/specs/2026-12-25-critical-threshold-design.md` — the configurable percentage
  critical threshold and the DeepSeek zero-warning semantics
- `docs/contracts/` — the verified response contract per provider; read it before changing a parser
- `docs/superpowers/plans/` — the historical implementation plans (structure has since drifted)
- `MiniMax-AI/cli` (`src/output/quota-table.ts`, `src/utils/quota.ts`) — upstream reference for the
  raw quota fields; read a GitHub file with
  `gh api repos/MiniMax-AI/cli/contents/<path> --jq .content | base64 -d`.
