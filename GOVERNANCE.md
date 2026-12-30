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

- The source code, tests, fixtures, provider contracts and release workflows are public in the
  GitHub repository and licensed under Apache-2.0. Anyone, including a trusted successor, can
  fork and continue the project without asking permission.
- Releases are cut by the GitHub Actions workflows in this repository (`publish.yml`,
  `publish-npm.yml`), not from an undivulged local script, so a successor can operate them from
  the repository alone.
- The maintainer designates a **GitHub account successor** (in GitHub's account settings) so a
  trusted person can take over issue triage, pull-request merges and releases of this repository
  without waiting for the original account owner.
- The Marketplace, Open VSX and npm publishing uses trusted publishing (OIDC) tied to the
  repository workflows. A successor with repository administration can re-issue or re-bind the
  publisher credentials under the `alexmultiagent` publisher and keep shipping patches.
- The issue tracker is the canonical place where handover status and any continuity arrangements
  are recorded.

## Changing this document

Governance changes are proposed as a pull request against this file and are recorded in the
repository history.
