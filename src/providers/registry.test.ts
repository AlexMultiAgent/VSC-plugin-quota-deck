import { describe, expect, it } from 'vitest';
import { buildProviders, MINIMAX_CN_ORIGIN, MINIMAX_GLOBAL_ORIGIN } from './registry';
import type { BailianCli } from './qwen/blcli';
import type { GlmProvider } from './glm/provider';
import type { KimiProvider } from './kimi/provider';
import type { MoonshotProvider } from './moonshot/provider';
import type { MiniMaxProvider } from './minimax/provider';
import type { QwenProvider } from './qwen/provider';
import { QwenCloudProvider } from './qwen/globalProvider';
import type { HttpClient } from '../core/http';

describe('buildProviders', () => {
  it('builds one instance per provider id', () => {
    const providers = buildProviders({} as HttpClient);
    expect(providers.map((provider) => provider.id)).toEqual([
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
    ]);
  });

  it('gives the two Moonshot instances different origins', () => {
    const providers = buildProviders({} as HttpClient);
    const cn = providers.find((provider) => provider.id === 'moonshot') as MoonshotProvider;
    const global = providers.find((provider) => provider.id === 'moonshot-global') as MoonshotProvider;
    expect(cn.origin).toBe('https://api.moonshot.cn');
    expect(global.origin).toBe('https://api.moonshot.ai');
  });

  it('gives the two Kimi instances different origins', () => {
    const providers = buildProviders({} as HttpClient);
    const cn = providers.find((provider) => provider.id === 'kimi') as KimiProvider;
    const global = providers.find((provider) => provider.id === 'kimi-global') as KimiProvider;
    expect(cn.origin).toBe('https://api.kimi.com');
    expect(global.origin).toBe('https://api.kimi.ai');
  });

  it('gives the two MiniMax instances different origins', () => {
    const providers = buildProviders({} as HttpClient);
    const origins = providers
      .slice(0, 2)
      .map((provider) => (provider as MiniMaxProvider).origin);
    expect(origins[0]).not.toBe(origins[1]);
    expect(origins[0]).toBe(MINIMAX_CN_ORIGIN);
    expect(origins[1]).toBe(MINIMAX_GLOBAL_ORIGIN);
  });

  it('gives the two GLM instances different origins', () => {
    const providers = buildProviders({} as HttpClient);
    const glm = providers.find((provider) => provider.id === 'glm') as GlmProvider;
    const zai = providers.find((provider) => provider.id === 'glm-global') as GlmProvider;
    expect(glm.origin).toBe('https://open.bigmodel.cn');
    expect(zai.origin).toBe('https://api.z.ai');
  });

  it('gives every provider a distinct id', () => {
    const providers = buildProviders({} as HttpClient);
    expect(new Set(providers.map((provider) => provider.id)).size).toBe(providers.length);
  });

  it('gives Qwen the CLI and data origins', () => {
    const providers = buildProviders({} as HttpClient);
    const qwen = providers.find((provider) => provider.id === 'qwen') as QwenProvider;
    expect(qwen.origins.cli).toBe('https://cli.qianwenai.com');
    expect(qwen.origins.data).toBe('https://cs-data.qianwenai.com');
  });

  it('builds QwenCloud with the injected Bailian CLI', async () => {
    const cli = {
      available: () => true,
    } as unknown as BailianCli;
    const providers = buildProviders({} as HttpClient, { qwenCloudCli: cli });
    const provider = providers.find(
      (entry) => entry.id === 'qwen-global',
    ) as QwenCloudProvider;
    expect(provider).toBeInstanceOf(QwenCloudProvider);
    expect(provider.displayName).toBe('QwenCloud');
    expect(await provider.connect({ read: () => Promise.resolve(undefined) })).toEqual({
      kind: 'ready',
      capabilities: ['qwen.tokenPlan'],
    });
  });
});
