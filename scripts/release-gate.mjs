import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN_SIZE } from './make-icon.mjs';

export function readPngSize(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) return undefined;
  if (buffer.subarray(12, 16).toString('ascii') !== 'IHDR') return undefined;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

export function checkIcon(buffer) {
  if (buffer === undefined) return 'media/icon.png is missing';
  const size = readPngSize(buffer);
  if (size === undefined) return 'media/icon.png is not a PNG';
  if (size.width !== DESIGN_SIZE || size.height !== DESIGN_SIZE) {
    return `media/icon.png is ${size.width}x${size.height}, expected ${DESIGN_SIZE}x${DESIGN_SIZE}`;
  }
  return undefined;
}

/**
 * Files whose change alters what `@vscode/vsce` ships. `src/` feeds `dist/`,
 * and the rest are the manifest, the assets and the packaged documents. A
 * commit that touches none of them leaves the VSIX byte-identical, so it does
 * not need a new version number.
 *
 * Both READMEs ship in the VSIX, so a change to either one changes the
 * package. The Marketplace renders only `README.md`; `README.en.md` still
 * ships and stays covered here.
 */
const PACKAGE_AFFECTING = [
  /^src\//,
  /^media\//,
  /^package\.json$/,
  /^package-lock\.json$/,
  /^package\.nls(\.[a-z-]+)?\.json$/i,
  /^README(\.en)?\.md$/i,
  /^CHANGELOG\.md$/i,
  /^LICENSE$/,
  /^NOTICE$/,
  /^esbuild\.mjs$/,
  /^\.vscodeignore$/,
];

/**
 * Test artifacts under `src/` that cannot change the built bundles.
 *
 * Only `src/extension.ts` and the webview entry reach esbuild, so a test file
 * or a captured fixture leaves the VSIX byte-identical even though it lives
 * under `src/`. Without this exclusion a fixture refresh demands a version
 * bump for a change the Marketplace never sees.
 */
const TEST_ARTIFACTS = [
  /^src\/.*\.test\.ts$/,
  /^src\/test\//,
];

export function shipsInVsix(file) {
  if (TEST_ARTIFACTS.some((pattern) => pattern.test(file))) return false;
  return PACKAGE_AFFECTING.some((pattern) => pattern.test(file));
}

/**
 * The release-time half of the version check: the tag that carries the
 * current version number has to sit on the commit that is being packaged.
 *
 * It only means something while a release is being cut. On `main` the tag is
 * always behind the branch, and on a feature branch the version has not been
 * bumped yet, so this check is deliberately kept out of the pull-request
 * run -- see `contentFailures()` and the `--static` flag.
 */
export function checkTagConsistency({
  version,
  tagCommit,
  headCommit,
  changedFiles,
  dirtyFiles,
}) {
  if (tagCommit === undefined || headCommit === undefined) {
    return [];
  }
  if (tagCommit === headCommit) {
    // A clean checkout compares equal, but a dirty working tree still ends up
    // in `vsce package`: an uncommitted change to a shipped file would go out
    // under the version that is already tagged.
    const shipping = [...new Set((dirtyFiles ?? []).filter((file) => shipsInVsix(file)))];
    if (shipping.length === 0) return [];
    return [
      `Version ${version} is already tagged at ${tagCommit} but uncommitted changes ship in ` +
      `the VSIX: ${shipping.join(', ')}. Commit them and bump the version before packaging.`,
    ];
  }
  if (changedFiles === undefined) {
    return [
      `Version ${version} is already tagged at ${tagCommit} but HEAD is ${headCommit}; ` +
      'the changed files could not be determined, so bump the version before packaging.',
    ];
  }
  const shipping = [
    ...new Set(
      [...changedFiles, ...(dirtyFiles ?? [])].filter((file) => shipsInVsix(file)),
    ),
  ];
  if (shipping.length === 0) return [];
  return [
    `Version ${version} is already tagged at ${tagCommit} but HEAD is ${headCommit}; ` +
    `${shipping.join(', ')} changed and ships in the VSIX. ` +
    'Bump the version before packaging.',
  ];
}

export function checkVersionConsistency({
  version,
  packageLockVersion,
  changelog,
  tagCommit,
  headCommit,
  changedFiles,
  dirtyFiles,
}) {
  const failures = [];
  const changelogVersion = changelog.match(
    /^##\s+(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/m,
  )?.[1];

  if (packageLockVersion !== version) {
    failures.push(
      `package-lock.json version ${packageLockVersion ?? '(missing)'} does not match ` +
      `package.json version ${version}.`,
    );
  }
  if (changelogVersion !== version) {
    failures.push(
      `package.json version ${version} does not match CHANGELOG.md latest release ` +
      `${changelogVersion ?? '(missing)'}.`,
    );
  }
  failures.push(...checkTagConsistency({ version, tagCommit, headCommit, changedFiles, dirtyFiles }));
  return failures;
}

/**
 * The manifest checks: the fields `@vscode/vsce` needs, the telemetry
 * promise, and the rule that no setting may look like a credential.
 */
