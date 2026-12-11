# MCP Traditional Chinese input Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the MCP server's `language` input select the Traditional Chinese bundle, so a client can ask for `zh-TW` and get the same labels the extension renders.

**Architecture:** One new module, `mcp/src/languages.ts`, owns the accepted language list. The tool schema (`mcp/src/server.ts`) and the CLI (`mcp/src/index.ts`) read it instead of keeping private copies — the duplication is why the extension's `zh-TW` never reached the MCP. The accepted value stays the same union as the extension's `ResolvedLanguage`, so `translatorFor()` and `collectQuota()` need no change.

**Tech Stack:** TypeScript 7, Node 22.14, zod 4, vitest 5, esbuild.

**Spec:** docs/superpowers/specs/2026-12-11-mcp-zh-tw-language-design.md

## Global Constraints

- The accepted languages are exactly `en-US`, `zh-CN`, `zh-TW`. No `zh-HK`, no `zh-MO`, no `zh-Hant`, no free-form string, no `auto` — the spec's approach A.
- The default stays `en-US`. The MCP server has no display language to derive a better default from.
- The change stays inside `mcp/`. No file under `src/` may be touched: the `v0.4.24` tag is behind `HEAD`, and the release gate fails when a file that ships in the VSIX changed behind the tag.
- No version moves. `mcp/` is excluded from the VSIX by `.vscodeignore`; the MCP package was never published (no `quota-deck-mcp` on the registry) and no `mcp-v*` tag exists, so `publish-npm.yml`'s bundled-source guard has nothing to compare against.
- The bundle must stay free of `vscode` imports — CI greps `mcp/dist/index.js` for one.
- `McpLanguage` and the extension's `ResolvedLanguage` must stay the same union (`'en-US' | 'zh-CN' | 'zh-TW'`), so the value flows into `translatorFor()` unchanged.
- `mcp/tsconfig.json` has `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` on: an optional field is set with a conditional spread, never with `undefined`.

## Review Focus

- A client calls the tool with `language: "zh-TW"` — the report renders the Traditional Chinese labels, and the JSON report's `language` field says `zh-TW`.
- A client sends a locale that names no bundle (`"zh-HK"`, `"zh-Hant"`, `"zh"`, `"de-DE"`) — it is rejected, and the error names the three accepted values. It must never fall back to English silently: that silent fallback is the trade-off approach A exists to avoid.
- A client omits `language` — the report is in `en-US`, unchanged.
- The CLI is run with `--language zh-TW` — accepted; with `--language zh-HK` — rejected with the accepted values named, and the exit code is 2.
- The CLI's `--help` text lists the accepted languages, so the value is discoverable without reading the source.

---

### Task 1: The language list

**Files:**
- Create: `mcp/src/languages.ts`
- Test: `mcp/src/languages.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `LANGUAGES: readonly ['en-US', 'zh-CN', 'zh-TW']`
  - `McpLanguage = (typeof LANGUAGES)[number]`
  - `languageSchema` — a `zod` enum over `LANGUAGES`
  - `parseLanguage(value: string): McpLanguage | undefined`
  - `unknownLanguageMessage(value: string): string`

- [ ] **Step 1: Write the failing test**

Create `mcp/src/languages.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { LANGUAGES, languageSchema, parseLanguage, unknownLanguageMessage } from './languages';

