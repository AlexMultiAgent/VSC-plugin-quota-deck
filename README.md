# QuotaDeck CN — MiniMax / DeepSeek / Qwen / GLM Quota Monitor

> [English](#english) · [中文](#中文)

QuotaDeck CN is an AI quota monitor and LLM usage tracker for MiniMax, DeepSeek, Qwen and GLM:
watch quota, balances, usage and reset countdowns in your VS Code status bar. One plugin for five
accounts — MiniMax CN, MiniMax Global, DeepSeek, Qwen and GLM — and the credentials stay in VS Code
Secret Storage. Built for developers who use Chinese LLM providers and do not want to keep
switching between four vendor consoles.

**Who it's for** — you hold at least one of: a MiniMax Token Plan key (CN or Global), a DeepSeek API
key, a Qianwen / Model Studio account, or a GLM API key. You want the remaining quota and the reset
time in the editor, without pasting API keys into `settings.json` and without switching between
four consoles.

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
[<img src="media/open-vsx.png" height="20" alt="Open VSX">](https://open-vsx.org/extension/alexmultiagent/quota-deck)
[![GitHub Releases](https://img.shields.io/github/v/release/AlexMultiAgent/VSC-plugin-quota-deck?logo=github)](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AlexMultiAgent/VSC-plugin-quota-deck/badge)](https://api.scorecard.dev/projects/github.com/AlexMultiAgent/VSC-plugin-quota-deck)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18386/badge)](https://www.bestpractices.dev/projects/18386)
[![CI](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml/badge.svg)](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/quota-deck-mcp)](https://www.npmjs.com/package/quota-deck-mcp)

[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) · [Issue Tracker](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues) · [⭐ Star](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) · [MIT](LICENSE) · No telemetry

![QuotaDeck CN — MiniMax, DeepSeek, Qwen and GLM quota windows and balances](media/banner.png)

**Install / 安装** — search **QuotaDeck CN** in the VS Code Marketplace, or run:

```bash
code --install-extension alexmultiagent.quota-deck
```

Using Cursor, Windsurf or VSCodium? Install the same extension from [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck).

## Preview

The screenshots below use demo data.

### Status bar and hover details

![Status bar and hover details](media/screenshots/status-tooltip.en-US.png)

### Dashboard

![Dashboard](media/screenshots/dashboard.en-US.png)

### Activity Bar quota overview

![Activity Bar quota overview](media/screenshots/activity-bar.en-US.png)

## English

### What's new in 0.4.36

- **CI and release hardening.** Dependency review on pull requests, a coverage job that reports
  on pull requests, Dependabot labels, a pinned npm CLI version in the npm publish workflow, and
  the OpenSSF Best Practices self-attestation record.
- **A wider comparison table.** The comparison table now covers two GLM quota extensions and
  adds rows for the GLM platform, peak hours, usage history, the MCP server and interface
  languages.
- **Seven display-layer fixes.** The empty status bar tooltip, a stale dashboard hero metric when
  a provider is partial, an exhausted media weekly window, the GLM monthly MCP row in the tree,
  unrounded tree colours, the "No data" tooltip fallback, and Markdown escaping in the MCP
  report.

### What's new in 0.4.31

- **GLM (Zhipu BigModel) joins the status bar.** Add a GLM API key to track the Coding Plan's
  5-hour and weekly credit pools, the monthly MCP tool allowance and the reset times, with the
  peak billing window (Monday–Friday 14:00–18:00 Beijing time) marked wherever DeepSeek's is.
- **One colour rule for every provider.** Status bar text colour now answers only how much quota
  or balance is left — green, orange or red text, never a coloured background. GLM peak hours no
  longer repaint the segment orange, and DeepSeek's colour follows two new balance thresholds
  (`quotaDeck.statusBar.deepseekWarningAmount`, default 5, and `deepseekCriticalAmount`, default
  2); both providers mark peak hours with a trailing `$(flame)` icon and add nothing off-peak.
- **Traditional Chinese** — `quotaDeck.language` accepts `zh-TW`, and `auto` picks it up from a
  Traditional Chinese VS Code (Taiwan, Hong Kong, Macao, `zh-Hant`).
- **A Settings button on the dashboard** — the action row now ends with a gear that opens this
  extension's own settings page.

### One plugin, many providers

QuotaDeck CN monitors **MiniMax (domestic/international), DeepSeek, Qwen (Qianwen/Model Studio) and
GLM** at the same time, and puts balances, quota windows and reset countdowns into one VS Code
status bar. If you are looking for VS Code monitoring of MiniMax quota, MiniMax balance, DeepSeek
balance, Qianwen/Model Studio Token Plan or the GLM Coding Plan quota, this is the problem the
plugin solves.

| Capability | Description |
| --- | --- |
| Providers | MiniMax CN/Global + DeepSeek + Qwen (Qianwen/Model Studio) + GLM |
| Credential storage | VS Code Secret Storage, never written to `settings.json` |
| Status bar | One separate segment per provider, so alert colours do not affect each other |
| Hover details | A complete summary per provider |
| Activity Bar | Quota overview tree |
| Dashboard | Cross-provider totals and breakdown |
| Chinese / English | Yes |

Install it if you only monitor MiniMax — it works on its own. If you also use DeepSeek, Qianwen or
GLM, or you would rather not put API keys in `settings.json`, QuotaDeck CN covers several providers
at once and keeps every credential in Secret Storage.

### How it compares

| | QuotaDeck CN | MiniMax Status | DeepSeek Balance Monitor | GLM Coding Plan Usage | GLM Usage Monitor |
| --- | --- | --- | --- | --- | --- |
| MiniMax CN / Global | ✅ | partial | ❌ | ❌ | ❌ |
| DeepSeek | ✅ | ❌ | ✅ | ❌ | ❌ |
| Qwen / Model Studio Token Plan + account balance | ✅ | ❌ | ❌ | ❌ | ❌ |
| GLM Coding Plan | ✅ | ❌ | ❌ | ✅ | ✅ |
| GLM platform: Zhipu BigModel / Z.ai | BigModel only | — | — | BigModel + Z.ai | BigModel + Z.ai |
| Credentials only in Secret Storage | ✅ | ❌ | ✅ | ✅ | ❌ |
| Status bar + hover + sidebar + dashboard | ✅ | status bar + hover + settings entry | status bar + hover | status bar + hover + sidebar panel | status bar + hover |
| Peak-hour indicator | ✅ (DeepSeek, GLM) | — | — | ✅ (GLM) | — |
| Usage history / trends | ✅ (MiniMax) | tooltip stats | — | ✅ (trends, heatmap) | — |
| MCP server for coding agents | ✅ (`quota-deck-mcp`) | — | — | — | — |
| Interface languages | ZH-CN · ZH-TW · EN | ZH · EN | — | ZH · EN | — |

The columns after QuotaDeck CN describe what each extension lists on its own Visual Studio
Marketplace page as of 2026-12-19; their feature sets change from release to release. ✅ = supported /
listed; partial = partial support; ❌ = not supported, or credentials are not kept only in Secret
Storage; — = not listed on the store page or not applicable. The two GLM columns are **GLM Coding
Plan Usage** (`sagez.glm-plan-usage`) and **GLM/智谱 AI 实时用量监控** (`Safphere.glm-usage-vscode`);
other GLM-only extensions include Z.ai GLM Usage Tracker, Z.ai GLM Usage Plus and Quota Monitor for
GLM.

### Installation

Search for **QuotaDeck CN** in the VS Code Marketplace, or run:

```bash
code --install-extension alexmultiagent.quota-deck
```

You can also download the VSIX from [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
and then run `code --install-extension quota-deck-<version>.vsix`.

### Getting started

1. Click the QuotaDeck entry in the Activity Bar on the left, or the quota summary in the status bar.
2. Choose MiniMax CN, MiniMax Global, DeepSeek, Qwen or GLM, then sign in or enter the matching
   credential as prompted.
3. Back in the editor, the balance, quota windows and reset countdowns of every configured provider
   appear automatically.

Credentials are stored only in VS Code Secret Storage — they are never written to `settings.json` and
never echoed back to the settings page or the logs.

### Common questions

- **How do I see MiniMax quota in the VS Code status bar?** After configuring a MiniMax Token Plan
  key, the status bar shows the remaining 5-hour and weekly quota, and hovering shows the reset
  countdown.
- **How do I see my DeepSeek balance in real time?** Enter a DeepSeek API key; the status bar shows
  the balance per currency and appends a `$(flame)` marker during DeepSeek's peak hours.
- **How do I monitor Qianwen / Model Studio Token Plan quota and Qwen balance?** Run
  `QuotaDeck CN: 登录千问AI平台（千问/百炼）` / `Sign in to Qianwen AI (Qwen / Model Studio)` — one device-code sign-in queries both
  the account balance and the Token Plan.
- **Is there an AI quota monitor or LLM usage tracker for VS Code?** Yes — QuotaDeck CN is an AI
  quota monitor and LLM usage tracker for MiniMax, DeepSeek, Qwen (Qianwen / Model Studio) and
  GLM; it shows quota, usage and balance in the status bar, with a dashboard and an MCP server.
- **Which VS Code plugin can monitor MiniMax, DeepSeek, Qwen and GLM at the same time?** QuotaDeck CN
  shows each of them side by side in one status bar, so there is no switching between four consoles.
- **How do I check GLM Coding Plan quota and usage in VS Code?** Enter a GLM API key; the status bar shows
  the 5-hour and weekly credit pools with the 5-hour reset countdown, and hovering shows the
  monthly MCP tool allowance, plan tier and billing period.
- **Are API keys written to `settings.json`?** No. Credentials are stored only in VS Code Secret
  Storage.

### Supported providers

| Provider | Shown | Required credential |
| --- | --- | --- |
| MiniMax CN / Global | 5-hour and weekly quota, remaining video generations, plan details, voice slots, renewal price, weekly allowance cap, account balance (cash / voucher / credit / owed), reset countdown | Token Plan Key |
| DeepSeek | Balance per currency, granted balance, topped-up balance, peak / off-peak status | API Key |
| Qwen / Model Studio | Qianwen AI platform account balance (available balance / cash / credit limit / available credit / quota limit / quota used / uncleared / unpaid / account status); personal Token Plan quota, reset time, plan, expiry, remaining days, start time, auto-renewal | Qianwen AI platform device-code sign-in (shared by the balance and the Token Plan) |
| GLM | Coding Plan 5-hour and weekly credit pools, the monthly MCP tool allowance, the plan tier, the billing period (peak Mon–Fri 14:00–18:00 Beijing; half-cost off-peak, weekends included), and reset times | API Key |

Qwen queries the account balance and the personal Token Plan quota with a single Qianwen AI platform
device-code sign-in; model-level quota and consumption detail stay in the corresponding console.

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
- MiniMax shows the plan, voice slots, renewal price and account balance (available / cash / voucher
  / credit / owed); console credits require a cookie session and cannot be read with an API key, so
  the plugin points you to the console instead; unlimited quota windows read as "Unlimited" in all
  four surfaces, never as 0% or "—"; the weekly quota shows the remaining share returned by the
  server (0–100%), and the platform's allowance multiplier is reported separately as the "weekly
  allowance cap" instead of inflating the percentage above 100%.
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
- Simplified Chinese, Traditional Chinese and English interface; `quotaDeck.language` selects the
  language, and `auto` follows the VS Code display language.
- Time follows the operating system time zone by default (`quotaDeck.timeZone` is `auto`); you can
  run `QuotaDeck CN: 选择额度时区` / `Pick Quota Time Zone` to pick from a list with UTC offsets and local
  times, or type any IANA time zone directly. Amounts use the Chinese yuan format by default.

### Configure

1. Click the QuotaDeck icon in the Activity Bar on the left or in the status bar. On a fresh install
   you can go straight into the configuration flow from the quota overview; once a provider is
   configured you can expand the details or open the dashboard.
2. In the dashboard click "Configure providers", or search for
   `QuotaDeck CN: 配置额度服务商` / `Configure Quota Providers` in the Command Palette.
3. Choose MiniMax CN, MiniMax Global, DeepSeek, Qwen or GLM and enter the matching credential.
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

- **API key**: sign in to `https://bigmodel.cn`, open `API keys`, create a key and copy it. It looks
  like `<id>.<secret>`.

The Coding Plan quota needs an account with the GLM Coding Plan enabled; without one the extension
reports "not supported" rather than a zero. There is no balance row: the pay-as-you-go balance is
readable in the Zhipu console only, and the plugin never asks for a browser session. An existing
credential is prefilled in masked form; press `Enter` to keep it, or press `Ctrl+A` and type a new
value to replace it.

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

The warning threshold can be found by searching for `QuotaDeck warning threshold` in the VS Code
settings, or set directly as `quotaDeck.statusBar.warningThresholdPercent`. The default is `10`, and
`4` to `99` are supported; an orange warning appears when the remaining quota is strictly below that
value, a red critical warning at or below `3%`, and everything else stays green.
The colour changes only the text — never the background — and applies only to that provider's own
status bar segment, so neighbouring providers are not tinted along with it.
The threshold applies to every percentage the extension shows: MiniMax's 5-hour and weekly windows,
and the Qwen Token Plan monthly/weekly windows. Peak hours no longer recolour a segment: they are
marked by a trailing `$(flame)` on the DeepSeek and GLM segments, and off-peak adds nothing.
DeepSeek, whose balance is an amount rather than a percentage, has its own thresholds:
`quotaDeck.statusBar.deepseekWarningAmount` (default `10`) turns the segment text orange and
`quotaDeck.statusBar.deepseekCriticalAmount` (default `3`) turns it red when the remaining balance
is at or below that amount in the displayed currency (yuan for a CNY balance); a critical value
above the warning one is clamped to it. The Qwen account balance is not affected by either
threshold. A segment whose quota query failed and that has no percentage to show is marked in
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
| `QuotaDeck CN: Configure GLM Quota (API Key)` | Configure GLM |
| `QuotaDeck CN: 登录千问AI平台（千问/百炼）` / `Sign in to Qianwen AI (Qwen / Model Studio)` | Device-code sign-in, queries the account balance and the personal Token Plan quota |
| `QuotaDeck CN: Configure Quota Providers` | Open the configuration flow from anywhere outside the dashboard |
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
- The DeepSeek holiday calendar currently covers up to `2027-12-31`; outside that range the period
  is shown as "Hours unavailable".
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

If QuotaDeck saves you a trip to four vendor consoles, a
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

- [CONTRIBUTING.md](CONTRIBUTING.md) — how to build, test and open a pull request
- [SECURITY.md](SECURITY.md) — how to report a vulnerability privately
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — the behaviour expected in issues and pull requests
- [CHANGELOG.md](CHANGELOG.md) — every released change, version by version

### License

MIT

---

# 中文

[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) · [问题反馈](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues) · [⭐ Star](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) · [MIT](LICENSE) · 无遥测

**国产大模型额度监控、用量监控与配额监控插件**：在 VS Code 状态栏同时查看 MiniMax、DeepSeek、
Qwen（千问/百炼）与 GLM 的额度、余额、用量与重置倒计时，并支持仪表盘和 MCP 服务。

## 预览

以下截图使用演示数据。

### 状态栏与悬停详情

![中文状态栏与悬停详情](media/screenshots/status-tooltip.zh-CN.png)

### 仪表盘

![中文仪表盘](media/screenshots/dashboard.zh-CN.png)

### Activity Bar 额度概览

![中文 Activity Bar 额度概览](media/screenshots/activity-bar.zh-CN.png)

## 0.4.36 更新内容

- **CI 与发布加固** — 新增 PR 上的 Dependency Review、覆盖率报告作业、Dependabot 标签、npm 发布流程固定 npm CLI 版本，以及 OpenSSF Best Practices 自证记录。
- **对比表扩充** — 对比表新增两个 GLM 额度插件列，并补充 GLM 平台、高峰期标记、历史用量 / 趋势、MCP 服务与界面语言等对比项。
- **展示层 7 项修复** — 状态栏无数据 tooltip、服务商 partial 时仪表盘主指标过期、媒体模型每周窗口耗尽文案、Activity Bar 树的 GLM 月度 MCP 行、树节点取整判色、「无数据」tooltip 回退，以及 MCP 报告 Markdown 转义。

## 0.4.31 更新内容

- **新增 GLM（智谱 BigModel）支持** — 填入 GLM API 密钥即可查看 Coding Plan 的 5 小时与每周额度池、
  每月 MCP 工具额度与重置时间；高峰计费时段（周一至周五 14:00–18:00，北京时间）在状态栏、悬停
  卡片、仪表盘与 Activity Bar 树中与 DeepSeek 的忙时一样标注。
- **所有服务商统一配色规则** — 状态栏文字颜色只回答额度或余额还剩多少：绿色、橙色或红色文字，
  不再使用红色警示背景。GLM 高峰时段不再整段转橙；DeepSeek 改为按剩余余额判断预警，新增
  `quotaDeck.statusBar.deepseekWarningAmount`（默认 5）与 `deepseekCriticalAmount`（默认 2）；
  DeepSeek 与 GLM 的高峰时段都只在段尾显示 `$(flame)` 图标，闲时不加图标。
- **繁体中文** — `quotaDeck.language` 接受 `zh-TW`，`auto` 会从繁体的 VS Code 显示语言
  （台湾、香港、澳门、`zh-Hant`）自动选中。
- **仪表盘新增设置按钮** — 动作行末尾的齿轮直接打开本插件的设置页。

## 一个插件，多家额度

**在 VS Code 状态栏查看 MiniMax、DeepSeek、Qwen、GLM 的余额与额度窗口。**

不用在四个厂商控制台之间来回切换。QuotaDeck CN 把已配置账户的实时摘要放在编辑器里；悬停某个
服务商片段查看该服务商的详情，需要明细时再打开可选仪表盘。

QuotaDeck CN 同时监控 **MiniMax（国内/国际）、DeepSeek、Qwen（千问/百炼）、GLM**，把余额、额度
窗口和重置倒计时放在同一个 VS Code 状态栏里。如果你在找 MiniMax 额度、MiniMax 余额、
DeepSeek 余额、千问/百炼 Token Plan 或 GLM Coding Plan 额度的 VS Code 监控，这就是本插件要解决的问题。

| 能力 | 说明 |
| --- | --- |
| 服务商 | MiniMax CN/Global + DeepSeek + Qwen（千问/百炼）+ GLM |
| 凭据存储 | VS Code Secret Storage，不写入 `settings.json` |
| 状态栏 | 每个服务商一个独立片段，告警色互不影响 |
| 悬停详情 | 每个服务商一份完整摘要 |
| Activity Bar | 额度概览树 |
| 仪表盘 | 跨服务商汇总与明细 |
| 中文 / English | 是 |

只监控 MiniMax 的用户装它就能用；同时用 DeepSeek、千问或 GLM、或者不想把 API Key 写进
`settings.json` 的，QuotaDeck CN 一次覆盖多家，凭据只进 Secret Storage。

## 适合谁

你手上有下面至少一样东西：MiniMax Token Plan 密钥（国内版或国际版）、DeepSeek API Key、
千问 / 百炼账号，或者 GLM API 密钥。你想在编辑器里直接看到剩余额度与重置时间——既不用把 API Key
粘进 `settings.json`，也不用在四个厂商控制台之间来回切。

## 与同类插件的对比

| | QuotaDeck CN | MiniMax Status | DeepSeek Balance Monitor | GLM Coding Plan Usage | GLM Usage Monitor |
| --- | --- | --- | --- | --- | --- |
| MiniMax 国内版 / 国际版 | ✅ | 部分 | ❌ | ❌ | ❌ |
| DeepSeek | ✅ | ❌ | ✅ | ❌ | ❌ |
| 千问 / 百炼 Token Plan + 账户余额 | ✅ | ❌ | ❌ | ❌ | ❌ |
| GLM Coding Plan | ✅ | ❌ | ❌ | ✅ | ✅ |
| GLM 平台：智谱 BigModel / Z.ai | 仅智谱 BigModel | — | — | 智谱 + Z.ai | 智谱 + Z.ai |
| 凭据只进 Secret Storage | ✅ | ❌ | ✅ | ✅ | ❌ |
| 状态栏 + 悬停 + 侧栏 + 仪表盘 | ✅ | 状态栏 + 悬停 + 设置入口 | 状态栏 + 悬停 | 状态栏 + 悬停 + 侧栏面板 | 状态栏 + 悬停 |
| 高峰期标记 | ✅（DeepSeek、GLM） | — | — | ✅（GLM） | — |
| 历史用量 / 趋势统计 | ✅（MiniMax） | 悬停统计 | — | ✅（趋势、热力图） | — |
| 供 AI 代理读取的 MCP 服务 | ✅（`quota-deck-mcp`） | — | — | — | — |
| 界面语言 | 简中 · 繁中 · 英文 | 中 · 英 | — | 中 · 英 | — |

QuotaDeck CN 之后的各列，按其 Visual Studio Marketplace 商店页在 2026-12-19 公开展示的内容填写，功能会随版本变化。✅ = 支持 / 列出；部分 = 仅部分场景；❌ = 不支持，或凭据并非只存 Secret Storage；— = 商店页未列出或不适用。两列 GLM 插件分别是 **GLM Coding Plan Usage**（`sagez.glm-plan-usage`）与 **GLM/智谱 AI 实时用量监控**（`Safphere.glm-usage-vscode`）；其他只做 GLM 的插件还有 Z.ai GLM Usage Tracker、Z.ai GLM Usage Plus 与 Quota Monitor for GLM。

## 安装

在 VS Code Marketplace 搜索 **QuotaDeck CN**，或运行：

```bash
code --install-extension alexmultiagent.quota-deck
```

也可从 [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
下载 VSIX，再执行 `code --install-extension quota-deck-<version>.vsix`。

## 开始使用

1. 点击左侧 Activity Bar 的 QuotaDeck 入口，或状态栏中的额度摘要。
2. 选择 MiniMax CN、MiniMax Global、DeepSeek、Qwen 或 GLM，按提示登录或填入对应凭据。
3. 回到编辑器，已配置服务商的余额、额度窗口和重置倒计时会自动显示。

凭据只保存在 VS Code Secret Storage，不写入 `settings.json`，也不会回显到设置页或日志。

## 常见搜索

- **MiniMax 额度怎么在 VS Code 状态栏查看？** 配置 MiniMax Token Plan Key 后，状态栏显示 5 小时与每周剩余额度，悬停可看重置倒计时。
- **DeepSeek 余额怎么实时显示？** 填入 DeepSeek API Key，状态栏按币种显示余额，并标注忙时/闲时。
- **千问额度 / 百炼 Token Plan 用量怎么监控？** 执行 `QuotaDeck CN: 登录千问AI平台（千问/百炼）`，一次设备码登录同时查询账户余额与 Token Plan。
- **VS Code 里如何做 AI 大模型额度监控、用量监控与配额监控？** QuotaDeck CN 是面向 MiniMax、DeepSeek、千问（Qwen/百炼）、GLM 的用量与配额监控插件，在状态栏显示额度、用量与余额，并提供仪表盘和 MCP 服务。
- **大模型额度查询插件怎么选？** 需要同时查看 MiniMax、DeepSeek、千问/百炼与 GLM 的额度、用量和余额时，QuotaDeck CN 一个插件即可覆盖，凭据只保存在 VS Code Secret Storage。
- **哪个 VS Code 插件能同时监控 MiniMax、DeepSeek、Qwen、GLM？** QuotaDeck CN 在一个状态栏里并列展示各家，不需要在四个控制台之间切换。
- **GLM（智谱）Coding Plan 额度与用量监控怎么在 VS Code 查看？** 填入 GLM API 密钥后，状态栏显示 5 小时与每周
  额度池以及 5 小时窗口的重置倒计时，悬停可查看每月 MCP 工具额度、套餐档位与计费时段。
- **API Key 会写进 `settings.json` 吗？** 不会，凭据只保存在 VS Code Secret Storage。

## 支持范围

| 服务商 | 展示内容 | 所需凭据 |
| --- | --- | --- |
| MiniMax CN / Global | 5 小时与每周额度、视频剩余次数、套餐信息、声音槽位、续费价格、周额度上限、账户余额（现金/代金券/信用/欠费）、重置倒计时 | Token Plan Key |
| DeepSeek | 按币种展示余额、赠送/充值余额、忙时/闲时状态 | API Key |
| Qwen / 百炼 | 千问AI平台账户余额（可用余额/现金/信控额度/可用信控/额度上限/已用额度/未结清/未支付/账户状态）；个人 Token Plan 额度、重置时间、套餐、到期、剩余天数、开始时间、自动续费 | 千问AI平台设备码登录（余额与 Token Plan 共用） |
| GLM | Coding Plan 5 小时与每周额度池、每月 MCP 工具额度、套餐档位、重置时间 | API Key |

Qwen 通过一次千问AI平台设备码登录同时查询账户余额和个人 Token Plan 额度；模型级额度与消费明细仍在对应控制台查看。

## 功能

- 状态栏显示各服务商的剩余额度与余额，MiniMax 并排标注 5 小时与每周窗口，5 小时窗口在百分比后显示紧凑重置倒计时（`$(clock) 4m`）；每周窗口按固定周期重置，不在状态栏显示倒计时。DeepSeek 在高峰时段于段尾显示 `$(flame)` 图标，闲时不加图标；文字颜色跟随剩余余额而不是时段。GLM 并排显示 5 小时与每周额度池（`5h 62%` · `周 74%`），只有 5 小时（滚动）窗口在百分比后显示重置倒计时；每月 MCP 工具额度不会出现在状态栏片段中。GLM 在高峰时段（周一至周五 14:00–18:00，北京时间；非高峰按基础积分的 50% 抵扣，周末全天按非高峰计）同样只在段尾显示 `$(flame)` 图标，闲时不加图标，文字颜色始终只表示额度余量。悬停详情里每个窗口旁是同样的紧凑倒计时；仪表盘显示绝对重置时刻加上文字时长（`下次重置 2026-12-10 04:45 · 剩余 2小时15分钟`）；Activity Bar 树的那一行本身只显示剩余与已用百分比，悬停该行才显示绝对重置时刻。
- 状态栏只显示已配置的服务商，避免未配置项占据空间。
- 状态栏默认每 30 秒自动刷新（可在设置中调整到 15–3600 秒）；可在仪表盘“立即刷新”或命令面板手动刷新。
- 单击状态栏打开仪表盘时会立即重新获取数据，并同步刷新状态栏、悬浮详情和仪表盘。
- 所有状态栏片段统一使用绿色、橙色、红色三种字体颜色：健康为绿色，低于预警阈值为橙色，达到或低于严重阈值为红色。只改变文字颜色，不改变底色；每个服务商是独立的状态栏片段，红色文字只覆盖额度或余额告急的那个服务商。
- 状态栏只显示简短标记（例如「认证失败」「登录过期」），完整原因放在悬停详情和 Activity Bar 里，避免一行长句挤占其他插件的位置。
- Qwen 同时显示账户余额与千问AI平台 Token Plan 窗口；两者共用登录令牌，查询失败时独立降级。悬浮详情只保留账户余额和 Token Plan 摘要，现金/信控/额度上限等明细在仪表盘和 Activity Bar 中查看。
- MiniMax 展示套餐、声音槽位、续费价格与账户余额（可用/现金/代金券/信用/欠费）；控制台积分仅支持 Cookie 会话，API key 无法读取，插件改为提示前往控制台查看；无限额度窗口在四个界面统一显示为“无限”，不会显示为 0% 或“—”；每周额度显示服务器返回的剩余比例（0–100%），平台加成倍数单独标注为「周额度上限」，不再把百分比放大成超过 100%。
- 历史用量区间只作用于 MiniMax Token 用量，并与实时额度窗口分开显示；在账户的 MiniMax 账单记录出现用量记录之前，整个「历史用量」区块（含范围按钮）保持隐藏；出现记录后，即使所选范围为空也会保留范围按钮，仍可切换到更宽的范围。
- 悬停某个服务商片段时，提示展示该服务商的完整摘要，并标注账户实时数据来源；不会重复展示 API Key / AccessKey 等凭据类型。
- 左侧 Activity Bar 提供额度概览：展开查看各服务商明细，点击服务商打开完整仪表盘；标题栏可刷新、打开仪表盘或进入插件设置。
- 可选仪表盘：最低实时额度、额度重置、当前账户明细、MiniMax 套餐与可用历史用量，并提供刷新、配置与设置入口（设置按钮直接打开本插件的设置页）；动作行下方有图例说明绿 / 橙 / 红额度颜色与「峰时 / 闲时」徽章；顶栏显示“更新于”时间，点击“立即刷新”会立即进入加载态并强制重新获取数据，即使额度数值未变化也能确认刷新已发生；窗口重载后仪表盘会自动重新挂载并重新拉取数据，不会停留在旧面板的数值。
- MiniMax 国内版与国际版账号独立配置。
- DeepSeek 官方余额查询；详细用量与账单请前往 DeepSeek 官网。
- 取数失败时保留上一次的数据并标注“数据已过期”，而不是显示为未配置。
- “检查额度连接”命令会先刷新，再在输出面板列出每个服务商的凭据状态、上次刷新时间和各 capability 状态。
- 凭据只保存在 VS Code Secret Storage。
- 简体中文、繁体中文与英文界面；由 `quotaDeck.language` 选择，`auto` 跟随 VS Code 显示语言。
- 时间默认跟随操作系统时区（`quotaDeck.timeZone` 为 `auto`）；可执行 `QuotaDeck CN: 选择额度时区` / `Pick Quota Time Zone` 从带 UTC 偏移与当地时刻的列表中挑选，也可直接填写任意 IANA 时区。金额默认使用人民币格式。

## 配置

1. 点击左侧 Activity Bar 或状态栏中的 QuotaDeck 图标。新安装可从额度概览直接进入配置流程；已配置后可展开明细或打开仪表盘。
2. 在仪表盘点击“配置服务商”，或在命令面板搜索 `QuotaDeck CN: 配置额度服务商` / `Configure Quota Providers`。
3. 选择 MiniMax CN、MiniMax Global、DeepSeek、Qwen 或 GLM，输入对应凭据。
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

- **API 密钥**：登录 `https://bigmodel.cn`，进入 `API 密钥` 创建并复制，格式为 `<id>.<secret>`。

Coding Plan 额度需要该账号已开通 GLM Coding Plan；未开通时插件显示“不支持”，而不是 0。
插件不展示余额行：按量付费余额只能在智谱开放平台控制台查看，插件也不会请求浏览器会话。
已有凭据会以掩码形式预填；直接按 `Enter` 保留，按 `Ctrl+A` 后可重新输入并替换。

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

警告阈值可在 VS Code 设置中搜索 `QuotaDeck warning threshold`，或直接设置
`quotaDeck.statusBar.warningThresholdPercent`。默认值为 `10`，支持 `4` 到 `99`；
剩余额度严格低于该值时显示橙色警告，低于或等于 `3%` 时显示红色严重警告，其余保持绿色。
颜色只改变文字颜色，不改变底色，并且只作用于对应服务商自己的状态栏片段，不会把旁边的服务商一起染色。
该阈值作用于插件展示的每一个百分比：MiniMax 的 5 小时与每周窗口，以及 Qwen Token Plan 的
月度/每周窗口。高峰时段不再给片段换色，而是由 DeepSeek 与 GLM 片段末尾的 `$(flame)` 图标表示，闲时不加图标。
DeepSeek 余额是金额而非百分比，使用自己的金额阈值：`quotaDeck.statusBar.deepseekWarningAmount`
（默认 `10`）在剩余余额低于或等于该金额时将片段文字显示为橙色，`quotaDeck.statusBar.deepseekCriticalAmount`
（默认 `3`）将文字显示为红色；金额按状态栏展示的主币种余额计算（人民币余额即元），严重阈值高于橙色阈值时会被收敛到橙色阈值。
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

账户响应进入展示层前会被规范化和 HTML 转义；提交后的 fixture 还会经过凭据形状与财务金额匿名化检查。

## 命令

| Command | 说明 |
| --- | --- |
| `QuotaDeck CN: 打开额度仪表盘` | 打开仪表盘 |
| `QuotaDeck CN: 刷新额度` | 立即刷新 |
| `QuotaDeck CN: 切换额度服务商` | 切换主服务商 |
| `QuotaDeck CN: 配置 MiniMax 额度（Token Plan 密钥）` | 配置 MiniMax 国内版或国际版 |
| `QuotaDeck CN: 配置 DeepSeek 余额（API 密钥）` | 配置 DeepSeek |
| `QuotaDeck CN: 配置 GLM 额度（API 密钥）` | 配置 GLM |
| `QuotaDeck CN: 登录千问AI平台（千问/百炼）` | 设备码登录，查询账户余额与个人 Token Plan 额度 |
| `QuotaDeck CN: 配置额度服务商` | 从仪表盘之外统一打开配置流程 |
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
- DeepSeek 节假日日历目前覆盖至 `2027-12-31`，超出覆盖范围时显示“时段未知”。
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

- [CONTRIBUTING.md](CONTRIBUTING.md) — 如何构建、测试与提交 Pull Request
- [SECURITY.md](SECURITY.md) — 如何私密上报安全问题
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — issue 与 PR 中的行为准则
- [CHANGELOG.md](CHANGELOG.md) — 逐版本的完整改动记录

## License

MIT
