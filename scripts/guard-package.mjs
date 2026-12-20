import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CREDENTIAL_FIELD_PATTERN,
  CREDENTIAL_PATTERNS,
  COOKIE_HEADER_PATTERN,
  LOCAL_PATH_PATTERN,
} from './secret-patterns.mjs';
import { activityIconFailure, forbiddenPackageEntry } from './package-contents.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

const SECRET_PATTERNS = [
  ...CREDENTIAL_PATTERNS,
  CREDENTIAL_FIELD_PATTERN,
  COOKIE_HEADER_PATTERN,
];
// Every file that ships in the VSIX and can carry text: the two bundles, the
// manifest, the localization bundles and the documents the Marketplace
// renders. The documents are scanned too -- they are plain text files that
// end up in the listing, so a credential pasted into one of them would ship
// just as surely as one in the bundle.
const SCANNED = [
  'dist/extension.js',
  'dist/webview.js',
  'package.json',
  // Every manifest localization bundle, so adding a language cannot leave a
  // new bundle unscanned.
  ...readdirSync(root)
    .filter((name) => /^package\.nls(\..+)?\.json$/i.test(name))
    .sort(),
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  'LICENSE',
  'NOTICE',
  // The Activity Bar glyph ships in the VSIX and is text, so it belongs in
  // the same credential and local-path scan as the other shipped files.
  'media/activity-bar.svg',
];
const offenders = [];

for (const relative of SCANNED) {
  const full = resolve(root, relative);
  if (!existsSync(full)) {
    offenders.push(`${relative}: missing from the package`);
    continue;
  }
  const content = readFileSync(full).toString('utf8');
  if (LOCAL_PATH_PATTERN.test(content)) offenders.push(`${relative}: contains an absolute local path`);
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(content)) offenders.push(`${relative}: matches ${pattern}`);
  }
}

let shipped;
try {
  shipped = execSync('npx vsce ls', { cwd: root, encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
} catch (error) {
  console.error(`Package guard could not run "vsce ls": ${error.message}`);
  process.exit(1);
}

for (const entry of shipped) {
  if (forbiddenPackageEntry(entry)) offenders.push(`${entry}: must not be shipped`);
}

const activityFailure = activityIconFailure(shipped);
if (activityFailure !== undefined) offenders.push(activityFailure);

if (offenders.length > 0) {
  console.error('Package guard failed:');
  for (const offender of offenders) console.error(`  ${offender}`);
  process.exit(1);
}

console.log(`Package guard OK: ${SCANNED.length} files scanned, ${shipped.length} entries shipped.`);
console.log('Activity Bar icon OK: media/activity-bar.svg is shipped.');
