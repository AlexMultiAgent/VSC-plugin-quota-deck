# Governance

QuotaDeck CN is a small, maintainer-led FLOSS project published under the Apache-2.0 License.
This document describes who does what, how decisions are made, and what happens if the
maintainer can no longer continue the project.

## Roles and responsibilities

### Maintainer

- **AlexMultiAgent** ([@AlexMultiAgent](https://github.com/AlexMultiAgent)) is the project
  maintainer and owns the GitHub repository, the `alexmultiagent` Marketplace / Open VSX
  publisher and the `quota-deck-mcp` npm package.
- Responsibilities: triage issues, review and merge pull requests, cut releases (CHANGELOG,
  version bump, annotated tag), run the security response process in [SECURITY.md](SECURITY.md),
  keep `docs/contracts/` truthful, and maintain the CI gates and the release workflow.
- Reviewing and merging is the maintainer's task today; the bus factor is documented under
  [Access continuity](#access-continuity).

### Contributors

- Anyone who reports an issue, opens a pull request or reviews a change under
  [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- Contributions are accepted under the Apache-2.0 License, matching [LICENSE](LICENSE).
- Responsibilities: follow [CONTRIBUTING.md](CONTRIBUTING.md) and the coding standards there,
  add tests for behaviour changes, and keep provider payloads real (captured fixtures, never
  hand-written).

### Users

- Responsibilities: report bugs through the channels in [SUPPORT.md](SUPPORT.md) and security
  problems through [SECURITY.md](SECURITY.md); never paste an API key into an issue.

## Decision making

- Day-to-day changes use lazy consensus: an issue or pull request describes the problem and the
  change; if nobody objects and the CI gates pass, the maintainer merges it.
- The maintainer makes the final decision when there is no consensus and records the reason in
  the issue or pull request.
- Changes to a provider contract, the settings manifest or the release process start as an issue
  that states the evidence (a captured fixture or a verified vendor response) before code is
  merged.
- Breaking changes are listed in [CHANGELOG.md](CHANGELOG.md). The project is pre-1.0, so minor
  and patch releases may still change settings.
- Disagreements are resolved in the relevant issue or pull request under
  [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md); enforcement follows that document.

## Access continuity

The project is set up so that it can continue if the maintainer becomes unavailable:

- The source code, tests, fixtures, provider contracts, build scripts and release workflows are
  public in the GitHub repository under the Apache-2.0 License. Anyone, including a trusted
  contributor, can fork the repository or take over the existing one and continue without
  asking permission.
- Every release step runs in the GitHub Actions workflows in this repository (`publish.yml`,
  `publish-npm.yml`), not from an undivulged local script. A successor with repository
  administration can operate them as-is; the build and test commands are documented in
  [CONTRIBUTING.md](CONTRIBUTING.md).
- Publishing uses trusted publishing (OIDC) tied to the repository workflows, and every release
  attaches a Sigstore build-provenance attestation. No long-lived private signing key lives in
  the repository, so there is no secret that is lost with one person.
- GitHub supports adding collaborators and transferring repository ownership, so access for
  issue triage, pull-request merges and releases can be handed over to a successor.
- Handover status and any continuity arrangements are recorded in the repository's issue
  tracker, the canonical place for project communication.

The bus factor is currently 1 (also recorded in the OpenSSF Best Practices entry); this section
records the plan for continuing the project rather than claiming a second maintainer already
exists.

## Changing this document

Governance changes are proposed as a pull request against this file and are recorded in the
repository history.
