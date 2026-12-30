# Architecture

QuotaDeck CN is a read-only VS Code extension plus a standalone MCP package. Both consume the
same provider-agnostic sources; neither proxies model requests nor provides chat completion.

This file is the high-level overview. `CLAUDE.md` carries the contributor-level rules and
conventions (the implementation detail), and [docs/contracts/](docs/contracts/) holds the verified
vendor response contracts.

## Components

### Extension bundle (`dist/extension.js`, Node 22, CJS, entry `src/extension.ts`)

- **`src/core/`** — provider-agnostic: types, the coordinator (one range refresh at a time with
  stale fallback and a generation counter), the scheduler, the HTTP client (timeout, retries,
  1 MiB response cap), the parsed-snapshot cache in `globalState`, Secret Storage helpers, the
  settings reader and validator, provider order, language list and time-zone resolution.
- **`src/providers/`** — one folder per vendor family. Each owns its endpoints
  (`endpoints.json` / `endpoints.ts`), credential shapes (`credentialShape.ts`), request signing
  and payload parsers (`shape.ts` for raw payloads; `provider.ts` assembles capabilities).
  `registry.ts` builds the eleven provider instances.
- **`src/presentation/`** — surfaces that render the normalised snapshot: per-provider status
  bar items (`statusBar.ts`), the hover tooltip, the Activity Bar overview tree (`overview/`),
  the dashboard webview host (`dashboard/panel.ts`) and its message protocol, onboarding and
  commands, credential and time-zone pickers, the quick-pick fallback and the connection-check
  report.
- **`src/localization/`** — the key registry, eleven language bundles and the resolver.

### Webview bundle (`dist/webview.js`, browser IIFE, entry `src/presentation/dashboard/webview/main.ts`)

Runs inside the dashboard webview. It receives model messages from the host, validates them
against the exact-key protocol schema and renders the DOM. It owns no translated strings; the
host injects a localisation payload.

### MCP package (`mcp/`, separate npm package `quota-deck-mcp`)

Bundles `src/core`, `src/providers`, `src/localization` and the vscode-free presentation modules
(`dashboard/viewModel`, `display`, `labels`, `quotaTone`, `quotaWindow`) into one Node bundle and
exposes a single tool, `get_quota`, over stdio. It reads credentials from environment variables
only and never imports `vscode`.

## Data flow

```
scheduler / manual refresh
  -> coordinator.refreshAll(range)
     -> provider.fetchSnapshot(signal, range, timeZone)   (per provider, bounded)
     -> a failed capability falls back to the cached value as `stale`
  -> normalised snapshot map (Coordinator.getLast())
     -> view models (status bar, tooltip, overview/model.ts, dashboard/viewModel.ts)
     -> painted surfaces: status bar items, tooltip, tree, dashboard webview, connection report
```

Every surface renders the same snapshot; provider filtering follows
`quotaDeck.statusBar.providerOrder`. Snapshots are persisted **parsed** in `globalState`
(`quotaDeck.snapshot.<providerId>.<range>`) and expire by age; a cached snapshot is painted at
startup before the first live refresh.

## Key properties

- **Read-only and least privilege** — endpoints are fixed in `src/providers/endpoints.json`; no
  user-supplied URL is ever fetched; the extension never proxies requests or offers chat
  completion.
- **Credentials** — stored only in VS Code Secret Storage (MCP: environment variables) and never
  written to settings, global state, logs or webview HTML.
- **States, not zeros** — a failed fetch is `failed` / `stale` / `unconfigured` / `unsupported`;
  never `0`.
- **Independent degradation** — sibling capabilities (account balance, subscription, Token Plan)
  degrade independently and cannot hide behind a live primary window.
- **Webview hardening** — nonce-based Content-Security-Policy (`default-src 'none'`), restricted
  `localResourceRoots`, and an exact-key message schema validated by both sides.
- **Localisation** — all runtime UI strings come from the eleven bundles; no hardcoded UI text.

## Build and packaging

- `npm run build` (esbuild) emits `dist/extension.js` and `dist/webview.js`.
- `npm run package` builds, runs the locale, i18n, fixture and package guards and the release
  gate, then packages `quota-deck-<version>.vsix` with `vsce`.
- `npm run lint` (oxlint) and `npm run typecheck` (tsc, strict) gate the sources.
- `mcp/` has its own lockfile, esbuild config and tests (`npm --prefix mcp …`).

See [CLAUDE.md](CLAUDE.md) for contributor-level conventions and
[docs/contracts/](docs/contracts/) for the verified vendor response contracts.
