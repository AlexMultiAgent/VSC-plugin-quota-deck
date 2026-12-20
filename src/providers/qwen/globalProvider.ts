import type {
  CapabilityDescriptor,
  CapabilityState,
  ConnectionState,
  NormalizedError,
  ProviderCapabilities,
  ProviderSnapshot,
  QuotaProvider,
  SecretReader,
} from '../../core/types';
import { SHANGHAI, type RangeId } from '../../core/time';
import { parseQwenCloudWindows, type BailianCli, type BlRunnerResult } from './blcli';
import type { QwenTokenPlan } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'qwen.tokenPlan', titleKey: 'capability.qwen.tokenPlan', credential: 'cli-session', required: true },
];

/**
 * QwenCloud (international) personal Token Plan, read through the official
 * Bailian CLI (`bailian-cli`, command `bl`). The CLI owns the console login,
 * so the extension stores no credential for this provider; it is available
 * only when `bl` is found on PATH. The personal plan exposes no API-key quota
 * endpoint (`BailianGateway.Login.NotLogined`), so there is no fallback to
 * the API key the way the domestic Qwen provider works.
 */
export class QwenCloudProvider implements QuotaProvider {
  readonly id = 'qwen-global' as const;
  readonly displayName = 'QwenCloud';

  constructor(private readonly cli: BailianCli) {}

  getCapabilities(): ProviderCapabilities {
    return { capabilities: CAPABILITIES };
  }

  async connect(_secrets: SecretReader): Promise<ConnectionState> {
    if (!this.cli.available()) return { kind: 'not-configured' };
    return { kind: 'ready', capabilities: CAPABILITIES.map((capability) => capability.id) };
  }

  async fetchSnapshot(
    signal: AbortSignal,
    _range: RangeId = 'last7',
    _timeZone: string = SHANGHAI,
  ): Promise<ProviderSnapshot> {
    const fetchedAt = new Date().toISOString();
    const capabilities: Record<string, CapabilityState> = {};
    capabilities['qwen.tokenPlan'] = await this.fetchTokenPlan(fetchedAt, signal);
    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {}

  private unavailable(): CapabilityState {
    return { kind: 'unconfigured', reason: 'bailian-cli not found' };
  }

  private ok(fetchedAt: string, windows: QwenTokenPlan['windows']): CapabilityState {
    const data: QwenTokenPlan = { windows };
    return { kind: 'ok', fetchedAt, data };
  }

  private async fetchTokenPlan(
    fetchedAt: string,
    signal: AbortSignal,
  ): Promise<CapabilityState> {
    if (!this.cli.available()) return this.unavailable();
    const first = await this.cli.usage(signal);
    if (first.code === 'ENOENT') return this.unavailable();
    if (signal.aborted || first.timedOut === true) {
      return { kind: 'failed', error: { kind: 'timeout', message: 'error.timeout' } };
    }
    if (first.ok) {
      const windows = parseQwenCloudWindows(first.stdout);
      if (windows.length > 0) return this.ok(fetchedAt, windows);
    }

    const fallback = await this.cli.consoleCall(signal);
    if (fallback.code === 'ENOENT') return this.unavailable();
    if (signal.aborted || fallback.timedOut === true) {
      return { kind: 'failed', error: { kind: 'timeout', message: 'error.timeout' } };
    }
    if (fallback.ok) {
      const windows = parseQwenCloudWindows(fallback.stdout);
      if (windows.length > 0) return this.ok(fetchedAt, windows);
    }
    return { kind: 'failed', error: this.failure(first, fallback) };
  }

  private failure(first: BlRunnerResult, fallback: BlRunnerResult): NormalizedError {
    const authLike = [first, fallback].some(
      (result) => !result.ok && looksLikeAuthFailure(result.stderr),
    );
    if (authLike || first.ok || fallback.ok) {
      return { kind: 'auth', message: 'error.qwenCloud.loginRequired' };
    }
    return { kind: 'unknown', message: 'error.qwenCloud.cliFailed' };
  }
}

function looksLikeAuthFailure(stderr: string): boolean {
  return /not\s*log(?:ged)?\s*in|notlogined|login|log\s*in|unauthenticated|not\s+authenticated|unauthorized|expired|401|登录/i.test(
    stderr,
  );
}
