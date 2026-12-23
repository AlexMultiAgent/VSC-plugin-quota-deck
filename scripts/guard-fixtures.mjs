import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FINANCIAL_KEY_PATTERN, REDACTED, SECRET_KEY_PATTERN, SECRET_PATTERNS } from './sanitize.mjs';
import { NON_SECRET_FIELDS } from './secret-patterns.mjs';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

const NON_SECRET_FIELD_NAMES = new Set(NON_SECRET_FIELDS);

export function findSecretLikeValues(value, path = '') {
  if (typeof value === 'string') {
    return SECRET_PATTERNS.some((pattern) => pattern.test(value)) ? [{ path, value }] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => findSecretLikeValues(entry, `${path}[${index}]`));
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, entry]) => {
      const childPath = path === '' ? key : `${path}.${key}`;
      // A short credential under a credential-named field escapes the
      // value-shape patterns; the sanitizer redacts it by field name, so a
      // captured fixture carries `<redacted>` there and anything else fails.
      if (
        typeof entry === 'string' &&
        entry.length > 0 &&
        entry !== REDACTED &&
        SECRET_KEY_PATTERN.test(key) &&
        !NON_SECRET_FIELD_NAMES.has(key)
      ) {
        return [{ path: childPath, value: entry }];
      }
      if (
        (typeof entry === 'number' || typeof entry === 'string') &&
        FINANCIAL_KEY_PATTERN.test(key) &&
        Number(entry) !== 0
      ) {
        return [{ path: childPath, value: entry }];
      }
      return findSecretLikeValues(entry, childPath);
    });
  }
  return [];
}

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function main() {
  const root = resolve(repoRoot, 'src', 'test', 'fixtures');
  let files;
  try {
    files = walk(root);
  } catch (error) {
    console.error(`Fixture guard failed: could not read ${root}: ${String(error)}`);
    process.exit(1);
  }
  if (files.length === 0) {
    console.error('Fixture guard failed: no fixture files found.');
    process.exit(1);
  }

  const failures = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    for (const hit of findSecretLikeValues(parsed)) {
      failures.push(`${relative(repoRoot, file)} → ${hit.path}`);
    }
  }

  if (failures.length > 0) {
    console.error('Fixture guard failed: a committed fixture contains a secret-shaped value.');
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  console.log(`Fixture guard OK: ${files.length} files scanned.`);
}

if (process.argv[1]?.endsWith('guard-fixtures.mjs')) main();
