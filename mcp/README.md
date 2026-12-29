# QuotaDeck MCP

Read-only MCP server for MiniMax CN/Global, DeepSeek, Qwen, GLM (BigModel / Z.ai), Kimi Coding
Plan and Moonshot account balances, quota windows, reset times and MiniMax usage. It reuses the parsing code of the
[QuotaDeck CN](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
VS Code extension and never proxies model requests.

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck)
[![GitHub](https://img.shields.io/github/stars/AlexMultiAgent/VSC-plugin-quota-deck?logo=github)](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck)

## Install

```bash
npm install -g quota-deck-mcp
```

or run it without installing:

```bash
npx -y quota-deck-mcp
```

Both forms need **Node ≥ 22.14** on the PATH — `npx` runs the system Node.

To build it from a clone instead:

```bash
npm --prefix mcp install
npm --prefix mcp run build
node mcp/dist/index.js
```

The server speaks MCP over stdio. Without credentials every provider is reported as
`not-configured`; a missing value is never shown as `0`.

The package has its own version line — it is released and installed
independently of the VS Code extension. It bundles the extension's provider and
core sources, so it also records which extension release it was built from;
`quota-deck-mcp --help` prints it.

## Configure an MCP client

Claude Code (`~/.claude.json`, a project `.mcp.json`, or `claude mcp add`):

```json
{
  "mcpServers": {
    "quota-deck": {
      "command": "npx",
      "args": ["-y", "quota-deck-mcp"],
      "env": {
        "MINIMAX_CN_TOKEN_PLAN": "...",
        "MINIMAX_GLOBAL_TOKEN_PLAN": "...",
        "DEEPSEEK_API_KEY": "...",
        "QWEN_MANAGEMENT_TOKEN": "{\"accessToken\":\"...\",\"expiresAt\":\"...\"}",
        "GLM_API_KEY": "...",
        "ZAI_API_KEY": "...",
        "KIMI_CN_API_KEY": "...",
        "KIMI_GLOBAL_API_KEY": "...",
        "MOONSHOT_CN_API_KEY": "...",
        "MOONSHOT_GLOBAL_API_KEY": "..."
      }
    }
  }
}
```

Cursor (`~/.cursor/mcp.json` globally, or `<project>/.cursor/mcp.json` per project —
Settings → MCP → Add server writes the same file):

```json
{
  "mcpServers": {
    "quota-deck": {
      "command": "npx",
      "args": ["-y", "quota-deck-mcp"],
      "env": {
        "MINIMAX_CN_TOKEN_PLAN": "...",
        "DEEPSEEK_API_KEY": "...",
        "GLM_API_KEY": "...",
        "ZAI_API_KEY": "...",
        "KIMI_CN_API_KEY": "...",
        "KIMI_GLOBAL_API_KEY": "...",
        "MOONSHOT_CN_API_KEY": "...",
        "MOONSHOT_GLOBAL_API_KEY": "..."
      }
    }
  }
}
```

On Windows both clients spawn the command directly and `npx` is a `.cmd` shim there, so launch it
through `cmd`: `"command": "cmd", "args": ["/c", "npx", "-y", "quota-deck-mcp"]`.

Only set the variables for the accounts you actually use.

## Credentials

| Provider | Variable | Notes |
| --- | --- | --- |
| MiniMax CN | `MINIMAX_CN_TOKEN_PLAN` | Token Plan key (`sk-cp-…`). |
| MiniMax Global | `MINIMAX_GLOBAL_TOKEN_PLAN` | Token Plan key for the international host. |
| DeepSeek | `DEEPSEEK_API_KEY` | Public balance endpoint only. |
| Qwen | `QWEN_MANAGEMENT_TOKEN` | JSON `{"accessToken":"…","expiresAt":"…"}` from the official Qianwen AI device flow. Optional; without it Qwen is reported as `not-configured`. |
| QwenCloud (international) | — (no environment variable) | Read through the local `bailian-cli` (`bl`) and its own console login: `npm install -g bailian-cli`, then `bl auth login --console --console-site international`. Without the CLI on the server process's `PATH`, QwenCloud is reported as `not-configured`. |
| GLM (BigModel) | `GLM_API_KEY` | API key (`<id>.<secret>`) created at bigmodel.cn → API keys. The account needs the GLM Coding Plan enabled to read the Coding Plan quota. |
| GLM (Z.ai) | `ZAI_API_KEY` | API key created at z.ai. Uses the same quota contract as BigModel on `api.z.ai`; the account needs the GLM Coding Plan enabled on Z.ai. |
| Kimi (CN) | `KIMI_CN_API_KEY` | Coding-plan API key (`sk-kimi-…`) created at the Kimi Code Console (`www.kimi.com/code/console`). Five-hour, weekly and monthly windows plus the booster balance. |
| Kimi (Global) | `KIMI_GLOBAL_API_KEY` | Coding-plan API key for `api.kimi.ai`. Keys are not shared with the CN platform. |
| Moonshot (CN) | `MOONSHOT_CN_API_KEY` | Open-platform API key (`sk-ms-…`) from platform.moonshot.cn; the balance is labeled CNY. |
| Moonshot (Global) | `MOONSHOT_GLOBAL_API_KEY` | Open-platform API key from platform.moonshot.ai; the balance is labeled USD. Keys are not shared with the CN platform. |

Credentials are read from the process environment only. The server never touches VS Code Secret
Storage, never logs a value it reads, and never accepts a credential as a tool argument. QwenCloud
has no environment variable and is never listed in `missingCredentials`; it resolves `bailian-cli`
from the server process's `PATH`.
`QUOTA_DECK_TIME_ZONE` (optional) overrides the system IANA time zone used for reset labels.

## Tool

### `get_quota`

| Input | Type | Default | Meaning |
| --- | --- | --- | --- |
| `provider` | `minimax-cn` \| `minimax-global` \| `deepseek` \| `qwen` \| `qwen-global` \| `glm` \| `glm-global` \| `kimi` \| `kimi-global` \| `moonshot` \| `moonshot-global` | all | Limit the report to one provider. |
| `range` | `today` \| `yesterday` \| `last7` \| `last30` \| `thisMonth` \| `lastMonth` | `last7` | MiniMax usage range; other providers ignore it. Not shown when there is no usage history. |
| `language` | `en-US` \| `zh-CN` \| `zh-TW` \| `ja-JP` \| `ko-KR` \| `es-ES` \| `fr-FR` \| `pt-BR` \| `nl-NL` \| `tr-TR` \| `az-AZ` | `en-US` | Label language. A bundle identifier, not a locale: `zh-HK`, `zh-MO`, `zh-Hant`, `pt-PT`, `fr-CA` and similar display locales are not accepted. |

The tool returns a Markdown summary and the same data as JSON. Each provider reports its state
(`ok`, `partial`, `stale`, `failed`, `not-configured`, `unsupported`), account value, quota meters,
details and the missing environment variable when unconfigured.

## CLI mode

Useful for a quick check without an MCP client:

```bash
node mcp/dist/index.js --once
node mcp/dist/index.js --once --provider deepseek --language zh-CN
node mcp/dist/index.js --once --provider deepseek --language zh-TW
node mcp/dist/index.js --once --provider deepseek --language ja-JP
node mcp/dist/index.js --once --range thisMonth --time-zone Asia/Shanghai
```

## Related

- [QuotaDeck CN on the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck) — the extension this package shares its provider and parsing code with.
- [GitHub repository](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck) and [Releases](https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases) — source, VSIX downloads and release notes.

## Publishing to npm

```bash
cd mcp
npm version <x.y.z> --no-git-tag-version
npm publish --registry=https://registry.npmjs.org
```

The `prepublishOnly` script builds `dist/` before publishing, and the published tarball carries
only `dist/index.js`, this README and the LICENSE.

The first version is published by hand, because npm only allows a trusted publisher to be
configured for a package that already exists on the registry; later versions are published by the
`mcp-v*` tag instead. Name the registry explicitly — a mirrored default registry publishes to the
mirror, not to npmjs.org. The account has 2FA enabled: satisfy it with the browser ceremony npm
prints (`https://www.npmjs.com/auth/cli/…`), never with a recovery code, which npm reads as an
account-takeover signal.

## Development

```bash
npm --prefix mcp install
npm --prefix mcp run typecheck
npm --prefix mcp test
npm --prefix mcp run build
node mcp/dist/index.js --once
```

The package is built from `src/index.ts` with esbuild; the shared QuotaDeck provider and core
sources are bundled into `dist/index.js`, while `@modelcontextprotocol/sdk` and `zod` stay runtime
dependencies. The package is not part of the VS Code extension's VSIX.

## License

Apache-2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE).
