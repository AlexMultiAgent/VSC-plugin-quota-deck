import { normalizeError } from '../../src/core/errors';
import { HttpClient } from '../../src/core/http';
import { resolveTimeZone, type RangeId } from '../../src/core/time';
import type {
  CapabilityState,
  ConnectionState,
  ProviderId,
  ProviderSnapshot,
  QuotaProvider,
} from '../../src/core/types';
import type { ResolvedLanguage, Translator } from '../../src/localization';
import { translatorFor } from '../../src/localization';
import { buildDashboardModel, type DashboardProvider, type ProviderHealth } from '../../src/presentation/dashboard/viewModel';
import { providerDisplayName } from '../../src/presentation/display';
import { pricingState } from '../../src/providers/deepseek/pricing';
import { buildProviders } from '../../src/providers/registry';
import { BailianCli } from '../../src/providers/qwen/blcli';
import { credentialEnvNames, envSecretReader } from './credentials';
import { parseLanguage, unknownLanguageMessage } from './languages';

export interface CollectQuotaOptions {
  readonly provider?: ProviderId;
  readonly range?: RangeId;
  readonly language?: ResolvedLanguage;
  readonly timeZone?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly now?: number;
  readonly requestTimeoutMs?: number;
}

export interface ProviderQuotaReport {
  readonly id: ProviderId;
  readonly name: string;
  readonly state: ProviderHealth;
  readonly stateLabel: string;
  readonly fetchedAt: string | null;
  readonly accountValue: { readonly label: string; readonly value: string } | null;
  readonly meters: DashboardProvider['meters'];
  readonly details: DashboardProvider['details'];
  readonly hoursLabel: string | null;
  readonly hoursState: DashboardProvider['hoursState'];
  readonly note: string | null;
  readonly message: string | null;
}

export interface MissingCredentials {
  readonly provider: ProviderId;
  readonly env: string[];
}

export interface QuotaReport {
  readonly generatedAt: string;
  readonly timeZone: string;
  readonly range: RangeId;
  readonly rangeLabel: string;
  readonly language: ResolvedLanguage;
  readonly providers: ProviderQuotaReport[];
  readonly missingCredentials: MissingCredentials[];
}

function failedCapabilities(provider: QuotaProvider): Record<string, CapabilityState> {
  const error = normalizeError({ malformed: true });
  const capabilities: Record<string, CapabilityState> = {};
  for (const capability of provider.getCapabilities().capabilities) {
    capabilities[capability.id] = { kind: 'failed', error };
  }
  return capabilities;
}

/**
 * Fetch one snapshot per selected provider and reduce them through the same
 * dashboard view model the extension uses, so the MCP report cannot disagree
 * with the VS Code surfaces about a balance, a percentage or a reset time.
 */
