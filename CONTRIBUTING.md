# Contributing to QuotaDeck CN

Thanks for taking the time. This repository holds a read-only VS Code extension that shows
MiniMax, DeepSeek, Qwen, GLM, Kimi and Moonshot quota, balance and reset windows, plus a
standalone MCP server that exposes the same snapshots.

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
  every bundle (`en-us.ts`, `zh-cn.ts`, `zh-tw.ts`, `ja-jp.ts`, `ko-kr.ts`, `es-es.ts`,
  `fr-fr.ts`, `pt-br.ts`, `nl-nl.ts`, `tr-tr.ts`, `az-az.ts`). `npm run check:i18n` fails the
  build on a Chinese string literal in a production source.

## Development

```bash
npm install
npm run typecheck        # tsc --noEmit
npm run lint             # oxlint src mcp/src scripts (see Coding standards)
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

## Coding standards

Contributions are expected to follow the project's coding standards, and CI enforces them:

- **TypeScript, strict.** `tsconfig.json` enables `strict`, `noUncheckedIndexedAccess`,
  `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`,
  `exactOptionalPropertyTypes` and `forceConsistentCasingInFileNames`. `npm run typecheck` must
  pass with no errors.
- **Lint: oxlint.** `.oxlintrc.json` enables the `correctness`, `suspicious` and `perf` rule
  categories as errors. Five rules are deliberately disabled there with the following reasons:
  `unicorn/consistent-function-scoping` (test-local helpers are colocated with their test),
  `eslint/no-await-in-loop` (coordinator, retry and OAuth polling await in sequence on purpose),
  `unicorn/no-array-sort` (sorting a fresh local array is fine), `oxc/no-map-spread` (object
  spread in `map()` is the idiomatic immutable update) and
  `unicorn/require-post-message-target-origin` (VS Code webview `postMessage` has no
  `targetOrigin`). `npm run lint` runs at zero findings and must stay that way.
- **Localisation.** UI strings come from `src/localization/messages.ts` and all eleven bundles;
  `npm run check:i18n` rejects hardcoded Chinese UI text in production sources.
- **Layering.** `src/core` is provider-agnostic; each provider folder owns its endpoints,
  credential handling and payload shape (`shape.ts`); `src/presentation` never touches
  endpoints, secrets or raw payloads (see [ARCHITECTURE.md](ARCHITECTURE.md)).
- **Tests** live next to the source they cover, named `<name>.test.ts`, and use the hand-written
  `vscode` mock in `src/test/__mocks__/vscode.ts`.
- **Code style.** Two-space indentation, single quotes, semicolons and trailing commas are the
  prevailing style; keep diffs small and follow the surrounding code.

## Testing policy

- **Major new functionality MUST come with automated tests.** Every behaviour change adds or
  updates tests in the Vitest suite (`npm test`), colocated beside the source it covers.
- **Bug fixes SHOULD add a regression test** that fails before the fix.
- The suite runs in CI on every push and pull request; a pull request does not merge while any
  test or gate is red.
- Coverage is measured with v8 (`npm run test:coverage`) and reported on pull requests; the
  suite must keep at least 80 % statement coverage globally.
- Provider parsers are tested against sanitized, captured fixtures under
  `src/test/fixtures/<provider>/<capability>/<case>.json` — never against invented payloads.

## Licensing of contributions

Contributions are accepted under the Apache-2.0 License that covers this repository
([LICENSE](LICENSE)). By opening a pull request you confirm that you have the legal right to
license your contribution under Apache-2.0. A Developer Certificate of Origin sign-off is not
required.

## Pull requests

CI runs the type check, lint, tests, build, localization and i18n checks, the fixture and package
guards, `npm audit`, a dependency review, CodeQL, and a coverage job that comments the coverage
report on the pull request. MCP changes also run the MCP workflow.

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

## Project governance

[GOVERNANCE.md](GOVERNANCE.md) describes roles, decision making and access continuity.
