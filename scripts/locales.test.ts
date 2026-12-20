import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

function readJson(relative: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(root, relative), 'utf8')) as Record<string, unknown>;
}

const manifestBundles = readdirSync(root)
  .filter((file) => /^package\.nls(\.[a-z-]+)?\.json$/.test(file))
  .sort();

const expectedBundles = [
  'package.nls.json',
  'package.nls.az.json',
  'package.nls.es.json',
  'package.nls.fr.json',
  'package.nls.ja.json',
  'package.nls.ko.json',
  'package.nls.nl.json',
  'package.nls.pt-br.json',
  'package.nls.tr.json',
  'package.nls.zh-cn.json',
  'package.nls.zh-tw.json',
].sort();

describe('marketplace localization', () => {
  it('ships a manifest bundle for every supported locale', () => {
    expect(manifestBundles).toEqual(expectedBundles);
  });

  it('resolves the extension name and description from package.nls', () => {
    const manifest = readJson('package.json');
    const english = readJson('package.nls.json');
    const chinese = readJson('package.nls.zh-cn.json');

    expect(manifest.displayName).toBe('%extension.displayName%');
    expect(manifest.description).toBe('%extension.description%');
    expect(english['extension.displayName']).toEqual(expect.any(String));
    expect(english['extension.description']).toEqual(expect.any(String));
    expect(chinese['extension.displayName']).toEqual(expect.any(String));
    expect(chinese['extension.description']).toEqual(expect.any(String));
    expect(chinese['extension.description']).not.toBe(english['extension.description']);
  });

  it('carries the same keys in every manifest bundle', () => {
    const english = readJson('package.nls.json');
    const englishKeys = Object.keys(english).sort();

    for (const file of manifestBundles) {
      if (file === 'package.nls.json') continue;
      const bundle = readJson(file);
      expect(Object.keys(bundle).sort()).toEqual(englishKeys);
      expect(bundle['extension.description']).not.toBe(english['extension.description']);
      for (const value of Object.values(bundle)) {
        expect(typeof value).toBe('string');
        expect((value as string).length).toBeGreaterThan(0);
      }
    }
  });
});
