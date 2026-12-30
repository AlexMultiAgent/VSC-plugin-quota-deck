/**
 * Generates `media/banner.png` — the Marketplace listing banner (1200x800).
 *
 * The icon generator (`scripts/make-icon.mjs`) rasterises by hand and has no
 * font support, so the banner is laid out as HTML/CSS and rasterised with the
 * locally installed headless Chrome. The gauge geometry and the palette come
 * from the icon, so both assets speak the same visual language:
 *
 *   - arc track / value arc / knob: `GEOMETRY` in `scripts/make-icon.mjs`
 *   - brand green `#1baf7a`: `PALETTE.brand` and `galleryBanner.color`
 *   - provider accents: `src/presentation/dashboard/viewModel.ts`
 *
 * The script is deterministic: the same input produces the same bytes. It
 * needs no network access and no npm dependency.
 *
 *   node scripts/make-banner.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

export const BANNER_WIDTH = 1200;
export const BANNER_HEIGHT = 800;

export const PALETTE = {
  brand: '#1baf7a',
  deepseek: '#3987e5',
  qwen: '#eb6834',
  glm: '#d946ef',
  kimi: '#8b7dff',
  moonshot: '#c97a45',
  background: '#181818',
  panel: '#1f1f1f',
  text: '#f2f2f2',
  muted: '#9d9d9d',
};

/** The icon's gauge, in the icon's own 128-unit design space. */
export const GAUGE = {
  cx: 64,
  cy: 64,
  radius: 39,
  width: 13,
  track: { startDeg: 150, endDeg: 390 },
  value: { startDeg: 150, endDeg: 294 },
  knob: { radius: 7.5 },
};

function polar(cx, cy, radius, degrees) {
  const radians = (degrees * Math.PI) / 180;
  return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
}

function round(value) {
  return Math.round(value * 100) / 100;
}

/**
 * An arc path in the icon's coordinate space. The icon's angles are measured
 * clockwise on screen (screen y grows downwards), which is the same
 * convention SVG uses, so `sweep-flag` is always 1.
 */
