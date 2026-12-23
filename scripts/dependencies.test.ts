import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shipsInVsix } from './release-gate.mjs';

/**
 * `@vscode/vsce` asks for `minimatch@^10.2.6`, which carries the ReDoS
 * advisories (GHSA-7r86-cg39-jmmj and others). The npm `overrides` block
 * replaces it with 11.x for that subtree, so the override's floor is the only
 * thing standing between a fresh install and a vulnerable tree.
 *
 * Dependabot cannot see the nested override, so it tried to "fix" the
 * advisory by downgrading `@vscode/vsce` itself. The floor must therefore
 * only ever rise, and the CI workflow must run `npm audit` so a new advisory
 * is caught by a build instead of by a red Dependabot run.
 */

const ROOT = resolve(__dirname, '..');

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as Record<string, unknown>;
}

/** The lowest 11.x release that no open advisory covers. */
const MINIMATCH_PATCHED_FLOOR = '11.0.10';

function parseVersion(version: string): [number, number, number] {
  const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number);
  return [major, minor, patch];
}

function atLeast(version: string, floor: string): boolean {
  const left = parseVersion(version);
  const right = parseVersion(floor);
  for (let index = 0; index < 3; index += 1) {
    if (left[index]! > right[index]!) return true;
    if (left[index]! < right[index]!) return false;
  }
  return true;
}

describe('the minimatch override', () => {
  it('pins the override floor to a patched release', () => {
    const manifest = readJson('package.json');
    const overrides = manifest.overrides as Record<string, Record<string, string>>;
    const range = overrides['@vscode/vsce']?.minimatch;

    expect(range).toBeDefined();
    expect(range).toMatch(/^\^11\./);
    const floor = range!.replace(/^\^/, '');
    expect(atLeast(floor, MINIMATCH_PATCHED_FLOOR)).toBe(true);
  });

  it('resolves the lockfile to a patched release', () => {
    const lock = readJson('package-lock.json');
    const packages = lock.packages as Record<string, { version?: string }>;
    const resolved = packages['node_modules/minimatch']?.version;

    expect(resolved).toBeDefined();
    expect(atLeast(resolved!, MINIMATCH_PATCHED_FLOOR)).toBe(true);
  });

  it('keeps the override as the only source of the patched version', () => {
    const manifest = readJson('package.json');
    const overrides = manifest.overrides as Record<string, Record<string, string>>;

    expect(Object.keys(overrides)).toEqual(['@vscode/vsce']);
    expect(Object.keys(overrides['@vscode/vsce']!)).toEqual(['minimatch']);
  });

  it('keeps the packager on a version that wants the overridden minimatch', () => {
    const manifest = readJson('package.json');
    const devDependencies = manifest.devDependencies as Record<string, string>;
    const range = devDependencies['@vscode/vsce'];

    expect(range).toBeDefined();
    // Dependabot cannot see the nested override, so its only route to a
    // patched minimatch used to be downgrading the packager to a version
    // whose own minimatch range allows 11.x. That downgrade is worse than
    // the advisory it claims to fix.
    expect(range).toMatch(/^\^4\./);
  });
});

describe('the CI workflow', () => {
  it('runs npm audit so a new advisory fails the build', () => {
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8');

    expect(workflow).toMatch(/npm audit/);
  });

  it('points npm audit at the registry that serves the advisories', () => {
    // A runner whose npm points at a mirror without the advisories API
    // answers 404 instead of a report, so the audit names the registry.
    for (const file of ['.github/workflows/ci.yml', '.github/workflows/mcp.yml']) {
      const workflow = readFileSync(resolve(ROOT, file), 'utf8');

      expect(workflow, file).toMatch(
        /npm audit --registry=https:\/\/registry\.npmjs\.org/,
      );
    }
  });

  it('audits the MCP dependency tree, which the root lockfile cannot see', () => {
    // The MCP package keeps its own lockfile, so the root `npm audit` never
    // looks at it.
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/mcp.yml'), 'utf8');

    expect(workflow).toMatch(/npm audit/);
  });

  it('runs the release gate and packages the VSIX before a tag is pushed', () => {
    // Both used to happen only in `npm run package`, which the release
    // workflow runs after the tag is pushed -- so a broken icon or a
    // manifest that cannot be packaged surfaced at release time.
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8');

    expect(workflow).toMatch(/release-gate\.mjs --static/);
    expect(workflow).toMatch(/vsce package --no-dependencies --out "\$\{\{ runner\.temp \}\}\//);
  });

  it('gives the Scorecard job contents: read alongside its write permissions', () => {
    // A job-level permissions block replaces the workflow-level one, so a
    // job that reads the repository has to repeat contents: read itself.
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/scorecard.yml'), 'utf8');
    const job = workflow.slice(workflow.indexOf('jobs:'));
    expect(job).toMatch(/permissions:\s*\n\s*contents:\s*read/);
  });

  it('uses Node 24 for npm publish without an unpinned npm install command', () => {
    // Scorecard's Pinned-Dependencies check flags a shell `npm install` that
    // does not verify a lockfile. Node 24 ships an npm new enough for trusted
    // publishing (11.5.1 or later), so the workflow needs no global install.
    const workflow = readFileSync(resolve(ROOT, '.github/workflows/publish-npm.yml'), 'utf8');

    expect(workflow).toMatch(/node-version:\s*'?24'?/);
    expect(workflow).not.toMatch(/\bnpm\s+(?:install|i|update|install-test)\b/);
  });
});

describe('the documents that ship in the VSIX', () => {
  it('counts both READMEs and the changelog as a change to the package', () => {
    // The release gate asks for a new version number when a shipped file
    // changes. Both READMEs ship in the VSIX (the Marketplace renders only
    // `README.md`), so a change to either one changes the package.
    expect(shipsInVsix('README.md')).toBe(true);
    expect(shipsInVsix('README.en.md')).toBe(true);
    expect(shipsInVsix('CHANGELOG.md')).toBe(true);
    expect(shipsInVsix('README.zh-cn.md')).toBe(false);
  });

  it('scans the shipped documents for credentials', () => {
    // They are plain text files that end up in the listing, so a credential
    // pasted into one of them would ship just as surely as one in a bundle.
    const guard = readFileSync(resolve(ROOT, 'scripts/guard-package.mjs'), 'utf8');

    expect(guard).toMatch(/'README\.en\.md'/);
    expect(guard).toMatch(/'CHANGELOG\.md'/);
  });
});
