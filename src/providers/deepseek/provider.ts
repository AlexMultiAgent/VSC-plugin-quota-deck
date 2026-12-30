import type { HttpClient } from '../../core/http';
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
import { ENDPOINTS, ORIGINS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { readDeepSeekBalance } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'deepseek.balance', titleKey: 'capability.deepseek.balance', credential: 'api-key', required: true },
];

export class DeepSeekProvider implements QuotaProvider {
  readonly id = 'deepseek' as const;
  readonly displayName = 'DeepSeek';
  private apiKey: string | undefined;

  constructor(private readonly http: HttpClient) {}

  getCapabilities(): ProviderCapabilities {
    return { capabilities: CAPABILITIES };
  }

  async connect(secrets: SecretReader): Promise<ConnectionState> {
    this.apiKey = await secrets.read(this.id, 'api-key');

    if (this.apiKey === undefined) return { kind: 'not-configured' };
    return { kind: 'ready', capabilities: CAPABILITIES.map((capability) => capability.id) };
  }

  async fetchSnapshot(
    signal: AbortSignal,
    _range: RangeId = 'last7',
    _timeZone: string = SHANGHAI,
  ): Promise<ProviderSnapshot> {
    const fetchedAt = new Date().toISOString();
    const capabilities: Record<string, CapabilityState> = {};
    capabilities['deepseek.balance'] = await this.fetchBalance(fetchedAt, signal);

    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.apiKey = undefined;
  }

  /**
   * A credential that belongs to another provider is rejected here as well,
   * and the rejection reads as a plain authentication failure — the user is
   * told to reconfigure DeepSeek while the key they hold is a MiniMax one.
   * Name the provider the key actually belongs to.
   */
  private credentialError(fallback: NormalizedError): NormalizedError {
    if (this.apiKey === undefined) return fallback;
    const vendor = foreignCredentialVendor(this.apiKey, 'deepseek');
    if (vendor === undefined) return fallback;
    return { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[vendor] };
  }

  private async fetchBalance(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.apiKey === undefined) return { kind: 'unconfigured', reason: 'missing api key' };
    const result = await this.http.getJson(`${ORIGINS['deepseek-api']}${ENDPOINTS['deepseek.balance']}`, {
      bearer: this.apiKey,
      signal,
    });
    if (!result.ok) return { kind: 'failed', error: this.credentialError(result.error) };
    try {
      return { kind: 'ok', fetchedAt, data: readDeepSeekBalance(result.body) };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }

}