function arcPath(startDeg, endDeg) {
  const [sx, sy] = polar(GAUGE.cx, GAUGE.cy, GAUGE.radius, startDeg);
  const [ex, ey] = polar(GAUGE.cx, GAUGE.cy, GAUGE.radius, endDeg);
  const sweep = ((endDeg - startDeg) % 360 + 360) % 360;
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${round(sx)} ${round(sy)} A ${GAUGE.radius} ${GAUGE.radius} 0 ${largeArc} 1 ${round(ex)} ${round(ey)}`;
}

/** The value arc covers 144 of the track's 240 degrees — 60 % of the sweep. */
export const GAUGE_PERCENT = Math.round(
  (((GAUGE.value.endDeg - GAUGE.value.startDeg) % 360) /
    ((GAUGE.track.endDeg - GAUGE.track.startDeg) % 360)) *
    100,
);

function gaugeSvg() {
  const [knobX, knobY] = polar(
    GAUGE.cx,
    GAUGE.cy,
    GAUGE.radius,
    GAUGE.value.endDeg,
  );
  return [
    `<path d="${arcPath(GAUGE.track.startDeg, GAUGE.track.endDeg)}" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="${GAUGE.width}" stroke-linecap="butt" />`,
    `<path d="${arcPath(GAUGE.value.startDeg, GAUGE.value.endDeg)}" fill="none" stroke="${PALETTE.brand}" stroke-width="${GAUGE.width}" stroke-linecap="round" />`,
    `<circle cx="${round(knobX)}" cy="${round(knobY)}" r="${GAUGE.knob.radius}" fill="#ffffff" />`,
  ].join('');
}

export function buildHtml(iconDataUri) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>QuotaDeck CN</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${BANNER_WIDTH}px; height: ${BANNER_HEIGHT}px; overflow: hidden; }
  body {
    position: relative;
    background: ${PALETTE.background};
    color: ${PALETTE.text};
    font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  /* ---- backdrop ---------------------------------------------------- */
  .backdrop { position: absolute; inset: 0; background: ${PALETTE.background}; }
  .glow { position: absolute; }
  .glow.green {
    left: -240px;
    top: -420px;
    width: 1180px;
    height: 980px;
    background: radial-gradient(circle at 44% 44%, rgba(27, 175, 122, 0.26), rgba(27, 175, 122, 0) 66%);
  }
  .glow.blue {
    right: -300px;
    bottom: -340px;
    width: 980px;
    height: 820px;
    background: radial-gradient(circle at 50% 50%, rgba(57, 135, 229, 0.07), rgba(57, 135, 229, 0) 68%);
  }
  .sweep {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .vignette {
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 220px 40px rgba(0, 0, 0, 0.55);
  }

  /* ---- left column -------------------------------------------------- */
  .left { position: absolute; left: 96px; top: 148px; width: 540px; }
  .mark {
    width: 100px;
    height: 100px;
    border-radius: 25px;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.07), 0 16px 42px rgba(27, 175, 122, 0.30);
  }
  h1 {
    margin-top: 42px;
    font-size: 80px;
    font-weight: 700;
    letter-spacing: -1.5px;
    line-height: 1.04;
  }
  .rule {
    width: 78px;
    height: 5px;
    margin: 24px 0 24px;
    border-radius: 3px;
    background: ${PALETTE.brand};
  }
  .lead { font-size: 29px; font-weight: 600; color: #e8e8e8; letter-spacing: 0.2px; line-height: 1.34; }
  .lead .dot { color: ${PALETTE.brand}; }
  .sub { margin-top: 13px; font-size: 20px; color: ${PALETTE.muted}; }
  .badges { display: flex; gap: 12px; margin-top: 30px; }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 11px 18px;
    border-radius: 999px;
    font-size: 19px;
    line-height: 1;
    white-space: nowrap;
  }
  .badge.trust {
    color: #bfe6d5;
    border: 1px solid rgba(27, 175, 122, 0.42);
    background: rgba(27, 175, 122, 0.12);
  }
  .badge.readonly {
    color: #c6c6c6;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.04);
  }
  .badge svg { display: block; }

  /* ---- right column ------------------------------------------------- */
  .right { position: absolute; right: 35px; top: 126px; width: 640px; }
  .gauge {
    position: relative;
    width: 400px;
    height: 400px;
    margin: 0 auto;
  }
  .gauge::before {
    content: "";
    position: absolute;
    inset: -58px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 50%, rgba(27, 175, 122, 0.20), rgba(27, 175, 122, 0) 68%);
  }
  .gauge svg { position: relative; display: block; width: 400px; height: 400px; }
  .readout {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -54%);
    text-align: center;
  }
  .readout .value {
    font-size: 66px;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -1px;
    color: #ffffff;
  }
  .readout .label {
    margin-top: 12px;
    font-size: 16px;
    letter-spacing: 1px;
    color: ${PALETTE.muted};
  }

  /* ---- status bar preview ------------------------------------------- */
  .statusbar {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 58px;
    margin-top: 120px;
    padding: 0 6px;
    border-radius: 13px;
    background: ${PALETTE.panel};
    border: 1px solid rgba(255, 255, 255, 0.09);
    box-shadow: 0 14px 34px rgba(0, 0, 0, 0.42);
  }
  .seg {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0 6px;
    font-size: 13px;
    color: #c9c9c9;
    white-space: nowrap;
  }
  .seg + .seg { border-left: 1px solid rgba(255, 255, 255, 0.08); }
  .seg .dot { width: 8px; height: 8px; border-radius: 50%; }
  .seg .value { font-weight: 600; }
  .seg.minimax .dot { background: ${PALETTE.brand}; }
  .seg.minimax .value { color: ${PALETTE.brand}; }
  .seg.deepseek .dot { background: ${PALETTE.deepseek}; }
  .seg.deepseek .value { color: ${PALETTE.deepseek}; }
  .seg.qwen .dot { background: ${PALETTE.qwen}; }
  .seg.qwen .value { color: ${PALETTE.qwen}; }
  .seg.glm .dot { background: ${PALETTE.glm}; }
  .seg.glm .value { color: ${PALETTE.glm}; }
  .seg.kimi .dot { background: ${PALETTE.kimi}; }
  .seg.kimi .value { color: ${PALETTE.kimi}; }
  .seg.moonshot .dot { background: ${PALETTE.moonshot}; }
  .seg.moonshot .value { color: ${PALETTE.moonshot}; }
</style>
</head>
<body>
  <div class="backdrop">
    <div class="glow green"></div>
    <div class="glow blue"></div>
    <svg class="sweep" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true">
      <path d="M 0 800 A 1850 1850 0 0 1 1200 800" fill="none" stroke="rgba(27, 175, 122, 0.16)" stroke-width="2.5" />
      <path d="M 0 800 A 1150 1150 0 0 1 1200 800" fill="none" stroke="rgba(255, 255, 255, 0.045)" stroke-width="1.5" />
    </svg>
    <div class="vignette"></div>
  </div>

  <section class="left">
    <img class="mark" src="${iconDataUri}" alt="" />
    <h1>QuotaDeck CN</h1>
    <div class="rule"></div>
    <div class="lead">MiniMax<span class="dot"> · </span>DeepSeek<span class="dot"> · </span>Qwen<span class="dot"> · </span>GLM<br />Kimi<span class="dot"> · </span>Moonshot 额度与余额</div>
    <div class="sub">状态栏 · 悬停提示 · 活动栏 · 仪表盘</div>
    <div class="badges">
      <span class="badge trust">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" stroke="#7fdcb4" stroke-width="1.5" stroke-linecap="round" />
          <rect x="3" y="7" width="10" height="7" rx="2" fill="#7fdcb4" />
        </svg>
        凭据只存 Secret Storage
      </span>
      <span class="badge readonly">只读，不代理请求</span>
    </div>
  </section>

  <section class="right">
    <div class="gauge">
      <svg viewBox="0 0 128 128" aria-hidden="true">${gaugeSvg()}</svg>
      <div class="readout">
        <div class="value">${GAUGE_PERCENT}%</div>
        <div class="label">剩余额度</div>
      </div>
    </div>
    <div class="statusbar">
      <span class="seg minimax"><i class="dot"></i>MiniMax <b class="value">5h ${GAUGE_PERCENT}%</b></span>
      <span class="seg deepseek"><i class="dot"></i>DeepSeek <b class="value">92%</b></span>
      <span class="seg qwen"><i class="dot"></i>Qwen <b class="value">周 45%</b></span>
      <span class="seg glm"><i class="dot"></i>GLM <b class="value">5h 42%</b></span>
      <span class="seg kimi"><i class="dot"></i>Kimi <b class="value">5h 64%</b></span>
      <span class="seg moonshot"><i class="dot"></i>Moonshot <b class="value">¥42.10</b></span>
    </div>
  </section>
</body>
</html>
`;
}

