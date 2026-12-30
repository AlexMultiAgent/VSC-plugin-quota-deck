# Gotchas — detailed notes

`CLAUDE.md` keeps the short rule for each item; this file holds the full explanation, history and
measurements behind it. When a rule in `CLAUDE.md` matters to the change at hand, read the
matching bullet here before acting.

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
- **MiniMax's plan reads a CN-only fallback chain.** `MiniMaxProvider.fetchPlan()` tries
  `minimax.plan`, then `minimax.tokenPlanRemains` (the official CLI's `token_plan/remains`, whose
  payload is isomorphic to `coding_plan/remains`), then `minimax.remainsPercent`; the latter two
  are added for `minimax-cn` only, because a CN key cannot verify the global hosts and
  `minimax-global` keeps `minimax.plan` alone. A body-level credential rejection
  (`credentialRejection()`, e.g. 1004/1016 in HTTP 200) ends the chain at once — the same key
  fails every link — while an HTTP or shape failure moves to the next link; when every link
  fails, the last failure is what the capability reports. `remains_percent` ships used shares as
  `"41%"` strings against an explicit total (`current_weekly_total_percent: "150%"`), so the
  inversion is `(total − used) / total`, not `100 − used` (same-minute cross-check: 41% of 150% ↔
  72% remaining). Its `-1` counts are sentinels; counted rows carry explicit
  `total_count`/`remains_count`. The server-declared weekly total wins for `weeklyTotalPercent`,
  and `intervalBoostPermille` is parsed but stays undisplayed until a captured payload carries
  it. The global hosts were never probed. Contract and spec: `docs/contracts/minimax.md`,
  `docs/superpowers/specs/2026-12-30-minimax-m-plan-design.md`.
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
