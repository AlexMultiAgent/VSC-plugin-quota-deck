import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { posix, win32, type PlatformPath } from 'node:path';
import { ENDPOINTS } from '../endpoints';
import type { QwenTokenPlanWindow } from './shape';

export const BL_DEFAULT_BIN = 'bl';
export const BL_DEFAULT_REGION = 'ap-southeast-1';
export const BL_DEFAULT_SITE = 'international';
export const BL_TIMEOUT_MS = 15_000;

const USAGE_WINDOW_FIELDS = [
  { cycle: 'fiveHour', percentage: 'per5HourPercentage', resetTime: 'per5HourResetTime' },
  { cycle: 'weekly', percentage: 'per1WeekPercentage', resetTime: 'per1WeekResetTime' },
  { cycle: 'monthly', percentage: 'per1MonthPercentage', resetTime: 'per1MonthResetTime' },
] as const;

/**
 * The console API id for the personal Token Plan usage call. It is read from
 * the shared endpoint table so the CLI fallback and the extension cannot drift.
 */
export function qwenCloudUsageApi(): string {
  const api = new URL(`https://placeholder.invalid${ENDPOINTS['qwen.tokenPlanUsage']}`).searchParams
    .get('api');
  if (api === null || api.length === 0) {
    throw new Error('qwen.tokenPlanUsage has no api parameter');
  }
  return api;
}

/** Fixed argv for `bl usage token-plan`; the CLI is always spawned without a shell. */
export function qwenCloudUsageArgs(
  region: string = BL_DEFAULT_REGION,
  site: string = BL_DEFAULT_SITE,
): string[] {
  return ['usage', 'token-plan', '--output', 'json', '--console-region', region, '--console-site', site];
}

/**
 * Fixed argv for the console-gateway fallback that monthly-only accounts need,
 * because the CLI table only reads the 5-hour and weekly fields.
 */
export function qwenCloudFallbackArgs(
  region: string = BL_DEFAULT_REGION,
  site: string = BL_DEFAULT_SITE,
): string[] {
  return [
    'console',
    'call',
    '--api',
    qwenCloudUsageApi(),
    '--data',
    '{}',
    '--output',
    'json',
    '--console-region',
    region,
    '--console-site',
    site,
  ];
}

export interface BlRunnerResult {
  readonly ok: boolean;
  /** Exit code, or 'ENOENT' when the binary itself is missing. */
  readonly code: number | string | undefined;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut?: boolean;
}

export type BlRunner = (
  cmd: string,
  args: string[],
  signal: AbortSignal,
) => Promise<BlRunnerResult>;

export interface ResolvedBlCommand {
  readonly cmd: string;
  readonly args: string[];
}

export interface BlResolutionOptions {
  readonly platform?: string;
  readonly pathEnv?: string;
  readonly pathExt?: string;
  readonly execPath?: string;
  readonly exists?: (path: string) => boolean;
}

function isPathLike(bin: string): boolean {
  return /[\\/]/.test(bin) || /^[A-Za-z]:/.test(bin);
}

function pathApi(platform: string): PlatformPath {
  return platform === 'win32' ? win32 : posix;
}

function findOnPath(bin: string, options: BlResolutionOptions): string | undefined {
  const exists = options.exists ?? existsSync;
  const platform = options.platform ?? process.platform;
  const paths = pathApi(platform);
  const envPath = options.pathEnv ?? process.env.PATH ?? '';
  if (isPathLike(bin)) return exists(bin) ? bin : undefined;
  const dirs = envPath
    .split(platform === 'win32' ? ';' : ':')
    .filter((dir) => dir.length > 0);
  if (platform !== 'win32') {
    for (const dir of dirs) {
      const candidate = paths.join(dir, bin);
      if (exists(candidate)) return candidate;
    }
    return undefined;
  }
  const exts = (options.pathExt ?? process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD')
    .split(';')
    .map((ext) => ext.trim())
    .filter((ext) => ext.length > 0);
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = paths.join(dir, `${bin}${ext.toLowerCase()}`);
      if (exists(candidate)) return candidate;
    }
    const bare = paths.join(dir, bin);
    if (exists(bare)) return bare;
  }
  return undefined;
}

/**
 * Resolves the command and argv to spawn. Windows npm shims are `.cmd` files
 * that execFile cannot launch (CreateProcess ignores PATHEXT), so the npm
 * install directory is mapped to the underlying `bailian.mjs` entry and run
 * under Node, with no shell in between.
 */
