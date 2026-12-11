import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROVIDER_IDS } from '../src/core/types';

/**
 * The type system forces a new provider into every `Record<ProviderId, …>`
 * map, so a missing entry is a compile error. It says nothing about the
 * behavioural dispatches: a provider id that nobody wired up used to fall
 * through the overview dispatch and render as Qwen. These checks read the
 * sources as text and fail the build when a provider is missing from a
 * dispatch or from a map.
 *
 * Two assertion shapes are in play. The dispatch is a chain of comparisons,
 * so it is matched by the quoted `id === '…'` form. The maps spell
 * `minimax-cn` with quotes but `deepseek` without, so the map assertions
 * accept either form.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(relative: string): string {
  return readFileSync(join(root, relative), 'utf8');
}

describe('the provider contract', () => {
  it('gives every provider an explicit branch in the overview dispatch', () => {
    const source = read('src/presentation/overview/model.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`id === '${id}'`));
    }
  });

  it('fails loudly for a provider without a branch', () => {
    const source = read('src/presentation/overview/model.ts');
    expect(source).toContain('no overview item for provider');
  });

  it('lists every provider in the manifest enums', () => {
    const manifest = read('package.json');
    for (const id of PROVIDER_IDS) {
      expect(manifest).toContain(`"${id}"`);
    }
  });

  it('gives every provider a display name', () => {
    const source = read('src/presentation/display.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });

  it('gives every provider a segment label', () => {
    const source = read('src/presentation/statusBar.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });

  it('gives every provider an accent', () => {
    const source = read('src/presentation/dashboard/viewModel.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });
});
