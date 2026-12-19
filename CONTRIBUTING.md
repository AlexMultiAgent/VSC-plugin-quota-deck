# Contributing to QuotaDeck CN

Thanks for taking the time. This repository holds a read-only VS Code extension that shows
MiniMax, DeepSeek, Qwen and GLM quota, balance and reset windows, plus a standalone MCP server that
exposes the same snapshots.

## Before you start

`CLAUDE.md` in the repository root is the project's working agreement: the architecture, the
provider contracts, the localisation rules and the release gate are all documented there. Read the
section relevant to your change before you start — it encodes the mistakes that have already cost
time.

Two rules cause most rejected pull requests:

- **Never invent a provider payload.** A hand-written fixture only encodes the guess it was
  written from, so it cannot catch a misread field. Capture the real response with
  `scripts/capture-fixture.mjs` (MiniMax, DeepSeek, GLM) or `scripts/capture-qwen-fixtures.mjs`
  (Qwen), keep the confirmed semantics in `docs/contracts/`, and read the contract before
  touching a parser.
- **No UI text may be hardcoded.** Every label lives in `src/localization/messages.ts` and in
  every bundle, `en-us.ts`, `zh-cn.ts` and `zh-tw.ts`. `npm run check:i18n` fails the build on a
  Chinese string literal in a production source.

## Development

```bash
npm install
npm run typecheck        # tsc --noEmit
npm test                 # vitest, through scripts/run-vitest.mjs
npm run test:coverage    # vitest with v8 coverage → coverage/ (reported on pull requests in CI)
npm run watch            # rebuild both bundles on change
npm run build            # dist/extension.js + dist/webview.js
```

The MCP package is a separate workspace with its own lockfile:

```bash
npm --prefix mcp install
npm --prefix mcp test
npm --prefix mcp run build
```

Run `npx vitest` directly and every test fails on Windows with
`Cannot read properties of undefined (reading 'config')`: Vitest 5 resolves its runtime from the
process working directory, and the lowercase drive letter Git Bash uses makes Node evaluate the
runtime twice. `scripts/run-vitest.mjs` launches it through the canonical path.

`npm run package` builds and validates the VSIX. It is not standalone — `guard:package` reads
`dist/`, so `npm run build` has to run first.

## Pull requests

CI runs the type check, tests, build, localization and i18n checks, the fixture and package guards,
`npm audit`, a dependency review, CodeQL, and a coverage job that comments the coverage report on
the pull request. MCP changes also run the MCP workflow.

- One logical change per pull request. Split a fix and a refactor.
- Add a test next to the source it covers; every provider parser has one.
- Keep the commit messages in the repository's style: `feat:`, `fix:`, `docs:`, `refactor:`,
  `chore(deps):`, `chore(ci):`. Describe the reason, not the diff.
- Do not add a `Co-Authored-By:` trailer. GitHub parses trailers and credits the trailer's author
  as a repository contributor.
- Do not bump the version in a pull request. The release is cut from `main` by the maintainer,
  and `scripts/release-gate.mjs` checks the version, the changelog and the tag against each other.

## Reporting a bug

Open an issue and include the extension version, your VS Code version, the provider involved, and
the output of `QuotaDeck CN: 检查额度连接` with the credentials redacted. For a security problem, do
not open an issue — follow `SECURITY.md`.

## Code of conduct

`CODE_OF_CONDUCT.md` applies to every interaction in this project.
