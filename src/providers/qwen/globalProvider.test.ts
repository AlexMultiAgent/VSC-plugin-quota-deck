import { describe, expect, it, vi } from 'vitest';
import { capabilityValue } from '../../core/capability';
import type { SecretReader } from '../../core/types';
import { BailianCli, qwenCloudUsageArgs, type BlRunner, type BlRunnerResult } from './blcli';
import { QwenCloudProvider } from './globalProvider';
import type { QwenTokenPlan } from './shape';

const SIGNAL = new AbortController().signal;
const OK_PAYLOAD = JSON.stringify({
  data: {
    per5HourPercentage: 0.25,
    per1WeekPercentage: 0.6,
    per1MonthPercentage: 0.9,
  },
});
const WINDOWS = [
  { cycle: 'fiveHour', usedRatio: 0.25, resetAt: null },
  { cycle: 'weekly', usedRatio: 0.6, resetAt: null },
  { cycle: 'monthly', usedRatio: 0.9, resetAt: null },
];

function result(partial: Partial<BlRunnerResult> = {}): BlRunnerResult {
  return { ok: true, code: 0, stdout: '', stderr: '', ...partial };
}

interface FakeCliOptions {
  readonly available?: boolean;
  readonly usage?: BlRunnerResult;
  readonly consoleCall?: BlRunnerResult;
}

function fakeCli(options: FakeCliOptions = {}) {
  const usage = vi.fn(async () => options.usage ?? result());
  const consoleCall = vi.fn(async () => options.consoleCall ?? result());
  const cli = {
    available: vi.fn(() => options.available ?? true),
    usage,
    consoleCall,
  } as unknown as BailianCli;
  return { cli, usage, consoleCall };
}

function tokenPlan(snapshot: Awaited<ReturnType<QwenCloudProvider['fetchSnapshot']>>) {
  return capabilityValue<QwenTokenPlan>(snapshot, 'qwen.tokenPlan');
}

function planState(snapshot: Awaited<ReturnType<QwenCloudProvider['fetchSnapshot']>>) {
  return snapshot.capabilities['qwen.tokenPlan'];
}

