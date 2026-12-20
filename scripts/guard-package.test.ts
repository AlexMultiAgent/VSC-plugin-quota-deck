import { describe, expect, it } from 'vitest';
import { activityIconFailure, forbiddenPackageEntry } from './package-contents.mjs';

describe('shipped-file guard', () => {
  it('rejects the tmp scratch directory and tmp-prefixed paths', () => {
    for (const entry of [
      'tmp',
      'tmp/',
      'tmp/probe-cache.mjs',
      'tmp/legacy-dtmp/qd-files.json',
      'tmp-abc/out.js',
      'tmp.old/out.js',
    ]) {
      expect(forbiddenPackageEntry(entry), entry).toBe(true);
    }
  });

  it('rejects local coverage output and the best-practices record', () => {
    for (const entry of ['coverage/coverage-summary.json', '.bestpractices.json']) {
      expect(forbiddenPackageEntry(entry), entry).toBe(true);
    }
  });

  it('accepts the files the extension actually ships', () => {
    for (const entry of [
      'dist/extension.js',
      'dist/webview.js',
      'media/icon.png',
      'media/activity-bar.svg',
      'package.json',
      'package.nls.json',
      'readme.md',
      'changelog.md',
      'LICENSE.txt',
      'NOTICE',
    ]) {
      expect(forbiddenPackageEntry(entry), entry).toBe(false);
    }
  });
});

describe('activity icon packaging', () => {
  it('accepts a packaged Activity Bar SVG', () => {
    expect(activityIconFailure([
      'dist/extension.js',
      'media/activity-bar.svg',
      'package.json',
    ])).toBeUndefined();
  });

  it('rejects a package that omits the Activity Bar SVG', () => {
    expect(activityIconFailure(['dist/extension.js', 'package.json']))
      .toBe('media/activity-bar.svg is not shipped');
  });
});