/** Locates the locally installed Chrome; no network access, no download. */
export function findChrome() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  const localAppData = process.env.LOCALAPPDATA;
  const programFiles = process.env.PROGRAMFILES;
  const programFilesX86 = process.env['PROGRAMFILES(X86)'];
  if (localAppData) candidates.push(resolve(localAppData, 'Google/Chrome/Application/chrome.exe'));
  if (programFiles) candidates.push(resolve(programFiles, 'Google/Chrome/Application/chrome.exe'));
  if (programFilesX86) candidates.push(resolve(programFilesX86, 'Google/Chrome/Application/chrome.exe'));
  candidates.push('C:/Program Files/Google/Chrome/Application/chrome.exe');
  candidates.push('C:/Program Files (x86)/Google/Chrome/Application/chrome.exe');
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return undefined;
}

/**
 * Reads the real pixel size out of the PNG IHDR chunk.
 */
export function readPngSize(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) {
    throw new Error('screenshot is not a PNG');
  }
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('PNG has no IHDR chunk');
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

/** Splits a PNG into its chunks and inflates the image data. */
export function parsePng(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) {
    throw new Error('screenshot is not a PNG');
  }
  let offset = 8;
  const kept = [];
  const idat = [];
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IDAT') idat.push(data);
    else if (type !== 'IEND') kept.push({ type, data });
    offset += length + 12;
  }
  if (kept.length === 0 || kept[0].type !== 'IHDR') {
    throw new Error('PNG has no IHDR chunk');
  }
  return { kept, raw: inflateSync(Buffer.concat(idat)) };
}

