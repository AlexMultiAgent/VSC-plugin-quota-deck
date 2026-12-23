import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findSecretLikeValues } from './guard-fixtures.mjs';

const scriptsDir = dirname(fileURLToPath(import.meta.url));

describe('fixture guard entry point', () => {
  it('finds the committed fixtures even when launched from another directory', () => {
    const output = execFileSync(
      process.execPath,
      [resolve(scriptsDir, 'guard-fixtures.mjs')],
      { cwd: scriptsDir, encoding: 'utf8' },
    );
    const match = /Fixture guard OK: (\d+) files scanned\./.exec(output);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBeGreaterThan(0);
  });
});

describe('findSecretLikeValues', () => {
  it('finds nothing in a clean payload', () => {
    expect(findSecretLikeValues({ model: 'MiniMax-M2', count: 12 })).toEqual([]);
  });

  it('finds an api key', () => {
    const found = findSecretLikeValues({ header: 'sk-abcdef0123456789abcdef' });
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe('header');
  });

  it('finds a long hex token', () => {
    expect(findSecretLikeValues({ value: 'f'.repeat(48) })).toHaveLength(1);
  });

  it('finds a cookie header value', () => {
    expect(findSecretLikeValues({ Cookie: 'sessionId=abcdef0123456789' })).toHaveLength(1);
  });

  it('reports the path of a nested match', () => {
    const found = findSecretLikeValues({ list: [{ id: 'a'.repeat(40) }] });
    expect(found[0]!.path).toBe('list[0].id');
  });

  it('rejects non-zero financial values in a fixture', () => {
    const found = findSecretLikeValues({ balance_infos: [{ total_balance: '28.53' }] });
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe('balance_infos[0].total_balance');
  });
});

describe('findSecretLikeValues credential field names', () => {
  it('flags a short credential under a credential-named field', () => {
    expect(findSecretLikeValues({ api_key: 'abc' })).toHaveLength(1);
  });

  it('accepts a redacted credential field', () => {
    expect(findSecretLikeValues({ api_key: '<redacted>', access_token: '<redacted>' })).toEqual([]);
  });

  it('keeps the token-count exception', () => {
    expect(findSecretLikeValues({ consume_token: '120' })).toEqual([]);
  });
});
