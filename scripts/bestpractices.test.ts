/**
 * Checks on `.bestpractices.json`, the OpenSSF Best Practices self-attestation.
 *
 * The badge app reads this file from the repository root and uses it to fill
 * in the edit form for the project entry. It is the reviewable record of the
 * answers behind the badge, so it has to stay in step with the repository: a
 * justification that points at a file or a workflow that has since moved
 * would make the attestation wrong.
 *
 * The rules below are a snapshot of the badge app's Passing level, taken from
 * `criteria/criteria.yml` in ossf/best-practices-badge. Refresh it when the
 * badge app changes its criteria; the badge app's own criteria file is the
 * source of truth.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const data = JSON.parse(readFileSync(resolve(root, '.bestpractices.json'), 'utf8')) as Record<
  string,
  unknown
>;

const METADATA_FIELDS = [
  'name',
  'description',
  'license',
  'implementation_languages',
  'homepage_url',
  'repo_url',
] as const;

type Category = 'MUST' | 'SHOULD' | 'SUGGESTED';

/** criterion key -> [category, na allowed, met URL required] */
const CRITERIA: Record<string, readonly [Category, boolean, boolean]> = {
  build: ['MUST', true, false],
  build_common_tools: ['SUGGESTED', true, false],
  build_floss_tools: ['SHOULD', true, false],
  contribution: ['MUST', false, true],
  contribution_requirements: ['SHOULD', false, true],
  crypto_call: ['SHOULD', true, false],
  crypto_floss: ['MUST', true, false],
  crypto_keylength: ['MUST', true, false],
  crypto_password_storage: ['MUST', true, false],
  crypto_pfs: ['SHOULD', true, false],
  crypto_published: ['MUST', true, false],
  crypto_random: ['MUST', true, false],
  crypto_weaknesses: ['SHOULD', true, false],
  crypto_working: ['MUST', true, false],
  delivery_mitm: ['MUST', false, false],
  delivery_unsigned: ['MUST', false, false],
  description_good: ['MUST', false, false],
  discussion: ['MUST', false, false],
  documentation_basics: ['MUST', true, false],
  documentation_interface: ['MUST', true, false],
  dynamic_analysis: ['SUGGESTED', false, false],
  dynamic_analysis_enable_assertions: ['SUGGESTED', false, false],
  dynamic_analysis_fixed: ['MUST', true, false],
  dynamic_analysis_unsafe: ['SUGGESTED', true, false],
  english: ['SHOULD', false, false],
  enhancement_responses: ['SHOULD', false, false],
  floss_license: ['MUST', false, false],
  floss_license_osi: ['SUGGESTED', false, false],
  interact: ['MUST', false, false],
  know_common_errors: ['MUST', false, false],
  know_secure_design: ['MUST', false, false],
  license_location: ['MUST', false, true],
  maintained: ['MUST', false, false],
  no_leaked_credentials: ['MUST', false, false],
  release_notes: ['MUST', true, true],
  release_notes_vulns: ['MUST', true, false],
  repo_distributed: ['SUGGESTED', false, false],
  repo_interim: ['MUST', false, false],
  repo_public: ['MUST', false, false],
  repo_track: ['MUST', false, false],
  report_archive: ['MUST', false, true],
  report_process: ['MUST', false, true],
  report_responses: ['MUST', false, false],
  report_tracker: ['SHOULD', false, false],
  sites_https: ['MUST', false, false],
  static_analysis: ['MUST', true, false],
  static_analysis_common_vulnerabilities: ['SUGGESTED', true, false],
  static_analysis_fixed: ['MUST', true, false],
  static_analysis_often: ['SUGGESTED', true, false],
  test: ['MUST', false, false],
  test_continuous_integration: ['SUGGESTED', false, false],
  test_invocation: ['SHOULD', false, false],
  test_most: ['SUGGESTED', false, false],
  test_policy: ['MUST', false, false],
  tests_are_added: ['MUST', false, false],
  tests_documented_added: ['SUGGESTED', false, false],
  version_semver: ['SUGGESTED', false, false],
  version_tags: ['SUGGESTED', false, false],
  version_unique: ['MUST', false, false],
  vulnerabilities_critical_fixed: ['SHOULD', false, false],
  vulnerabilities_fixed_60_days: ['MUST', false, false],
  vulnerability_report_private: ['MUST', true, true],
  vulnerability_report_process: ['MUST', false, true],
  vulnerability_report_response: ['MUST', true, false],
  warnings: ['MUST', true, false],
  warnings_fixed: ['MUST', true, false],
  warnings_strict: ['SUGGESTED', true, false],
};

