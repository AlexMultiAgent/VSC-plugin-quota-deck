import { posix, win32 } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ENDPOINTS } from '../endpoints';
import {
  BL_DEFAULT_REGION,
  BL_DEFAULT_SITE,
  BailianCli,
  parseQwenCloudWindows,
  qwenCloudFallbackArgs,
  qwenCloudUsageApi,
  qwenCloudUsageArgs,
  resolveBlCommand,
  type BlRunner,
  type BlRunnerResult,
} from './blcli';

const SIGNAL = new AbortController().signal;

function existsIn(...paths: string[]): (candidate: string) => boolean {
  const present = new Set(paths);
  return (candidate) => present.has(candidate);
}

function runnerFor(result: BlRunnerResult) {
  return vi.fn<BlRunner>(async () => result);
}

describe('qwenCloudUsageApi', () => {
  it('reads the console API id from the shared endpoint table', () => {
    expect(ENDPOINTS['qwen.tokenPlanUsage']).toContain(
      encodeURIComponent('zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage'),
    );
    expect(qwenCloudUsageApi()).toBe('zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage');
  });
});

describe('qwenCloudUsageArgs', () => {
  it('builds the fixed argv for the international token-plan command', () => {
    expect(qwenCloudUsageArgs()).toEqual([
      'usage',
      'token-plan',
      '--output',
      'json',
      '--console-region',
      BL_DEFAULT_REGION,
      '--console-site',
      BL_DEFAULT_SITE,
    ]);
    expect(BL_DEFAULT_REGION).toBe('ap-southeast-1');
    expect(BL_DEFAULT_SITE).toBe('international');
  });

  it('carries a custom region and site', () => {
    expect(qwenCloudUsageArgs('cn-hangzhou', 'china')).toEqual([
      'usage',
      'token-plan',
      '--output',
      'json',
      '--console-region',
      'cn-hangzhou',
      '--console-site',
      'china',
    ]);
  });
});

describe('qwenCloudFallbackArgs', () => {
  it('builds the fixed console-call argv for the personal usage API', () => {
    expect(qwenCloudFallbackArgs()).toEqual([
      'console',
      'call',
      '--api',
      qwenCloudUsageApi(),
      '--data',
      '{}',
      '--output',
      'json',
      '--console-region',
      BL_DEFAULT_REGION,
      '--console-site',
      BL_DEFAULT_SITE,
    ]);
  });

  it('carries a custom region and site', () => {
    const args = qwenCloudFallbackArgs('eu-west-1', 'europe');
    expect(args).toContain('eu-west-1');
    expect(args).toContain('europe');
    expect(args).toContain(qwenCloudUsageApi());
  });
});

