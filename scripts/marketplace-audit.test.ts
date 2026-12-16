import { describe, expect, it } from 'vitest';
import {
  AUDIT_QUERIES,
  EXTENSION_ID,
  assessFreshness,
  buildDetailBody,
  buildSearchBody,
  formatReport,
  queriesFrom,
  readDetail,
  readSearch,
  toEntry,
} from './marketplace-audit.mjs';

const ours = {
  publisher: { publisherName: 'alexmultiagent' },
  extensionName: 'quota-deck',
  displayName: 'QuotaDeck CN',
  lastUpdated: '2026-11-23T09:20:32.31+00:00',
  versions: [{ version: '0.4.6' }],
  tags: ['quota'],
  statistics: [{ statisticName: 'install', value: 2 }],
};

const other = {
  publisher: { publisherName: 'someone' },
  extensionName: 'quota-thing',
  displayName: 'Quota Thing',
  lastUpdated: '2026-12-03T20:00:00.00+00:00',
  versions: [{ version: '1.0.0' }],
  tags: [],
  statistics: [{ statisticName: 'install', value: 40 }],
};

const searchJson = (extensions) => ({
  results: [{ extensions }],
});

describe('marketplace audit request bodies', () => {
  it('asks the detail endpoint for the exact extension id', () => {
    const body = buildDetailBody();
    expect(body.filters[0].criteria).toEqual([
      { filterType: 8, value: 'Microsoft.VisualStudio.Code' },
      { filterType: 7, value: EXTENSION_ID },
    ]);
    expect(body.flags).toBe(918);
  });

  it('asks the search endpoint for the query text', () => {
    const body = buildSearchBody('glm quota', 20);
    expect(body.filters[0].criteria[1]).toEqual({ filterType: 10, value: 'glm quota' });
    expect(body.filters[0].pageSize).toBe(20);
  });
});

describe('marketplace audit parsing', () => {
  it('reads the fields the fresh listing carries', () => {
    const json = searchJson([{ ...ours, tags: ['quota', 'glm coding plan'], statistics: [{ statisticName: 'install', value: 15 }] }]);
    expect(readDetail(json)).toMatchObject({
      version: '0.4.6',
      tags: ['quota', 'glm coding plan'],
      installs: 15,
    });
  });

  it('tolerates a payload without versions or statistics', () => {
    expect(toEntry({ publisher: { publisherName: 'p' }, extensionName: 'e' })).toMatchObject({
      id: 'p.e',
      version: undefined,
      tags: [],
      installs: undefined,
    });
    expect(toEntry({})).toBeUndefined();
  });

  it('ranks the extension in search results and reports the newest entry', () => {
    const search = readSearch(searchJson([other, ours]), EXTENSION_ID);
    expect(search.rank).toBe(2);
    expect(search.ours?.version).toBe('0.4.6');
    expect(new Date(search.newestTimestamp).toISOString()).toBe('2026-12-03T20:00:00.000Z');
  });

  it('reports no rank when the extension is absent', () => {
    const search = readSearch(searchJson([other]), EXTENSION_ID);
    expect(search.rank).toBeNull();
    expect(search.ours).toBeUndefined();
  });
});

describe('marketplace index freshness', () => {
  const entry = (version) => ({ id: EXTENSION_ID, displayName: 'QuotaDeck CN', version, lastUpdated: '2026-12-16T16:42:04.34Z', tags: [], installs: 15 });

  it('treats matching versions as fresh', () => {
    expect(assessFreshness(entry('0.4.31'), entry('0.4.31'))).toEqual({
      fresh: true,
      reason: 'search snapshot matches listing 0.4.31',
    });
  });

  it('names both versions when the search index lags the listing', () => {
    const verdict = assessFreshness(entry('0.4.31'), { ...entry('0.4.6'), lastUpdated: '2026-11-23T09:20:32.31+00:00' });
    expect(verdict.fresh).toBe(false);
    expect(verdict.reason).toContain('0.4.6');
    expect(verdict.reason).toContain('0.4.31');
  });

  it('is not fresh when either side is missing', () => {
    expect(assessFreshness(undefined, entry('0.4.6')).fresh).toBe(false);
    expect(assessFreshness(entry('0.4.31'), undefined).fresh).toBe(false);
  });
});

describe('marketplace audit queries and report', () => {
  it('puts the probe queries first and dedupes keywords case-insensitively', () => {
    const queries = queriesFrom(['Quota Monitor', 'custom word', 'custom WORD']);
    expect(queries[0]).toBe(AUDIT_QUERIES[0]);
    expect(queries).toContain('custom word');
    expect(queries.filter((query) => query.toLowerCase() === 'custom word')).toHaveLength(1);
  });

  it('prints the stale verdict and the rank table', () => {
    const report = formatReport({
      listing: { ...ours, version: '0.4.31', tags: ['a', 'b', 'c'] },
      searchSnapshot: ours,
      fresh: false,
      freshness: 'search index serves 0.4.6 while the listing is 0.4.31',
      indexNewestLastUpdated: '2026-12-03T20:00:00.000Z',
      ranks: [
        { query: 'glm quota', rank: null, count: 10 },
        { query: 'minimax balance', rank: 1, count: 10 },
      ],
    });
    expect(report).toContain('Freshness: STALE');
    expect(report).toContain('   1  minimax balance');
    expect(report).toContain('   -  glm quota');
  });
});
