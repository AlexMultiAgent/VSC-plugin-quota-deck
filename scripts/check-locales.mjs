import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

/**
 * Every manifest bundle VS Code can pick by display language. `package.nls.json`
 * is the default, and each `package.nls.<locale>.json` must carry the same key
 * set, or a setting renders as a raw `%placeholder%` for that locale.
 */
const bundles = readdirSync(root)
  .filter((file) => /^package\.nls(\.[a-z-]+)?\.json$/.test(file))
  .sort();

const englishFile = 'package.nls.json';
const english = JSON.parse(readFileSync(resolve(root, englishFile), 'utf8'));
const englishKeys = Object.keys(english).sort();

let failed = false;
for (const file of bundles) {
  if (file === englishFile) continue;
  const bundle = JSON.parse(readFileSync(resolve(root, file), 'utf8'));
  const keys = Object.keys(bundle).sort();
  const missing = englishKeys.filter((key) => !(key in bundle));
  const extra = keys.filter((key) => !(key in english));
  if (missing.length > 0 || extra.length > 0) {
    failed = true;
    console.error(`${file} does not match ${englishFile}.`);
    if (missing.length > 0) console.error(`  missing: ${missing.join(', ')}`);
    if (extra.length > 0) console.error(`  extra: ${extra.join(', ')}`);
  }
}

const manifest = readFileSync(resolve(root, 'package.json'), 'utf8');
const placeholders = [...manifest.matchAll(/"%([^%]+)%"/g)].map((match) => match[1]);
const unresolved = placeholders.filter((key) => !(key in english));
if (unresolved.length > 0) {
  failed = true;
  console.error(`Unresolved manifest placeholders: ${unresolved.join(', ')}`);
}

if (failed) process.exit(1);

console.log(
  `Locale keys OK: ${englishKeys.length} keys in ${bundles.length} bundles (${bundles.join(', ')}).`,
);