export function resolveBlCommand(
  bin: string,
  args: string[],
  options: BlResolutionOptions = {},
): ResolvedBlCommand | undefined {
  const platform = options.platform ?? process.platform;
  const paths = pathApi(platform);
  const execPath = options.execPath ?? process.execPath;
  const exists = options.exists ?? existsSync;
  const found = findOnPath(bin, options);
  if (found === undefined) return undefined;
  if (platform !== 'win32') return { cmd: found, args };
  if (/\.(mjs|cjs|js)$/i.test(found)) return { cmd: execPath, args: [found, ...args] };
  if (/\.exe$/i.test(found)) return { cmd: found, args };
  const entry = paths.join(paths.dirname(found), 'node_modules', 'bailian-cli', 'dist', 'bailian.mjs');
  if (exists(entry)) return { cmd: execPath, args: [entry, ...args] };
  return undefined;
}

function defaultRunner(cmd: string, args: string[], signal: AbortSignal): Promise<BlRunnerResult> {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { timeout: BL_TIMEOUT_MS, windowsHide: true, shell: false, signal },
      (error, stdout, stderr) => {
        const out = typeof stdout === 'string' ? stdout : '';
        const err = typeof stderr === 'string' ? stderr : '';
        if (error) {
          const errorCode = (error as NodeJS.ErrnoException).code;
          const killed = (error as { killed?: boolean }).killed === true;
          resolve({
            ok: false,
            code: errorCode ?? 1,
            stdout: out,
            stderr: err,
            ...(signal.aborted || killed ? { timedOut: true } : {}),
          });
          return;
        }
        resolve({ ok: true, code: 0, stdout: out, stderr: '' });
      },
    );
  });
}

function collectNumbers(node: unknown, values: Map<string, number>): void {
  if (Array.isArray(node)) {
    for (const item of node) collectNumbers(item, values);
    return;
  }
  if (typeof node !== 'object' || node === null) return;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value)) values.set(key, value);
    collectNumbers(value, values);
  }
}

/**
 * Parses `bl usage token-plan --output json` (and the nested console-call
 * payload) into the extension's token-plan window shape. Only the allowlisted
 * per-window fields are read, at any depth.
 *
 * The CLI reports a used ratio: 0..1 is a fraction, anything above 1 is
 * already a percentage. The reference implementation relies on the same rule,
 * so a value of exactly 1 reads as 100% used.
 */
export function parseQwenCloudWindows(stdout: string): QwenTokenPlanWindow[] {
  let body: unknown;
  try {
    body = JSON.parse(stdout);
  } catch {
    return [];
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return [];
  const values = new Map<string, number>();
  collectNumbers(body, values);
  const windows: QwenTokenPlanWindow[] = [];
  for (const { cycle, percentage, resetTime } of USAGE_WINDOW_FIELDS) {
    const raw = values.get(percentage);
    if (raw === undefined) continue;
    const ratio = raw <= 1 ? raw : raw / 100;
    if (!Number.isFinite(ratio)) continue;
    const rawReset = values.get(resetTime);
    const resetAt =
      rawReset !== undefined && Number.isSafeInteger(rawReset) && rawReset >= 0 ? rawReset : null;
    windows.push({
      cycle,
      usedRatio: Math.min(1, Math.max(0, ratio)),
      resetAt,
    });
  }
  return windows;
}

export interface BailianCliOptions extends BlResolutionOptions {
  readonly bin?: string;
  readonly region?: string;
  readonly site?: string;
  readonly runner?: BlRunner;
}

/**
 * Adapter around the official Bailian CLI (`bailian-cli`, command `bl`). The
 * extension never reads the CLI's own login state: it only runs the CLI and
 * parses its JSON output.
 */
export class BailianCli {
  private readonly bin: string;
  private readonly region: string;
  private readonly site: string;
  private readonly runner: BlRunner;
  private readonly resolution: BlResolutionOptions;

  constructor(options: BailianCliOptions = {}) {
    this.bin = options.bin ?? BL_DEFAULT_BIN;
    this.region = options.region ?? BL_DEFAULT_REGION;
    this.site = options.site ?? BL_DEFAULT_SITE;
    this.runner = options.runner ?? defaultRunner;
    this.resolution = options;
  }

  available(): boolean {
    return this.resolve([]) !== undefined;
  }

  async usage(signal: AbortSignal): Promise<BlRunnerResult> {
    return this.run(this.resolve(qwenCloudUsageArgs(this.region, this.site)), signal);
  }

  async consoleCall(signal: AbortSignal): Promise<BlRunnerResult> {
    return this.run(this.resolve(qwenCloudFallbackArgs(this.region, this.site)), signal);
  }

  private resolve(args: string[]): ResolvedBlCommand | undefined {
    return resolveBlCommand(this.bin, args, this.resolution);
  }

  private async run(
    resolved: ResolvedBlCommand | undefined,
    signal: AbortSignal,
  ): Promise<BlRunnerResult> {
    if (resolved === undefined) {
      return { ok: false, code: 'ENOENT', stdout: '', stderr: '' };
    }
    try {
      return await this.runner(resolved.cmd, resolved.args, signal);
    } catch {
      return { ok: false, code: 1, stdout: '', stderr: '' };
    }
  }
}
