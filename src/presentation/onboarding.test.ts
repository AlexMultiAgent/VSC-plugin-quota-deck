import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __reset, state } from '../test/__mocks__/vscode';
import { translatorFor } from '../localization';
import { runOnboarding, type CredentialWriter } from './onboarding';

const t = translatorFor('en-US');

function writer(): CredentialWriter {
  return {
    configureMiniMax: vi.fn().mockResolvedValue(undefined),
    configureDeepSeek: vi.fn().mockResolvedValue(undefined),
    configureGlm: vi.fn().mockResolvedValue(undefined),
    loginQwen: vi.fn().mockResolvedValue(undefined),
    configureQwenCloud: vi.fn().mockResolvedValue(undefined),
    configureKimi: vi.fn().mockResolvedValue(undefined),
    configureMoonshot: vi.fn().mockResolvedValue(undefined),
  };
}

describe('runOnboarding', () => {
  beforeEach(() => __reset());

  it('offers every configurable provider', async () => {
    state.quickPickResults = [undefined];
    await runOnboarding(writer(), t);
    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual([
      'MiniMax CN',
      'MiniMax Global',
      'DeepSeek',
      'Qwen',
      'QwenCloud',
      'GLM',
      'GLM (Z.ai)',
      'Kimi',
      'Kimi Global',
      'Moonshot',
      'Moonshot Global',
    ]);
  });

  it('describes the product line beside every provider', async () => {
    state.quickPickResults = [undefined];
    await runOnboarding(writer(), t);
    const offered = state.quickPickOffered[0] as Array<{ label: string; description?: string }>;
    const byLabel = new Map(offered.map((item) => [item.label, item.description]));
    expect(byLabel.get('Kimi')).toBe('Coding plan quota · sk-kimi- key');
    expect(byLabel.get('Moonshot')).toBe('Open-platform balance · sk-ms- key');
    expect(byLabel.get('DeepSeek')).toBe('API pay-as-you-go balance');
    for (const item of offered) {
      expect(item.description ?? '', item.label).not.toBe('');
    }
  });

  it('stops cleanly when the provider picker is dismissed', async () => {
    state.quickPickResults = [undefined];
    await expect(runOnboarding(writer(), t)).resolves.toBeUndefined();
    expect(state.quickPickOffered).toHaveLength(1);
  });

  it('configures the picked MiniMax instance', async () => {
    state.quickPickResults = ['MiniMax Global', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureMiniMax).toHaveBeenCalledWith('minimax-global');
    expect(target.configureDeepSeek).not.toHaveBeenCalled();
  });

  it('configures DeepSeek when picked', async () => {
    state.quickPickResults = ['DeepSeek', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureDeepSeek).toHaveBeenCalled();
    expect(target.configureMiniMax).not.toHaveBeenCalled();
  });

  it('signs in to Qianwen when picked', async () => {
    state.quickPickResults = ['Qwen', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.loginQwen).toHaveBeenCalled();
    expect(target.configureDeepSeek).not.toHaveBeenCalled();
  });

  it('explains the QwenCloud CLI setup when QwenCloud is picked', async () => {
    state.quickPickResults = ['QwenCloud', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureQwenCloud).toHaveBeenCalled();
    expect(target.loginQwen).not.toHaveBeenCalled();
  });

  it('configures the picked GLM platform', async () => {
    state.quickPickResults = ['GLM (Z.ai)', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureGlm).toHaveBeenCalledWith('glm-global');
    expect(target.configureMiniMax).not.toHaveBeenCalled();
  });

  it('configures the picked Kimi platform', async () => {
    state.quickPickResults = ['Kimi Global', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureKimi).toHaveBeenCalledWith('kimi-global');
    expect(target.configureMiniMax).not.toHaveBeenCalled();
  });

  it('configures the picked Moonshot platform', async () => {
    state.quickPickResults = ['Moonshot Global', 'Finish'];
    const target = writer();
    await runOnboarding(target, t);
    expect(target.configureMoonshot).toHaveBeenCalledWith('moonshot-global');
    expect(target.configureMiniMax).not.toHaveBeenCalled();
  });

  it('shows the next-step summary', async () => {
    state.quickPickResults = ['DeepSeek', 'Finish'];
    await runOnboarding(writer(), t);
    const summary = state.quickPickOffered[1] as string[];
    expect(summary.slice(0, 4)).toEqual(['Configure another', 'Refresh now', 'Open dashboard', 'Finish']);
  });

  it('lists providers that still need credentials', async () => {
    state.quickPickResults = ['DeepSeek', 'Finish'];
    await runOnboarding(writer(), t, { 'minimax-cn': true, deepseek: false });
    const summary = state.quickPickOffered[1] as string[];
    expect(summary).not.toContain('MiniMax CN — Not configured');
    expect(summary).toContain('MiniMax Global — Not configured');
    expect(summary).toContain('DeepSeek — Not configured');
  });

  it('does not list configured providers', async () => {
    state.quickPickResults = ['DeepSeek', 'Finish'];
    await runOnboarding(writer(), t, { 'minimax-cn': true, deepseek: true });
    const summary = state.quickPickOffered[1] as string[];
    expect(summary.some((entry) => entry.startsWith('MiniMax CN'))).toBe(false);
  });

  it('reads the configuration state again after writing a credential', async () => {
    let configured = false;
    const target: CredentialWriter = {
      configureMiniMax: vi.fn(async () => { configured = true; }),
      configureDeepSeek: vi.fn(async () => { configured = true; }),
      configureGlm: vi.fn(async () => { configured = true; }),
      loginQwen: vi.fn(async () => { configured = true; }),
      configureQwenCloud: vi.fn(async () => { configured = true; }),
      configureKimi: vi.fn(async () => { configured = true; }),
      configureMoonshot: vi.fn(async () => { configured = true; }),
    };
    state.quickPickResults = ['MiniMax CN', 'Finish'];
    await runOnboarding(target, t, () => ({ 'minimax-cn': configured, deepseek: false }));
    const summary = state.quickPickOffered[1] as string[];
    expect(summary).not.toContain('MiniMax CN — Not configured');
  });

  it('offers only the domestic providers in the domestic flow', async () => {
    state.quickPickResults = [undefined];
    await runOnboarding(writer(), t, () => ({}), 'domestic');
    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual([
      'MiniMax CN',
      'DeepSeek',
      'Qwen',
      'GLM',
      'Kimi',
      'Moonshot',
    ]);
  });

  it('offers the international providers plus DeepSeek in the international flow', async () => {
    state.quickPickResults = [undefined];
    await runOnboarding(writer(), t, () => ({}), 'international');
    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual([
      'MiniMax Global',
      'DeepSeek',
      'QwenCloud',
      'GLM (Z.ai)',
      'Kimi Global',
      'Moonshot Global',
    ]);
  });

  it('keeps the international scope when configuring another provider', async () => {
    state.quickPickResults = ['DeepSeek', 'Configure another', undefined];
    await runOnboarding(writer(), t, () => ({}), 'international');
    const reopened = state.quickPickOffered[2] as Array<{ label: string }>;
    expect(reopened.map((item) => item.label)).toEqual([
      'MiniMax Global',
      'DeepSeek',
      'QwenCloud',
      'GLM (Z.ai)',
      'Kimi Global',
      'Moonshot Global',
    ]);
  });

  it('lists pending providers for the active scope only', async () => {
    state.quickPickResults = ['DeepSeek', 'Finish'];
    await runOnboarding(
      writer(),
      t,
      { 'minimax-cn': false, 'minimax-global': false },
      'international',
    );
    const summary = state.quickPickOffered[1] as string[];
    expect(summary).not.toContain('MiniMax CN — Not configured');
    expect(summary).toContain('MiniMax Global — Not configured');
  });

  it('titles each picker by the scope it lists', async () => {
    state.quickPickResults = [undefined];
    await runOnboarding(writer(), t, () => ({}), 'all');
    await runOnboarding(writer(), t, () => ({}), 'domestic');
    await runOnboarding(writer(), t, () => ({}), 'international');
    expect(state.quickPickOptions.map((options) => options.title)).toEqual([
      t('onboarding.chooseProviderAll'),
      t('onboarding.chooseProvider'),
      t('onboarding.chooseProviderInternational'),
    ]);
    expect(t('onboarding.chooseProviderAll')).toBe('Choose a provider to configure');
  });
});
