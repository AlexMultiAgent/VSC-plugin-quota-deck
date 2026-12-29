import { describe, expect, it } from 'vitest';
import {
  allCredentialEnvNames,
  credentialEnvNames,
  envSecretReader,
} from './credentials';
import { PROVIDER_IDS } from '../../src/core/types';

describe('envSecretReader', () => {
  it('maps each provider credential to its documented environment variable', async () => {
    const reader = envSecretReader({
      MINIMAX_CN_TOKEN_PLAN: 'cn-key',
      MINIMAX_GLOBAL_TOKEN_PLAN: 'global-key',
      DEEPSEEK_API_KEY: 'ds-key',
      QWEN_MANAGEMENT_TOKEN: '{"accessToken":"qwen-token","expiresAt":""}',
      GLM_API_KEY: 'glm.bigmodel',
      ZAI_API_KEY: 'zai.global',
    });

    expect(await reader.read('minimax-cn', 'token-plan-key')).toBe('cn-key');
    expect(await reader.read('minimax-global', 'token-plan-key')).toBe('global-key');
    expect(await reader.read('deepseek', 'api-key')).toBe('ds-key');
    expect(await reader.read('qwen', 'management-token')).toContain('qwen-token');
    expect(await reader.read('glm', 'api-key')).toBe('glm.bigmodel');
    expect(await reader.read('glm-global', 'api-key')).toBe('zai.global');
  });

  it('treats missing, blank and unsupported credentials as unconfigured', async () => {
    const reader = envSecretReader({ DEEPSEEK_API_KEY: '   ' });

    expect(await reader.read('deepseek', 'api-key')).toBeUndefined();
    expect(await reader.read('minimax-cn', 'token-plan-key')).toBeUndefined();
    expect(await reader.read('qwen', 'web-cookie')).toBeUndefined();
  });

  it('names the environment variables for a missing-credential hint', () => {
    expect(credentialEnvNames('minimax-cn')).toContain('MINIMAX_CN_TOKEN_PLAN');
    expect(credentialEnvNames('minimax-global')).toContain('MINIMAX_GLOBAL_TOKEN_PLAN');
    expect(credentialEnvNames('deepseek')).toContain('DEEPSEEK_API_KEY');
    expect(credentialEnvNames('qwen')).toContain('QWEN_MANAGEMENT_TOKEN');
    expect(credentialEnvNames('glm')).toContain('GLM_API_KEY');
    expect(credentialEnvNames('glm-global')).toContain('ZAI_API_KEY');
    expect(credentialEnvNames('kimi')).toContain('KIMI_CN_API_KEY');
    expect(credentialEnvNames('kimi-global')).toContain('KIMI_GLOBAL_API_KEY');
    expect(credentialEnvNames('moonshot')).toContain('MOONSHOT_CN_API_KEY');
    expect(credentialEnvNames('moonshot-global')).toContain('MOONSHOT_GLOBAL_API_KEY');
  });
});

describe('allCredentialEnvNames', () => {
  it('names a variable for every provider', () => {
    const all = allCredentialEnvNames();
    for (const id of PROVIDER_IDS) {
      for (const name of credentialEnvNames(id)) {
        expect(all).toContain(name);
      }
    }
  });

  it('has no duplicate entries', () => {
    const all = allCredentialEnvNames();
    expect(new Set(all).size).toBe(all.length);
  });
});
