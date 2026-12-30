<p align="center">
  <img src="media/icon.png" width="88" alt="QuotaDeck CN">
</p>

<h1 align="center">QuotaDeck CN</h1>

<p align="center">
  <strong>MiniMax · DeepSeek · Qwen · GLM · Kimi · Moonshot quota, balance and usage — right in your VS Code status bar.</strong><br/>
  One status bar for every MiniMax, DeepSeek, Qwen, GLM, Kimi and Moonshot account: quota windows, reset countdowns, hover details, a dashboard and an MCP server.<br/>
  Credentials stay in VS Code Secret Storage, never in <code>settings.json</code>.
</p>

<p align="center">
  <a href="https://www.bestpractices.dev/projects/18386"><img src="https://www.bestpractices.dev/projects/18386/badge" alt="OpenSSF Best Practices — Silver"></a>
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml"><img src="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck"><img src="https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white" alt="VS Code Marketplace"></a>
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck"><img src="media/open-vsx.png" height="20" alt="Open VSX"></a>
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck"><img src="https://img.shields.io/open-vsx/dt/alexmultiagent/quota-deck" alt="Open VSX downloads"></a>
  <a href="https://www.npmjs.com/package/quota-deck-mcp"><img src="https://img.shields.io/npm/v/quota-deck-mcp" alt="npm"></a>
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases"><img src="https://img.shields.io/github/v/release/AlexMultiAgent/VSC-plugin-quota-deck?logo=github" alt="GitHub Releases"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="Apache-2.0"></a>
</p>

<p align="center">
  <a href="#english">English</a> · <a href="#中文">中文</a>
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck">Install from Marketplace</a> ·
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck">Open VSX (Cursor · Windsurf · VSCodium)</a> ·
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck">GitHub</a> ·
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues">Issues</a> ·
  No telemetry
</p>

![QuotaDeck CN — MiniMax, DeepSeek, Qwen, GLM, Kimi and Moonshot quota windows and balances](media/banner.png)

```text
MM ⚠ 12% ⌚ 3h0m · Week 81%    DS ¥42.10    QW ¥120.50    GLM 58% ⌚ 1h15m · Week 88%
```

![QuotaDeck CN — hovering status bar segments shows a separate card for MiniMax, DeepSeek and GLM](media/screenshots/hover-demo.zh-CN.gif)

## English

### Preview

The screenshots below use demo data.

### Status bar and hover details

![Status bar and hover details](media/screenshots/status-tooltip.en-US.png)

### Dashboard

![Dashboard](media/screenshots/dashboard.en-US.png)

### Activity Bar quota overview

![Activity Bar quota overview](media/screenshots/activity-bar.en-US.png)

### Why QuotaDeck CN

- **One status bar, seven providers.** MiniMax CN / Global, DeepSeek, Qwen (Qianwen / Model Studio), QwenCloud and GLM (BigModel / Z.ai) side by side — no tab hopping between vendor consoles.
- **Credentials stay in Secret Storage.** API keys never touch `settings.json`, logs or the settings page. QwenCloud uses the local `bailian-cli` sign-in instead.
- **Hover for the full picture.** Every status bar segment has its own hover card with quota windows, reset countdowns and account details; the Activity Bar tree and the optional dashboard show every provider together.
- **Peak / off-peak at a glance.** DeepSeek and GLM segments flag their peak pricing windows with a flame, while colour keeps answering only how much quota or balance is left.
- **Built for agents too.** The `quota-deck-mcp` MCP server serves the same snapshots to Claude Code, Cursor and other MCP clients, and the interface ships in 11 languages.

### One plugin, many providers

QuotaDeck CN monitors **MiniMax (domestic/international), DeepSeek, Qwen (Qianwen/Model Studio),
QwenCloud, GLM, Kimi Coding Plan and Moonshot** at the same time, and puts balances, quota windows
and reset countdowns into one VS Code status bar. If you are looking for VS Code monitoring of
MiniMax quota, MiniMax balance, DeepSeek balance, Qianwen/Model Studio Token Plan, QwenCloud
Token Plan, the GLM Coding Plan quota, Kimi quota or Moonshot balance, this is the problem the
plugin solves.

| Capability | Description |
| --- | --- |
| Providers | MiniMax CN/Global + DeepSeek + Qwen (Qianwen/Model Studio) + QwenCloud + GLM (BigModel / Z.ai) + Kimi (CN/Global) + Moonshot (CN/Global) |
| Credential storage | VS Code Secret Storage, never written to `settings.json` |
| Status bar | One separate segment per provider, so alert colours do not affect each other |
| Hover details | A complete summary per provider |
| Activity Bar | Quota overview tree |
| Dashboard | Cross-provider totals and breakdown |
| Interface languages | 11 languages — ZH-CN · ZH-TW · EN-US · JA · KO · ES · FR · PT-BR · NL · TR · AZ |

Install it if you only monitor MiniMax — it works on its own. If you also use DeepSeek, Qianwen,
QwenCloud, GLM, Kimi or Moonshot, or you would rather not put API keys in `settings.json`, QuotaDeck CN covers
several providers at once and keeps every credential in Secret Storage.

### Who it's for

You hold at least one of: a MiniMax Token Plan key (CN or Global), a DeepSeek API key, a Qianwen /
Model Studio account, a QwenCloud Token Plan (read through the local `bailian-cli`), a GLM API key,
a Kimi Coding Plan API key or a Moonshot open-platform API key. You want the remaining quota and reset time in the editor, without pasting API keys into
`settings.json` and without switching between consoles.

### Quick start

