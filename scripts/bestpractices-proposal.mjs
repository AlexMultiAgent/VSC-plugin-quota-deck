// Generate automation-proposal URLs for the OpenSSF Best Practices entry.
//
// The badge app's supported automation (docs/automation-proposals.md in
// ossf/best-practices-badge) encodes proposed answers as query parameters in
// a project edit URL: an authorized user opens the URL, reviews the
// highlighted proposals, and saves. Proposals only fill *empty* fields by
// default, so this script always sends `overrides=` with the field names —
// without it a release update over existing values is silently ignored.
//
// Usage:
//   node scripts/bestpractices-proposal.mjs            # diff against the live entry
//   node scripts/bestpractices-proposal.mjs --all      # propose every metadata and justification field
//   node scripts/bestpractices-proposal.mjs --project 18386 --max-length 2000
//
// Open the printed URLs one at a time in a browser logged in as the entry
// owner; review the highlighted values and save each URL before opening the
// next (the site's own recommendation).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_PROJECT = 18386;
export const DEFAULT_SECTION = 'passing';
export const DEFAULT_MAX_LENGTH = 2000;

// Metadata fields a proposal may update; keys not ending in _justification
// must be listed explicitly because the edit form names them directly.
const METADATA_PROPOSAL_KEYS = new Set([
  'name',
  'description',
  'license',
  'implementation_languages',
  'homepage_url',
  'repo_url',
]);

/** The metadata and justification fields this script proposes, in entry order. */
export function proposalFields(entry) {
  return Object.keys(entry).filter(
    (key) =>
      (key.endsWith('_justification') || METADATA_PROPOSAL_KEYS.has(key)) &&
      typeof entry[key] === 'string' &&
      entry[key] !== '',
  );
}

/** The proposal fields whose local value differs from the live entry. */
export function diffEntry(live, local, fields) {
  return fields.filter((field) => local[field] !== live[field]);
}

function proposalUrl(local, fields, project, section) {
  const overrides = `overrides=${fields.join(',')}`;
  const values = fields.map((field) => `${field}=${encodeURIComponent(local[field])}`);
  return `https://www.bestpractices.dev/projects/${project}/${section}/edit?${[overrides, ...values].join('&')}`;
}

/**
 * Pack the fields into proposal URLs, each no longer than `maxLength`
 * characters (the site accepts long URLs, but terminals and some tools
 * truncate around 2,000). Every field lands in exactly one URL, and every
 * URL leads with `overrides=` so a truncated tail cannot lose it.
 */
export function buildProposalUrls(local, fields, options = {}) {
  const { project = DEFAULT_PROJECT, section = DEFAULT_SECTION, maxLength = DEFAULT_MAX_LENGTH } =
    options;
  const urls = [];
  let current = [];
  for (const field of fields) {
    // The encoded URL is the truth: percent-encoding can expand a value well
    // past its raw length, so the packer measures the real proposal URL.
    const alone = proposalUrl(local, [field], project, section);
    if (alone.length > maxLength) {
      throw new Error(
        `field ${field} cannot fit a ${maxLength}-character proposal URL; ` +
          'split the justification text or raise --max-length',
      );
    }
    if (current.length === 0) {
      current = [field];
      continue;
    }
    const extended = proposalUrl(local, [...current, field], project, section);
    if (extended.length > maxLength) {
      urls.push(proposalUrl(local, current, project, section));
      current = [field];
    } else {
      current = candidate(current, field);
    }
  }
  if (current.length > 0) urls.push(proposalUrl(local, current, project, section));
  return urls;
}

/** The next candidate list: fields are never reordered or dropped. */
function candidate(fields, field) {
  return [...fields, field];
}

async function fetchLive(project) {
  // This site is intermittently unreachable from some networks; a few
  // patient retries usually land. A save-to-file fallback stays available
  // through --live-file for the times they do not.
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`https://www.bestpractices.dev/projects/${project}.json`);
      if (!response.ok) throw new Error(`bestpractices.dev returned HTTP ${response.status}`);
      return response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 3_000));
    }
  }
  throw new Error(
    `could not reach bestpractices.dev (${lastError.message}). ` +
      `Save it with: curl -sSL https://www.bestpractices.dev/projects/${project}.json -o live.json, ` +
      'then rerun with --live-file live.json',
  );
}

function argument(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1 || index === process.argv.length - 1) return undefined;
  return process.argv[index + 1];
}

export async function main({
  argv = process.argv,
  read = (path) => readFileSync(path, 'utf8'),
  fetchImpl = fetchLive,
  stdout = console.log,
} = {}) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const local = JSON.parse(read(join(root, '.bestpractices.json')));
  const project = Number(argument('project') ?? DEFAULT_PROJECT);
  const all = argv.includes('--all');
  const liveFile = argument('live-file');
  const maxLength = Number(argument('max-length') ?? DEFAULT_MAX_LENGTH);

  const live = liveFile === undefined ? await fetchImpl(project) : JSON.parse(read(liveFile));
  const fields = all ? proposalFields(local) : diffEntry(live, local, proposalFields(local));
  if (fields.length === 0) {
    stdout('Entry already matches the local .bestpractices.json — nothing to propose.');
    return;
  }

  const urls = buildProposalUrls(local, fields, { project, maxLength });
  stdout(`${fields.length} stale field(s) → ${urls.length} proposal URL(s).`);
  stdout('Open each URL in a browser logged in as the entry owner, review the');
  stdout('highlighted values, and SAVE before opening the next one.');
  urls.forEach((url, index) => stdout(`\n[${index + 1}/${urls.length}] ${url}`));
}

if (process.argv[1]?.endsWith('bestpractices-proposal.mjs')) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
