/**
 * Generates `.github/assets/social-preview.png` — the image GitHub shows when
 * the repository link is shared on X, Slack, Discord or anywhere else that
 * renders an Open Graph card.
 *
 * GitHub only accepts this image through Settings → General → Social preview;
 * there is no API for it. This script produces the file; uploading it stays a
 * manual step. Re-run the script after a change to the icon, the palette or
 * the positioning, and upload the new file.
 *
 * The layout is its own: the Marketplace banner is 1200x800 (3:2) and the
 * social card is 1280x640 (2:1), so the banner cannot simply be re-cropped.
 * The visual language is shared — the gauge mark, the brand green and the
 * provider accents come from the same place `scripts/make-banner.mjs` reads.
 *
 *   node scripts/make-social-preview.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  PALETTE,
  countBrandPixels,
  encodePng,
  findChrome,
  parsePng,
  readPngSize,
} from './make-banner.mjs';

/** GitHub's recommended social-preview size; it crops anything else to 2:1. */
export const SOCIAL_WIDTH = 1280;
export const SOCIAL_HEIGHT = 640;

const PROVIDERS = [
  { label: 'MiniMax', accent: PALETTE.brand, detail: '5-hour 89% · Week 13%' },
  { label: 'DeepSeek', accent: PALETTE.deepseek, detail: '¥48.94 · off-peak' },
  { label: 'Qwen', accent: PALETTE.qwen, detail: 'Token Plan 87%' },
  { label: 'GLM', accent: PALETTE.glm, detail: '5-hour 42% · Week 88%' },
];