1. Install **QuotaDeck CN** from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) — or search **QuotaDeck CN** in the Extensions view (`Ctrl+Shift+X`) and click **Install**. In Cursor, Windsurf or VSCodium, install it from [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck).
2. Click the QuotaDeck entry in the Activity Bar or the status bar, choose a provider and enter its credential:
   - **MiniMax CN / Global** — a Token Plan key from [platform.minimaxi.com](https://platform.minimaxi.com/subscribe/token-plan) (domestic) or [platform.minimax.io](https://platform.minimax.io) (international)
   - **DeepSeek** — an API key from [platform.deepseek.com](https://platform.deepseek.com) → API Keys
   - **Qwen / Model Studio** — run `QuotaDeck CN: Sign in to Qianwen AI (Qwen / Model Studio)` for the device-code sign-in
   - **GLM** — an API key from [bigmodel.cn](https://bigmodel.cn) (BigModel) or [z.ai](https://z.ai) (Z.ai)
   - **Kimi** — a Coding Plan API key (`sk-kimi-…`) from the Kimi Code Console on [www.kimi.com/code/console](https://www.kimi.com/code/console) (CN) or `www.kimi.ai` (Global)
   - **Moonshot** — an open-platform API key (`sk-ms-…`) from [platform.moonshot.cn](https://platform.moonshot.cn) → API Keys (CN) or `platform.moonshot.ai` (Global)
   - **QwenCloud** — install the official CLI (`npm install -g bailian-cli`) and run `bl auth login --console --console-site international`
3. The remaining quota, balance and reset countdown appear in the status bar. Hover a segment for details, or click it to open the dashboard.

Credentials are stored only in VS Code Secret Storage — they are never written to `settings.json` and
never echoed back to the settings page or the logs. QwenCloud is the one exception to the credential
rule: it stores nothing in Secret Storage and reads the login state of the local `bailian-cli`.

Command-line and CI users can also install with:

```bash
code --install-extension alexmultiagent.quota-deck
```

Or download the VSIX from [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
or [GitHub Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) and run
`code --install-extension quota-deck-<version>.vsix`.

### Common questions

- **How do I see MiniMax Token Plan quota in the VS Code status bar?** After configuring a MiniMax Token Plan
  key, the status bar shows the remaining 5-hour and weekly quota, and hovering shows the reset
  countdown.
- **How do I see my DeepSeek balance in real time?** Enter a DeepSeek API key; the status bar shows
  the balance per currency and appends a `$(flame)` marker during DeepSeek's peak hours.
- **How do I monitor Qianwen / Model Studio Token Plan quota and Qwen balance?** Run
  `QuotaDeck CN: 登录千问AI平台（千问/百炼）` / `Sign in to Qianwen AI (Qwen / Model Studio)` — one device-code sign-in queries both
  the account balance and the Token Plan.
- **How do I monitor QwenCloud Token Plan quota in VS Code?** Install the official CLI
  (`npm install -g bailian-cli`), sign in once with
  `bl auth login --console --console-site international`, then choose QwenCloud in
  `Configure Quota Providers (International)`. The extension reads the 5-hour, weekly and monthly personal Token
  Plan windows through the CLI and stores no credential. A personal `sk-sp-…` API key cannot read
  the quota — the endpoint answers `BailianGateway.Login.NotLogined`.
- **Is there an AI quota monitor or LLM usage tracker for VS Code?** Yes — QuotaDeck CN is an AI
  quota monitor and LLM usage tracker for MiniMax, DeepSeek, Qwen (Qianwen / Model Studio) and
  GLM; it shows quota, usage and balance in the status bar, with a dashboard and an MCP server.
- **Which VS Code plugin can monitor MiniMax, DeepSeek, Qwen and GLM at the same time?** QuotaDeck CN
  shows each of them side by side in one status bar, so there is no switching between vendor consoles.
- **How do I check GLM Coding Plan quota and usage in VS Code?** Enter a GLM API key; the status bar shows
  the 5-hour and weekly credit pools with the 5-hour reset countdown, and hovering shows the
  monthly MCP tool allowance, plan tier and billing period.
- **How do I monitor Kimi Coding Plan quota in VS Code?** Enter a Kimi Coding Plan API key
  (`sk-kimi-…`); the status bar shows the 5-hour, weekly and monthly windows with reset countdowns,
  and the hover card lists the booster balance.
- **How do I check my Moonshot (Kimi open platform) API balance?** Enter a Moonshot API key
  (`sk-ms-…`); the status bar shows the available balance (CNY for the CN platform, USD for the
  global one), coloured by the Moonshot amount thresholds.
- **Are API keys written to `settings.json`?** No. Credentials are stored only in VS Code Secret
  Storage.
- **Why is a provider missing from the status bar?** Only configured providers show a segment. Run
  `Configure Quota Providers` from the Command Palette, then hover the segment or open the Activity
  Bar overview tree to see a failure marker; `QuotaDeck CN: Check Quota Connection` writes a full
  diagnostic report to the Output panel.
- **Is QuotaDeck CN free and open source?** Yes — Apache-2.0, no telemetry and no paid tier.
  [GitHub Sponsors](https://github.com/sponsors/AlexMultiAgent) is optional.
- **Does it work in Cursor, Windsurf or VSCodium?** Yes — install the same extension from
  [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck); those editors read Open VSX
  instead of the Microsoft Marketplace.
- **Where does my data go?** The extension calls only the fixed vendor hosts listed under
  [Privacy](#privacy), stores credentials in VS Code Secret Storage, collects no telemetry and never
  proxies model requests. QwenCloud goes through the locally installed `bailian-cli`.

### Supported providers

| Provider | Shown | Required credential |
| --- | --- | --- |
| MiniMax CN / Global | 5-hour and weekly quota, remaining video generations, plan details, voice slots, renewal price, weekly allowance cap, account balance (cash / voucher / credit / owed), reset countdown | Token Plan Key |
| DeepSeek | Balance per currency, granted balance, topped-up balance, peak / off-peak status | API Key |
| Qwen / Model Studio | Qianwen AI platform account balance (available balance / cash / credit limit / available credit / quota limit / quota used / uncleared / unpaid / account status); personal Token Plan quota, reset time, plan, expiry, remaining days, start time, auto-renewal | Qianwen AI platform device-code sign-in (shared by the balance and the Token Plan) |
| QwenCloud (international, `qwen-global`) | Personal Token Plan 5-hour, weekly and monthly windows with used share and reset time | Local `bailian-cli` (`bl`) installed and signed in to the international console; nothing is stored by the extension |
| GLM (Zhipu BigModel) | Coding Plan 5-hour and weekly credit pools, the monthly MCP tool allowance, the plan tier, the billing period (peak Mon–Fri 14:00–18:00 Beijing; half-cost off-peak, weekends included), and reset times | API Key |
| GLM (Z.ai) | Same Coding Plan windows as BigModel, with the same peak/off-peak rule (Mon–Fri 14:00–18:00 UTC+8; half-cost off-peak) | Z.ai API Key |
| Kimi (CN, `kimi`) | Coding Plan 5-hour, weekly and monthly (shared pool / Kimi Code) windows with reset countdowns; booster wallet balance; an exhausted refusal is reported as quota exhaustion | Coding Plan API Key (`sk-kimi-…`) |
| Kimi (Global, `kimi-global`) | Same windows on `api.kimi.ai`; keys are not shared with the CN platform | Global Coding Plan API Key |
| Moonshot (CN, `moonshot`) | Open-platform balance: available, voucher and cash amounts, labelled CNY | API Key (`sk-ms-…`) |
| Moonshot (Global, `moonshot-global`) | Same balance on `api.moonshot.ai`, labelled USD; keys are not shared with the CN platform | Global API Key |

Qwen queries the account balance and the personal Token Plan quota with a single Qianwen AI platform
device-code sign-in; model-level quota and consumption detail stay in the corresponding console.

QwenCloud (provider id `qwen-global`) is the international personal Token Plan. The extension reads
it by running the locally installed, already signed-in `bailian-cli` (`npm install -g bailian-cli`),
then `bl auth login --console --console-site international`. It never reads the CLI's own login
files under `~/.bailian/`, adds no host to its own network allowlist, and reports QwenCloud as not
configured when `bl` is not on PATH.

### Features

- The status bar shows each provider's remaining quota and balance. MiniMax's segment leads with
  the 5-hour pool as its headline number and keeps the weekly window behind it
  (`MM ⚠ 89% ⌚ 2h15m · 周 8%`); only the 5-hour window carries its reset countdown after the
  percentage (`$(clock) 4m`), because the weekly window resets on a fixed calendar boundary.
  DeepSeek marks its peak hours with a trailing `$(flame)` and adds nothing off-peak; its font
  colour follows the remaining balance instead of the period.
  GLM shows the same pair (`GLM ⚠ 58% ⌚ 1h15m · 周 88%`), and only the 5-hour (rolling) window
  carries the reset countdown; the monthly MCP tool allowance never appears in the status bar
  segment. GLM marks its peak window (Monday–Friday 14:00–18:00 Beijing time; off-peak settles
  at half the credits, weekends included) with the same trailing `$(flame)` and adds nothing
  off-peak; the font colour keeps answering how much quota is left. The hover
  details carry the same compact countdown (`$(clock) 4m`) next
  to each window. The
  dashboard prints the absolute reset time together with the remaining span in words
  (`Next reset 2026-12-10 04:45 · Reset in 2h 15m`). The Activity Bar tree row itself shows the
  remaining and used percentages; hovering that row shows the absolute reset time.
- The status bar only lists providers that are configured, so unconfigured entries take up no space.
- The status bar refreshes automatically every 30 seconds by default (adjustable from 15 to 3600
  seconds in the settings); you can also refresh manually from the dashboard's "Refresh now" button
  or from the Command Palette.
- Clicking the status bar item to open the dashboard fetches data immediately and refreshes the
  status bar, the hover details and the dashboard together.
- Every status bar segment uses the same three-colour font palette: green when healthy, orange
  below the warning threshold and red at or below the critical threshold. Only the text colour
  changes — the segment background is never tinted. Each provider is an independent status bar
  segment, so the red text covers only the provider whose quota or balance is critical.
- The status bar shows only short markers (for example "Auth failed", "Sign-in expired"); the full
  reason stays in the hover details and the Activity Bar, so one long line cannot crowd out the
  space other extensions need.
- Qwen shows the account balance and the Qianwen AI platform Token Plan windows at the same time;
  both share one sign-in token and degrade independently when a query fails. The hover details keep
  only the account balance and a Token Plan summary — the cash, credit and quota limit details are
  in the dashboard and the Activity Bar.
- QwenCloud (international) shows the personal Token Plan 5-hour, weekly and monthly windows under
  the `QC` status-bar segment and on the hover card, the Activity Bar tree and the dashboard. The
  CLI owns the sign-in, so the extension stores no credential for it and probes `bl` again on every
  refresh.
- MiniMax shows the plan, voice slots, renewal price and account balance (available / cash / voucher
  / credit / owed); console credits require a cookie session and cannot be read with an API key, so
  the plugin points you to the console instead; unlimited quota windows read as "Unlimited" in all
  four surfaces, never as 0% or "—"; the weekly quota shows the remaining share returned by the
  server (0–100%), and the platform's allowance multiplier is reported separately as the "weekly
  allowance cap" instead of inflating the percentage above 100%. The subscription and the account
  balance degrade independently of the Token Plan: when either query fails, the status bar
  segment carries a short error marker and the Activity Bar tree lists the failed capability
  as its own failed row, so a live quota window never hides it.
- The historical usage range applies only to MiniMax token usage and is displayed separately from
  the live quota windows; the whole section, range buttons included, stays hidden until the
  account's billing records contain a usage record; once they do the buttons remain even when the
  selected range is empty, so a wider range stays reachable.
- Hovering a provider segment shows that provider's complete summary and labels it as live account
  data; credential types such as API Key / AccessKey are not repeated.
- The Activity Bar on the left provides a quota overview: expand it for the per-provider details,
  click a provider to open the full dashboard; the title bar can refresh, open the dashboard or open
  the extension settings.
- Optional dashboard: lowest live quota, quota resets, current account details, MiniMax plan and
  available historical usage, with refresh, configuration and settings entry points (the Settings
  button opens this extension's own settings page); a legend under the action row explains the
  green / orange / red quota colours and the peak / off-peak badges; the top bar shows the
  "Updated" time, and clicking "Refresh now" enters the loading state immediately and forces a
  refetch, so even when the quota numbers do not change you can confirm that a refresh happened;
  after a window reload the dashboard remounts itself and refetches the data instead of keeping the
  values from the old panel.
- MiniMax domestic and international accounts are configured independently.
- Official DeepSeek balance queries; for detailed usage and billing, go to the DeepSeek website.
- When a fetch fails, the last value is kept and marked "Stale" instead of showing as not
  configured.
- The "Check Quota Connection" command refreshes first, then lists each provider's credential state, last
  refresh time and per-capability status in the Output panel.
- Credentials are stored only in VS Code Secret Storage.
- Eleven interface languages — Simplified Chinese, Traditional Chinese, English, Japanese, Korean,
  Spanish, French, Brazilian Portuguese, Dutch, Turkish and Azerbaijani. `quotaDeck.language` selects
  the language for the status bar, hover card, Activity Tree, dashboard and notifications, and `auto`
  follows the VS Code display language; command titles, settings descriptions and the walkthrough
  follow the VS Code display language through `package.nls`.
- Time follows the operating system time zone by default (`quotaDeck.timeZone` is `auto`); you can
  run `QuotaDeck CN: 选择额度时区` / `Pick Quota Time Zone` to pick from a list with UTC offsets and local
  times, or type any IANA time zone directly. Amounts use the Chinese yuan format by default.

### Configure

1. Click the QuotaDeck icon in the Activity Bar on the left or in the status bar. On a fresh install
   you can go straight into the configuration flow from the quota overview; once a provider is
   configured you can expand the details or open the dashboard.
2. In the dashboard click "Configure providers (Mainland China)" (MiniMax CN, DeepSeek, Qwen, GLM, Kimi, Moonshot) or
   "Configure providers (International)" (MiniMax Global, DeepSeek, QwenCloud, GLM (Z.ai), Kimi Global, Moonshot Global),
   or search for `QuotaDeck CN: 配置额度服务商（中国大陆）` / `Configure Quota Providers (Mainland China)` or
   `QuotaDeck CN: 配置额度服务商（国际版）` / `Configure Quota Providers (International)` in the Command Palette.
   DeepSeek is a single global account, so both entries offer it.
3. Choose a provider and enter the matching credential.
4. Click the status bar icon again to see the quota.

How to get a MiniMax credential:

- **Token Plan key**: sign in to the MiniMax open platform (domestic `https://platform.minimaxi.com`,
  international `https://platform.minimax.io`), subscribe to a Token Plan
  (`https://platform.minimaxi.com/subscribe/token-plan`), then create a key on the platform's API key
  management page and copy it.
- The domestic and international versions are two separate accounts and their keys are not
  interchangeable; the plugin stores them separately and never mixes them up.

The plugin only uses Token Plan keys. It never reads browser cookies and never calls the console's
credits endpoint — credits can only be read from a web session.
An existing credential is prefilled in masked form; press `Enter` to keep it, or press `Ctrl+A` and
type a new value to replace it.

How to get a DeepSeek credential:

- **API key**: sign in to `https://platform.deepseek.com`, open `API Keys`, create a key and copy it.

The API key alone is enough to query the balance. The plugin never requests a DeepSeek platform
session token or cookie;
detailed usage, costs and account summaries are on the DeepSeek website. An existing credential is
prefilled in masked form;
press `Enter` to keep it, or press `Ctrl+A` and type a new value to replace it.

How to get a GLM credential:

- **Zhipu BigModel (`glm`)**: sign in to `https://bigmodel.cn`, open `API keys`, create a key and
  copy it. It looks like `<id>.<secret>`.
- **Z.ai (`glm-global`)**: sign in to `https://z.ai`, open API keys, create a key and copy it. Run
  `QuotaDeck CN: Configure GLM Quota (API Key)` and choose `GLM (Z.ai)`, or pick the Z.ai entry in
  `Configure Quota Providers (International)`. BigModel and Z.ai keys are stored separately, so both accounts can
  be monitored at once.

The Coding Plan quota needs an account with the GLM Coding Plan enabled; without one the extension
reports "not supported" rather than a zero. There is no balance row: the pay-as-you-go balance is
readable in the Zhipu console only, and the plugin never asks for a browser session. An existing
credential is prefilled in masked form; press `Enter` to keep it, or press `Ctrl+A` and type a new
value to replace it. The peak/off-peak rule is the same on both platforms: peak is Monday–Friday
14:00–18:00 UTC+8, and off-peak settles at half the credits.

How to get a Kimi credential:

- **Kimi Coding Plan (`kimi`)**: create a Coding Plan API key (`sk-kimi-…`) at the Kimi Code
  Console (`https://www.kimi.com/code/console`). The key reads the coding usage endpoint: the
  five-hour, weekly and monthly windows are shown with reset countdowns, and the booster wallet
  balance is listed in the hover card and the dashboard.
- **Kimi Global (`kimi-global`)**: create the key on the Kimi Code Console of `https://www.kimi.ai`.
  The two platforms' keys are not interchangeable.
- A key without a Coding Plan is reported as "not supported"; an exhausted refusal (HTTP 403/429
  with quota copy) is reported as quota exhaustion, never as a number.

How to get a Moonshot credential:

- **Moonshot CN (`moonshot`)**: sign in to `https://platform.moonshot.cn`, open API Keys and
  create a key (`sk-ms-…`). The balance is labelled CNY.
- **Moonshot Global (`moonshot-global`)**: create the key at `https://platform.moonshot.ai`. The
  balance is labelled USD, and the two platforms' keys are not interchangeable.
- The balance endpoint is the official `GET /v1/users/me/balance`; detailed usage and billing stay
  on the platform console.

How DeepSeek's peak and off-peak hours are decided:

- Peak hours are UTC Monday to Friday `01:00–04:00` and `06:00–10:00`, which is Monday to Friday
  `09:00–12:00` and `14:00–18:00` in Beijing time.
- Every other hour, the weekends and Chinese public holidays are entirely off-peak.
- The status bar, the hover details and the dashboard share the period computed by one refresh.

How to get the Qwen / Model Studio balance and Token Plan:

- Run `QuotaDeck CN: 登录千问AI平台（千问/百炼）` and complete the device-code sign-in in the browser. The same
  token queries both the account balance and the personal Token Plan quota; the token is stored only
  in VS Code Secret Storage, and once it expires you sign in again.
- An Alibaba Cloud AccessKey is no longer needed. Old AccessKeys are deleted after a successful
  sign-in, and you can also clear them manually with `QuotaDeck CN: Clear Quota Credential`.
- The extension shows the available balance, available cash, credit limit and quota limit, plus the
  Token Plan monthly/weekly remaining share, reset time, plan tier and expiry.
- Sign-in uses the Qianwen AI platform's official management API. It never reads browser cookies and
  needs no Alibaba Cloud AccessKey workspace authorization.
- Model-level quota and consumption detail still have to be viewed in the Qianwen AI platform /
  Model Studio console; consumption billing needs separate BSS billing APIs, extra permissions and
  pagination, so the extension never substitutes the account balance or a local estimate for them.
- The official Usage API (`/usage/summary`, `/usage/trend`) and the `bl quota show` CLI are still
  registered as candidate data sources, but their authentication, response fields and pagination
  contracts have not been verified yet; see
  [Qwen / Model Studio contract inventory](docs/contracts/qwen.md).

How to get QwenCloud Token Plan quota:

- Install the official Bailian CLI: `npm install -g bailian-cli` (requires Node.js).
- Sign in to the international console once: `bl auth login --console --console-site international`
  (browser OAuth; add `--no-browser` to print the link instead).
- Choose QwenCloud in `Configure Quota Providers (International)` or the onboarding list. The extension shows a
  modal with the two commands and a "Copy commands" button, and reads the quota on the next
  refresh.
- It runs `bl usage token-plan --output json --console-region ap-southeast-1 --console-site international`
  and falls back to
  `bl console call --api zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage --data {} --output json --console-region ap-southeast-1 --console-site international`
  when a monthly-only account returns no window. Both are spawned without a shell, with a
  15-second timeout.
- No credential is saved in VS Code Secret Storage for QwenCloud; the CLI owns its own login state,
  and the extension probes `bl` again on every refresh, so installing or removing the CLI needs no
  window reload.

The warning and critical thresholds can be found by searching for `QuotaDeck threshold` in the VS Code
settings, or set directly as `quotaDeck.statusBar.warningThresholdPercent` and
`quotaDeck.statusBar.criticalThresholdPercent`. The warning default is `10`, and
`4` to `99` are supported; an orange warning appears when the remaining quota is strictly below that
value, and everything above stays green. The red critical warning is controlled by
`quotaDeck.statusBar.criticalThresholdPercent`: the default is `3`, `0` to `99` are supported, a
value above the warning threshold is clamped to it, and setting it to `0` leaves only a 0% window
red.
The colour changes only the text — never the background — and applies only to that provider's own
status bar segment, so neighbouring providers are not tinted along with it.
The thresholds apply to every percentage the extension shows: MiniMax's 5-hour and weekly windows,
GLM's credit pools, the Qwen / QwenCloud Token Plan windows and the Kimi Coding Plan windows. Peak hours no longer recolour a segment: they are
marked by a trailing `$(flame)` on the DeepSeek and GLM segments, and off-peak adds nothing.
Balances are amounts rather than percentages, so DeepSeek and Moonshot share one pair of
amount thresholds: `quotaDeck.statusBar.balanceWarningAmount` (default `10`) turns their segment
text orange and `quotaDeck.statusBar.balanceCriticalAmount` (default `3`) turns it red when the
remaining balance is at or below that amount in the displayed balance (yuan for a CNY balance,
dollars for a USD balance); a critical value above the warning one is clamped to it, and setting
the warning amount to `0` switches only the orange warning off. The Qwen account balance is not
affected by either threshold. A segment whose quota query failed and that has no percentage to show is marked in
orange with an error icon instead of reading as green.

Quota windows, reset countdowns and usage ranges are computed in the time zone given by
`quotaDeck.timeZone`, which defaults to `auto`, meaning it follows the operating system time zone; an
unrecognized value falls back to the system time zone as well.
Changes to the setting take effect immediately, with no window reload required.

Credentials are entered through a password input, are never echoed back, and are never written to
settings, global state or the logs. Reconfiguring overwrites the saved value; to remove a credential
completely, run `QuotaDeck CN: Clear Quota Credential` and pick the entry you want to clear from the list.

### Privacy

The extension collects no telemetry. Apart from the fixed hostnames below, the extension makes no
network requests:

| Host | Purpose |
| --- | --- |
| `www.minimaxi.com` | MiniMax domestic accounts |
| `www.minimax.io` | MiniMax international accounts |
| `api.deepseek.com` | DeepSeek balance |
| `t.qianwenai.com` | Qianwen AI platform device-code sign-in |
| `cli.qianwenai.com` | Qianwen account balance, sign-in token and console token |
| `cs-data.qianwenai.com` | Qianwen Token Plan quota and subscription |
| `open.bigmodel.cn` | GLM Coding Plan quota |
| `api.z.ai` | GLM Coding Plan quota (Z.ai) |
| `api.kimi.com` | Kimi Coding Plan usage (CN) |
| `api.kimi.ai` | Kimi Coding Plan usage (Global) |
| `api.moonshot.cn` | Moonshot open-platform balance (CN) |
| `api.moonshot.ai` | Moonshot open-platform balance (Global) |

QwenCloud runs the locally installed `bailian-cli`; any request that CLI makes to Alibaba Cloud is
made by the CLI under its own login, not by the extension's HTTP client. The extension never reads
the CLI's login files.

Account responses are normalised and HTML-escaped before they reach the presentation layer;
committed fixtures additionally
pass a credential-shape and financial-amount anonymisation check.

### Commands

| Command | Description |
| --- | --- |
| `QuotaDeck CN: Open Quota Dashboard` | Open the dashboard |
| `QuotaDeck CN: Refresh Quota` | Refresh now |
| `QuotaDeck CN: Switch Quota Provider` | Switch the primary provider |
| `QuotaDeck CN: Configure MiniMax Quota (Token Plan Key)` | Configure the MiniMax domestic or international version |
| `QuotaDeck CN: Configure DeepSeek Balance (API Key)` | Configure DeepSeek |
| `QuotaDeck CN: Configure GLM Quota (API Key)` | Configure GLM (BigModel or Z.ai) |
| `QuotaDeck CN: Configure Kimi Coding Plan (API Key)` | Configure the Kimi Coding Plan (CN or Global) |
| `QuotaDeck CN: Configure Moonshot Balance (API Key)` | Configure the Moonshot open-platform balance (CN or Global) |
| `QuotaDeck CN: 登录千问AI平台（千问/百炼）` / `Sign in to Qianwen AI (Qwen / Model Studio)` | Device-code sign-in, queries the account balance and the personal Token Plan quota |
| `QuotaDeck CN: Configure Quota Providers (Mainland China)` | Open the Mainland China configuration flow (MiniMax CN, DeepSeek, Qwen, GLM, Kimi, Moonshot) from anywhere outside the dashboard |
| `QuotaDeck CN: Configure Quota Providers (International)` | Open the international configuration flow (MiniMax Global, DeepSeek, QwenCloud, GLM (Z.ai), Kimi Global, Moonshot Global) |
| `QuotaDeck CN: QuotaDeck Settings` | Open this extension's native settings page |
| `QuotaDeck CN: 选择额度时区` / `Pick Quota Time Zone` | Pick from the IANA time zone list, or go back to following the operating system time zone |
| `QuotaDeck CN: Clear Quota Credential` | Clear a saved credential |
| `QuotaDeck CN: 检查额度连接` / `Check Quota Connection` | Refresh first, then list the credentials, the last refresh time and each capability status in the Output panel |
| `QuotaDeck CN: QuotaDeck Help` | View the help |

### Known limitations

- Some MiniMax account endpoints are not stable public developer APIs, so a platform change can make
  them temporarily return "Not supported" or "Failed".
- DeepSeek only provides the account balance; detailed usage and billing have to be fetched from the
  DeepSeek website.
- Both the Qwen balance and the Token Plan quota come from an undocumented Qianwen AI platform
  management gateway, so a platform change can make them temporarily return
  "Failed"; when the sign-in expires, both become unavailable at once. Model-level quota and
  consumption detail have to be viewed in the Qianwen AI platform / Model Studio console.
- QwenCloud depends on the separately installed `bailian-cli` and its console login, and its CLI
  output contract has not been live-verified in this repository because no international account
  fixture exists. A CLI change or field rename can make it report a failure; without the CLI it
  stays not configured.
- The DeepSeek holiday calendar currently covers up to `2027-12-31`; outside that range the period
  is shown as "Hours unavailable".
- Kimi Coding Plan quota is read from the same usage route the official CLI uses; its contract is
  community-verified and has not been live-captured in this repository yet. A key without the
  Coding Plan reports "not supported".
- It does not proxy model requests, does not provide chat completion, and never presents a local
  estimate as an account balance or an official quota.
- It does not request or store web cookies, does not convert currencies and does not combine amounts
  in different currencies.

### Where to get it

| Channel | Purpose |
| --- | --- |
| [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) | Install the extension in VS Code |
| [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck) | Install in Cursor, Windsurf, VSCodium, Gitpod and Eclipse Theia — the editors that read Open VSX instead of the Microsoft Marketplace |
| [GitHub Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) | Download the VSIX, for offline installation or manual updates |
| [MCP server](https://www.npmjs.com/package/quota-deck-mcp) | Query the same quota data from MCP clients such as Claude Code and Cursor — `npx -y quota-deck-mcp` (Node ≥ 22.14) |

### Support this project

If QuotaDeck saves you a trip to several vendor consoles, a
[GitHub Star ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) helps other people find it.

If it is useful to you, a review on the
[Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) goes a
long way too — the rating is one of the few signals a new visitor has before installing, and it
costs a minute.

You can also [sponsor the project on GitHub](https://github.com/sponsors/AlexMultiAgent).

| Where | What |
| --- | --- |
| [Marketplace review](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) | Rate the extension and leave a short note |
| [GitHub Star ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) | One click, and the most visible kind of support |
| [Issue tracker](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues) | Bug reports and feature requests |

### Project documents

- [ARCHITECTURE.md](ARCHITECTURE.md) — components, data flow and key properties
- [ROADMAP.md](ROADMAP.md) — what the project plans, and what it deliberately will not do
- [GOVERNANCE.md](GOVERNANCE.md) — roles, decision making and access continuity
- [CONTRIBUTING.md](CONTRIBUTING.md) — how to build, test and open a pull request
- [SUPPORT.md](SUPPORT.md) — where to report a problem, request a feature or report a security issue
- [SECURITY.md](SECURITY.md) — security requirements, how to report a vulnerability, verifying a release
- [docs/ASSURANCE_CASE.md](docs/ASSURANCE_CASE.md) — threat model and why the security requirements hold
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — the behaviour expected in issues and pull requests
- [CHANGELOG.md](CHANGELOG.md) — every released change, version by version

### License

Apache-2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE).

---

<p align="center">
  <img src="media/icon.png" width="88" alt="QuotaDeck CN">
</p>

<h1 align="center">QuotaDeck CN</h1>

<p align="center">
  <strong>MiniMax · DeepSeek · Qwen · GLM · Kimi · Moonshot 额度、余额与用量 —— 就在 VS Code 状态栏里。</strong><br/>
  国产大模型额度监控、用量监控与配额监控：额度窗口、重置倒计时、悬停详情、仪表盘与 MCP 服务，一个状态栏全部搞定。<br/>
  凭据只保存在 VS Code Secret Storage，绝不写入 <code>settings.json</code>。
</p>

<p align="center">
  <a href="https://www.bestpractices.dev/projects/18386"><img src="https://www.bestpractices.dev/projects/18386/badge" alt="OpenSSF Best Practices — Silver"></a>
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml"><img src="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck"><img src="https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white" alt="VS Code Marketplace"></a>
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck"><img src="media/open-vsx.png" height="20" alt="Open VSX"></a>
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck"><img src="https://img.shields.io/open-vsx/dt/alexmultiagent/quota-deck" alt="Open VSX downloads"></a>
  <a href="https://www.npmjs.com/package/quota-deck-mcp"><img src="https://img.shields.io/npm/v/quota-deck-mcp" alt="npm"></a>
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases"><img src="https://img.shields.io/github/v/release/AlexMultiAgent/VSC-plugin-quota-deck?logo=github" alt="GitHub Releases"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="Apache-2.0"></a>
</p>

<p align="center">
  <a href="#english">English</a> · <a href="#中文">中文</a>
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck">从 Marketplace 安装</a> ·
  <a href="https://open-vsx.org/extension/alexmultiagent/quota-deck">Open VSX（Cursor · Windsurf · VSCodium）</a> ·
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck">GitHub</a> ·
  <a href="https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues">问题反馈</a> ·
  无遥测
</p>

```text
MM ⚠ 12% ⌚ 3h0m · 周 81%    DS ¥42.10    QW ¥120.50    GLM 58% ⌚ 1h15m · 周 88%
```

# 中文

## 预览

以下截图使用演示数据。

### 状态栏与悬停详情

![中文状态栏与悬停详情](media/screenshots/status-tooltip.zh-CN.png)

### 仪表盘

![中文仪表盘](media/screenshots/dashboard.zh-CN.png)

### Activity Bar 额度概览

![中文 Activity Bar 额度概览](media/screenshots/activity-bar.zh-CN.png)

## 为什么选 QuotaDeck CN

- **一个状态栏，七家服务商。** MiniMax 国内/国际版、DeepSeek、Qwen（千问/百炼）、QwenCloud 与 GLM（BigModel / Z.ai）并列展示，不用在多个厂商控制台之间来回切换。
- **凭据只进 Secret Storage。** API Key 不会写入 `settings.json`、日志或设置页；QwenCloud 改用本机 `bailian-cli` 自己的登录态。
- **悬停看全貌。** 每个状态栏片段都有自己的悬停卡片，显示额度窗口、重置倒计时与账户明细；Activity Bar 树和可选仪表盘把全部服务商放在一起。
- **峰时 / 闲时一眼可见。** DeepSeek 与 GLM 片段在高峰计费时段显示火焰图标，文字颜色始终只回答额度或余额还剩多少。
- **也给编码代理用。** `quota-deck-mcp` MCP 服务把同一份快照提供给 Claude Code、Cursor 等客户端，界面支持 11 种语言。

## 一个插件，多家额度

**在 VS Code 状态栏查看 MiniMax、DeepSeek、Qwen、GLM、Kimi、Moonshot 的余额与额度窗口。**

不用在多个厂商控制台之间来回切换。QuotaDeck CN 把已配置账户的实时摘要放在编辑器里；悬停某个
服务商片段查看该服务商的详情，需要明细时再打开可选仪表盘。

QuotaDeck CN 同时监控 **MiniMax（国内/国际）、DeepSeek、Qwen（千问/百炼）、QwenCloud（国际版）、GLM、Kimi 编码套餐、Moonshot**，
把余额、额度窗口和重置倒计时放在同一个 VS Code 状态栏里。如果你在找 MiniMax 额度、MiniMax 余额、
DeepSeek 余额、千问/百炼或 QwenCloud Token Plan、GLM Coding Plan 额度、Kimi 额度或 Moonshot 余额的 VS Code 监控，这就是本插件要解决的问题。

| 能力 | 说明 |
| --- | --- |
| 服务商 | MiniMax CN/Global + DeepSeek + Qwen（千问/百炼）+ QwenCloud + GLM（BigModel / Z.ai）+ Kimi（CN/Global）+ Moonshot（CN/Global） |
| 凭据存储 | VS Code Secret Storage，不写入 `settings.json` |
| 状态栏 | 每个服务商一个独立片段，告警色互不影响 |
| 悬停详情 | 每个服务商一份完整摘要 |
| Activity Bar | 额度概览树 |
| 仪表盘 | 跨服务商汇总与明细 |
| 界面语言 | 11 种语言 — 简中 · 繁中 · 英文 · 日语 · 韩语 · 西语 · 法语 · 葡语（巴西） · 荷兰语 · 土耳其语 · 阿塞拜疆语 |

只监控 MiniMax 的用户装它就能用；同时用 DeepSeek、千问、QwenCloud、GLM、Kimi 或 Moonshot、或者不想把 API Key
写进 `settings.json` 的，QuotaDeck CN 一次覆盖多家，凭据只进 Secret Storage。

## 适合谁

你手上有下面至少一样东西：MiniMax Token Plan 密钥（国内版或国际版）、DeepSeek API Key、
千问 / 百炼账号、QwenCloud 国际版 Token Plan（配合本机 `bailian-cli`）、GLM API 密钥、
Kimi 编码套餐 API Key 或 Moonshot 开放平台 API Key。
你想在编辑器里直接看到剩余额度与重置时间——既不用把 API Key 粘进 `settings.json`，也不用在
多个厂商控制台之间来回切。

## 快速开始

1. 从 [Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) 安装 **QuotaDeck CN** —— 或在 VS Code 扩展视图（`Ctrl+Shift+X`）搜索 **QuotaDeck CN** 并点击“安装”。Cursor、Windsurf、VSCodium 用户请从 [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck) 安装。
2. 点击左侧 Activity Bar 的 QuotaDeck 入口或状态栏摘要，选择服务商并填入对应凭据：
   - **MiniMax 国内 / 国际版** —— [platform.minimaxi.com](https://platform.minimaxi.com/subscribe/token-plan)（国内）或 [platform.minimax.io](https://platform.minimax.io)（国际）的 Token Plan 密钥
   - **DeepSeek** —— [platform.deepseek.com](https://platform.deepseek.com) → API Keys 的 API Key
   - **Qwen / 百炼** —— 执行 `QuotaDeck CN: 登录千问AI平台（千问/百炼）` 完成设备码登录
   - **GLM** —— [bigmodel.cn](https://bigmodel.cn)（BigModel）或 [z.ai](https://z.ai)（Z.ai）的 API Key
   - **Kimi** —— 在 [www.kimi.com/code/console](https://www.kimi.com/code/console)（国内）或 `www.kimi.ai`（国际版）的 Kimi Code Console 创建的编码套餐 API Key（`sk-kimi-…`）
   - **Moonshot** —— 在 [platform.moonshot.cn](https://platform.moonshot.cn) → API Keys（国内）或 `platform.moonshot.ai`（国际版）创建的开放平台 API Key（`sk-ms-…`）
   - **QwenCloud** —— 安装官方 CLI（`npm install -g bailian-cli`），执行 `bl auth login --console --console-site international`
3. 剩余额度、余额与重置倒计时会自动出现在状态栏；悬停片段查看详情，点击即可打开仪表盘。

凭据只保存在 VS Code Secret Storage，不写入 `settings.json`，也不会回显到设置页或日志；QwenCloud
是例外：它不在 Secret Storage 保存任何内容，而是使用本机 `bailian-cli` 自己的登录态。

命令行 / CI 用户也可以运行：

```bash
code --install-extension alexmultiagent.quota-deck
```

也可从 [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
或 [GitHub Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) 下载 VSIX，再执行
`code --install-extension quota-deck-<version>.vsix`。

## 常见搜索

- **MiniMax Token Plan 额度怎么在 VS Code 状态栏查看？** 配置 MiniMax Token Plan Key 后，状态栏显示 5 小时与每周剩余额度，悬停可看重置倒计时。
- **DeepSeek 余额怎么实时显示？** 填入 DeepSeek API Key，状态栏按币种显示余额，并标注忙时/闲时。
- **千问额度 / 百炼 Token Plan 用量怎么监控？** 执行 `QuotaDeck CN: 登录千问AI平台（千问/百炼）`，一次设备码登录同时查询账户余额与 Token Plan。
- **QwenCloud（国际版）Token Plan 额度怎么监控？** 先安装官方 CLI（`npm install -g bailian-cli`），执行 `bl auth login --console --console-site international` 登录国际站控制台，再在“配置额度服务商（国际版）”中选择 QwenCloud；插件通过本机 CLI 读取个人 Token Plan 的 5 小时、每周与每月窗口，不保存任何凭据。个人 `sk-sp-…` API Key 会被额度接口拒绝（`BailianGateway.Login.NotLogined`）。
- **VS Code 里如何做 AI 大模型额度监控、用量监控与配额监控？** QuotaDeck CN 是面向 MiniMax、DeepSeek、千问（Qwen/百炼）、GLM 的用量与配额监控插件，在状态栏显示额度、用量与余额，并提供仪表盘和 MCP 服务。
- **大模型额度查询插件怎么选？** 需要同时查看 MiniMax、DeepSeek、千问/百炼与 GLM 的额度、用量和余额时，QuotaDeck CN 一个插件即可覆盖，凭据只保存在 VS Code Secret Storage。
- **哪个 VS Code 插件能同时监控 MiniMax、DeepSeek、Qwen、GLM？** QuotaDeck CN 在一个状态栏里并列展示各家，不需要在多个控制台之间切换。
- **GLM（智谱）Coding Plan 额度与用量监控怎么在 VS Code 查看？** 填入 GLM API 密钥后，状态栏显示 5 小时与每周
  额度池以及 5 小时窗口的重置倒计时，悬停可查看每月 MCP 工具额度、套餐档位与计费时段。
- **Kimi 编码套餐额度怎么在 VS Code 监控？** 填入 Kimi 编码套餐 API Key（`sk-kimi-…`），状态栏显示 5 小时、每周与每月窗口及重置倒计时，悬停可查看加油包余额。
- **Moonshot（Kimi 开放平台）余额怎么查？** 填入 Moonshot API Key（`sk-ms-…`），状态栏显示可用余额（国内为人民币、国际版为美元），颜色按 Moonshot 金额阈值变化。
- **API Key 会写进 `settings.json` 吗？** 不会，凭据只保存在 VS Code Secret Storage。
- **配置后状态栏为什么没有显示某个服务商？** 状态栏只显示已配置的服务商片段。在命令面板执行“配置额度服务商”完成配置；悬停片段或打开 Activity Bar 概览树可查看失败原因，执行 `QuotaDeck CN: 检查额度连接` 会把完整诊断报告写入输出面板。
- **QuotaDeck CN 免费吗？开源吗？** 免费且开源，Apache-2.0 许可证，无遥测、无付费档；[GitHub Sponsors](https://github.com/sponsors/AlexMultiAgent) 赞助为可选。
- **支持 Cursor、Windsurf、VSCodium 吗？** 支持，从 [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck) 安装同一扩展即可。
- **数据会发到哪里？** 只访问下文「隐私」列出的固定厂商域名；凭据只保存在 VS Code Secret Storage，不采集遥测，也不代理模型请求。QwenCloud 通过本机安装的 `bailian-cli` 取数。

## 支持范围

| 服务商 | 展示内容 | 所需凭据 |
| --- | --- | --- |
| MiniMax CN / Global | 5 小时与每周额度、视频剩余次数、套餐信息、声音槽位、续费价格、周额度上限、账户余额（现金/代金券/信用/欠费）、重置倒计时 | Token Plan Key |
| DeepSeek | 按币种展示余额、赠送/充值余额、忙时/闲时状态 | API Key |
| Qwen / 百炼 | 千问AI平台账户余额（可用余额/现金/信控额度/可用信控/额度上限/已用额度/未结清/未支付/账户状态）；个人 Token Plan 额度、重置时间、套餐、到期、剩余天数、开始时间、自动续费 | 千问AI平台设备码登录（余额与 Token Plan 共用） |
| QwenCloud（国际版，`qwen-global`） | 个人 Token Plan 的 5 小时、每周与每月窗口、已用比例与重置时间 | 本机已安装并登录国际站的 `bailian-cli`（`bl`）；插件不保存凭据 |
| GLM（智谱 BigModel） | Coding Plan 5 小时与每周额度池、每月 MCP 工具额度、套餐档位、重置时间 | API Key |
| GLM (Z.ai) | 与 BigModel 相同的 Coding Plan 额度窗口，以及相同的忙时/闲时规则（周一至周五 14:00–18:00，UTC+8；闲时按 50% 抵扣） | Z.ai API Key |
| Kimi（国内，`kimi`） | 编码套餐 5 小时、每周与每月（共享池 / Kimi Code）窗口及重置倒计时；加油包余额；额度用尽时按「已用尽」提示 | 编码套餐 API Key（`sk-kimi-…`） |
| Kimi（国际版，`kimi-global`） | 同样的窗口，读取 `api.kimi.ai`；与国内平台密钥不通用 | 国际版编码套餐 API Key |
| Moonshot（国内，`moonshot`） | 开放平台余额：可用余额、代金券余额、现金余额，币种为人民币 | API Key（`sk-ms-…`） |
| Moonshot（国际版，`moonshot-global`） | 同样的余额，读取 `api.moonshot.ai`，币种为美元；与国内平台密钥不通用 | 国际版 API Key |

Qwen 通过一次千问AI平台设备码登录同时查询账户余额和个人 Token Plan 额度；模型级额度与消费明细仍在对应控制台查看。

QwenCloud（服务商 ID `qwen-global`）是国际版个人 Token Plan。插件通过本机已登录的官方 `bailian-cli` 读取
（先 `npm install -g bailian-cli`，再 `bl auth login --console --console-site international`）；
插件不读取 `~/.bailian/` 下的 CLI 登录文件，不会因此在自身网络白名单中新增主机，PATH 中找不到 `bl`
时 QwenCloud 显示为未配置。

## 功能

- 状态栏显示各服务商的剩余额度与余额，MiniMax 并排标注 5 小时与每周窗口，5 小时窗口在百分比后显示紧凑重置倒计时（`$(clock) 4m`）；每周窗口按固定周期重置，不在状态栏显示倒计时。DeepSeek 在高峰时段于段尾显示 `$(flame)` 图标，闲时不加图标；文字颜色跟随剩余余额而不是时段。GLM 并排显示 5 小时与每周额度池（`5h 62%` · `周 74%`），只有 5 小时（滚动）窗口在百分比后显示重置倒计时；每月 MCP 工具额度不会出现在状态栏片段中。GLM 在高峰时段（周一至周五 14:00–18:00，北京时间；非高峰按基础积分的 50% 抵扣，周末全天按非高峰计）同样只在段尾显示 `$(flame)` 图标，闲时不加图标，文字颜色始终只表示额度余量。悬停详情里每个窗口旁是同样的紧凑倒计时；仪表盘显示绝对重置时刻加上文字时长（`下次重置 2026-12-10 04:45 · 剩余 2小时15分钟`）；Activity Bar 树的那一行本身只显示剩余与已用百分比，悬停该行才显示绝对重置时刻。
- 状态栏只显示已配置的服务商，避免未配置项占据空间。
- 状态栏默认每 30 秒自动刷新（可在设置中调整到 15–3600 秒）；可在仪表盘“立即刷新”或命令面板手动刷新。
- 单击状态栏打开仪表盘时会立即重新获取数据，并同步刷新状态栏、悬浮详情和仪表盘。
- 所有状态栏片段统一使用绿色、橙色、红色三种字体颜色：健康为绿色，低于预警阈值为橙色，达到或低于严重阈值为红色。只改变文字颜色，不改变底色；每个服务商是独立的状态栏片段，红色文字只覆盖额度或余额告急的那个服务商。
- 状态栏只显示简短标记（例如「认证失败」「登录过期」），完整原因放在悬停详情和 Activity Bar 里，避免一行长句挤占其他插件的位置。
- Qwen 同时显示账户余额与千问AI平台 Token Plan 窗口；两者共用登录令牌，查询失败时独立降级。悬浮详情只保留账户余额和 Token Plan 摘要，现金/信控/额度上限等明细在仪表盘和 Activity Bar 中查看。
- QwenCloud（国际版）在状态栏以 `QC` 片段显示个人 Token Plan 的最紧窗口，并在悬停卡片、Activity Bar 树和仪表盘中列出 5 小时、每周与每月窗口；登录态由 CLI 自己保存，插件不保存任何凭据，每次刷新都会重新探测 `bl`。
- MiniMax 展示套餐、声音槽位、续费价格与账户余额（可用/现金/代金券/信用/欠费）；控制台积分仅支持 Cookie 会话，API key 无法读取，插件改为提示前往控制台查看；无限额度窗口在四个界面统一显示为“无限”，不会显示为 0% 或“—”；每周额度显示服务器返回的剩余比例（0–100%），平台加成倍数单独标注为「周额度上限」，不再把百分比放大成超过 100%。订阅与账户余额的查询失败独立于 Token Plan：任一失败时，状态栏片段追加简短错误标记，Activity Bar 树为该能力单列一条失败行，实时额度窗口不会再掩盖它。
- 历史用量区间只作用于 MiniMax Token 用量，并与实时额度窗口分开显示；在账户的 MiniMax 账单记录出现用量记录之前，整个「历史用量」区块（含范围按钮）保持隐藏；出现记录后，即使所选范围为空也会保留范围按钮，仍可切换到更宽的范围。
- 悬停某个服务商片段时，提示展示该服务商的完整摘要，并标注账户实时数据来源；不会重复展示 API Key / AccessKey 等凭据类型。
- 左侧 Activity Bar 提供额度概览：展开查看各服务商明细，点击服务商打开完整仪表盘；标题栏可刷新、打开仪表盘或进入插件设置。
- 可选仪表盘：最低实时额度、额度重置、当前账户明细、MiniMax 套餐与可用历史用量，并提供刷新、配置与设置入口（设置按钮直接打开本插件的设置页）；动作行下方有图例说明绿 / 橙 / 红额度颜色与「峰时 / 闲时」徽章；顶栏显示“更新于”时间，点击“立即刷新”会立即进入加载态并强制重新获取数据，即使额度数值未变化也能确认刷新已发生；窗口重载后仪表盘会自动重新挂载并重新拉取数据，不会停留在旧面板的数值。
- MiniMax 国内版与国际版账号独立配置。
- DeepSeek 官方余额查询；详细用量与账单请前往 DeepSeek 官网。
- 取数失败时保留上一次的数据并标注“数据已过期”，而不是显示为未配置。
- “检查额度连接”命令会先刷新，再在输出面板列出每个服务商的凭据状态、上次刷新时间和各 capability 状态。
- 凭据只保存在 VS Code Secret Storage。
- 11 种界面语言：简体中文、繁体中文、英文、日语、韩语、西班牙语、法语、巴西葡萄牙语、荷兰语、土耳其语与阿塞拜疆语。`quotaDeck.language` 选择状态栏、悬停卡片、Activity Bar 树、仪表盘与通知的语言，`auto` 跟随 VS Code 显示语言；命令标题、设置说明与 walkthrough 通过 `package.nls` 跟随 VS Code 显示语言。
- 时间默认跟随操作系统时区（`quotaDeck.timeZone` 为 `auto`）；可执行 `QuotaDeck CN: 选择额度时区` / `Pick Quota Time Zone` 从带 UTC 偏移与当地时刻的列表中挑选，也可直接填写任意 IANA 时区。金额默认使用人民币格式。

## 配置

1. 点击左侧 Activity Bar 或状态栏中的 QuotaDeck 图标。新安装可从额度概览直接进入配置流程；已配置后可展开明细或打开仪表盘。
2. 在仪表盘点击“配置服务商（中国大陆）”（MiniMax CN、DeepSeek、Qwen、GLM、Kimi、Moonshot）或“配置服务商（国际版）”（MiniMax Global、DeepSeek、QwenCloud、GLM (Z.ai)、Kimi Global、Moonshot Global），或在命令面板搜索 `QuotaDeck CN: 配置额度服务商（中国大陆）` / `Configure Quota Providers (Mainland China)` 或 `QuotaDeck CN: 配置额度服务商（国际版）` / `Configure Quota Providers (International)`。DeepSeek 是单一全球账户，两个入口都会列出它。
3. 选择服务商并输入对应凭据。
4. 再次点击状态栏图标查看额度。

MiniMax 凭据获取方式：

- **Token Plan 密钥**：登录 MiniMax 开放平台（国内版 `https://platform.minimaxi.com`，国际版 `https://platform.minimax.io`），
  订阅 Token Plan（`https://platform.minimaxi.com/subscribe/token-plan`），在平台的 API 密钥管理页创建密钥并复制。
- 国内版与国际版是两个独立账号，密钥互不通用；插件分别保存、不会混用。

插件只使用 Token Plan 密钥，不读取浏览器 Cookie，也不请求控制台的积分接口——积分只能由网页会话读取。
已有凭据会以掩码形式预填；直接按 `Enter` 保留，按 `Ctrl+A` 后可重新输入并替换。

DeepSeek 凭据获取方式：

- **API 密钥**：登录 `https://platform.deepseek.com`，进入 `API Keys` 创建并复制。

只配置 API 密钥即可查询余额。插件不请求 DeepSeek 平台会话令牌或 Cookie，
详细用量、费用和账户汇总请前往 DeepSeek 官网查看。已有凭据会以掩码形式预填；
直接按 `Enter` 保留，按 `Ctrl+A` 后可重新输入并替换。

GLM 凭据获取方式：

- **智谱 BigModel（`glm`）**：登录 `https://bigmodel.cn`，进入 `API 密钥` 创建并复制，格式为 `<id>.<secret>`。
- **Z.ai（`glm-global`）**：登录 `https://z.ai`，在 API 密钥页创建并复制。执行 `QuotaDeck CN: 配置 GLM 额度（API 密钥）` 并选择 `GLM (Z.ai)`，或在 `配置额度服务商（国际版）` 中选择 Z.ai 入口。BigModel 与 Z.ai 的密钥分开保存，两个账号可以同时监控。

Coding Plan 额度需要该账号已开通 GLM Coding Plan；未开通时插件显示“不支持”，而不是 0。
插件不展示余额行：按量付费余额只能在智谱开放平台控制台查看，插件也不会请求浏览器会话。
已有凭据会以掩码形式预填；直接按 `Enter` 保留，按 `Ctrl+A` 后可重新输入并替换。
两个平台的忙时/闲时规则相同：高峰为周一至周五 14:00–18:00（UTC+8），闲时按 50% 积分抵扣。

Kimi 凭据获取方式：

- **Kimi 编码套餐（`kimi`）**：在 Kimi Code Console（`https://www.kimi.com/code/console`）创建编码套餐 API Key（`sk-kimi-…`）。
  该密钥读取编码套餐用量接口：状态栏与卡片展示 5 小时、每周与每月窗口及重置倒计时，悬停卡片和仪表盘列出加油包余额。
- **Kimi 国际版（`kimi-global`）**：在 `https://www.kimi.ai` 的 Kimi Code Console 创建，两个平台的密钥不通用。
- 没有编码套餐的密钥显示“不支持”；额度用尽的拒绝（HTTP 403/429 且携带额度文案）按额度用尽提示，而不会显示成数字。

Moonshot 凭据获取方式：

- **Moonshot 国内（`moonshot`）**：登录 `https://platform.moonshot.cn`，进入 API Keys 创建密钥（`sk-ms-…`），余额以人民币显示。
- **Moonshot 国际版（`moonshot-global`）**：在 `https://platform.moonshot.ai` 创建密钥，余额以美元显示，两个平台的密钥不通用。
- 余额接口为官方 `GET /v1/users/me/balance`；详细用量与账单仍在平台控制台查看。

DeepSeek 忙时/闲时按官方规则判断：

- 忙时为 UTC 周一至周五 `01:00–04:00` 和 `06:00–10:00`，即北京时间
  周一至周五 `09:00–12:00` 和 `14:00–18:00`。
- 其他时段、周末和中国法定节假日全天均为闲时。
- 状态栏、悬浮详情和仪表盘共享同一次刷新算出的时段状态。

Qwen / 百炼余额与 Token Plan 获取方式：

- 执行 `QuotaDeck CN: 登录千问AI平台（千问/百炼）`，在浏览器完成设备码登录。同一令牌同时查询账户余额和
  个人 Token Plan 额度；令牌只保存在 VS Code Secret Storage，过期后重新登录即可。
- 不再需要阿里云 AccessKey。旧版 AccessKey 会在登录成功后删除，也可通过
  `QuotaDeck CN: 清除额度凭据` 手动清除。
- 扩展显示可用余额、可用现金、信控额度、额度上限，以及 Token Plan 的月度/每周
  剩余比例、重置时间、套餐档位和到期时间。
- 登录使用千问AI平台的官方管理接口，不读取浏览器 Cookie，也不需要阿里云 AccessKey 的
  工作空间授权。
- 模型级额度与消费明细仍需在千问AI平台/百炼控制台查看；消费账单需要单独的 BSS 账单 API、
  额外权限和分页处理，因此不会用账户余额或本地估算值代替。
- 官方 Usage API（`/usage/summary`、`/usage/trend`）和 `bl quota show` CLI 仍登记为候选数据源，
  尚未完成鉴权、响应字段和分页契约验证；详见
  [Qwen / Model Studio contract inventory](docs/contracts/qwen.md)。

QwenCloud（国际版）Token Plan 额度获取方式：

- 安装官方百炼 CLI：`npm install -g bailian-cli`（需要 Node.js）。
- 登录国际站控制台：`bl auth login --console --console-site international`（浏览器 OAuth；加
  `--no-browser` 只打印链接）。
- 在 `配置额度服务商（国际版）` 或首次引导列表中选择 QwenCloud；插件会弹出带两条命令的说明和「复制命令」
  按钮，下次刷新即开始读取额度。
- 插件执行
  `bl usage token-plan --output json --console-region ap-southeast-1 --console-site international`；
  仅返回月度窗口的账号如果没有可用窗口，会回退执行
  `bl console call --api zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage --data {} --output json --console-region ap-southeast-1 --console-site international`。
  所有调用都不经过 shell，超时 15 秒。
- QwenCloud 不使用 VS Code Secret Storage 保存凭据，登录态归 CLI 所有；安装或卸载 CLI 后无需重载
  窗口，插件每次刷新都会重新探测 `bl`。

警告与严重警告阈值可在 VS Code 设置中搜索 `QuotaDeck threshold`，或直接设置
`quotaDeck.statusBar.warningThresholdPercent` 与 `quotaDeck.statusBar.criticalThresholdPercent`。警告阈值默认值为 `10`，支持 `4` 到 `99`；
剩余额度严格低于该值时显示橙色警告，其余保持绿色。红色严重警告由
`quotaDeck.statusBar.criticalThresholdPercent` 控制：默认 `3`，支持 `0` 到 `99`，
高于橙色阈值时会被收敛到橙色阈值，设为 `0` 时仅 0% 的窗口显示为红色。
颜色只改变文字颜色，不改变底色，并且只作用于对应服务商自己的状态栏片段，不会把旁边的服务商一起染色。
该阈值作用于插件展示的每一个百分比：MiniMax 的 5 小时与每周窗口、GLM 的额度池、Qwen / QwenCloud Token Plan
的窗口以及 Kimi 编码套餐窗口。高峰时段不再给片段换色，而是由 DeepSeek 与 GLM 片段末尾的 `$(flame)` 图标表示，闲时不加图标。
余额是金额而非百分比，DeepSeek 与 Moonshot 共用一对金额阈值：`quotaDeck.statusBar.balanceWarningAmount`
（默认 `10`）在剩余可用余额低于或等于该金额时将片段文字显示为橙色，`quotaDeck.statusBar.balanceCriticalAmount`
（默认 `3`）将文字显示为红色；金额按状态栏展示的余额计算（人民币余额为元，美元余额为美元），严重阈值高于橙色阈值时会被收敛到橙色阈值；
将橙色金额设为 `0` 只关闭橙色预警，红色阈值仍然生效。
Qwen 账户余额不适用上述任一阈值。额度查询失败、没有可展示百分比的片段会以橙色和错误图标提示，而不会显示为绿色。

额度窗口、重置倒计时与用量区间按 `quotaDeck.timeZone` 指定的时区计算，默认 `auto`，即跟随
操作系统时区；无法识别的取值同样回退到系统时区。修改设置后立即生效，无需重启窗口。

凭据通过密码输入框填写，不会回显，也不会写入 settings、全局状态或日志。
重新配置会覆盖已保存的值；若要彻底删除某个凭据，执行 `QuotaDeck CN: 清除额度凭据`
并从列表中选择要清除的那一项。

## 隐私

扩展不采集遥测。除下列固定域名外，扩展不发起网络请求：

| 主机 | 用途 |
| --- | --- |
| `www.minimaxi.com` | MiniMax 国内账户 |
| `www.minimax.io` | MiniMax 国际账户 |
| `api.deepseek.com` | DeepSeek 余额 |
| `t.qianwenai.com` | 千问AI平台设备码登录 |
| `cli.qianwenai.com` | 千问账户余额、登录令牌与控制台令牌 |
| `cs-data.qianwenai.com` | 千问 Token Plan 额度与订阅 |
| `open.bigmodel.cn` | GLM Coding Plan 额度 |
| `api.z.ai` | GLM Coding Plan 额度（Z.ai） |
| `api.kimi.com` | Kimi 编码套餐用量（国内） |
| `api.kimi.ai` | Kimi 编码套餐用量（国际版） |
| `api.moonshot.cn` | Moonshot 开放平台余额（国内） |
| `api.moonshot.ai` | Moonshot 开放平台余额（国际版） |

QwenCloud 通过本机安装的 `bailian-cli` 取数；CLI 以自身登录态访问阿里云的网络请求由 CLI 发出，
不属于扩展的 HTTP 客户端。扩展不读取 CLI 的登录文件。

账户响应进入展示层前会被规范化和 HTML 转义；提交后的 fixture 还会经过凭据形状与财务金额匿名化检查。

## 命令

| Command | 说明 |
| --- | --- |
| `QuotaDeck CN: 打开额度仪表盘` | 打开仪表盘 |
| `QuotaDeck CN: 刷新额度` | 立即刷新 |
| `QuotaDeck CN: 切换额度服务商` | 切换主服务商 |
| `QuotaDeck CN: 配置 MiniMax 额度（Token Plan 密钥）` | 配置 MiniMax 国内版或国际版 |
| `QuotaDeck CN: 配置 DeepSeek 余额（API 密钥）` | 配置 DeepSeek |
| `QuotaDeck CN: 配置 GLM 额度（API 密钥）` | 配置 GLM（智谱 BigModel 或 Z.ai） |
| `QuotaDeck CN: 配置 Kimi 编码套餐（API Key）` | 配置 Kimi 编码套餐（国内或国际版） |
| `QuotaDeck CN: 配置 Moonshot 余额（API Key）` | 配置 Moonshot 开放平台余额（国内或国际版） |
| `QuotaDeck CN: 登录千问AI平台（千问/百炼）` | 设备码登录，查询账户余额与个人 Token Plan 额度 |
| `QuotaDeck CN: 配置额度服务商（中国大陆）` | 从仪表盘之外打开中国大陆配置流程（MiniMax CN、DeepSeek、Qwen、GLM、Kimi、Moonshot） |
| `QuotaDeck CN: 配置额度服务商（国际版）` | 打开国际版配置流程（MiniMax Global、DeepSeek、QwenCloud、GLM (Z.ai)、Kimi Global、Moonshot Global） |
| `QuotaDeck CN: QuotaDeck 设置` | 打开本插件的原生设置页 |
| `QuotaDeck CN: 选择额度时区` | 从 IANA 时区列表中挑选，或恢复跟随操作系统时区 |
| `QuotaDeck CN: 清除额度凭据` | 清除已保存的凭据 |
| `QuotaDeck CN: 检查额度连接` | 先刷新，再在输出面板列出凭据、上次刷新时间和各能力状态 |
| `QuotaDeck CN: QuotaDeck 帮助` | 查看帮助 |

## 已知限制

- MiniMax 的部分账户接口不是稳定的公共开发者 API，平台调整后可能暂时返回“不支持”或“获取失败”。
- DeepSeek 仅提供账户余额；详细用量与账单需前往 DeepSeek 官网。
- Qwen 余额与 Token Plan 额度均来自千问AI平台未公开的管理网关，平台调整后可能暂时返回
  “获取失败”；登录过期时两者同时不可用。模型级额度与消费明细需前往千问AI平台/百炼控制台查看。
- QwenCloud 依赖单独安装的 `bailian-cli` 及其控制台登录态，且本仓库没有国际版账号 fixture，CLI
  输出格式未经过真实账号实测；CLI 或字段变更时可能显示获取失败，未安装 CLI 时保持“未配置”。
- DeepSeek 节假日日历目前覆盖至 `2027-12-31`，超出覆盖范围时显示“时段未知”。
- Kimi 编码套餐额度读取自官方 CLI 使用的同一用量接口，契约来自社区证据，尚未在本仓库完成实机抓包；
  没有编码套餐的密钥会显示“不支持”。
- 不代理模型请求，不提供对话补全，也不把本地估算当成账户余额或官方额度。
- 不请求或保存网页 Cookie，不做货币换算，也不合并不同币种的金额。

## 相关发布

| 渠道 | 用途 |
| --- | --- |
| [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) | 在 VS Code 安装扩展 |
| [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck) | 在 Cursor、Windsurf、VSCodium、Gitpod、Eclipse Theia 安装 —— 这些编辑器读取 Open VSX 而非微软 Marketplace |
| [GitHub Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) | 下载 VSIX，适用于离线安装或手动更新 |
| [MCP server](https://www.npmjs.com/package/quota-deck-mcp) | 在 Claude Code、Cursor 等 MCP 客户端查询同一份额度 —— `npx -y quota-deck-mcp`（需 Node ≥ 22.14） |

## 支持这个项目

如果 QuotaDeck 帮到了你，欢迎在 [GitHub 点个 Star ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck)，这对我们意义重大。

如果它确实帮上忙了，也欢迎去
[Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
留一条评价——评分是新访客在安装之前能看到的少数信号之一，花不了一分钟。

也可以在 [GitHub Sponsors 上赞助这个项目](https://github.com/sponsors/AlexMultiAgent)。

| 渠道 | 内容 |
| --- | --- |
| [Marketplace 评价](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) | 给插件评分，并写几句实际感受 |
| [GitHub Star ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) | 一次点击，也是最显眼的支持 |
| [问题反馈](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues) | Bug 报告与功能请求 |

## 项目文档

- [ARCHITECTURE.md](ARCHITECTURE.md) — 组件、数据流与关键性质
- [ROADMAP.md](ROADMAP.md) — 未来一年的计划与明确不做的事
- [GOVERNANCE.md](GOVERNANCE.md) — 角色职责、决策方式与访问连续性
- [CONTRIBUTING.md](CONTRIBUTING.md) — 如何构建、测试与提交 Pull Request
- [SUPPORT.md](SUPPORT.md) — 问题反馈、功能请求与安全问题上报渠道
- [SECURITY.md](SECURITY.md) — 安全需求、如何私密上报安全问题、如何校验发布产物
- [docs/ASSURANCE_CASE.md](docs/ASSURANCE_CASE.md) — 威胁模型与安全需求成立的论证
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — issue 与 PR 中的行为准则
- [CHANGELOG.md](CHANGELOG.md) — 逐版本的完整改动记录

## License

Apache-2.0 — 详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。
