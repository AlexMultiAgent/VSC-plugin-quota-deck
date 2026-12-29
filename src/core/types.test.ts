import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS, isProviderId } from './types';

describe('provider ids', () => {
  it('enumerates exactly the nine providers', () => {
    expect(PROVIDER_IDS).toEqual([
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
    ]);
  });

  it('narrows unknown ids', () => {
    expect(isProviderId('deepseek')).toBe(true);
    expect(isProviderId('kimi')).toBe(true);
    expect(isProviderId('anthropic')).toBe(false);
  });
});
