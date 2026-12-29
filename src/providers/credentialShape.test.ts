import { describe, expect, it } from 'vitest';
import { credentialVendor, foreignCredentialVendor } from './credentialShape';

describe('credentialVendor', () => {
  it('recognises the MiniMax Token Plan and pay-as-you-go keys', () => {
    expect(credentialVendor('sk-cp-abc123')).toBe('minimax');
    expect(credentialVendor('sk-api-abc123')).toBe('minimax');
  });

  it('recognises the Qianwen Token Plan key', () => {
    expect(credentialVendor('sk-sp-abc123')).toBe('qwen');
  });

  it('recognises the DeepSeek api key', () => {
    expect(credentialVendor('sk-0123456789abcdef0123456789abcdef')).toBe('deepseek');
  });

  it('recognises the Kimi coding-plan key', () => {
    expect(credentialVendor('sk-kimi-abc123')).toBe('kimi');
  });

  it('recognises the Moonshot platform key', () => {
    expect(credentialVendor('sk-ms-abc123')).toBe('moonshot');
  });

  it('leaves a value nobody recognises alone', () => {
    expect(credentialVendor('token-key')).toBeUndefined();
    expect(credentialVendor('')).toBeUndefined();
    expect(credentialVendor('sk-')).toBeUndefined();
    expect(credentialVendor('sk-not-a-real-key-shape')).toBeUndefined();
  });

  it('ignores surrounding whitespace', () => {
    expect(credentialVendor('  sk-cp-abc123  ')).toBe('minimax');
  });
});

describe('foreignCredentialVendor', () => {
  it('names the provider a foreign key belongs to', () => {
    expect(foreignCredentialVendor('sk-0123456789abcdef0123456789abcdef', 'minimax')).toBe('deepseek');
    expect(foreignCredentialVendor('sk-cp-abc123', 'deepseek')).toBe('minimax');
    expect(foreignCredentialVendor('sk-sp-abc123', 'deepseek')).toBe('qwen');
  });

  it('returns nothing for the expected provider', () => {
    expect(foreignCredentialVendor('sk-cp-abc123', 'minimax')).toBeUndefined();
    expect(foreignCredentialVendor('sk-0123456789abcdef0123456789abcdef', 'deepseek')).toBeUndefined();
  });

  it('names the Kimi and DeepSeek vendors in both directions', () => {
    expect(foreignCredentialVendor('sk-kimi-abc123', 'deepseek')).toBe('kimi');
    expect(foreignCredentialVendor('sk-0123456789abcdef0123456789abcdef', 'kimi')).toBe('deepseek');
  });

  it('names the Moonshot and Kimi vendors in both directions', () => {
    expect(foreignCredentialVendor('sk-ms-abc123', 'kimi')).toBe('moonshot');
    expect(foreignCredentialVendor('sk-kimi-abc123', 'moonshot')).toBe('kimi');
  });

  it('returns nothing for a shape nobody recognises', () => {
    expect(foreignCredentialVendor('token-key', 'minimax')).toBeUndefined();
    expect(foreignCredentialVendor('', 'minimax')).toBeUndefined();
  });
});
