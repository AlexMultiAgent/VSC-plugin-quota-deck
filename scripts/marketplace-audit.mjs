/**
 * Live VS Code Marketplace discovery audit.
 *
 * The gallery's text search and its extension-detail endpoint can disagree:
 * the detail query answers from the live listing while the search index can
 * serve a stale snapshot. This script compares the two, reports how fresh the
 * index looks, and ranks the extension for the queries its keywords target,
 * so a keyword rotation is only measured against a fresh index.
 *
 * Run: node scripts/marketplace-audit.mjs [--json]
 * Exits 2 when the search snapshot lags the listing, so a stale index is visible to a caller.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXTENSION_ID = 'alexmultiagent.quota-deck';
export const SNAPSHOT_QUERY = 'QuotaDeck CN';
export const GALLERY_URL =
  'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery';
export const GALLERY_HEADERS = {
  Accept: 'application/json;api-version=3.0-preview.1',
  'Content-Type': 'application/json',
};
/** Latest version only + statistics + version properties + categories and tags. */
export const GALLERY_FLAGS = 918;

/** Queries users type for this category, plus the zero-result probes. */
export const AUDIT_QUERIES = [
  'quota monitor',
  'quota tracker',
  'usage tracker',
  'minimax quota',
  'minimax balance',
  'minimax token plan',
  'deepseek balance',
  'deepseek quota',
  'qwen quota',
  'qwen balance',
  'qwen token plan',
  'glm quota',
  'glm coding plan',
  'zhipu quota',
  'kimi quota',
  'kimi balance',
  'kimi coding plan',
  'moonshot quota',
  'moonshot balance',
  'kimi 额度',
  'kimi 余额',
  'moonshot 额度',
  'coding plan usage',
  'llm usage tracker',
  'ai quota',
  '额度监控',
  '余额监控',
  '用量监控',
  '配额监控',
  '千问',
  '千问额度',
  '大模型额度',
  '百炼',
  '通义千问',
  '深度求索',
  '智谱',
  '智谱额度',
];

export function buildDetailBody(id = EXTENSION_ID) {
  return {
    filters: [
      {
        criteria: [
          { filterType: 8, value: 'Microsoft.VisualStudio.Code' },
          { filterType: 7, value: id },
        ],
        pageNumber: 1,
        pageSize: 1,
        sortBy: 0,
        sortOrder: 0,
      },
    ],
    assetTypes: [],
    flags: GALLERY_FLAGS,
  };
}

export function buildSearchBody(query, pageSize = 50) {
  return {
    filters: [
      {
        criteria: [
          { filterType: 8, value: 'Microsoft.VisualStudio.Code' },
          { filterType: 10, value: query },
        ],
        pageNumber: 1,
        pageSize,
        sortBy: 0,
        sortOrder: 0,
      },
    ],
    assetTypes: [],
    flags: GALLERY_FLAGS,
  };
}

function installedCount(statistics) {
  if (!Array.isArray(statistics)) return undefined;
  return statistics.find((entry) => entry.statisticName === 'install')?.value;
}

export function toEntry(extension) {
  const publisher = extension?.publisher?.publisherName;
  if (!extension || !publisher || !extension.extensionName) return undefined;
  const versions = Array.isArray(extension.versions) ? extension.versions : [];
  return {
    id: `${publisher}.${extension.extensionName}`,
    displayName: extension.displayName,
    version: versions[0]?.version,
    lastUpdated: extension.lastUpdated,
    tags: Array.isArray(extension.tags) ? extension.tags : [],
    installs: installedCount(extension.statistics),
  };
}

export function readDetail(json, id = EXTENSION_ID) {
  const extensions = json?.results?.[0]?.extensions ?? [];
  return extensions.map(toEntry).find((entry) => entry?.id === id);
}

