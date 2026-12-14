import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS, isProviderId } from './types';

describe('provider ids', () => {
  it('enumerates exactly the five providers', () => {
    expect(PROVIDER_IDS).toEqual(['minimax-cn', 'minimax-global', 'deepseek', 'qwen', 'glm']);
  });

  it('narrows unknown ids', () => {
    expect(isProviderId('deepseek')).toBe(true);
    expect(isProviderId('kimi')).toBe(false);
  });
});