describe('QwenCloudProvider', () => {
  it('exposes the QwenCloud identity and one CLI-session capability', () => {
    const provider = new QwenCloudProvider(fakeCli().cli);
    expect(provider.id).toBe('qwen-global');
    expect(provider.displayName).toBe('QwenCloud');
    expect(provider.getCapabilities()).toEqual({
      capabilities: [
        {
          id: 'qwen.tokenPlan',
          titleKey: 'capability.qwen.tokenPlan',
          credential: 'cli-session',
          required: true,
        },
      ],
    });
  });

  it('is not configured when the CLI is missing', async () => {
    const { cli } = fakeCli({ available: false });
    const provider = new QwenCloudProvider(cli);
    expect(await provider.connect({ read: vi.fn() } as unknown as SecretReader)).toEqual({
      kind: 'not-configured',
    });
  });

  it('is ready when the CLI is on PATH without reading any secret', async () => {
    const read = vi.fn();
    const { cli } = fakeCli({ available: true });
    const provider = new QwenCloudProvider(cli);
    expect(await provider.connect({ read } as unknown as SecretReader)).toEqual({
      kind: 'ready',
      capabilities: ['qwen.tokenPlan'],
    });
    expect(read).not.toHaveBeenCalled();
  });

  it('reports no windows as unconfigured when the CLI is missing at fetch time', async () => {
    const { cli, usage, consoleCall } = fakeCli({ available: false });
    const provider = new QwenCloudProvider(cli);
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(snapshot.providerId).toBe('qwen-global');
    expect(planState(snapshot)).toEqual({
      kind: 'unconfigured',
      reason: 'bailian-cli not found',
    });
    expect(usage).not.toHaveBeenCalled();
    expect(consoleCall).not.toHaveBeenCalled();
  });

  it('reads the three windows from bl usage token-plan', async () => {
    const { cli, consoleCall } = fakeCli({
      usage: result({ stdout: OK_PAYLOAD }),
    });
    const provider = new QwenCloudProvider(cli);
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({ kind: 'ok', fetchedAt: snapshot.fetchedAt });
    expect(tokenPlan(snapshot)?.windows).toEqual(WINDOWS);
    expect(consoleCall).not.toHaveBeenCalled();
  });

  it('falls back to the console call when the CLI prints no usable windows', async () => {
    const { cli, consoleCall } = fakeCli({
      usage: result({ stdout: '' }),
      consoleCall: result({
        stdout: JSON.stringify({ data: { Data: { per1MonthPercentage: 50 } } }),
      }),
    });
    const provider = new QwenCloudProvider(cli);
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(consoleCall).toHaveBeenCalledTimes(1);
    expect(tokenPlan(snapshot)?.windows).toEqual([
      { cycle: 'monthly', usedRatio: 0.5, resetAt: null },
    ]);
  });

  it('falls back when the token-plan command fails without an ENOENT code', async () => {
    const { cli, consoleCall } = fakeCli({
      usage: result({ ok: false, code: 1, stdout: '', stderr: 'unknown flag' }),
      consoleCall: result({ stdout: OK_PAYLOAD }),
    });
    const provider = new QwenCloudProvider(cli);
    const snapshot = await provider.fetchSnapshot(SIGNAL);
    expect(consoleCall).toHaveBeenCalledTimes(1);
    expect(tokenPlan(snapshot)?.windows).toEqual(WINDOWS);
  });

  it('reports unconfigured when either command reports ENOENT', async () => {
    const missing = fakeCli({
      usage: result({ ok: false, code: 'ENOENT', stdout: '', stderr: '' }),
    });
    const first = await new QwenCloudProvider(missing.cli).fetchSnapshot(SIGNAL);
    expect(planState(first)).toEqual({ kind: 'unconfigured', reason: 'bailian-cli not found' });
    expect(missing.consoleCall).not.toHaveBeenCalled();

    const fallbackMissing = fakeCli({
      usage: result({ ok: false, code: 1, stdout: '', stderr: 'usage failed' }),
      consoleCall: result({ ok: false, code: 'ENOENT', stdout: '', stderr: '' }),
    });
    const second = await new QwenCloudProvider(fallbackMissing.cli).fetchSnapshot(SIGNAL);
    expect(planState(second)).toEqual({ kind: 'unconfigured', reason: 'bailian-cli not found' });
  });

  it('asks for a console login when both commands succeed without windows', async () => {
    const { cli } = fakeCli({
      usage: result({ stdout: '{}' }),
      consoleCall: result({ stdout: '{}' }),
    });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.qwenCloud.loginRequired' },
    });
  });

  it.each([
    'Error: BailianGateway.Login.NotLogined',
    'please log in first',
    'Not Logged In',
    '401 Unauthorized',
    'token expired',
    '请先登录',
  ])('maps an auth-like stderr (%s) to the login hint', async (stderr) => {
    const failing = result({ ok: false, code: 1, stdout: '', stderr });
    const { cli } = fakeCli({ usage: failing, consoleCall: failing });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.qwenCloud.loginRequired' },
    });
  });

  it('maps a generic CLI failure to cliFailed without leaking stderr', async () => {
    const secret = 'sk-sp-secret-value-should-not-leak';
    const { cli } = fakeCli({
      usage: result({ ok: false, code: 1, stdout: '', stderr: `boom ${secret}` }),
      consoleCall: result({ ok: false, code: 1, stdout: '', stderr: `socket hang up ${secret}` }),
    });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'unknown', message: 'error.qwenCloud.cliFailed' },
    });
    expect(JSON.stringify(snapshot)).not.toContain(secret);
  });

  it('reports a timeout from the first command without running the fallback', async () => {
    const { cli, consoleCall } = fakeCli({
      usage: result({ ok: false, code: 1, stdout: '', stderr: '', timedOut: true }),
    });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'timeout', message: 'error.timeout' },
    });
    expect(consoleCall).not.toHaveBeenCalled();
  });

  it('reports a timeout from the fallback command', async () => {
    const { cli } = fakeCli({
      usage: result({ ok: false, code: 1, stdout: '', stderr: 'not logged in' }),
      consoleCall: result({ ok: false, code: 1, stdout: '', stderr: '', timedOut: true }),
    });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'timeout', message: 'error.timeout' },
    });
  });

  it('reports a timeout when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const { cli, consoleCall } = fakeCli({ usage: result({ stdout: OK_PAYLOAD }) });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(controller.signal);
    expect(planState(snapshot)).toMatchObject({
      kind: 'failed',
      error: { kind: 'timeout', message: 'error.timeout' },
    });
    expect(consoleCall).not.toHaveBeenCalled();
  });

  it('wires the provider through a real BailianCli and fixed argv', async () => {
    const runner = vi.fn<BlRunner>(async () => result({ stdout: OK_PAYLOAD }));
    const cli = new BailianCli({
      platform: 'linux',
      bin: '/opt/bl',
      exists: (path) => path === '/opt/bl',
      runner,
    });
    const snapshot = await new QwenCloudProvider(cli).fetchSnapshot(SIGNAL);
    expect(tokenPlan(snapshot)?.windows).toEqual(WINDOWS);
    expect(runner).toHaveBeenCalledWith('/opt/bl', qwenCloudUsageArgs(), SIGNAL);
  });

  it('disposes without throwing', () => {
    const provider = new QwenCloudProvider(fakeCli().cli);
    expect(() => provider.dispose()).not.toThrow();
  });
});
