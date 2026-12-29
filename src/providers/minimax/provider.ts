import type { HttpClient } from '../../core/http';
import { rangeFor, SHANGHAI, type RangeId } from '../../core/time';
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
import { ENDPOINTS, ORIGINS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { numberOrNull } from '../shape';
import {
  oldestBillingRecordAt,
  readMiniMaxAccountBalance,
  readMiniMaxPlan,
  readMiniMaxRemainsPercent,
  readMiniMaxSubscription,
  readMiniMaxTokenUsage,
  type MiniMaxPlan,
} from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'minimax.plan', titleKey: 'capability.minimax.plan', credential: 'token-plan-key', required: true },
  { id: 'minimax.subscription', titleKey: 'capability.minimax.subscription', credential: 'token-plan-key', required: true },
  { id: 'minimax.tokenUsage', titleKey: 'capability.minimax.tokenUsage', credential: 'token-plan-key', required: true },
  { id: 'minimax.accountBalance', titleKey: 'capability.minimax.accountBalance', credential: 'token-plan-key', required: true },
];

/**
 * MiniMax answers HTTP 200 even when it rejects the credential and reports the
 * refusal in `base_resp.status_code` instead — an invalid key comes back as
 * `1004 cookie is missing, log in again`. Without this check a rejected
 * credential looks like an unexpected response shape.
 */
function credentialRejection(body: unknown): NormalizedError | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const baseResp = (body as { base_resp?: unknown }).base_resp;
  if (typeof baseResp !== 'object' || baseResp === null) return undefined;
  const statusCode = numberOrNull((baseResp as { status_code?: unknown }).status_code);
  if (statusCode === null || statusCode === 0) return undefined;
  return { kind: 'auth', message: 'error.auth' };
}

export class MiniMaxProvider implements QuotaProvider {
  private tokenPlanKey: string | undefined;

  constructor(
    readonly id: Extract<ProviderId, 'minimax-cn' | 'minimax-global'>,
    readonly origin: string,
    private readonly http: HttpClient,
  ) {}

  get displayName(): string {
    return this.id === 'minimax-cn' ? 'MiniMax CN' : 'MiniMax Global';
  }

  /** `/account/query_balance` carries no currency field. */
  private get currency(): string {
    return this.id === 'minimax-cn' ? 'CNY' : 'USD';
  }

  getCapabilities(): ProviderCapabilities {
    return { capabilities: CAPABILITIES };
  }

  async connect(secrets: SecretReader): Promise<ConnectionState> {
    this.tokenPlanKey = await secrets.read(this.id, 'token-plan-key');

    if (this.tokenPlanKey === undefined) return { kind: 'not-configured' };
    return { kind: 'ready', capabilities: CAPABILITIES.map((capability) => capability.id) };
  }

  async fetchSnapshot(
    signal: AbortSignal,
    range: RangeId = 'last7',
    timeZone: string = SHANGHAI,
  ): Promise<ProviderSnapshot> {
    const fetchedAt = new Date().toISOString();
    const capabilities: Record<string, CapabilityState> = {};

    capabilities['minimax.plan'] = await this.fetchPlan(fetchedAt, signal);
    capabilities['minimax.subscription'] = await this.fetchSimple(
      'minimax.subscription',
      ENDPOINTS['minimax.subscription'],
      fetchedAt,
      signal,
      readMiniMaxSubscription,
    );
    capabilities['minimax.tokenUsage'] = await this.fetchTokenUsage(
      fetchedAt,
      range,
      timeZone,
      signal,
    );
    capabilities['minimax.accountBalance'] = await this.fetchSimple(
      'minimax.accountBalance',
      ENDPOINTS['minimax.accountBalance'],
      fetchedAt,
      signal,
      (body) => readMiniMaxAccountBalance(body, this.currency),
    );

    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.tokenPlanKey = undefined;
  }

  /**
   * A credential that belongs to another provider is rejected by every
   * MiniMax endpoint, and the rejection reads as a plain authentication
   * failure — the user is told to reconfigure MiniMax while the key they
   * hold is a DeepSeek one. Name the provider the key actually belongs to.
   */
  private credentialError(fallback: NormalizedError): NormalizedError {
    if (this.tokenPlanKey === undefined) return fallback;
    const vendor = foreignCredentialVendor(this.tokenPlanKey, 'minimax');
    if (vendor === undefined) return fallback;
    return { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[vendor] };
  }