const VALID_STATUSES = new Set(['Met', 'Unmet', 'N/A', '?']);
const URL_PATTERN = /https?:\/\/[^/. ]+\.[^ ]/;
const BLOB_PATH_PATTERN = /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/([^#?]+)/;

const entries = Object.entries(data);
const text = (key: string): string => {
  const value = data[key];
  return typeof value === 'string' ? value : '';
};

describe('bestpractices self-attestation', () => {
  it('is a flat object of strings', () => {
    for (const [key, value] of entries) {
      expect(typeof key).toBe('string');
      expect(typeof value, key).toBe('string');
    }
  });

  it('answers every passing criterion', () => {
    for (const key of Object.keys(CRITERIA)) {
      expect(data, key).toHaveProperty(`${key}_status`);
      expect(data, key).toHaveProperty(`${key}_justification`);
    }
  });

  it('has no unknown fields', () => {
    const known = new Set<string>(METADATA_FIELDS);
    for (const key of Object.keys(CRITERIA)) {
      known.add(`${key}_status`);
      known.add(`${key}_justification`);
    }
    expect(Object.keys(data).filter((key) => !known.has(key))).toEqual([]);
  });

  it('fills every metadata field', () => {
    for (const field of METADATA_FIELDS) {
      expect(text(field).trim(), field).not.toBe('');
    }
  });

  it('uses valid statuses', () => {
    for (const key of Object.keys(CRITERIA)) {
      expect(VALID_STATUSES.has(text(`${key}_status`)), key).toBe(true);
    }
  });

  it('uses N/A only where it is allowed', () => {
    for (const [key, [, naAllowed]] of Object.entries(CRITERIA)) {
      if (text(`${key}_status`) === 'N/A') {
        expect(naAllowed, `${key} may not be N/A`).toBe(true);
      }
    }
  });

  it('explains every N/A', () => {
    for (const key of Object.keys(CRITERIA)) {
      if (text(`${key}_status`) === 'N/A') {
        expect(text(`${key}_justification`).trim(), key).not.toBe('');
      }
    }
  });

  it('gives Met criteria that need a URL one', () => {
    for (const [key, [, , urlRequired]] of Object.entries(CRITERIA)) {
      if (urlRequired && text(`${key}_status`) === 'Met') {
        expect(URL_PATTERN.test(text(`${key}_justification`)), key).toBe(true);
      }
    }
  });

  it('explains every Unmet SHOULD criterion', () => {
    for (const [key, [category]] of Object.entries(CRITERIA)) {
      if (category === 'SHOULD' && text(`${key}_status`) === 'Unmet') {
        expect(text(`${key}_justification`).trim(), key).not.toBe('');
      }
    }
  });

  it('keeps every MUST criterion Met or N/A', () => {
    for (const [key, [category]] of Object.entries(CRITERIA)) {
      if (category === 'MUST') {
        expect(['Met', 'N/A'], key).toContain(text(`${key}_status`));
      }
    }
  });

  it('does not point at a repository file that has moved or gone', () => {
    for (const key of Object.keys(CRITERIA)) {
      const justification = text(`${key}_justification`);
      for (const url of justification.match(/https?:\/\/\S+/g) ?? []) {
        const match = BLOB_PATH_PATTERN.exec(url);
        if (!match) continue;
        expect(existsSync(resolve(root, match[1]!)), `${key}: ${match[1]}`).toBe(true);
      }
    }
  });

  it('uses the exact repository URLs Scorecard queries', () => {
    expect(text('repo_url')).toBe('https://github.com/AlexMultiAgent/VSC-plugin-quota-deck');
    expect(text('homepage_url')).toBe('https://github.com/AlexMultiAgent/VSC-plugin-quota-deck');
  });

  it('names the current release version in the release justifications', () => {
    const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      version: string;
    };
    for (const key of [
      'maintained',
      'version_unique',
      'version_semver',
      'version_tags',
      'release_notes',
      'release_notes_vulns',
      'tests_are_added',
    ]) {
      expect(text(`${key}_justification`), key).toContain(manifest.version);
    }
  });
});