describe('parseQwenCloudWindows', () => {
  const FIVE_HOUR_RESET = 1_790_000_000_000;
  const WEEKLY_RESET = 1_790_600_000_000;
  const MONTHLY_RESET = 1_793_000_000_000;

  it('parses a usage payload into five-hour, weekly and monthly windows', () => {
    const stdout = JSON.stringify({
      code: '200',
      data: {
        per5HourPercentage: 0.42,
        per5HourResetTime: FIVE_HOUR_RESET,
        per1WeekPercentage: 81,
        per1WeekResetTime: WEEKLY_RESET,
        per1MonthPercentage: 1,
        per1MonthResetTime: MONTHLY_RESET,
      },
    });
    expect(parseQwenCloudWindows(stdout)).toEqual([
      { cycle: 'fiveHour', usedRatio: 0.42, resetAt: FIVE_HOUR_RESET },
      { cycle: 'weekly', usedRatio: 0.81, resetAt: WEEKLY_RESET },
      { cycle: 'monthly', usedRatio: 1, resetAt: MONTHLY_RESET },
    ]);
  });

  it('treats a value of exactly 1 as a fully used window', () => {
    expect(parseQwenCloudWindows(JSON.stringify({ per1MonthPercentage: 1 }))).toEqual([
      { cycle: 'monthly', usedRatio: 1, resetAt: null },
    ]);
    expect(parseQwenCloudWindows(JSON.stringify({ per1MonthPercentage: 0 }))).toEqual([
      { cycle: 'monthly', usedRatio: 0, resetAt: null },
    ]);
  });

  it('finds the fields in a nested console-call payload', () => {
    const stdout = JSON.stringify({
      data: { Data: { per1WeekPercentage: 0.5, per1WeekResetTime: 123 } },
    });
    expect(parseQwenCloudWindows(stdout)).toEqual([
      { cycle: 'weekly', usedRatio: 0.5, resetAt: 123 },
    ]);
  });

  it('keeps the window order independent of the JSON key order', () => {
    const stdout = JSON.stringify({
      per1MonthPercentage: 0.3,
      per1WeekPercentage: 0.2,
      per5HourPercentage: 0.1,
    });
    expect(parseQwenCloudWindows(stdout).map((window) => window.cycle)).toEqual([
      'fiveHour',
      'weekly',
      'monthly',
    ]);
  });

  it('clamps percentages into the 0..1 ratio range', () => {
    const windows = parseQwenCloudWindows(
      JSON.stringify({
        per5HourPercentage: -0.4,
        per1WeekPercentage: 250,
        per1MonthPercentage: 100,
      }),
    );
    expect(windows).toEqual([
      { cycle: 'fiveHour', usedRatio: 0, resetAt: null },
      { cycle: 'weekly', usedRatio: 1, resetAt: null },
      { cycle: 'monthly', usedRatio: 1, resetAt: null },
    ]);
  });

  it('drops a reset time that is not a safe non-negative integer', () => {
    const windows = parseQwenCloudWindows(
      JSON.stringify({
        per5HourPercentage: 0.1,
        per5HourResetTime: 1.5,
        per1WeekPercentage: 0.2,
        per1WeekResetTime: -1,
        per1MonthPercentage: 0.3,
        per1MonthResetTime: '1793000000000',
      }),
    );
    expect(windows.map((window) => window.resetAt)).toEqual([null, null, null]);
  });

  it('ignores fields outside the allowlist', () => {
    expect(
      parseQwenCloudWindows(JSON.stringify({ per1DayPercentage: 0.5, quota: 7 })),
    ).toEqual([]);
  });

  it('returns no windows for malformed or non-object JSON', () => {
    expect(parseQwenCloudWindows('')).toEqual([]);
    expect(parseQwenCloudWindows('not json')).toEqual([]);
    expect(parseQwenCloudWindows('[]')).toEqual([]);
    expect(parseQwenCloudWindows('42')).toEqual([]);
    expect(parseQwenCloudWindows('null')).toEqual([]);
  });
});

describe('resolveBlCommand', () => {
  it('finds bl on PATH outside Windows and keeps the argv', () => {
    const dir = posix.join('opt', 'bin');
    const bin = posix.join(dir, 'bl');
    const resolved = resolveBlCommand('bl', ['usage'], {
      platform: 'linux',
      pathEnv: dir,
      exists: existsIn(bin),
    });
    expect(resolved).toEqual({ cmd: bin, args: ['usage'] });
  });

  it('returns undefined when bl is missing', () => {
    expect(
      resolveBlCommand('bl', [], {
        platform: 'linux',
        pathEnv: posix.join('opt', 'bin'),
        exists: () => false,
      }),
    ).toBeUndefined();
  });

  it('runs a path-like binary directly when it exists', () => {
    const bin = '/custom/bin/bl';
    expect(
      resolveBlCommand(bin, ['usage'], {
        platform: 'linux',
        exists: existsIn(bin),
      }),
    ).toEqual({ cmd: bin, args: ['usage'] });
    expect(
      resolveBlCommand(bin, ['usage'], { platform: 'linux', exists: () => false }),
    ).toBeUndefined();
  });

  it('maps a Windows npm .cmd shim to the bundled entry run by node', () => {
    const npmDir = win32.join('C:', 'Users', 'tester', 'AppData', 'Roaming', 'npm');
    const shim = win32.join(npmDir, 'bl.cmd');
    const entry = win32.join(npmDir, 'node_modules', 'bailian-cli', 'dist', 'bailian.mjs');
    const resolved = resolveBlCommand('bl', ['usage', 'token-plan'], {
      platform: 'win32',
      pathEnv: [win32.join('C:', 'Windows'), npmDir].join(';'),
      pathExt: '.COM;.EXE;.BAT;.CMD',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      exists: existsIn(shim, entry),
    });
    expect(resolved).toEqual({
      cmd: 'C:\\Program Files\\nodejs\\node.exe',
      args: [entry, 'usage', 'token-plan'],
    });
  });

  it('runs a Windows .exe directly', () => {
    const dir = win32.join('C:', 'tools');
    const exe = win32.join(dir, 'bl.exe');
    const resolved = resolveBlCommand('bl', ['usage'], {
      platform: 'win32',
      pathEnv: dir,
      pathExt: '.EXE',
      exists: existsIn(exe),
    });
    expect(resolved).toEqual({ cmd: exe, args: ['usage'] });
  });

  it('runs a JavaScript entry through node on Windows', () => {
    const dir = win32.join('C:', 'tools');
    const entry = win32.join(dir, 'bl.mjs');
    const resolved = resolveBlCommand('bl', ['usage'], {
      platform: 'win32',
      pathEnv: dir,
      pathExt: '.MJS',
      execPath: 'node.exe',
      exists: existsIn(entry),
    });
    expect(resolved).toEqual({ cmd: 'node.exe', args: [entry, 'usage'] });
  });

  it('refuses a Windows shim with no underlying bailian.mjs entry', () => {
    const dir = win32.join('C:', 'Users', 'tester', 'AppData', 'Roaming', 'npm');
    const shim = win32.join(dir, 'bl.cmd');
    expect(
      resolveBlCommand('bl', ['usage'], {
        platform: 'win32',
        pathEnv: dir,
        pathExt: '.CMD',
        exists: existsIn(shim),
      }),
    ).toBeUndefined();
  });
});