export async function collectQuota(options: CollectQuotaOptions = {}): Promise<QuotaReport> {
  const env = options.env ?? process.env;
  const now = options.now ?? Date.now();
  const language = options.language ?? 'en-US';
  // The tool schema and the CLI both reject a language that names no bundle,
  // but this is the last gate before the labels are picked, and a value that
  // reached `translatorFor()` silently would render an English report under
  // a Chinese request.
  if (parseLanguage(language) === undefined) {
    throw new Error(unknownLanguageMessage(language));
  }
  const range = options.range ?? 'last7';
  const timeZone = resolveTimeZone(options.timeZone ?? env.QUOTA_DECK_TIME_ZONE);
  const t: Translator = translatorFor(language);
  const http = new HttpClient({ timeoutMs: 15_000, maxAttempts: 2 });
  const secrets = envSecretReader(env);
  // QwenCloud resolves the Bailian CLI from the same environment the caller
  // supplied, so an empty test env never reaches a CLI on the host machine.
  const qwenCloudCli = new BailianCli({ pathEnv: env.PATH ?? env.Path ?? '' });
  const providers = buildProviders(http, { qwenCloudCli }).filter(
    (provider) => options.provider === undefined || provider.id === options.provider,
  );

  const connections = new Map<ProviderId, ConnectionState>();
  const snapshots: Partial<Record<ProviderId, ProviderSnapshot>> = {};

  // Providers are independent: run them together so one slow host costs its
  // own timeout instead of adding to every other provider's wait.
  await Promise.all(
    providers.map(async (provider) => {
      connections.set(provider.id, await provider.connect(secrets));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.requestTimeoutMs ?? 30_000);
      try {
        snapshots[provider.id] = await provider.fetchSnapshot(controller.signal, range, timeZone);
      } catch {
        snapshots[provider.id] = {
          providerId: provider.id,
          fetchedAt: new Date(now).toISOString(),
          capabilities: failedCapabilities(provider),
        };
      } finally {
        clearTimeout(timer);
        provider.dispose();
      }
    }),
  );

  const model = buildDashboardModel({
    snapshots,
    order: providers.map((provider) => provider.id),
    t,
    range,
    pricing: pricingState(now),
    timeZone,
    now,
  });

  const byId = new Map<ProviderId, ProviderQuotaReport>();
  for (const provider of model.providers) {
    byId.set(provider.id, {
      id: provider.id,
      name: provider.name,
      state: provider.state,
      stateLabel: provider.stateLabel,
      fetchedAt: provider.fetchedAt,
      accountValue:
        provider.accountValue === null
          ? null
          : { label: provider.accountValue.label, value: provider.accountValue.value },
      meters: provider.meters,
      details: provider.details,
      hoursLabel: provider.hoursLabel,
      hoursState: provider.hoursState,
      note: provider.note,
      message: provider.message,
    });
  }
  for (const provider of providers) {
    if (byId.has(provider.id)) continue;
    const envNames = credentialEnvNames(provider.id);
    byId.set(provider.id, {
      id: provider.id,
      name: providerDisplayName(provider.id),
      state: 'not-configured',
      stateLabel: t('state.unconfigured'),
      fetchedAt: null,
      accountValue: null,
      meters: [],
      details: [],
      hoursLabel: null,
      hoursState: null,
      note: null,
      message:
        envNames.length > 0
          ? `${t('mcp.missingCredential')} ${envNames.join(' or ')}`
          : t('state.unconfigured'),
    });
  }

  const missingCredentials = providers
    .filter((provider) => connections.get(provider.id)?.kind === 'not-configured')
    .map((provider) => ({ provider: provider.id, env: credentialEnvNames(provider.id) }))
    // A CLI-backed provider has no environment variable to report.
    .filter((missing) => missing.env.length > 0);

  return {
    generatedAt: new Date(now).toISOString(),
    timeZone,
    range,
    rangeLabel: model.rangeLabel,
    language,
    providers: providers
      .map((provider) => byId.get(provider.id))
      .filter((report): report is ProviderQuotaReport => report !== undefined),
    missingCredentials,
  };
}

/**
 * Dynamic report text kept to one Markdown line.
 *
 * A provider-supplied label (a model name, for example) is untrusted text: a
 * line break could start a new heading or list item, and Markdown control
 * characters would change how the rest of the line renders.
 */
function markdownText(value: string): string {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/([`*[\]<>#])/g, '\\$1')
    // CommonMark only treats `_` as emphasis at a word boundary, so an
    // identifier such as DEEPSEEK_API_KEY stays readable.
    .replace(/(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, '\\_');
}

/** A compact human-readable rendering of the same report the tool returns as JSON. */
export function renderMarkdown(report: QuotaReport): string {
  const t = translatorFor(report.language);
  const lines: string[] = [
    `# QuotaDeck — ${markdownText(report.rangeLabel)} (${markdownText(report.timeZone)})`,
    '',
    `${t('mcp.generated')} ${markdownText(report.generatedAt)}.`,
    '',
  ];
  for (const provider of report.providers) {
    lines.push(`## ${markdownText(provider.name)} — ${markdownText(provider.stateLabel)}`);
    if (provider.accountValue !== null) {
      lines.push(
        `- ${markdownText(provider.accountValue.label)}: ${markdownText(provider.accountValue.value)}`,
      );
    }
    if (provider.hoursLabel !== null) {
      lines.push(`- ${markdownText(provider.hoursLabel)}`);
    }
    for (const meter of provider.meters) {
      const value = markdownText(
        meter.unlimited === true
          ? t('mcp.unlimited')
          : meter.valueLabel ?? (meter.percent === null ? '—' : `${Math.round(meter.percent)}%`),
      );
      const reset = meter.resetLabel === null ? '' : ` (${markdownText(meter.resetLabel)})`;
      lines.push(`- ${markdownText(meter.label)}: ${value}${reset}`);
    }
    if (provider.note !== null) lines.push(`- ${markdownText(provider.note)}`);
    if (provider.message !== null) lines.push(`- ${markdownText(provider.message)}`);
    lines.push('');
  }
  if (report.missingCredentials.length > 0) {
    lines.push(
      `${t('mcp.missingCredentials')}: ` +
        report.missingCredentials
          .map((missing) => `${missing.provider} (${missing.env.join(' or ')})`)
          .join(', '),
    );
  }
  return lines.join('\n').trimEnd() + '\n';
}