describe('the MCP language list', () => {
  it('accepts exactly the three bundles the extension ships', () => {
    expect([...LANGUAGES]).toEqual(['en-US', 'zh-CN', 'zh-TW']);
  });

  it('parses a supported language', () => {
    expect(parseLanguage('zh-TW')).toBe('zh-TW');
    expect(parseLanguage('zh-CN')).toBe('zh-CN');
    expect(parseLanguage('en-US')).toBe('en-US');
  });

  it('rejects a locale that names no bundle', () => {
    expect(parseLanguage('zh-HK')).toBeUndefined();
    expect(parseLanguage('zh-Hant')).toBeUndefined();
    expect(parseLanguage('zh')).toBeUndefined();
    expect(parseLanguage('de-DE')).toBeUndefined();
  });

  it('accepts zh-TW in the tool schema and rejects zh-HK', () => {
    expect(languageSchema.safeParse('zh-TW').success).toBe(true);
    expect(languageSchema.safeParse('zh-HK').success).toBe(false);
  });

  it('names the accepted values when a language is unknown', () => {
    const message = unknownLanguageMessage('zh-HK');
    expect(message).toContain('zh-HK');
    expect(message).toContain('en-US');
    expect(message).toContain('zh-CN');
    expect(message).toContain('zh-TW');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm --prefix mcp test`

Expected: FAIL — `Failed to resolve import "./languages"`.

- [ ] **Step 3: Implement `mcp/src/languages.ts`**

```ts
import { z } from 'zod';

/**
 * The bundles the extension ships. The MCP input names a bundle, not a
 * locale: there is one Traditional Chinese bundle (`zh-TW`), and the other
 * Traditional regions VS Code reports resolve to it.
 */
export const LANGUAGES = ['en-US', 'zh-CN', 'zh-TW'] as const;

export type McpLanguage = (typeof LANGUAGES)[number];

export const languageSchema = z.enum(LANGUAGES);

export function parseLanguage(value: string): McpLanguage | undefined {
  return (LANGUAGES as readonly string[]).includes(value) ? (value as McpLanguage) : undefined;
}

export function unknownLanguageMessage(value: string): string {
  return `Unknown language: ${value}. Accepted values: ${LANGUAGES.join(', ')}.`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm --prefix mcp test`

Expected: PASS — the new file's five cases pass and the two existing test files still pass.

- [ ] **Step 5: Commit**

```bash
git add mcp/src/languages.ts mcp/src/languages.test.ts
git commit -m "feat(mcp): add the language list the MCP server accepts"
```

---

### Task 2: The tool and the CLI accept `zh-TW`

**Files:**
- Modify: `mcp/src/server.ts` (the tool's input schema)
- Modify: `mcp/src/index.ts` (the CLI's `--language` handling and its help text)
- Modify: `mcp/src/quota.test.ts` (the rendering case)
- Test: `mcp/src/server.test.ts` (new)
- Modify: `mcp/README.md` (the tool table and a CLI example)

**Interfaces:**
- Consumes: `LANGUAGES`, `languageSchema`, `parseLanguage`, `unknownLanguageMessage` from `./languages` (Task 1).
- Produces: `TOOL_INPUT_SCHEMA` exported from `mcp/src/server.ts`.

- [ ] **Step 1: Write the failing test**

Create `mcp/src/server.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TOOL_INPUT_SCHEMA } from './server';

describe('the get_quota input schema', () => {
  it('accepts Traditional Chinese', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-TW').success).toBe(true);
  });

  it('rejects a locale that names no bundle', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-HK').success).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm --prefix mcp test`

Expected: FAIL — `server.ts` exports no `TOOL_INPUT_SCHEMA`.

- [ ] **Step 3: Extract the tool's input schema in `mcp/src/server.ts`**

Replace the inline `inputSchema` object with an exported const, and register the tool with it. The `language` entry becomes `languageSchema.optional().describe('Report label language; defaults to en-US.')`; `provider` and `range` keep their current definitions unchanged.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm --prefix mcp test`

Expected: PASS — `server.test.ts`'s two cases pass.

- [ ] **Step 5: Pin the rendering in `mcp/src/quota.test.ts`**

Add to the `collectQuota` describe block:

```ts
it('renders the report in Traditional Chinese', async () => {
  const report = await collectQuota({
    provider: 'deepseek',
    env: {},
    now: NOW,
    language: 'zh-TW',
  });

  expect(report.language).toBe('zh-TW');
  expect(report.providers[0]?.stateLabel).toBe('未設定');
  expect(renderMarkdown(report)).toContain('未設定');
});

it('defaults to English when no language is given', async () => {
  const report = await collectQuota({ provider: 'deepseek', env: {}, now: NOW });

  expect(report.language).toBe('en-US');
});
```

The first case passes as written — the bundle was already shipped and `collectQuota` already took a `ResolvedLanguage`. Its job is to pin the rendering, while Step 1's case pins the acceptance. The second pins the unchanged default.

- [ ] **Step 6: Accept `zh-TW` in the CLI in `mcp/src/index.ts`**

Delete the file's local `LANGUAGES` const and use the shared module. The `--language` check becomes: parse the raw value with `parseLanguage`; when the value is present but `parseLanguage` returns `undefined`, print `unknownLanguageMessage(value)` and exit with code 2. The options object then spreads `language` only when it parsed. The usage line in `printHelp()` derives its list from `LANGUAGES` (`--language <${LANGUAGES.join('|')}>`), so the help text cannot drift from the accepted values.

- [ ] **Step 7: Verify the CLI by hand**

Run: `npm --prefix mcp run build`

Then: `node mcp/dist/index.js --once --provider deepseek --language zh-TW`

Expected: the report renders; `未設定` appears in the output, not `未配置`.

Then: `node mcp/dist/index.js --once --provider deepseek --language zh-HK`

Expected: exit code 2, and the message names `en-US`, `zh-CN` and `zh-TW`.

Then: `node mcp/dist/index.js --help`

Expected: the usage line reads `--language <en-US|zh-CN|zh-TW>`.

- [ ] **Step 8: Update `mcp/README.md`**

The tool table's `language` row becomes `| `language` | `en-US` \| `zh-CN` \| `zh-TW` | `en-US` | Label language. |`. Add a CLI example `node mcp/dist/index.js --once --provider deepseek --language zh-TW` next to the existing `--language zh-CN` one.

- [ ] **Step 9: Run the whole MCP check**

Run: `npm --prefix mcp run typecheck && npm --prefix mcp test && npm --prefix mcp run build`

Expected: typecheck clean, all tests pass, the bundle builds.

Then: `grep -Eq "from ['\"]vscode" mcp/dist/index.js` — expected: no match (the bundle stays extension-free).

- [ ] **Step 10: Commit**

```bash
git add mcp/src/server.ts mcp/src/index.ts mcp/src/server.test.ts mcp/src/quota.test.ts mcp/README.md
git commit -m "feat(mcp): accept zh-TW in the language input"
```