describe('BailianCli', () => {
  function cliWith(result: BlRunnerResult, overrides: Record<string, unknown> = {}) {
    const runner = runnerFor(result);
    const cli = new BailianCli({
      platform: 'linux',
      bin: '/opt/bl',
      exists: existsIn('/opt/bl'),
      runner,
      ...overrides,
    });
    return { cli, runner };
  }

  it('reports unavailability when bl is not on PATH', () => {
    const runner = vi.fn<BlRunner>();
    const cli = new BailianCli({ platform: 'linux', pathEnv: '', exists: () => false, runner });
    expect(cli.available()).toBe(false);
    return cli.usage(SIGNAL).then((result) => {
      expect(result).toEqual({ ok: false, code: 'ENOENT', stdout: '', stderr: '' });
      expect(runner).not.toHaveBeenCalled();
    });
  });

  it('reports availability when bl resolves', () => {
    const { cli } = cliWith({ ok: true, code: 0, stdout: '', stderr: '' });
    expect(cli.available()).toBe(true);
  });

  it('passes the fixed token-plan argv and the abort signal to the runner', async () => {
    const { cli, runner } = cliWith({ ok: true, code: 0, stdout: '{}', stderr: '' });
    const result = await cli.usage(SIGNAL);
    expect(result).toEqual({ ok: true, code: 0, stdout: '{}', stderr: '' });
    expect(runner).toHaveBeenCalledWith('/opt/bl', qwenCloudUsageArgs(), SIGNAL);
  });

  it('passes the fallback console-call argv with a custom region and site', async () => {
    const { cli, runner } = cliWith(
      { ok: true, code: 0, stdout: '{}', stderr: '' },
      { region: 'eu-west-1', site: 'europe' },
    );
    await cli.consoleCall(SIGNAL);
    expect(runner).toHaveBeenCalledWith(
      '/opt/bl',
      qwenCloudFallbackArgs('eu-west-1', 'europe'),
      SIGNAL,
    );
  });

  it('turns a throwing runner into a failed result without leaking the error', async () => {
    const runner = vi.fn<BlRunner>(async () => {
      throw new Error('spawn failure sk-sp-secret');
    });
    const cli = new BailianCli({
      platform: 'linux',
      bin: '/opt/bl',
      exists: existsIn('/opt/bl'),
      runner,
    });
    const result = await cli.usage(SIGNAL);
    expect(result).toEqual({ ok: false, code: 1, stdout: '', stderr: '' });
    expect(JSON.stringify(result)).not.toContain('sk-sp-secret');
  });

  it('passes through an ENOENT result from the runner', async () => {
    const { cli } = cliWith({ ok: false, code: 'ENOENT', stdout: '', stderr: '' });
    expect(await cli.usage(SIGNAL)).toEqual({
      ok: false,
      code: 'ENOENT',
      stdout: '',
      stderr: '',
    });
  });
});
