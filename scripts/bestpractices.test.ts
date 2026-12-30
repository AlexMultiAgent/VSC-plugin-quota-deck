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

/**
 * Silver-level criteria, same shape as CRITERIA: [category, naAllowed,
 * metUrlRequired], taken from criteria/criteria.yml level '1' of
 * ossf/best-practices-badge. A criterion may appear at both levels with a
 * stricter category at Silver (warnings_strict and dynamic_analysis_unsafe
 * become MUST); merging SILVER_CRITERIA over CRITERIA keeps the stricter rule.
 */
const SILVER_CRITERIA: Record<string, readonly [Category, boolean, boolean]> = {
  achieve_passing: ['MUST', false, false],
  contribution_requirements: ['MUST', false, true],
  dco: ['SHOULD', false, true],
  governance: ['MUST', false, true],
  code_of_conduct: ['MUST', false, true],
  roles_responsibilities: ['MUST', false, true],
  access_continuity: ['MUST', false, true],
  bus_factor: ['SHOULD', false, true],
  documentation_roadmap: ['MUST', false, true],
  documentation_architecture: ['MUST', true, true],
  documentation_security: ['MUST', true, true],
  documentation_quick_start: ['MUST', true, true],
  documentation_current: ['MUST', true, false],
  documentation_achievements: ['MUST', false, true],
  accessibility_best_practices: ['SHOULD', true, false],
  internationalization: ['SHOULD', true, false],
  sites_password_security: ['MUST', true, false],
  maintenance_or_update: ['MUST', true, false],
  report_tracker: ['MUST', true, false],
  vulnerability_report_credit: ['MUST', true, true],
  vulnerability_response_process: ['MUST', false, true],
  coding_standards: ['MUST', true, true],
  coding_standards_enforced: ['MUST', true, false],
  build_standard_variables: ['MUST', true, false],
  build_preserve_debug: ['SHOULD', true, false],
  build_non_recursive: ['MUST', true, false],
  build_repeatable: ['MUST', true, false],
  installation_common: ['MUST', true, false],
  installation_standard_variables: ['MUST', true, false],
  installation_development_quick: ['MUST', true, false],
  external_dependencies: ['MUST', true, true],
  dependency_monitoring: ['MUST', true, false],
  updateable_reused_components: ['MUST', true, false],
  interfaces_current: ['SHOULD', true, false],
  automated_integration_testing: ['MUST', false, false],
  regression_tests_added50: ['MUST', true, false],
  test_statement_coverage80: ['MUST', true, false],
  test_policy_mandated: ['MUST', true, false],
  tests_documented_added: ['MUST', true, false],
  warnings_strict: ['MUST', true, false],
  implement_secure_design: ['MUST', true, false],
  crypto_weaknesses: ['MUST', true, false],
  crypto_algorithm_agility: ['SHOULD', true, false],
  crypto_credential_agility: ['MUST', true, false],
  crypto_used_network: ['SHOULD', true, false],
  crypto_tls12: ['SHOULD', true, false],
  crypto_certificate_verification: ['MUST', true, false],
  crypto_verification_private: ['MUST', true, false],
  signed_releases: ['MUST', true, false],
  version_tags_signed: ['SUGGESTED', false, false],
  input_validation: ['MUST', true, false],
  hardening: ['SHOULD', true, false],
  assurance_case: ['MUST', false, true],
  static_analysis_common_vulnerabilities: ['MUST', true, false],
  dynamic_analysis_unsafe: ['MUST', true, false],
};

/** Passing criteria plus the stricter Silver rules for the same criterion id. */
const ALL_CRITERIA: Record<string, readonly [Category, boolean, boolean]> = {
  ...CRITERIA,
  ...SILVER_CRITERIA,
};
/**
 * Achievement criteria are tracked by the badge app as a status only
 * (`ACHIEVEMENT_STATUS_FIELDS` in the project model); the project has no
 * justification column for them, so `.bestpractices.json` carries only the
 * status and the badge app ignores anything else.
 */
const STATUS_ONLY_CRITERIA = new Set(['achieve_passing']);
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

  it('answers every passing and silver criterion', () => {
    for (const key of Object.keys(ALL_CRITERIA)) {
      expect(data, key).toHaveProperty(`${key}_status`);
      if (!STATUS_ONLY_CRITERIA.has(key)) {
        expect(data, key).toHaveProperty(`${key}_justification`);
      }
    }
  });

  it('has no unknown fields', () => {
    const known = new Set<string>(METADATA_FIELDS);
    for (const key of Object.keys(ALL_CRITERIA)) {
      known.add(`${key}_status`);
      if (!STATUS_ONLY_CRITERIA.has(key)) known.add(`${key}_justification`);
    }
    expect(Object.keys(data).filter((key) => !known.has(key))).toEqual([]);
  });

  it('fills every metadata field', () => {
    for (const field of METADATA_FIELDS) {
      expect(text(field).trim(), field).not.toBe('');
    }
  });

  it('uses valid statuses', () => {
    for (const key of Object.keys(ALL_CRITERIA)) {
      expect(VALID_STATUSES.has(text(`${key}_status`)), key).toBe(true);
    }
  });

  it('uses N/A only where it is allowed', () => {
    for (const [key, [, naAllowed]] of Object.entries(ALL_CRITERIA)) {
      if (text(`${key}_status`) === 'N/A') {
        expect(naAllowed, `${key} may not be N/A`).toBe(true);
      }
    }
  });

  it('explains every N/A', () => {
    for (const key of Object.keys(ALL_CRITERIA)) {
      if (text(`${key}_status`) === 'N/A') {
        expect(text(`${key}_justification`).trim(), key).not.toBe('');
      }
    }
  });

  it('gives Met criteria that need a URL one', () => {
    for (const [key, [, , urlRequired]] of Object.entries(ALL_CRITERIA)) {
      if (urlRequired && text(`${key}_status`) === 'Met') {
        expect(URL_PATTERN.test(text(`${key}_justification`)), key).toBe(true);
      }
    }
  });

  it('explains every Unmet SHOULD criterion', () => {
    for (const [key, [category]] of Object.entries(ALL_CRITERIA)) {
      if (category === 'SHOULD' && text(`${key}_status`) === 'Unmet') {
        expect(text(`${key}_justification`).trim(), key).not.toBe('');
      }
    }
  });

  it('keeps every MUST criterion Met or N/A', () => {
    for (const [key, [category]] of Object.entries(ALL_CRITERIA)) {
      if (category === 'MUST') {
        expect(['Met', 'N/A'], key).toContain(text(`${key}_status`));
      }
    }
  });

  it('gives every criterion a non-empty justification', () => {
    for (const key of Object.keys(ALL_CRITERIA)) {
      if (STATUS_ONLY_CRITERIA.has(key)) continue;
      expect(text(`${key}_justification`).trim(), key).not.toBe('');
    }
  });

  it('meets the badge app rule for every Silver criterion', () => {
    for (const [key, [category]] of Object.entries(SILVER_CRITERIA)) {
      const status = text(`${key}_status`);
      if (category === 'MUST') {
        expect(['Met', 'N/A'], key).toContain(status);
      } else if (category === 'SHOULD') {
        const enough =
          status === 'Met' ||
          status === 'N/A' ||
          (status === 'Unmet' && text(`${key}_justification`).trim().length >= 5);
        expect(enough, key).toBe(true);
      } else {
        expect(['Met', 'Unmet', 'N/A'], key).toContain(status);
      }
    }
  });

  it('does not point at a repository file that has moved or gone', () => {
    for (const key of Object.keys(ALL_CRITERIA)) {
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
