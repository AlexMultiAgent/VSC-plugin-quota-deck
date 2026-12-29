import type { HttpClient } from '../../core/http';
import type {
  CapabilityDescriptor,
  CapabilityState,
  ConnectionState,
  ProviderCapabilities,
  ProviderId,
  ProviderSnapshot,
  QuotaProvider,
  SecretReader,
} from '../../core/types';
import { SHANGHAI, type RangeId } from '../../core/time';
import { ENDPOINTS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { readMoonshotBalance } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  {
    id: 'moonshot.balance',
    titleKey: 'capability.moonshot.balance',
    credential: 'api-key',
    required: true,
  },
];

export class MoonshotProvider implements QuotaProvider {
  private apiKey: string | undefined;

  constructor(
    readonly id: Extract<ProviderId, 'moonshot' | 'moonshot-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  ) {}

  get displayName(): string {
    return this.id === 'moonshot' ? 'Moonshot' : 'Moonshot Global';
  }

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
    capabilities['moonshot.balance'] = await this.fetchBalance(fetchedAt, signal);
    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.apiKey = undefined;
  }

  private async fetchBalance(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.apiKey === undefined) return { kind: 'unconfigured', reason: 'missing api key' };
    // Refuse a stored foreign credential before the request: the provider the
    // key belongs to has no credential of its own, so sending it here would
    // report an authentication failure for a provider the user never configured.
    const foreign = foreignCredentialVendor(this.apiKey, 'moonshot');
    if (foreign !== undefined) {
      return { kind: 'failed', error: { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[foreign] } };
    }

    const result = await this.http.getJson(`${this.origin}${ENDPOINTS['moonshot.balance']}`, {
      bearer: this.apiKey,
      signal,
    });
    if (!result.ok) return { kind: 'failed', error: result.error };

    try {
      return { kind: 'ok', fetchedAt, data: readMoonshotBalance(result.body) };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }
}
