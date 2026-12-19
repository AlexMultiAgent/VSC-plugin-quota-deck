#!/usr/bin/env node
/**
 * Regenerate the Marketplace screenshots from the extension's real rendering
 * code.
 *
 * The hover card, the dashboard, the Activity Bar tree and the status bar are
 * all produced by the same functions the extension runs at runtime — the
 * script only builds the mock workbench around them and photographs it with a
 * headless Chrome. Nothing here re-implements a label, so a screenshot can no
 * longer drift away from the product.
 *
 *   node scripts/capture-screenshots.mjs
 *
 * The run needs no credentials and no network access.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import {
  activityBarPage,
  dashboardPage,
  sourceMarkup,
  tooltipPage,
  DEMO_SOURCE,
} from './screenshot-harness.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TMP = join(ROOT, 'tmp', 'screenshot-capture');
const SHOTS = join(ROOT, 'media', 'screenshots');

const TARGETS = [
  { file: 'status-tooltip', width: 720, height: 650 },
  { file: 'dashboard', width: 1100, height: 1260 },
  { file: 'activity-bar', width: 620, height: 456 },
];

const LANGUAGES = ['zh-CN', 'en-US'];

function chromePath() {
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData !== undefined) {
    const candidate = join(
      localAppData,
      'Google',
      'Chrome',
      'Application',
      'chrome.exe',
    );
    if (existsSync(candidate)) return candidate;
  }
  for (const candidate of [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('no local Chrome found; install Chrome or set LOCALAPPDATA');
}

/** Bundle the TypeScript sources with the repo's own esbuild. */
async function bundle(entry, outfile, { platform, format, alias }) {
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform,
    format,
    target: platform === 'node' ? 'node22' : 'es2022',
    sourcemap: false,
    minify: false,
    logLevel: 'warning',
    ...(alias === undefined ? {} : { alias }),
  });
}

/**
 * The dashboard stylesheet the webview ships with. It is a private constant in
 * `panel.ts`, so it is read from the source instead of copied into this
 * script — a copy would go stale the first time the panel changes.
 */
function dashboardStyles() {
  const source = readFileSync(
    join(ROOT, 'src', 'presentation', 'dashboard', 'panel.ts'),
    'utf8',
  );
  // The terminator is matched loosely because a checkout on Windows carries
  // CRLF line endings, and the stylesheet would then never be found.
  const match = /const DASHBOARD_STYLES = `([\s\S]*?)`;\r?\n/.exec(source);
  if (match === null) {
    throw new Error('DASHBOARD_STYLES not found in src/presentation/dashboard/panel.ts');
  }
  return match[1];
}

function nlsValue(file, key) {
  const bundle = JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
  const value = bundle[key];
  if (typeof value !== 'string') throw new Error(`${key} missing from ${file}`);
  return value;
}

/** The PNG header, read straight from the bytes. */
function pngSize(path) {
  const buffer = readFileSync(path);
  if (buffer.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error(`${path} is not a PNG`);
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function shootChrome(chrome, { url, out, width, height }) {
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      '--virtual-time-budget=4000',
      `--window-size=${width},${height}`,
      `--screenshot=${out}`,
      url,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

/** The natural height of the page content, for tuning the demo data. */
function measure(chrome, { path, width, height }) {
  const dom = execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--virtual-time-budget=4000',
      `--window-size=${width},${height}`,
      '--dump-dom',
      pathToFileURL(path).href,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' },
  );
  const match = /data-measure="([^"]*)"/.exec(dom);
  if (match === null) return null;
  return JSON.parse(
    match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
  );
}

async function main() {
  const chrome = chromePath();
  const measureOnly = process.argv.includes('--measure');

  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  await bundle(join(ROOT, 'scripts', 'screenshot-artifacts.ts'), join(TMP, 'artifacts.cjs'), {
    platform: 'node',
    format: 'cjs',
    alias: { vscode: join(ROOT, 'src', 'test', '__mocks__', 'vscode.ts') },
  });
  await bundle(
    join(ROOT, 'src', 'presentation', 'dashboard', 'webview', 'main.ts'),
    join(TMP, 'webview.js'),
    { platform: 'browser', format: 'iife' },
  );

  const require = createRequire(join(TMP, 'artifacts.cjs'));
  const { buildArtifacts } = require(join(TMP, 'artifacts.cjs'));
  const artifacts = buildArtifacts();

  const styles = dashboardStyles();
  const source = sourceMarkup(DEMO_SOURCE);
  const activityIcon = readFileSync(join(ROOT, 'media', 'activity-bar.svg'), 'utf8')
    .replace('<svg', '<svg width="24" height="24"')
    .replace('fill="none"', 'fill="none" stroke="currentColor"');

  mkdirSync(SHOTS, { recursive: true });

  for (const target of TARGETS) {
    for (const language of LANGUAGES) {
      const artifact = artifacts.languages[language];
      const pagePath = join(TMP, `${target.file}.${language}.html`);
      let html;
      if (target.file === 'status-tooltip') {
        html = tooltipPage({
          tooltipHtml: artifact.tooltipHtml,
          segments: artifact.statusBarSegments,
          source,
          language,
        });
      } else if (target.file === 'dashboard') {
        html = dashboardPage({
          model: artifact.dashboardModel,
          localization: artifact.dashboardLocalization,
          styles,
          bundle: 'webview.js',
        });
      } else {
        const zh = language === 'zh-CN';
        html = activityBarPage({
          items: artifact.overviewItems,
          source,
          containerTitle: nlsValue(
            zh ? 'package.nls.zh-cn.json' : 'package.nls.json',
            'viewsContainer.quotaDeck.title',
          ),
          viewTitle: nlsValue(
            zh ? 'package.nls.zh-cn.json' : 'package.nls.json',
            'view.quotaDeck.overview.name',
          ),
          footer: zh
            ? `演示数据 · ${artifacts.timeZone}`
            : `Demo data · ${artifacts.timeZone}`,
          activityIcon,
        });
      }
      writeFileSync(pagePath, html, 'utf8');

      if (measureOnly) {
        const measured = measure(chrome, {
          path: pagePath,
          width: target.width,
          height: target.height,
        });
        console.log(`${target.file}.${language}: ${JSON.stringify(measured)}`);
        continue;
      }

      const out = join(SHOTS, `${target.file}.${language}.png`);
      shootChrome(chrome, {
        url: pathToFileURL(pagePath).href,
        out,
        width: target.width,
        height: target.height,
      });
      const size = pngSize(out);
      const ok = size.width === target.width && size.height === target.height;
      console.log(
        `${target.file}.${language}.png  ${size.width}x${size.height}` +
          (ok ? '' : `  EXPECTED ${target.width}x${target.height}`),
      );
      if (!ok) {
        throw new Error(`${out} is ${size.width}x${size.height}, expected ${target.width}x${target.height}`);
      }
    }
  }

  rmSync(TMP, { recursive: true, force: true });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
