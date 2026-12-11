# MCP Traditional Chinese input (2026-12-11)

## Problem

The MCP server's `language` input offers `en-US` and `zh-CN`, while the
extension has carried a Traditional Chinese interface since 0.4.22. The
Traditional Chinese bundle exists (`src/localization/zh-tw.ts`,
`package.nls.zh-tw.json`) and the MCP bundle already ships it — the report
simply cannot be asked to use it.

Two lists are the reason. `mcp/src/server.ts` (the tool schema) and
`mcp/src/index.ts` (the CLI validation) each carry their own copy of

```ts
const LANGUAGES = ['en-US', 'zh-CN'] as const;
```

The extension added `zh-TW` to its own setting enum and neither copy followed.
The type layer was never the obstacle: `collectQuota()` takes
`language?: ResolvedLanguage`, and `ResolvedLanguage` has been
`'zh-CN' | 'zh-TW' | 'en-US'` since 0.4.22. Only the runtime enum blocks it.

## Decision

### The identifier is `zh-TW`, not `zh-HK`

There is exactly one Traditional Chinese bundle, and it is named `zh-TW`.

- `zh-HK`, `zh-MO` and `zh-Hant` appear in exactly one place,
  `TRADITIONAL_CHINESE` in `src/localization/index.ts`. That list holds the
  **display locales VS Code reports**, and it is read only by
  `resolveLanguage(preference, displayLanguage)` when the preference is
  `auto`. All four entries resolve to the same `zh-TW` bundle, so a Hong
  Kong user of the extension already reads `zh-TW`.
- The extension's own setting enum is `auto | zh-CN | zh-TW | en-US`
  (`package.json`). `zh-HK` is not user-selectable there either, so offering
  it in the MCP would make the MCP the only place in the project that does.
- The MCP's input names a **bundle**, not a locale. The server has no `auto`
  and no display language to resolve, so there is nothing for a locale alias
  to resolve *to* — `zh-HK` would be a second spelling of `zh-TW`.

### Approaches

| | Approach | Trade-off |
| --- | --- | --- |
| A | `en-US \| zh-CN \| zh-TW` — the bundle identifiers, matching the extension's setting enum without `auto` | An input names exactly one bundle; a typo is an error instead of a silent fallback |
| B | A plus `zh-HK` as an alias | A second identifier for the same bundle that implies Hong Kong wording, which does not exist |
| C | A free-form string routed through `resolveLanguage('auto', input)` | Accepts `zh-HK`/`zh-MO`/`zh-Hant`, but turns a typo into a silent fallback and gives the MCP a resolution behaviour the extension does not have for an explicit input |

**A** is chosen.

### The change

- A new `mcp/src/languages.ts` holds the one list:

  ```ts
  export const LANGUAGES = ['en-US', 'zh-CN', 'zh-TW'] as const;
  export type McpLanguage = (typeof LANGUAGES)[number];
  ```

  The duplication is the root cause, so it is removed rather than extended
  twice. `McpLanguage` and `ResolvedLanguage` are the same union, so the
  value still flows into `translatorFor()` unchanged.
- `mcp/src/server.ts` builds its zod enum from `LANGUAGES`; `mcp/src/index.ts`
  validates the CLI's `--language` against the same list.
- `mcp/README.md` documents the third value and shows a `--language zh-TW`
  example.
- `mcp/src/quota.test.ts` gains a Traditional Chinese case and a case that
  rejects an unknown language.

## Constraints

- **The change stays inside `mcp/`.** `mcp/` is excluded from the VSIX by
  `.vscodeignore`, so the extension's version does not have to move. The MCP
  package has its own version line, but it was never published (the registry
  has no `quota-deck-mcp`) and no `mcp-v*` tag exists, so
  `publish-npm.yml`'s "bundled sources changed" guard has nothing to compare
  against and `mcp-v0.1.0` can still publish this content.
- **`src/` is not touched.** The `v0.4.24` tag is behind `HEAD`, and the
  release gate fails when a file that ships in the VSIX changed behind the
  tag — editing `src/localization/` would force an extension release to carry
  a three-value enum. The Traditional Chinese bundle is reused as it is.
- The report's default stays `en-US`; the MCP server has no display language
  to derive a better default from.

## Verification

- `npm --prefix mcp test` — the new Traditional Chinese case renders the
  `zh-TW` bundle; an unknown language is rejected.
- `npm --prefix mcp run typecheck` and `npm --prefix mcp run build` — the
  bundle still builds and still carries no `vscode` import.
- `node mcp/dist/index.js --once --provider deepseek --language zh-TW` — the
  CLI accepts the new value.
