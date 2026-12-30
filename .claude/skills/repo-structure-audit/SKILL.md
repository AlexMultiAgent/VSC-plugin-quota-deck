---
name: repo-structure-audit
description: Use when auditing, cleaning up, or reorganizing a repository's layout — stray build artifacts or scratch dirs at the repo root, a docs/ tree without an index, an oversized CLAUDE.md/AGENTS.md, unmarked historical plan/spec folders, broken relative links in docs, or tool/dir additions that would leak into a VS Code extension's VSIX through missing .vscodeignore entries.
---

# Repository structure audit

Checks a repository's layout with a read-only script, then applies judgment-driven fixes. The
script finds mechanical problems; moving files is a decision to confirm with the user.

## 1. Run the check

Run the bundled script from the target repository root (`<skill-dir>` is this skill's install
directory; in this repo it is `.claude/skills/repo-structure-audit`, for a personal install it is
`~/.claude/skills/repo-structure-audit`):

```bash
node <skill-dir>/scripts/audit-repo.mjs
```

- Pass another repository path as the first argument to audit it: `node audit-repo.mjs /path/to/repo`.
- Add `--fail` to exit 1 when any `WARN` is reported (for CI).
- The script never modifies files. It reads directories, markdown links and `.vscodeignore`.

## 2. Interpret the findings

| Check | WARN means | Typical fix |
| --- | --- | --- |
| `root-artifacts` | build output at repo root (`*.vsix`, `*.tgz`, `*.zip`, `*.log`, …) | move to a git-ignored scratch dir (e.g. `tmp/archive/`) — move, do not delete, unless the user says to |
| `scratch-dir` | `tmp/`-style dir not git-ignored | add it to `.gitignore` (and to any package-exclusion list) |
| `docs-index` | `docs/` holds several markdown files but no `docs/README.md` | add an index: one line per subdirectory, linking its entry file |
| `agent-doc-size` | `CLAUDE.md`/`AGENTS.md` over 800 lines | move long reference sections (detailed gotchas, measurement history) to `docs/agent-notes/*.md`, keep a one-line rule + link in place |
| `archive-note` | a `plans/`/`archive/` dir holds dated files without a `README.md` | add `README.md`: historical only, current code and contracts are the source of truth |
| `broken-link` | relative markdown link target does not exist | fix the path; if it is inside an old spec/plan, leave dated files alone rather than rewriting history |
| `packaging-exclusion` | a tool/scratch dir (`.claude/`, `tmp/`, …) exists but `.vscodeignore` does not exclude it | add the pattern to `.vscodeignore` *and* the packer's forbidden-path list |
| `large-markdown` (INFO) | markdown file over 1000 lines | consider splitting, but never split a file that must stay single (e.g. a bilingual Marketplace README) |

## 3. Playbook for the common moves

1. **Survey references before moving.** Grep the whole repo for the path (`docs/promotion`,
   `ARCHITECTURE.md`, …) including tests, CI workflows, scripts and metadata files (for example
   `.bestpractices.json`). Update every hit in the same change.
2. **Use `git mv`** so history follows the file; update relative links inside moved files.
3. **Promotional / marketing content** belongs in `docs/marketing/`, not mixed with contracts or
   specs.
4. **Historical plans** get a `README.md` archive note pointing at the current sources of truth:
   the code, the rulebook (`CLAUDE.md`), the architecture overview (`ARCHITECTURE.md`), and
   `docs/contracts/`.
5. **Splitting an oversized agent doc:** put the full text in `docs/agent-notes/<topic>.md` and
   keep a compact bullet per rule in `CLAUDE.md` plus one link to the notes file. Do not drop
   actionable rules to save space.
6. **Packaging exclusion lists are manual in extension repos.** A tool/skill directory such as
   `.claude/` must be excluded in `.vscodeignore` *and* in the packer's forbidden-path list (e.g.
   `scripts/package-contents.mjs`) and covered by that list's test, or it ships in the VSIX.

## 4. Verify

- Re-run the script: warnings should drop to the ones the user accepted.
- Run the repo's doc-related checks and tests (link checks, packaging guards, release gate static
  check).
- Report what moved, what was left alone and why. If the change touches only docs and scripts,
  say whether the repo's release gate treats it as a version bump or not.