function timestampOf(entry) {
  const parsed = Date.parse(entry?.lastUpdated ?? '');
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function readSearch(json, id = EXTENSION_ID) {
  const extensions = json?.results?.[0]?.extensions ?? [];
  const entries = extensions.map(toEntry).filter(Boolean);
  const index = entries.findIndex((entry) => entry.id === id);
  let newestTimestamp;
  for (const entry of entries) {
    const parsed = timestampOf(entry);
    if (parsed !== undefined && (newestTimestamp === undefined || parsed > newestTimestamp)) {
      newestTimestamp = parsed;
    }
  }
  return {
    entries,
    rank: index === -1 ? null : index + 1,
    ours: index === -1 ? undefined : entries[index],
    newestTimestamp,
  };
}

export function assessFreshness(detail, searchEntry) {
  if (!detail) return { fresh: false, reason: 'listing not found' };
  if (!searchEntry) return { fresh: false, reason: 'extension absent from search results' };
  if (detail.version === searchEntry.version) {
    return { fresh: true, reason: `search snapshot matches listing ${detail.version}` };
  }
  return {
    fresh: false,
    reason:
      `search index serves ${searchEntry.version} (${searchEntry.lastUpdated}) ` +
      `while the listing is ${detail.version} (${detail.lastUpdated})`,
  };
}

export function queriesFrom(keywords, extra = AUDIT_QUERIES) {
  const seen = new Set();
  const queries = [];
  for (const raw of [...extra, ...keywords]) {
    const query = String(raw).trim();
    const key = query.toLowerCase();
    if (query === '' || seen.has(key)) continue;
    seen.add(key);
    queries.push(query);
  }
  return queries;
}

export async function fetchGallery(body, fetchImpl = fetch) {
  const response = await fetchImpl(GALLERY_URL, {
    method: 'POST',
    headers: GALLERY_HEADERS,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Marketplace returned HTTP ${response.status}`);
  return response.json();
}

export async function audit({ fetchImpl = fetch, keywords = [] } = {}) {
  const detail = readDetail(await fetchGallery(buildDetailBody(), fetchImpl));
  const snapshot = readSearch(
    await fetchGallery(buildSearchBody(SNAPSHOT_QUERY, 20), fetchImpl),
    EXTENSION_ID,
  );
  const freshness = assessFreshness(detail, snapshot.ours);
  let newestTimestamp = snapshot.newestTimestamp;
  const ranks = [];
  for (const query of queriesFrom(keywords)) {
    const search = readSearch(await fetchGallery(buildSearchBody(query), fetchImpl), EXTENSION_ID);
    ranks.push({ query, rank: search.rank, count: search.entries.length });
    if (
      search.newestTimestamp !== undefined &&
      (newestTimestamp === undefined || search.newestTimestamp > newestTimestamp)
    ) {
      newestTimestamp = search.newestTimestamp;
    }
  }
  return {
    listing: detail,
    searchSnapshot: snapshot.ours,
    fresh: freshness.fresh,
    freshness: freshness.reason,
    indexNewestLastUpdated:
      newestTimestamp === undefined ? undefined : new Date(newestTimestamp).toISOString(),
    ranks,
  };
}

export function formatReport(result) {
  const listing = result.listing;
  const snapshot = result.searchSnapshot;
  const lines = [
    `Listing: ${listing?.displayName ?? '(not found)'} ${listing?.version ?? ''} — updated ${listing?.lastUpdated ?? '?'} — ${listing?.tags.length ?? 0} tags — ${listing?.installs ?? '?'} installs`,
    snapshot
      ? `Search snapshot: ${snapshot.version} — updated ${snapshot.lastUpdated} — ${snapshot.tags.length} tags`
      : 'Search snapshot: (extension absent from search results)',
    `Freshness: ${result.fresh ? 'FRESH' : 'STALE'} — ${result.freshness}`,
    `Newest update seen in sampled search results: ${result.indexNewestLastUpdated ?? '(none)'}`,
    '',
    'Rank  Query',
  ];
  for (const row of result.ranks) {
    lines.push(`${row.rank === null ? '   -' : String(row.rank).padStart(4)}  ${row.query}`);
  }
  return lines.join('\n');
}

async function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const result = await audit({ keywords: manifest.keywords ?? [] });
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatReport(result));
  }
  if (!result.fresh) process.exitCode = 2;
}

if (process.argv[1]?.endsWith('marketplace-audit.mjs')) main();
