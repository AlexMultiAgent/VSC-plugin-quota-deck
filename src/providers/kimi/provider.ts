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
import type { MessageKey } from '../../localization/messages';
import { ENDPOINTS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { quotaExhaustedKind, readKimiUsage, type KimiExhaustedKind } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'kimi.usage', titleKey: 'capability.kimi.usage', credential: 'api-key', required: true },
];

const EXHAUSTED_MESSAGE: Record<KimiExhaustedKind, MessageKey> = {
  fiveHour: 'error.quotaExhausted.fiveHour',
  monthly: 'error.quotaExhausted.monthly',
  credit: 'error.quotaExhausted.credit',
};

export class KimiProvider implements QuotaProvider {
  private apiKey: string | undefined;

  constructor(
    readonly id: Extract<ProviderId, 'kimi' | 'kimi-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  ) {}

  get displayName(): string {
    return this.id === 'kimi' ? 'Kimi' : 'Kimi Global';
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
    capabilities['kimi.usage'] = await this.fetchUsage(fetchedAt, signal);
    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.apiKey = undefined;
  }

  private async fetchUsage(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.apiKey === undefined) return { kind: 'unconfigured', reason: 'missing api key' };
    // Refuse a stored foreign credential before the request: the provider the
    // key belongs to has no credential of its own, so sending it here would
    // report an authentication failure for a provider the user never configured.
    const foreign = foreignCredentialVendor(this.apiKey, 'kimi');
    if (foreign !== undefined) {
      return { kind: 'failed', error: { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[foreign] } };
    }

    const result = await this.http.getJson(`${this.origin}${ENDPOINTS['kimi.usage']}`, {
      bearer: this.apiKey,
      // A neutral, honest client label. Community tools report a User-Agent
      // gate on the Kimi endpoints; the official client sends none, so this
      // stays a confirm-at-capture item — the header costs nothing.
      headers: { 'User-Agent': 'quota-deck-cn (quota reader)' },
      signal,
    });
    if (!result.ok) {
      // A key without a coding plan is not a broken credential.
      if (result.error.status === 404) {
        return { kind: 'unsupported', reason: 'no coding plan on this key' };
      }
      // A 403/429 carrying quota-exhausted copy is the truth when the cached
      // data lags: classify it as exhausted, never as auth or rate limiting.
      if (result.error.status === 403 || result.error.status === 429) {
        const exhausted = quotaExhaustedKind(result.body);
        if (exhausted !== undefined) {
          return {
            kind: 'failed',
            error: { kind: 'unknown', message: EXHAUSTED_MESSAGE[exhausted] },
          };
        }
      }
      return { kind: 'failed', error: result.error };
    }

    try {
      return {
        kind: 'ok',
        fetchedAt,
        data: readKimiUsage(result.body, this.id === 'kimi' ? 'CNY' : 'USD'),
      };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }
}
