# Assurance case

This document argues why QuotaDeck CN meets its security requirements. It accompanies
[SECURITY.md](../SECURITY.md) and [ARCHITECTURE.md](../ARCHITECTURE.md).

## Security requirements (claims)

1. **Credential confidentiality** — API credentials and the Qwen management token are stored
   only in VS Code Secret Storage (the MCP server reads environment variables only) and are
   sent only to the vendor endpoint that owns them, over HTTPS.
2. **Read-only behaviour** — the extension never proxies model requests, never provides chat
   completion, and never changes vendor-side state.
3. **Untrusted-input safety** — hostile or malformed vendor responses, webview messages or
   clipboard input cannot run script in the dashboard, status bar, tooltip or Activity Bar tree
   and cannot corrupt the extension host.
4. **Supply-chain integrity** — the reviewed source produces the shipped bundles and release
   artefacts, and the artefact a user installs can be traced to this repository and commit.

## Threat model

| Threat | Actor | Targets | Likelihood / impact |
| --- | --- | --- | --- |
| Credential exfiltration from storage or logs | Malicious webview content, local process reading logs/state, other extension | Vendor API keys, Qwen token | Medium / high |
| Credential sent to the wrong host | Malicious or injected URL, misconfigured endpoint, foreign key pasted into the wrong prompt | Credentials | Medium / high |
| Script or HTML injection | Hostile vendor payload rendered into hover/tree/dashboard; crafted webview message | VS Code UI, extension host | Medium / medium |
| Malformed or hostile response crashing the host | Vendor contract drift, oversized body | Extension host availability | Medium / medium |
| Local file disclosure | Crafted payload or path traversal | Local user files | Low / medium |
| Tampered release artefact or dependency | Compromised dependency, modified VSIX, registry/integrity mismatch | Users' machines | Low / high |
| Unauthorised vendor-side effect | Bugs causing writes or API calls beyond quota read | Vendor account | Low / high |

## Trust boundaries

1. **VS Code Secret Storage ↔ everything else.** Credentials cross this boundary only when a
   provider builds the `Authorization` header for its own endpoint. Settings, global state,
   logs, tooltips, tree items, the dashboard webview and the MCP server output never receive a
   credential value.
2. **Extension host ↔ dashboard webview.** The webview is treated as untrusted renderer. The
   host validates every inbound message against an exact-key schema
   (`src/presentation/dashboard/protocol.ts`) and the webview validates every host message with
   the same schema; the webview loads only extension-local resources under a nonce-based CSP.
3. **Extension host ↔ vendor APIs.** All responses are untrusted input. Endpoints are fixed in
   `src/providers/endpoints.json`; response bodies are capped at 1 MiB and parsed by allowlisted
   shape primitives (`requireNumber` / `numberOrNull`), never by string concatenation.
4. **Extension host ↔ local operating system.** The extension writes only its own `globalState`
   keys (parsed snapshots, provider-order bookkeeping) and never writes to arbitrary paths or
   executes user-controlled commands. `qwen-global` invokes the official `bailian-cli` with a
   fixed argv that contains no user input.
5. **MCP stdio ↔ caller.** The MCP server reads credentials only from environment variables and
   returns rendered markdown plus JSON; it imports no `vscode` module and never touches VS Code
   state.
6. **Release pipeline ↔ end users.** Builds run in GitHub Actions; the VSIX and its Sigstore
   build-provenance attestation are attached to the GitHub Release, and the npm package is
   published by trusted publishing (OIDC).

## Argument: secure design principles are applied

- **Least privilege.** The extension is read-only and only contacts the documented vendor hosts.
  It holds no write capability, serves no local port and accepts no user-supplied URL.
- **Fail-safe defaults.** A failed or missing fetch is a state (`failed` / `stale` /
  `unconfigured` / `unsupported`), never a `0`; a failed capability cannot be painted green; a
  credential whose shape belongs to another provider is refused before any request is sent;
  missing weekly allowance blocks the five-hour window according to the provider contract.
- **Complete mediation.** Every HTTP call goes through the single `HttpClient` path with the
  same timeout, retry, size cap and error normalisation. Every credential read goes through the
  Secret Storage accessor; presentation code never imports secrets.
- **Economy of mechanism.** One small adapter per vendor family; vendor-neutral parsing
  primitives in `src/providers/shape.ts`; one shared coordinator and snapshot cache; one
  protocol schema compiled into both host and webview.