export function checkManifest(manifest) {
  const failures = [];
  const required = [
    'name', 'displayName', 'description', 'version', 'publisher', 'license', 'engines',
    'categories', 'keywords', 'icon', 'repository', 'bugs', 'homepage', 'pricing',
    'contributes', 'main',
  ];
  for (const key of required) {
    if (manifest[key] === undefined) failures.push(`package.json is missing "${key}"`);
  }
  if (manifest.telemetry !== null) failures.push('package.json must declare "telemetry": null');

  const settings = Object.keys(manifest.contributes?.configuration?.properties ?? {});
  const credentialSetting = /cookie|secret|password|token|apikey|session/i;
  for (const key of settings) {
    if (credentialSetting.test(key)) failures.push(`package.json declares a credential setting: "${key}"`);
  }
  return failures;
}

/**
 * The DeepSeek pricing calendar has to reach 30 days past today, or a release
 * would ship a period the extension cannot classify as peak or off-peak.
 */
export function calendarCoverageFailure(calendar, now = Date.now()) {
  const end = Date.parse(calendar.coverageEnd);
  if (Number.isNaN(end)) {
    return `pricing calendar ${calendar.version} has an unparseable coverageEnd`;
  }
  const daysLeft = (end - now) / 86_400_000;
  if (daysLeft < 30) {
    return `pricing calendar ${calendar.version} covers only ${Math.floor(daysLeft)} more days`;
  }
  return undefined;
}

export function checkPricingCalendar(root) {
  const calendar = JSON.parse(
    readFileSync(resolve(root, 'src', 'providers', 'deepseek', 'pricing-calendar.json'), 'utf8'),
  );
  const failure = calendarCoverageFailure(calendar);
  return failure === undefined ? [] : [failure];
}

/** The documents that ship in the VSIX have to exist. */
export function checkPackagedDocuments(root) {
  const failures = [];
  for (const file of ['README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md']) {
    try {
      readFileSync(resolve(root, file));
    } catch {
      failures.push(`${file} is missing`);
    }
  }
  return failures;
}

function readIcon(root) {
  try {
    return readFileSync(resolve(root, 'media', 'icon.png'));
  } catch {
    return undefined;
  }
}

/**
 * Every check that does not depend on where the release tag sits in the git
 * history: the manifest, the agreement between the three version numbers,
 * the pricing calendar, the packaged documents and the icon.
 *
 * These are the checks a pull request can break, so they run in CI. The tag
 * comparison does not: on `main` the tag is behind the branch by design, and
 * on a feature branch the version has not been bumped yet -- it is only
 * meaningful in the moment a release is cut, which is what `npm run package`
 * does.
 */
export function contentFailures(root) {
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const packageLock = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));
  const changelog = readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8');

  const failures = [];
  failures.push(...checkManifest(manifest));
  failures.push(...checkVersionConsistency({
    version: manifest.version,
    packageLockVersion: packageLock.version,
    changelog,
  }));
  failures.push(...checkPricingCalendar(root));
  failures.push(...checkPackagedDocuments(root));

  const iconFailure = checkIcon(readIcon(root));
  if (iconFailure !== undefined) failures.push(iconFailure);
  return failures;
}

function gitCommit(root, ref) {
  try {
    return execFileSync('git', ['rev-parse', ref], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

function gitChangedFiles(root, from, to) {
  try {
    return execFileSync('git', ['diff', '--name-only', `${from}..${to}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  } catch {
    return undefined;
  }
}

function gitWorkingTreeFiles(root) {
  try {
    const tracked = execFileSync(
      'git',
      ['diff', '--name-only', '--no-renames', 'HEAD'],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const untracked = execFileSync(
      'git',
      ['ls-files', '--others', '--exclude-standard'],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const lines = `${tracked}\n${untracked}`
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return [...new Set(lines)];
  } catch {
    return undefined;
  }
}

/**
 * The tag comparison, on its own: where the release tag sits relative to
 * HEAD, and which files that gap puts into the VSIX. Uncommitted working-tree
 * changes count too, because `vsce package` snapshots the working tree.
 */
function tagFailures(root) {
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const tagCommit = gitCommit(root, `v${manifest.version}^{commit}`);
  const headCommit = gitCommit(root, 'HEAD');
  return checkTagConsistency({
    version: manifest.version,
    tagCommit,
    headCommit,
    changedFiles:
      tagCommit !== undefined && headCommit !== undefined
        ? gitChangedFiles(root, tagCommit, headCommit)
        : undefined,
    dirtyFiles: gitWorkingTreeFiles(root),
  });
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  // `--static` runs the checks that do not depend on the release tag, so a
  // pull request can be gated without the tag comparison that only makes
  // sense while a release is being cut.
  const staticOnly = process.argv.slice(2).includes('--static');

  const failures = contentFailures(root);
  if (!staticOnly) failures.push(...tagFailures(root));

  if (failures.length > 0) {
    console.error('Release gate failed:');
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  console.log(staticOnly ? 'Release gate (static checks) OK.' : 'Release gate OK.');
}

if (process.argv[1]?.endsWith('release-gate.mjs')) main();
