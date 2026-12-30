import { describe, expect, it } from 'vitest';
import { buildProposalUrls, diffEntry, proposalFields } from './bestpractices-proposal.mjs';

const ENTRY = {
  name: 'VSC-plugin-quota-deck',
  maintained_status: 'Met',
  maintained_justification: 'The project is actively maintained: v0.5.0 was released on 2026-12-30.',
  version_semver_status: 'Met',
  version_semver_justification: 'Releases use Semantic Versioning: 0.5.0.',
  tests_are_added_status: 'Met',
  tests_are_added_justification: 'Recent changes add tests: v0.5.0 added tests for the new providers.',
};

describe('proposalFields', () => {
  it('lists metadata and non-empty justification fields in entry order', () => {
    expect(proposalFields({ ...ENTRY, description: 'A quota monitor.', license: 'Apache-2.0' })).toEqual([
      'name',
      'maintained_justification',
      'version_semver_justification',
      'tests_are_added_justification',
      'description',
      'license',
    ]);
  });

  it('skips blank and non-string values', () => {
    expect(
      proposalFields({ name: '', description: 7, license: 'Apache-2.0', a_justification: '', b_justification: 7, c_justification: 'x' }),
    ).toEqual(['license', 'c_justification']);
  });

  it('covers the metadata fields that differ from the live entry', () => {
    const live = {
      name: 'VSC-plugin-quota-deck',
      license: 'MIT',
      maintained_justification: ENTRY.maintained_justification,
    };
    const local = {
      ...ENTRY,
      license: 'Apache-2.0',
      description: 'A read-only quota monitor for MiniMax, DeepSeek, Qwen, GLM, Kimi and Moonshot.',
    };
    expect(diffEntry(live, local, proposalFields(local))).toEqual([
      'version_semver_justification',
      'tests_are_added_justification',
      'license',
      'description',
    ]);
  });
});

describe('diffEntry', () => {
  it('keeps only fields whose local value differs from the live entry', () => {
    const live = {
      name: ENTRY.name,
      maintained_justification: ENTRY.maintained_justification,
      version_semver_justification: 'Releases use Semantic Versioning: 0.4.35.',
    };
    expect(diffEntry(live, ENTRY, proposalFields(ENTRY))).toEqual([
      'version_semver_justification',
      'tests_are_added_justification',
    ]);
  });

  it('treats a field the live entry lacks as different', () => {
    expect(diffEntry({}, ENTRY, proposalFields(ENTRY))).toEqual(proposalFields(ENTRY));
  });
});

describe('buildProposalUrls', () => {
  it('builds one URL with overrides first and encoded values', () => {
    const urls = buildProposalUrls(ENTRY, ['version_semver_justification'], { project: 18386 });
    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(/^https:\/\/www\.bestpractices\.dev\/projects\/18386\/passing\/edit\?/);
    expect(urls[0]).toContain(
      'overrides=version_semver_justification&' +
        'version_semver_justification=' +
        encodeURIComponent(ENTRY.version_semver_justification),
    );
    expect(urls[0].length).toBeLessThanOrEqual(2000);
  });

  it('splits large field sets so every URL stays within the limit', () => {
    const long = 'x'.repeat(600);
    const entry = {
      a_justification: long,
      b_justification: long,
      c_justification: long,
      d_justification: long,
    };
    const fields = ['a_justification', 'b_justification', 'c_justification', 'd_justification'];
    const urls = buildProposalUrls(entry, fields, { maxLength: 2000 });

    expect(urls.length).toBeGreaterThan(1);
    for (const url of urls) {
      expect(url.length).toBeLessThanOrEqual(2000);
      expect(url).toContain('overrides=');
    }
    const covered = urls.flatMap((url) =>
      url.split('overrides=')[1]!.split('&')[0]!.split(','),
    );
    expect([...covered].sort()).toEqual([...fields].sort());
    expect(new Set(covered).size).toBe(fields.length);
  });

  it('throws when a single field cannot fit the limit', () => {
    const entry = { a_justification: 'x'.repeat(2500) };
    expect(() => buildProposalUrls(entry, ['a_justification'], { maxLength: 2000 })).toThrow(
      /cannot fit/i,
    );
  });

  it('splits the stale 0.5.0 field set within the length limit, covering each field once', () => {
    const live = Object.fromEntries(
      proposalFields(ENTRY).map((field) => [field, 'stale v0.4.35 text']),
    );
    const local = {
      ...ENTRY,
      release_notes_justification: 'Notes: https://github.com/AlexMultiAgent/VSC-plugin-quota-deck/releases/tag/v0.5.0',
      release_notes_vulns_justification: 'v0.5.0 fixed no publicly known vulnerability.',
      tests_are_added_justification: 'v0.5.0 tests. ' + 'y'.repeat(1800),
    };
    const fields = diffEntry(live, local, proposalFields(local));
    const urls = buildProposalUrls(local, fields, { maxLength: 2000 });
    expect(urls.length).toBeGreaterThan(1);
    for (const url of urls) expect(url.length).toBeLessThanOrEqual(2000);
  });
});
