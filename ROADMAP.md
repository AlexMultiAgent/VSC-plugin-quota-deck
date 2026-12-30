# Roadmap

This roadmap describes what QuotaDeck CN intends to do — and not do — over the next year
(2026-12 to 2027-12). It is a direction, not a commitment; priorities may change and are updated
through pull requests.

## Where the project is now

- v0.5.x: a read-only VS Code extension for MiniMax (CN / Global), DeepSeek, Qwen, QwenCloud,
  GLM (BigModel / Z.ai), Kimi (coding plan) and Moonshot (open platform) — status bar, hover
  tooltip, Activity Bar tree, dashboard — plus the standalone `quota-deck-mcp` server.

## Planned work (next 12 months)

1. **Provider verification** — replace the community-verified Kimi coding-plan contract with a
   live-captured fixture; live-verify the QwenCloud `bailian-cli` contract; keep
   `docs/contracts/` and the committed fixtures current; watch the MiniMax M Plan query-path
   fallback.
2. **Reliability and correctness** — snapshot-cache and coordinator edge cases, stale/failed
   states that never read as healthy, localisation parity across the eleven language bundles.
3. **OpenSSF Best Practices** — reach the Silver badge; then work on Gold prerequisites such as
   reproducible builds and wider statement coverage.
4. **MCP server** — keep `quota-deck-mcp` in step with provider, language and rendering changes,
   and keep its npm releases reproducible through the trusted-publishing workflow.
5. **Contributor experience** — keep CONTRIBUTING.md, tests, lint and the release gate honest
   and low-friction.
6. **Accessibility** — keep the dashboard webview and the tree usable with a keyboard and a
   screen reader as the UI evolves.

## Not planned

The following are deliberate non-goals, not backlog items:

- Proxying model requests or providing chat completion of any kind. QuotaDeck CN is read-only.
- Accepting browser session cookies or platform session tokens. Only official API credentials
  are supported; legacy session-token / web-cookie secrets are deleted, never read.
- Storing credentials anywhere except VS Code Secret Storage (or environment variables for the
  MCP server).
- Local cost estimation or token-derived pricing presented as account data.
- Telemetry or analytics.
- Maintaining older minor versions; fixes target the latest release.
- Auto-disabling drains or any behaviour change on the vendor side.