/**
 * Rewrites the screenshot with this project's own PNG encoder, the way
 * `scripts/make-icon.mjs` writes `media/icon.png`. The pixels are Chrome's;
 * the container is ours, so the committed bytes do not move when Chrome
 * changes its PNG encoder.
 */
export function encodePng(chunks, raw) {
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])];
  for (const { type, data } of chunks) parts.push(chunk(type, data));
  parts.push(chunk('IDAT', deflateSync(raw, { level: 9 })));
  parts.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

/**
 * Counts how many pixels carry the brand green. A blank or half-painted
 * screenshot has none, so this catches a render that produced the right size
 * but no banner.
 */
export function countBrandPixels(buffer) {
  const { kept, raw } = parsePng(buffer);
  const header = kept[0].data;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const depth = header[8];
  const colorType = header[9];
  const interlace = header[12];
  if (depth !== 8) throw new Error(`unsupported PNG depth ${depth}`);
  if (interlace !== 0) throw new Error('interlaced PNG is not supported');
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (channels === undefined) throw new Error(`unsupported PNG color type ${colorType}`);

  const stride = width * channels;
  const lines = Buffer.alloc(stride * height);
  let position = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[position];
    position += 1;
    const line = raw.subarray(position, position + stride);
    position += stride;
    const current = lines.subarray(y * stride, (y + 1) * stride);
    const previous = y === 0 ? undefined : lines.subarray((y - 1) * stride, y * stride);
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? current[x - channels] : 0;
      const b = previous ? previous[x] : 0;
      const c = previous && x >= channels ? previous[x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      current[x] = value & 0xff;
    }
  }

  const brand = [0x1b, 0xaf, 0x7a];
  let matches = 0;
  for (let index = 0; index < lines.length; index += channels) {
    const r = lines[index];
    const g = lines[index + 1];
    const b = lines[index + 2];
    if (
      Math.abs(r - brand[0]) <= 24 &&
      Math.abs(g - brand[1]) <= 24 &&
      Math.abs(b - brand[2]) <= 24
    ) {
      matches += 1;
    }
  }
  return matches;
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const workDir = resolve(root, 'tmp', 'make-banner');
  const htmlPath = resolve(workDir, 'banner.html');
  const shotPath = resolve(workDir, 'banner.png');
  const iconPath = resolve(root, 'media', 'icon.png');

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
  try {
    const icon = readFileSync(iconPath).toString('base64');
    writeFileSync(htmlPath, buildHtml(`data:image/png;base64,${icon}`), 'utf8');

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
        `--window-size=${BANNER_WIDTH},${BANNER_HEIGHT}`,
        '--virtual-time-budget=3000',
        `--screenshot=${shotPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );

    const shot = readFileSync(shotPath);
    const size = readPngSize(shot);
    if (size.width !== BANNER_WIDTH || size.height !== BANNER_HEIGHT) {
      console.error(
        `Screenshot is ${size.width}x${size.height}, expected ${BANNER_WIDTH}x${BANNER_HEIGHT}.`,
      );
      process.exit(1);
    }
    const brandPixels = countBrandPixels(shot);
    if (brandPixels < 1000) {
      console.error(
        `Screenshot holds only ${brandPixels} brand-green pixels; the banner did not render.`,
      );
      process.exit(1);
    }

    const { kept, raw } = parsePng(shot);
    const output = resolve(root, 'media', 'banner.png');
    const banner = encodePng(kept, raw);
    writeFileSync(output, banner);
    const digest = createHash('sha256').update(banner).digest('hex');
    console.log(`Wrote media/banner.png (${size.width}x${size.height})`);
    console.log(`sha256 ${digest}`);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

if (process.argv[1]?.endsWith('make-banner.mjs')) main();
