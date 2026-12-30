import type { HttpClient } from '../../core/http';
import type {
  CapabilityDescriptor,
  CapabilityState,
  ConnectionState,
  NormalizedError,
  ProviderCapabilities,
  ProviderId,
  ProviderSnapshot,
  QuotaProvider,
  SecretReader,
} from '../../core/types';
import { SHANGHAI, type RangeId } from '../../core/time';
import { ENDPOINTS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { readGlmEnvelope, readGlmPlan } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'glm.plan', titleKey: 'capability.glm.plan', credential: 'api-key', required: true },
];

export class GlmProvider implements QuotaProvider {
  private apiKey: string | undefined;

  constructor(
    readonly id: Extract<ProviderId, 'glm' | 'glm-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  ) {}

  get displayName(): string {
    return this.id === 'glm' ? 'GLM' : 'GLM (Z.ai)';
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
    capabilities['glm.plan'] = await this.fetchPlan(fetchedAt, signal);
    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.apiKey = undefined;
  }

  /**
   * A credential that belongs to another provider is rejected here as well,
   * and the rejection names the provider the key actually belongs to.
   */
  private credentialError(fallback: NormalizedError): NormalizedError {
    if (this.apiKey === undefined) return fallback;
    const vendor = foreignCredentialVendor(this.apiKey, 'glm');
    if (vendor === undefined) return fallback;
    return { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[vendor] };
  }

  private async fetchPlan(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.apiKey === undefined) return { kind: 'unconfigured', reason: 'missing api key' };
    // Refuse a stored foreign credential before the request: the provider the
    // key belongs to has no credential of its own, so sending it here would
    // report an authentication failure for a provider the user never configured.
    const foreign = foreignCredentialVendor(this.apiKey, 'glm');
    if (foreign !== undefined) {
      return { kind: 'failed', error: { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[foreign] } };
    }
    const result = await this.http.getJson(`${this.origin}${ENDPOINTS['glm.plan']}`, {
      // The key goes out bare: the vendor's client sends it that way, and the
      // `bearer` option would add a `Bearer ` prefix it does not use.
      headers: { Authorization: this.apiKey },
      signal,
    });
    if (!result.ok) return { kind: 'failed', error: this.credentialError(result.error) };
    try {
      const envelope = readGlmEnvelope(result.body);
      if (envelope.kind === 'auth') {
        return {
          kind: 'failed',
          error: this.credentialError({ kind: 'auth', message: 'error.auth' }),
        };
      }
      if (envelope.kind === 'unsupported') {
        return { kind: 'unsupported', reason: 'the account has no coding plan' };
      }
      return { kind: 'ok', fetchedAt, data: readGlmPlan(result.body) };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }
}
