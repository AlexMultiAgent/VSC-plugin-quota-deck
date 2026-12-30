# Security Policy

## Reporting a vulnerability

QuotaDeck CN is a read-only VS Code extension: it reads quota, balance and usage data for
MiniMax, DeepSeek, Qwen, GLM, Kimi and Moonshot and renders it in the status bar, a hover
tooltip and the Activity Bar overview. It never proxies model requests and only contacts the
vendor hosts listed in the README. It does handle API credentials, so credential handling is
what we most want audited.

If you have found a vulnerability, please report it privately through GitHub's private
vulnerability reporting page for this repository:

**https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/security/advisories/new**

Please do not open a public issue, pull request or chat message for a vulnerability. Those
channels disclose the report to everyone before a fix exists.

### What to include

- The extension version, your VS Code version and the provider involved.
- Steps to reproduce, and the expected result versus what actually happened.
- The output of the `QuotaDeck CN: 检查额度连接` command when relevant, with credentials redacted.

### What counts as a vulnerability

In scope:

- A credential leaving VS Code Secret Storage — into `settings.json`, global state, a log file, the webview HTML or a command output.
- A credential being sent to a host that is not one of the vendor hosts listed in the README.
- A crafted vendor response injecting HTML, script or text into the dashboard webview, the
  status bar, the tooltip or the Activity Bar tree.
- The extension reading a local file it has no reason to read.

Out of scope:

- A quota or balance value that the vendor itself reports incorrectly.
- A vendor endpoint being unavailable, slow or rate limited.
- Anything that needs an already compromised machine or a modified build of the extension.
- Hardening suggestions with no exploitable effect.

We welcome reports of any of the vulnerabilities above, including ones that only affect the MCP
server under `mcp/`. Please file multiple vulnerabilities separately so each can be triaged.

## Security requirements — what you can and cannot expect

What the extension is designed to guarantee:

- **Credentials stay in VS Code Secret Storage.** API keys and the Qwen management token are
  stored through `context.secrets`, never in `settings.json`, global state, logs, command output
  or webview HTML. The MCP server reads credentials from environment variables only.
- **Only the documented vendor hosts are contacted, over HTTPS.** Every endpoint URL lives in
  `src/providers/endpoints.json`; the extension does not proxy requests, does not accept a
  user-entered URL and runs no local server. TLS certificate verification is the Node runtime
  default and is never disabled.
- **Vendor payloads are treated as untrusted input.** Responses are validated by shape parsers
  (numbers must be numbers; response bodies are capped at 1 MiB), and rendered text is escaped
  before it reaches hover/tree Markdown or the dashboard webview.
- **The dashboard webview is locked down.** It loads only extension-local resources under a
  nonce-based Content-Security-Policy (`default-src 'none'`), validates every host message
  against an exact-key schema and has no network access.
- **Read-only.** The extension never posts model requests, never completes code or chat and
  never changes anything on the vendor side.

What the extension cannot protect against:

- A compromised machine, VS Code profile, extension host or another extension running with the
  same privileges as this one.
- Credentials that a user pastes into the wrong place or publishes in an issue or a log.
- A vendor's own data errors, breaches or undocumented API changes.
- Vulnerabilities in the Node / VS Code runtime or its TLS stack; those are patched by upgrading
  VS Code.

## Response process

1. A report arrives through GitHub private vulnerability reporting
   (`https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/security/advisories/new`).
2. The maintainer acknowledges the report within 7 days.
3. The maintainer triages it and, when valid, develops and tests a fix on the latest release.
4. A patched release is published through the normal release workflow (`publish.yml`) and a
   GitHub Security Advisory is published within 90 days of the acknowledgement — sooner when
   the fix is ready.
5. The reporter is credited in the advisory unless they ask to remain anonymous. The advisory
   always states the disclosure timeline.

We keep the disclosure confidential until a fix or an advisory is published. Please file multiple
vulnerabilities separately so each can be triaged.

## Verifying a release

- Every GitHub Release attaches the packaged `quota-deck-<version>.vsix` and its build-provenance
  attestation bundle (`quota-deck-<version>.sigstore.json`). Verify that a downloaded VSIX was
  built from this repository by the release workflow with:

  ```bash
  gh attestation verify quota-deck-<version>.vsix --repo AlexMultiAgent/VSC-plugin-quota-deck
  ```

  or download the `.sigstore.json` bundle from the release page and pass it with `-b`.
- The attestation is signed through Sigstore's public-good instance (Fulcio certificate and the
  Rekor transparency log) by the GitHub Actions workflow that built the VSIX; the signing
  identity is the workflow, and no long-lived private signing key lives in this repository.
- The Visual Studio Marketplace and Open VSX listings are published by the same workflow through
  trusted publishing (OIDC), and `quota-deck-mcp` on npm is published by npm trusted publishing
  with automatic provenance.
- The threat model and the argument that these properties hold are in
  [docs/ASSURANCE_CASE.md](docs/ASSURANCE_CASE.md).

## Supported versions

Security fixes are published for the current released version.

| Version | Supported |
| --- | --- |
| Latest release | Yes |
| Older releases | No |

Older versions are not patched. Please update before reporting a vulnerability.