export function buildSocialHtml(iconDataUri) {
  const rows = PROVIDERS.map(
    (provider) => `
      <div class="row">
        <span class="dot" style="background:${provider.accent}"></span>
        <span class="name">${provider.label}</span>
        <span class="detail">${provider.detail}</span>
      </div>`,
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>QuotaDeck CN</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${SOCIAL_WIDTH}px; height: ${SOCIAL_HEIGHT}px; overflow: hidden; }
  body {
    position: relative;
    background: ${PALETTE.background};
    color: ${PALETTE.text};
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  .glow { position: absolute; }
  .glow.green {
    left: -260px; top: -360px; width: 1120px; height: 900px;
    background: radial-gradient(circle at 44% 44%, rgba(27, 175, 122, 0.30), rgba(27, 175, 122, 0) 66%);
  }
  .glow.blue {
    right: -280px; bottom: -360px; width: 900px; height: 780px;
    background: radial-gradient(circle at 50% 50%, rgba(57, 135, 229, 0.10), rgba(57, 135, 229, 0) 68%);
  }
  .vignette { position: absolute; inset: 0; box-shadow: inset 0 0 190px 30px rgba(0, 0, 0, 0.55); }

  .left { position: absolute; left: 88px; top: 132px; width: 640px; }
  .mark {
    width: 92px; height: 92px; border-radius: 23px;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.07), 0 14px 38px rgba(27, 175, 122, 0.30);
  }
  h1 { margin-top: 34px; font-size: 66px; font-weight: 700; letter-spacing: -1.2px; line-height: 1.02; }
  .rule { width: 72px; height: 4px; margin: 20px 0 18px; border-radius: 2px; background: ${PALETTE.brand}; }
  .lead { font-size: 25px; font-weight: 600; color: #e8e8e8; letter-spacing: 0.2px; }
  .sub { margin-top: 12px; font-size: 19px; color: ${PALETTE.muted}; }
  .badges { display: flex; gap: 10px; margin-top: 26px; }
  .badge {
    display: inline-flex; align-items: center; padding: 9px 15px;
    border-radius: 999px; font-size: 16px; line-height: 1; white-space: nowrap;
    color: #bfe6d5; border: 1px solid rgba(27, 175, 122, 0.42);
    background: rgba(27, 175, 122, 0.12);
  }

  .right {
    position: absolute; right: 76px; top: 148px; width: 434px;
    border-radius: 14px; overflow: hidden;
    background: ${PALETTE.panel};
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.07), 0 22px 60px rgba(0, 0, 0, 0.45);
  }
  .card-head {
    display: flex; align-items: center; gap: 8px;
    padding: 14px 18px 12px; font-size: 14px; color: ${PALETTE.muted};
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  }
  .card-head .lights { display: flex; gap: 5px; }
  .card-head .lights i { width: 9px; height: 9px; border-radius: 50%; background: rgba(255, 255, 255, 0.18); }
  .rows { padding: 16px 18px 18px; }
  .row { display: flex; align-items: center; gap: 11px; padding: 11px 0; }
  .row + .row { border-top: 1px solid rgba(255, 255, 255, 0.05); }
  .dot { width: 11px; height: 11px; border-radius: 50%; flex: none; }
  .name { font-size: 20px; font-weight: 600; min-width: 118px; }
  .detail { font-size: 18px; color: ${PALETTE.muted}; }
  .bar {
    display: flex; align-items: center; justify-content: space-between;
    padding: 11px 18px; font-size: 15px; color: #9a9a9a;
    background: rgba(255, 255, 255, 0.04);
    border-top: 1px solid rgba(255, 255, 255, 0.06);
  }
  .bar .live { color: #bfe6d5; }
</style>
</head>
<body>
  <div class="glow green"></div>
  <div class="glow blue"></div>
  <div class="vignette"></div>

  <div class="left">
    <img class="mark" src="${iconDataUri}" alt="">
    <h1>QuotaDeck CN</h1>
    <div class="rule"></div>
    <div class="lead">Quota, balance and reset countdowns<br>in your VS Code status bar.</div>
    <div class="sub">One extension for MiniMax, DeepSeek, Qwen and GLM.</div>
    <div class="badges">
      <span class="badge">Read-only</span>
      <span class="badge">No telemetry</span>
      <span class="badge">Keys in Secret Storage</span>
    </div>
  </div>

  <div class="right">
    <div class="card-head"><span class="lights"><i></i><i></i><i></i></span>usage.ts</div>
    <div class="rows">${rows}
    </div>
    <div class="bar"><span class="live">● live account data</span><span>Asia/Shanghai</span></div>
  </div>
</body>
</html>
`;
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const workDir = resolve(root, 'tmp', 'make-social-preview');
  const htmlPath = resolve(workDir, 'social-preview.html');
  const shotPath = resolve(workDir, 'social-preview.png');
  const iconPath = resolve(root, 'media', 'icon.png');
  const output = resolve(root, '.github', 'assets', 'social-preview.png');

  const chrome = findChrome();
  if (chrome === undefined) {
    console.error('Could not find Google Chrome; set CHROME_PATH to the executable.');
    process.exit(1);
  }
  if (!existsSync(iconPath)) {
    console.error('media/icon.png is missing; run "npm run icon" first.');
    process.exit(1);
  }

  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  mkdirSync(resolve(root, '.github', 'assets'), { recursive: true });
  try {
    const icon = readFileSync(iconPath).toString('base64');
    writeFileSync(htmlPath, buildSocialHtml(`data:image/png;base64,${icon}`), 'utf8');

    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--force-color-profile=srgb',
        '--disable-lcd-text',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${resolve(workDir, 'chrome-profile')}`,
        `--window-size=${SOCIAL_WIDTH},${SOCIAL_HEIGHT}`,
        '--virtual-time-budget=3000',
        `--screenshot=${shotPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );

    const shot = readFileSync(shotPath);
    const size = readPngSize(shot);
    if (size.width !== SOCIAL_WIDTH || size.height !== SOCIAL_HEIGHT) {
      console.error(
        `Screenshot is ${size.width}x${size.height}, expected ${SOCIAL_WIDTH}x${SOCIAL_HEIGHT}.`,
      );
      process.exit(1);
    }
    const brandPixels = countBrandPixels(shot);
    if (brandPixels < 800) {
      console.error(
        `Screenshot holds only ${brandPixels} brand-green pixels; the card did not render.`,
      );
      process.exit(1);
    }

    const { kept, raw } = parsePng(shot);
    const image = encodePng(kept, raw);
    writeFileSync(output, image);
    const digest = createHash('sha256').update(image).digest('hex');
    console.log(`Wrote .github/assets/social-preview.png (${size.width}x${size.height})`);
    console.log(`sha256 ${digest}`);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

if (process.argv[1]?.endsWith('make-social-preview.mjs')) main();
