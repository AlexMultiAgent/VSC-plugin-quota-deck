import * as vscode from 'vscode';
import type { Translator } from '../localization';
import type { MessageKey } from '../localization/messages';
import type { ProviderId } from '../core/types';
import { providerDisplayName } from './display';

export interface CredentialWriter {
  configureMiniMax(providerId: 'minimax-cn' | 'minimax-global'): Promise<void>;
  configureDeepSeek(): Promise<void>;
  configureGlm(providerId: 'glm' | 'glm-global'): Promise<void>;
  configureKimi(providerId: 'kimi' | 'kimi-global'): Promise<void>;
  configureMoonshot(providerId: 'moonshot' | 'moonshot-global'): Promise<void>;
  loginQwen(): Promise<void>;
  configureQwenCloud(): Promise<void>;
}

interface ProviderChoice {
  readonly id: ProviderId;
  readonly label: string;
  readonly description: string;
}

export type ProviderScope = 'all' | 'domestic' | 'international';

const DOMESTIC_PROVIDERS: readonly ProviderId[] = [
  'minimax-cn',
  'deepseek',
  'qwen',
  'glm',
  'kimi',
  'moonshot',
];
const INTERNATIONAL_PROVIDERS: readonly ProviderId[] = [
  'minimax-global',
  'deepseek',
  'qwen-global',
  'glm-global',
  'kimi-global',
  'moonshot-global',
];

// Kimi (coding plan) and Moonshot (open platform) are two products of the
// same vendor with non-interchangeable keys, so each choice states its
// product line; the map forces a description for every registered provider.
const CHOICE_DESCRIPTION_KEYS: Record<ProviderId, MessageKey> = {
  'minimax-cn': 'onboarding.describe.minimaxCn',
  'minimax-global': 'onboarding.describe.minimaxGlobal',
  deepseek: 'onboarding.describe.deepseek',
  qwen: 'onboarding.describe.qwen',
  'qwen-global': 'onboarding.describe.qwenGlobal',
  glm: 'onboarding.describe.glm',
  'glm-global': 'onboarding.describe.glmGlobal',
  kimi: 'onboarding.describe.kimi',
  'kimi-global': 'onboarding.describe.kimiGlobal',
  moonshot: 'onboarding.describe.moonshot',
  'moonshot-global': 'onboarding.describe.moonshotGlobal',
};

function choices(t: Translator): ProviderChoice[] {
  return SUMMARY_PROVIDERS.map((id) => ({
    id,
    label: providerDisplayName(id),
    description: t(CHOICE_DESCRIPTION_KEYS[id]),
  }));
}

const SUMMARY_PROVIDERS: ProviderId[] = [
  'minimax-cn',
  'minimax-global',
  'deepseek',
  'qwen',
  'qwen-global',
  'glm',
  'glm-global',
  'kimi',
  'kimi-global',
  'moonshot',
  'moonshot-global',
];

function providersForScope(scope: ProviderScope): readonly ProviderId[] {
  if (scope === 'domestic') return DOMESTIC_PROVIDERS;
  if (scope === 'international') return INTERNATIONAL_PROVIDERS;
  return SUMMARY_PROVIDERS;
}

async function run(command: string): Promise<void> {
  try {
    await vscode.commands.executeCommand(command);
  } catch {
    // A fresh profile may not have registered the target command yet.
  }
}

function summaryItems(
  configured: Partial<Record<ProviderId, boolean>>,
  t: Translator,
  scope: ProviderScope,
): string[] {
  const pending = SUMMARY_PROVIDERS
    .filter((id) => providersForScope(scope).includes(id) && configured[id] !== true)
    .map((id) => `${providerDisplayName(id)} — ${t('switcher.notConfigured')}`);
  return [
    t('onboarding.configureAnother'),
    t('onboarding.refreshNow'),
    t('onboarding.openDashboard'),
    t('onboarding.finish'),
    ...pending,
  ];
}

export type ConfiguredProviders =
  | Partial<Record<ProviderId, boolean>>
  | (() => Partial<Record<ProviderId, boolean>>);

export async function runOnboarding(
  writer: CredentialWriter,
  t: Translator,
  configured: ConfiguredProviders = () => ({}),
  scope: ProviderScope = 'all',
): Promise<void> {
  const readConfigured = (): Partial<Record<ProviderId, boolean>> =>
    typeof configured === 'function' ? configured() : configured;
  const scopeProviders = providersForScope(scope);
  const picked = await vscode.window.showQuickPick(
    choices(t)
      .filter((choice) => scopeProviders.includes(choice.id))
      .map((choice) => ({
        label: choice.label,
        description: choice.description,
        id: choice.id,
      })),
    {
      // `all` is the general first-run gate (opening the dashboard without a
      // credential), so its title must not claim a region the list does not
      // have: it offers every provider on both ends.
      title:
        scope === 'international'
          ? t('onboarding.chooseProviderInternational')
          : scope === 'domestic'
            ? t('onboarding.chooseProvider')
            : t('onboarding.chooseProviderAll'),
    },
  );
  if (picked === undefined) return;

  if (picked.id === 'deepseek') {
    await writer.configureDeepSeek();
  } else if (picked.id === 'qwen') {
    await writer.loginQwen();
  } else if (picked.id === 'qwen-global') {
    await writer.configureQwenCloud();
  } else if (picked.id === 'glm' || picked.id === 'glm-global') {
    await writer.configureGlm(picked.id);
  } else if (picked.id === 'kimi' || picked.id === 'kimi-global') {
    await writer.configureKimi(picked.id);
  } else if (picked.id === 'moonshot' || picked.id === 'moonshot-global') {
    await writer.configureMoonshot(picked.id);
  } else {
    await writer.configureMiniMax(picked.id);
  }

  const summary = await vscode.window.showQuickPick(summaryItems(readConfigured(), t, scope), {
    title: t('onboarding.nextStep'),
  });
  if (summary === t('onboarding.refreshNow')) {
    await run('quotaDeck.refresh');
  } else if (summary === t('onboarding.openDashboard')) {
    await run('quotaDeck.openDashboard');
  } else if (summary === t('onboarding.configureAnother')) {
    await runOnboarding(writer, t, configured, scope);
  }
}
