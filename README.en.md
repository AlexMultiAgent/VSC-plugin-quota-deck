# QuotaDeck CN

> The Chinese version of this document is [README.md](README.md).

[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) · [Issue Tracker](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/issues) · [⭐ Star](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) · [MIT](LICENSE) · No telemetry

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
[<img src="media/open-vsx.png" height="20" alt="Open VSX">](https://open-vsx.org/extension/alexmultiagent/quota-deck)
[![GitHub Releases](https://img.shields.io/github/v/release/AlexMultiAgent/VSC-plugin-quota-deck?logo=github)](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AlexMultiAgent/VSC-plugin-quota-deck/badge)](https://api.scorecard.dev/projects/github.com/AlexMultiAgent/VSC-plugin-quota-deck)

![QuotaDeck CN — MiniMax, DeepSeek and Qwen balances and quota windows](media/banner.png)

**See MiniMax, DeepSeek and Qwen balances and Token Plan quota windows in the VS Code status bar.**

No more switching between three vendor consoles. QuotaDeck CN puts a live summary of your configured accounts inside the editor; hover a provider segment for that provider's details, and open the optional dashboard when you need the breakdown.

## Preview

The screenshots below use demo data.

| Status bar and hover details | English |
|---|---|
| ![Status bar and hover details, zh-CN](media/screenshots/status-tooltip.zh-CN.png) | ![English status bar and hover details](media/screenshots/status-tooltip.en-US.png) |

| Dashboard | English |
|---|---|
| ![Dashboard, zh-CN](media/screenshots/dashboard.zh-CN.png) | ![English dashboard](media/screenshots/dashboard.en-US.png) |

| Activity Bar quota overview | English |
|---|---|
| ![Activity Bar quota overview, zh-CN](media/screenshots/activity-bar.zh-CN.png) | ![English Activity Bar quota overview](media/screenshots/activity-bar.en-US.png) |

## One plugin, many providers

QuotaDeck CN monitors **MiniMax (domestic/international), DeepSeek and Qwen (Qianwen/Model Studio)** at the same time, and puts balances, Token Plan quota windows and reset countdowns into one VS Code status bar. If you are looking for VS Code monitoring of MiniMax quota, MiniMax balance, DeepSeek balance or Qianwen/Model Studio Token Plan, this is the problem the plugin solves.

| Capability | Description |
|---|---|
| Providers | MiniMax CN/Global + DeepSeek + Qwen (Qianwen/Model Studio) |
| Credential storage | VS Code Secret Storage, never written to `settings.json` |
| Status bar | One separate segment per provider, so alert colours do not affect each other |
| Hover details | A complete summary per provider |
| Activity Bar | Quota overview tree |
| Dashboard | Cross-provider totals and breakdown |
| Chinese / English | Yes |

Install it if you only monitor MiniMax — it works on its own. If you also use DeepSeek or Qianwen, or you would rather not put API keys in `settings.json`, QuotaDeck CN covers several providers at once and keeps every credential in Secret Storage.

## Installation

Search for **QuotaDeck CN** in the VS Code Marketplace, or run:

```bash
code --install-extension alexmultiagent.quota-deck
```

You can also download the VSIX from [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
and then run `code --install-extension quota-deck-<version>.vsix`.

## Getting started

1. Click the QuotaDeck entry in the Activity Bar on the left, or the quota summary in the status bar.
2. Choose MiniMax CN, MiniMax Global, DeepSeek or Qwen, then sign in or enter the matching credential as prompted.
3. Back in the editor, the balance, quota windows and reset countdowns of every configured provider appear automatically.

Credentials are stored only in VS Code Secret Storage — they are never written to `settings.json` and never echoed back to the settings page or the logs.

## Common questions

- **How do I see MiniMax quota in the VS Code status bar?** After configuring a MiniMax Token Plan key, the status bar shows the remaining 5-hour and weekly quota, and hovering shows the reset countdown.
- **How do I see my DeepSeek balance in real time?** Enter a DeepSeek API key; the status bar shows the balance per currency and marks whether the current period is peak or off-peak.
- **How do I monitor Qianwen / Model Studio Token Plan quota?** Run `QuotaDeck CN: 登录千问AI平台` / `Sign in to Qianwen AI` — one device-code sign-in queries both the account balance and the Token Plan.
- **Which VS Code plugin can monitor MiniMax, DeepSeek and Qwen at the same time?** QuotaDeck CN shows all three side by side in one status bar, so there is no switching between three consoles.
- **Are API keys written to `settings.json`?** No. Credentials are stored only in VS Code Secret Storage.

## Supported providers

| Provider | Shown | Required credential |
|---|---|---|
| MiniMax CN / Global | 5-hour and weekly quota, remaining video generations, plan details, voice slots, renewal price, weekly allowance cap, account balance (cash / voucher / credit / owed), reset countdown | Token Plan Key |
| DeepSeek | Balance per currency, granted balance, topped-up balance, peak / off-peak status | API Key |
| Qwen / Model Studio | Qianwen AI platform account balance (available balance / cash / credit limit / available credit / quota limit / quota used / uncleared / unpaid / account status); personal Token Plan quota, reset time, plan, expiry, remaining days, start time, auto-renewal | Qianwen AI platform device-code sign-in (shared by the balance and the Token Plan) |

Qwen queries the account balance and the personal Token Plan quota with a single Qianwen AI platform device-code sign-in; model-level quota and consumption detail stay in the corresponding console.

## Features

- The status bar shows each provider's remaining quota and balance. MiniMax shows the 5-hour and weekly windows side by side, and the 5-hour window carries its reset countdown after the percentage (`$(clock)`); the weekly window resets on a fixed cycle, so it has no countdown in the status bar. DeepSeek also marks whether the current period is peak or off-peak. The hover details, the Activity Bar and the dashboard show the full reset countdowns.
- The status bar only lists providers that are configured, so unconfigured entries take up no space.
- The status bar refreshes automatically every 30 seconds by default (adjustable from 15 to 3600 seconds in the settings); you can also refresh manually from the dashboard's "Refresh now" button or from the Command Palette.
- Clicking the status bar item to open the dashboard fetches data immediately and refreshes the status bar, the hover details and the dashboard together.
- Quota uses three tiers by remaining share: green, orange and red. Each provider is an independent status bar segment, so the red warning background covers only the provider whose quota is critical — it never turns the whole status bar red.
- The status bar shows only short markers (for example "Auth failed", "Sign-in expired"); the full reason stays in the hover details and the Activity Bar, so one long line cannot crowd out the space other extensions need.
- Qwen shows the account balance and the Qianwen AI platform Token Plan windows at the same time; both share one sign-in token and degrade independently when a query fails. The hover details keep only the account balance and a Token Plan summary — the cash, credit and quota limit details are in the dashboard and the Activity Bar.
- MiniMax shows the plan, voice slots, renewal price and account balance (available / cash / voucher / credit / owed); console credits require a cookie session and cannot be read with an API key, so the plugin points you to the console instead; unlimited quota windows read as "Unlimited" in all four surfaces, never as 0% or "—"; the weekly quota shows the remaining share returned by the server (0–100%), and the platform's allowance multiplier is reported separately as the "weekly allowance cap" instead of inflating the percentage above 100%.
- The historical usage range applies only to MiniMax token usage and is displayed separately from the live quota windows; the range filter is hidden when there is no actual consumption record.
- Hovering a provider segment shows that provider's complete summary and labels it as live account data; credential types such as API Key / AccessKey are not repeated.
- The Activity Bar on the left provides a quota overview: expand it for the per-provider details, click a provider to open the full dashboard; the title bar can refresh, open the dashboard or open the extension settings.
- Optional dashboard: lowest live quota, quota resets, current account details, MiniMax plan and available historical usage, with refresh and configuration entry points; the top bar shows the "Updated" time, and clicking "Refresh now" enters the loading state immediately and forces a refetch, so even when the quota numbers do not change you can confirm that a refresh happened; after a window reload the dashboard remounts itself and refetches the data instead of keeping the values from the old panel.
- MiniMax domestic and international accounts are configured independently.
- Official DeepSeek balance queries; for detailed usage and billing, go to the DeepSeek website.
- When a fetch fails, the last value is kept and marked "Stale" instead of showing as not configured.
- The "Check Connection" command refreshes first, then lists each provider's credential state, last refresh time and per-capability status in the Output panel.
- Credentials are stored only in VS Code Secret Storage.
- Simplified Chinese and English interface.
- Time follows the operating system time zone by default (`quotaDeck.timeZone` is `auto`); you can run `QuotaDeck CN: 选择时区` / `Pick Time Zone` to pick from a list with UTC offsets and local times, or type any IANA time zone directly. Amounts use the Chinese yuan format by default.

## Configure

1. Click the QuotaDeck icon in the Activity Bar on the left or in the status bar. On a fresh install you can go straight into the configuration flow from the quota overview; once a provider is configured you can expand the details or open the dashboard.
2. In the dashboard click "Configure providers", or search for `QuotaDeck CN: 配置服务商` / `Configure Providers` in the Command Palette.
3. Choose MiniMax CN, MiniMax Global, DeepSeek or Qwen and enter the matching credential.
4. Click the status bar icon again to see the quota.

How to get a MiniMax credential:

- **Token Plan key**: sign in to the MiniMax open platform (domestic `https://platform.minimaxi.com`, international `https://platform.minimax.io`),
  subscribe to a Token Plan (`https://platform.minimaxi.com/subscribe/token-plan`), then create a key on the platform's API key management page and copy it.
- The domestic and international versions are two separate accounts and their keys are not interchangeable; the plugin stores them separately and never mixes them up.

The plugin only uses Token Plan keys. It never reads browser cookies and never calls the console's credits endpoint — credits can only be read from a web session.
An existing credential is prefilled in masked form; press `Enter` to keep it, or press `Ctrl+A` and type a new value to replace it.

How to get a DeepSeek credential:

- **API key**: sign in to `https://platform.deepseek.com`, open `API Keys`, create a key and copy it.

The API key alone is enough to query the balance. The plugin never requests a DeepSeek platform session token or cookie;
detailed usage, costs and account summaries are on the DeepSeek website. An existing credential is prefilled in masked form;
press `Enter` to keep it, or press `Ctrl+A` and type a new value to replace it.

How DeepSeek's peak and off-peak hours are decided:

- Peak hours are UTC Monday to Friday `01:00–04:00` and `06:00–10:00`, which is Monday to Friday
  `09:00–12:00` and `14:00–18:00` in Beijing time.
- Every other hour, the weekends and Chinese public holidays are entirely off-peak.
- The status bar, the hover details and the dashboard share the period computed by one refresh.

How to get the Qwen / Model Studio balance and Token Plan:

- Run `QuotaDeck CN: 登录千问AI平台` and complete the device-code sign-in in the browser. The same token queries both the account
  balance and the personal Token Plan quota; the token is stored only in VS Code Secret Storage, and once it expires you sign in again.
- An Alibaba Cloud AccessKey is no longer needed. Old AccessKeys are deleted after a successful sign-in, and you can also clear
  them manually with `QuotaDeck CN: Clear Credential`.
- The extension shows the available balance, available cash, credit limit and quota limit, plus the Token Plan monthly/weekly
  remaining share, reset time, plan tier and expiry.
- Sign-in uses the Qianwen AI platform's official management API. It never reads browser cookies and needs no Alibaba Cloud
  AccessKey workspace authorization.
- Model-level quota and consumption detail still have to be viewed in the Qianwen AI platform / Model Studio console; consumption
  billing needs separate BSS billing APIs, extra permissions and pagination, so the extension never substitutes the account
  balance or a local estimate for them.
- The official Usage API (`/usage/summary`, `/usage/trend`) and the `bl quota show` CLI are still registered as candidate data
  sources, but their authentication, response fields and pagination contracts have not been verified yet; see
  [Qwen / Model Studio contract inventory](docs/contracts/qwen.md).

The warning threshold can be found by searching for `QuotaDeck warning threshold` in the VS Code settings, or set directly as
`quotaDeck.statusBar.warningThresholdPercent`. The default is `20`, and `11` to `99` are supported; an orange warning appears
when the remaining quota is strictly below that value, a red critical warning at or below `5%`, and everything else stays green.
The colour applies only to that provider's own status bar segment — neighbouring providers are not tinted along with it.
The threshold applies to every percentage the extension shows: MiniMax's 5-hour and weekly windows, and the Qwen Token Plan
monthly/weekly windows; the DeepSeek balance and the Qwen account balance are amounts rather than percentages, so they are
not affected. A segment whose quota query failed and that has no percentage to show is marked in orange with an error icon
instead of reading as green.

Quota windows, reset countdowns and usage ranges are computed in the time zone given by `quotaDeck.timeZone`, which defaults to
`auto`, meaning it follows the operating system time zone; an unrecognized value falls back to the system time zone as well.
Changes to the setting take effect immediately, with no window reload required.

Credentials are entered through a password input, are never echoed back, and are never written to settings, global state or the
logs. Reconfiguring overwrites the saved value; to remove a credential completely, run `QuotaDeck CN: Clear Credential`
and pick the entry you want to clear from the list.

## Privacy

The extension collects no telemetry. Apart from the fixed hostnames below, the extension makes no network requests:

| Host | Purpose |
|---|---|
| `www.minimaxi.com` | MiniMax domestic accounts |
| `www.minimax.io` | MiniMax international accounts |
| `api.deepseek.com` | DeepSeek balance |
| `t.qianwenai.com` | Qianwen AI platform device-code sign-in |
| `cli.qianwenai.com` | Qianwen account balance, sign-in token and console token |
| `cs-data.qianwenai.com` | Qianwen Token Plan quota and subscription |

Account responses are normalised and HTML-escaped before they reach the presentation layer; committed fixtures additionally
pass a credential-shape and financial-amount anonymisation check.

## Commands

| Command | Description |
|---|---|
| `QuotaDeck CN: Open Dashboard` | Open the dashboard |
| `QuotaDeck CN: Refresh` | Refresh now |
| `QuotaDeck CN: Switch Provider` | Switch the primary provider |
| `QuotaDeck CN: Configure MiniMax` | Configure the MiniMax domestic or international version |
| `QuotaDeck CN: Configure DeepSeek` | Configure DeepSeek |
| `QuotaDeck CN: 登录千问AI平台` / `Sign in to Qianwen AI` | Device-code sign-in, queries the account balance and the personal Token Plan quota |
| `QuotaDeck CN: Configure Providers` | Open the configuration flow from anywhere outside the dashboard |
| `QuotaDeck CN: Extension Settings` | Open this extension's native settings page |
| `QuotaDeck CN: 选择时区` / `Pick Time Zone` | Pick from the IANA time zone list, or go back to following the operating system time zone |
| `QuotaDeck CN: Clear Credential` | Clear a saved credential |
| `QuotaDeck CN: 检查连接` / `Check Connection` | Refresh first, then list the credentials, the last refresh time and each capability status in the Output panel |
| `QuotaDeck CN: Show Help` | View the help |

## Known limitations

- Some MiniMax account endpoints are not stable public developer APIs, so a platform change can make them temporarily return "Not supported" or "Failed".
- DeepSeek only provides the account balance; detailed usage and billing have to be fetched from the DeepSeek website.
- Both the Qwen balance and the Token Plan quota come from an undocumented Qianwen AI platform management gateway, so a platform change can make them temporarily return
  "Failed"; when the sign-in expires, both become unavailable at once. Model-level quota and consumption detail have to be viewed in the Qianwen AI platform / Model Studio console.
- The DeepSeek holiday calendar currently covers up to `2027-12-31`; outside that range the period is shown as "Hours unavailable".
- It does not proxy model requests, does not provide chat completion, and never presents a local estimate as an account balance or an official quota.
- It does not request or store web cookies, does not convert currencies and does not combine amounts in different currencies.

## Where to get it

| Channel | Purpose |
| --- | --- |
| [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) | Install the extension (VS Code, Cursor, Windsurf and other VS Code-compatible editors) |
| [Open VSX](https://open-vsx.org/extension/alexmultiagent/quota-deck) | Editors that do not read the Microsoft Marketplace, such as VSCodium, Gitpod and Eclipse Theia |
| [GitHub Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) | Download the VSIX, for offline installation or manual updates |
| [MCP server](https://www.npmjs.com/package/quota-deck-mcp) | Query the same quota data from MCP clients such as Claude Code; `npm install -g quota-deck-mcp`, or [build it from source](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/tree/main/mcp) |

## Support this project

If QuotaDeck has helped you, you are welcome to [give it a Star on GitHub ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) — it means a lot to us.

If QuotaDeck has been useful to you, please consider [starring it on GitHub ⭐](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) — it means a lot to us.

## License

MIT