- **Defence in depth.** Credential-shape recognition at input time *and* foreign-credential
  refusal before sending; HTML escaping for hover/tree text *and* CSP in the webview *and*
  protocol schema validation; central endpoint list *and* release-time package guards
  (`scripts/guard-package.mjs`, `scripts/guard-fixtures.mjs`, `scripts/secret-patterns.mjs`).
- **Isolation of untrusted content.** Vendor payloads are parsed into typed values before any
  surface renders them; text inserted into Markdown/HTML goes through `escapeHtml`; the
  webview receives structured model records, not raw vendor bytes.

## Argument: common implementation weaknesses are countered

| Weakness | Countermeasure | Evidence |
| --- | --- | --- |
| Credentials in settings, state or logs | Secret Storage only; guards reject secret-shaped values in fixtures and shipped files; UI never prints secrets | `src/core/secrets.ts`, `scripts/secret-patterns.mjs`, `scripts/guard-fixtures.mjs` |
| Cross-provider credential misuse | `sk-cp-`/`sk-api-`, `sk-` + 32 hex, `sk-sp-`, GLM, `sk-kimi-`, `sk-ms-` shape checks; stored foreign key refused before request | `src/providers/credentialShape.ts`, `error.foreignKey.*` |
| HTML/script injection | `escapeHtml` at render time; nonce CSP `default-src 'none'`; no inline handlers; protocol exact-key validation | `src/presentation/tooltip.ts`, `src/presentation/dashboard/panel.ts`, `protocol.ts` |
| Open redirect / SSRF | Fixed endpoint table; no user-provided URLs; `localResourceRoots` limited to `dist` | `src/providers/endpoints.json`, `panel.ts` |
| Oversized/hostile response | Streaming read capped at `MAX_RESPONSE_BYTES` (1 MiB) | `src/core/http.ts` |
| Command injection | `bailian-cli` wrapper passes a fixed argv and never user input | `src/providers/qwen/blcli.ts` |
| Weak TLS / disabled verification | Node `fetch` defaults; TLS verification never overridden; all endpoints HTTPS | `src/core/http.ts`, `endpoints.json` |
| Malformed cached state | Parsed snapshots rejected when provider id mismatches key, expire by age, readers tolerate missing fields; retired capabilities stripped | `src/core/cache.ts` |
| Supply-chain tampering | Committed lockfiles (`package-lock.json`, `mcp/package-lock.json`); Dependabot; `npm audit`, CodeQL and dependency review in CI; npm `overrides` for vulnerable `minimatch`; actions pinned by commit SHA; Sigstore provenance attestation on releases; npm trusted publishing (OIDC) | `.github/workflows/ci.yml`, `publish.yml`, `publish-npm.yml` |
| Memory-safety bugs | Entire codebase is TypeScript running on Node.js / Chromium (memory-safe); no native addons | `esbuild.mjs` bundles, `mcp/build.mjs` |
| Insufficient test evidence | 77 test files, 1,150+ tests, ≥80 % statement coverage measured by `npm run test:coverage` in CI | `.github/workflows/ci.yml`, `vitest.config.ts` |

## Verification and monitoring

- **Automated gates on every push and pull request**: `npm run typecheck`, `npm run lint`
  (oxlint), `npm test`, build, `check:locales`, `check:i18n`, `guard:fixtures`,
  `guard:package`, `npm audit`, dependency review, CodeQL (`javascript-typescript`), coverage.
- **Release**: `publish.yml` re-runs typecheck, lint, tests and the full package gate; every
  release attaches a Sigstore build-provenance attestation.
- **Dependencies**: Dependabot (weekly npm and monthly GitHub Actions) with a raised
  `minimatch` floor; advisories surfaced by `npm audit` fail CI.
- **Static analysis**: CodeQL runs on pushes and pull requests for both the extension and the
  MCP sources.

## Residual risks and limitations

- MiniMax account-plan and subscription endpoints and the Kimi coding-plan usage endpoint are
  undocumented vendor web APIs; changes in their responses are treated as contract drift and
  covered by contract tests, but cannot be prevented.
- The extension runs with the privileges of its VS Code extension host; a compromised profile,
  another malicious extension or a modified build is outside the threat model.
- No independent third-party security audit has been performed yet; the code is public and
  security reports are handled through [SECURITY.md](../SECURITY.md).
- MCP credentials are environment variables, so their confidentiality depends on the host
  environment the MCP client launches.