  /**
   * The plan quota is read through a per-region fallback chain: the
   * contract-anchored endpoint first, then the official CLI's
   * `token_plan/remains` (payload-isomorphic), then the authoritative
   * `remains_percent` endpoint with its own parser. A body-level credential
   * rejection never falls through — the same key fails every link — while an
   * HTTP or shape failure moves to the next link; when every link fails the
   * last failure is what the capability reports.
   */
  private async fetchPlan(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.tokenPlanKey === undefined) return { kind: 'unconfigured', reason: 'missing token plan key' };
    const links: Array<{ url: string; read: (body: unknown) => MiniMaxPlan }> = [
      { url: `${this.origin}${ENDPOINTS['minimax.plan']}`, read: readMiniMaxPlan },
    ];
    if (this.id === 'minimax-cn') {
      // The global hosts are unverified (a CN key cannot answer them), so the
      // global provider keeps the old endpoint alone.
      links.push({
        url: `${ORIGINS['minimax-api']}${ENDPOINTS['minimax.tokenPlanRemains']}`,
        read: readMiniMaxPlan,
      });
      links.push({
        url: `${ORIGINS['minimax-backend']}${ENDPOINTS['minimax.remainsPercent']}`,
        read: readMiniMaxRemainsPercent,
      });
    }

    let lastFailure: CapabilityState = {
      kind: 'failed',
      error: { kind: 'malformed', message: 'error.malformed' },
    };
    for (const link of links) {
      // The caller may have given up while a previous link was in flight;
      // its signal decides whether the next link is worth an attempt.
      if (signal.aborted === true) break;
      const result = await this.http.getJson(link.url, {
        bearer: this.tokenPlanKey,
        signal,
      });
      if (!result.ok) {
        lastFailure = { kind: 'failed', error: this.credentialError(result.error) };
        continue;
      }
      const rejection = credentialRejection(result.body);
      if (rejection !== undefined) return { kind: 'failed', error: this.credentialError(rejection) };
      try {
        return { kind: 'ok', fetchedAt, data: link.read(result.body) };
      } catch {
        lastFailure = { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
      }
    }
    return lastFailure;
  }

  private async fetchSimple(
    capabilityId: string,
    path: string,
    fetchedAt: string,
    signal: AbortSignal,
    read: (response: unknown) => unknown,
  ): Promise<CapabilityState> {
    if (this.tokenPlanKey === undefined) return { kind: 'unconfigured', reason: 'missing token plan key' };
    const result = await this.http.getJson(`${this.origin}${path}`, {
      bearer: this.tokenPlanKey,
      signal,
    });
    if (!result.ok) return { kind: 'failed', error: this.credentialError(result.error) };
    const rejection = credentialRejection(result.body);
    if (rejection !== undefined) return { kind: 'failed', error: this.credentialError(rejection) };
    try {
      return { kind: 'ok', fetchedAt, data: read(result.body) };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }

  private async fetchTokenUsage(
    fetchedAt: string,
    range: RangeId,
    timeZone: string,
    signal: AbortSignal,
  ): Promise<CapabilityState> {
    if (this.tokenPlanKey === undefined) {
      return { kind: 'unconfigured', reason: 'missing token plan key' };
    }

    const now = Date.now();
    const records: unknown[] = [];
    let firstBody: Record<string, unknown> | undefined;
    let totalCount: number | null = null;
    const rangeStart = rangeFor(range, now, timeZone).start;
    // A server that caps `limit` below 100 used to look finished after the
    // first page, silently under-counting the range. Page until the server
    // reports no more records, the range is passed, or the hard cap trips.
    const MAX_PAGES = 100;

    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const url = new URL(`${this.origin}${ENDPOINTS['minimax.tokenUsage']}`);
      url.searchParams.set('page', String(page));
      url.searchParams.set('limit', '100');
      const result = await this.http.getJson(url.toString(), {
        bearer: this.tokenPlanKey,
        signal,
      });
      if (!result.ok) return { kind: 'failed', error: this.credentialError(result.error) };
      const rejection = credentialRejection(result.body);
      if (rejection !== undefined) return { kind: 'failed', error: this.credentialError(rejection) };
      if (typeof result.body !== 'object' || result.body === null) {
        return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
      }

      const body = result.body as Record<string, unknown>;
      firstBody ??= body;
      const pageRecords = Array.isArray(body.charge_records) ? body.charge_records : [];
      records.push(...pageRecords);
      totalCount = numberOrNull(body.total_cnt);
      if (pageRecords.length === 0) break;
      const oldest = oldestBillingRecordAt(pageRecords);
      if (oldest !== null && oldest < rangeStart) break;
      if (totalCount !== null && records.length >= totalCount) break;
    }

    try {
      return {
        kind: 'ok',
        fetchedAt,
        data: readMiniMaxTokenUsage(
          { ...firstBody, charge_records: records },
          range,
          now,
          timeZone,
          this.currency,
        ),
      };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }
}
