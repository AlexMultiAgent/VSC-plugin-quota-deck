import { beforeEach, describe, expect, it } from 'vitest';
import { __reset, SecretStorage, state } from '../test/__mocks__/vscode';
import { translatorFor } from '../localization';
import { SecretStore } from '../core/secrets';
import {
  clearCredential,
  configureDeepSeek,
  configureGlm,
  configureKimi,
  configureMiniMax,
  configureMoonshot,
  pickStoredCredential,
} from './credentials';

const t = translatorFor('en-US');

describe('configureMiniMax', () => {
  beforeEach(() => __reset());

  it('asks only for the Token Plan key', async () => {
    state.inputBoxResults = ['token-key'];
    const store = new SecretStore(SecretStorage);
    await configureMiniMax(store, 'minimax-cn', t);
    expect(await store.read('minimax-cn', 'token-plan-key')).toBe('token-key');
    expect(state.inputBoxOptions).toHaveLength(1);
  });

  it('keeps domestic and global instances apart', async () => {
    state.inputBoxResults = ['cn-key', 'global-key'];
    const store = new SecretStore(SecretStorage);
    await configureMiniMax(store, 'minimax-cn', t);
    await configureMiniMax(store, 'minimax-global', t);
    expect(await store.read('minimax-cn', 'token-plan-key')).toBe('cn-key');
    expect(await store.read('minimax-global', 'token-plan-key')).toBe('global-key');
    expect(state.inputBoxOptions).toHaveLength(2);
  });

  it('never echoes the entered value', async () => {
    state.inputBoxResults = ['token-key'];
    const store = new SecretStore(SecretStorage);
    await configureMiniMax(store, 'minimax-cn', t);
    expect(state.output.join('\n')).not.toContain('token-key');
  });

  it('clears the retired MiniMax web cookie without asking for it', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('minimax-cn', 'web-cookie', 'session=legacy');
    state.inputBoxResults = ['token-key'];

    await configureMiniMax(store, 'minimax-cn', t);

    expect(await store.read('minimax-cn', 'web-cookie')).toBeUndefined();
    expect(state.inputBoxOptions).toHaveLength(1);
  });

  it('refuses a key that belongs to another provider', async () => {
    state.inputBoxResults = ['sk-cp-token-plan-key'];
    const store = new SecretStore(SecretStorage);

    await configureMiniMax(store, 'minimax-cn', t);

    const validate = state.inputBoxOptions[0]!.validateInput!;
    expect(validate('sk-0123456789abcdef0123456789abcdef')).toContain('DeepSeek');
    expect(validate('sk-sp-token-plan-key')).toContain('Qianwen');
    expect(validate('sk-cp-token-plan-key')).toBeUndefined();
    expect(validate('')).toBeUndefined();
  });

  it('trims surrounding whitespace before storing the token plan key', async () => {
    state.inputBoxResults = ['  token-key  '];
    const store = new SecretStore(SecretStorage);
    await configureMiniMax(store, 'minimax-cn', t);
    expect(await store.read('minimax-cn', 'token-plan-key')).toBe('token-key');
  });

  it('treats a whitespace-only optional key as empty and keeps the saved value', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('minimax-cn', 'token-plan-key', 'existing');
    state.inputBoxResults = ['   '];
    await configureMiniMax(store, 'minimax-cn', t);
    expect(await store.read('minimax-cn', 'token-plan-key')).toBe('existing');
  });
});

describe('configureDeepSeek', () => {
  beforeEach(() => __reset());

  it('asks only for the api key', async () => {
    state.inputBoxResults = ['sk-test'];
    const store = new SecretStore(SecretStorage);
    await configureDeepSeek(store, t);
    expect(await store.read('deepseek', 'api-key')).toBe('sk-test');
    expect(state.inputBoxOptions).toHaveLength(1);
  });

  it('clears legacy session credentials instead of reading or writing them', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('deepseek', 'session-token', 'legacy-token');
    await store.write('deepseek', 'web-cookie', 'session=legacy');
    state.inputBoxResults = ['sk-test'];

    await configureDeepSeek(store, t);

    expect(await store.read('deepseek', 'session-token')).toBeUndefined();
    expect(await store.read('deepseek', 'web-cookie')).toBeUndefined();
    expect(state.inputBoxOptions).toHaveLength(1);
  });

  it('prefills the saved api key as a masked input default', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('deepseek', 'api-key', 'sk-existing');
    state.inputBoxResults = ['sk-existing'];

    await configureDeepSeek(store, t);

    expect(state.inputBoxOptions.map((options) => options.value)).toEqual(['sk-existing']);
    expect(state.inputBoxOptions.every((options) => options.password === true)).toBe(true);
  });

  it('accepts a replacement api key while showing the saved default', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('deepseek', 'api-key', 'sk-existing');
    state.inputBoxResults = ['sk-new'];

    await configureDeepSeek(store, t);

    expect(state.inputBoxOptions.map((options) => options.value)).toEqual(['sk-existing']);
    expect(await store.read('deepseek', 'api-key')).toBe('sk-new');
  });

  it('explains where to find the DeepSeek api key', async () => {
    state.inputBoxResults = ['sk-test'];
    const store = new SecretStore(SecretStorage);

    await configureDeepSeek(store, t);

    expect(state.inputBoxOptions[0]!.prompt).toContain('platform.deepseek.com');
    expect(state.inputBoxOptions[0]!.prompt).toContain('API Keys');
  });

  it('rejects an empty required API key', async () => {
    state.inputBoxResults = [undefined];
    const store = new SecretStore(SecretStorage);

    await configureDeepSeek(store, t);

    expect(state.inputBoxOptions[0]!.validateInput?.('')).toBeDefined();
    expect(state.inputBoxOptions[0]!.validateInput?.('   ')).toBeDefined();
    expect(state.inputBoxOptions[0]!.validateInput?.('sk-valid')).toBeUndefined();
  });

  it('trims surrounding whitespace before storing the api key', async () => {
    state.inputBoxResults = ['  sk-valid  '];
    const store = new SecretStore(SecretStorage);
    await configureDeepSeek(store, t);
    expect(await store.read('deepseek', 'api-key')).toBe('sk-valid');
  });

  it('does not overwrite the saved api key with whitespace', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('deepseek', 'api-key', 'sk-existing');
    state.inputBoxResults = ['   '];
    await configureDeepSeek(store, t);
    expect(await store.read('deepseek', 'api-key')).toBe('sk-existing');
  });

  it('refuses a key that belongs to another provider', async () => {
    state.inputBoxResults = ['sk-0123456789abcdef0123456789abcdef'];
    const store = new SecretStore(SecretStorage);

    await configureDeepSeek(store, t);

    const validate = state.inputBoxOptions[0]!.validateInput!;
    expect(validate('sk-cp-token-plan-key')).toContain('MiniMax');
    expect(validate('sk-api-pay-as-you-go')).toContain('MiniMax');
    expect(validate('sk-sp-token-plan-key')).toContain('Qianwen');
    expect(validate('sk-0123456789abcdef0123456789abcdef')).toBeUndefined();
  });
});

describe('clearCredential', () => {
  beforeEach(() => __reset());

  it('clears a credential after confirmation', async () => {
    state.inputBoxResults = ['sk-test'];
    state.quickPickResults = ['Clear'];
    const store = new SecretStore(SecretStorage);
    await configureDeepSeek(store, t);
    expect(await clearCredential(store, 'deepseek', 'api-key', t)).toBe(true);
    expect(await store.read('deepseek', 'api-key')).toBeUndefined();
  });

  it('keeps a credential when cancelled', async () => {
    state.inputBoxResults = ['sk-test'];
    state.quickPickResults = ['Cancel'];
    const store = new SecretStore(SecretStorage);
    await configureDeepSeek(store, t);
    expect(await clearCredential(store, 'deepseek', 'api-key', t)).toBe(false);
    expect(await store.read('deepseek', 'api-key')).toBe('sk-test');
  });
});

describe('pickStoredCredential', () => {
  beforeEach(() => __reset());

  it('offers only the credentials that are actually stored', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('deepseek', 'api-key', 'sk-test');
    state.quickPickResults = ['DeepSeek — API Key'];

    const picked = await pickStoredCredential(store, t);

    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual(['DeepSeek — API Key']);
    expect(picked).toEqual({ providerId: 'deepseek', credential: 'api-key' });
  });

  it('reports when no credential is stored', async () => {
    const store = new SecretStore(SecretStorage);

    expect(await pickStoredCredential(store, t)).toBeUndefined();
    expect(state.output.join('\n')).toContain('No credential is currently stored.');
  });

  it('returns nothing when the picker is dismissed', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('minimax-cn', 'token-plan-key', 'token-key');
    state.quickPickResults = [undefined];

    expect(await pickStoredCredential(store, t)).toBeUndefined();
  });
});

describe('configureGlm', () => {
  beforeEach(() => __reset());

  it('trims surrounding whitespace before storing the api key', async () => {
    state.inputBoxResults = ['  0123456789abcdef0123456789abcdef.secret  '];
    const store = new SecretStore(SecretStorage);
    await configureGlm(store, 'glm', t);
    expect(await store.read('glm', 'api-key')).toBe('0123456789abcdef0123456789abcdef.secret');
  });

  it('does not overwrite the saved api key with whitespace', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('glm', 'api-key', 'existing');
    state.inputBoxResults = ['   '];
    await configureGlm(store, 'glm', t);
    expect(await store.read('glm', 'api-key')).toBe('existing');
  });

  it('refuses a key that belongs to another provider', async () => {
    state.inputBoxResults = ['existing'];
    const store = new SecretStore(SecretStorage);
    await configureGlm(store, 'glm', t);
    const validate = state.inputBoxOptions[0]!.validateInput!;
    expect(validate('sk-cp-token-plan-key')).toContain('MiniMax');
    expect(validate('0123456789abcdef0123456789abcdef.secret')).toBeUndefined();
  });

  it('stores the Z.ai key separately and points at z.ai', async () => {
    state.inputBoxResults = ['  0123456789abcdef0123456789abcdef.zai  '];
    const store = new SecretStore(SecretStorage);
    await configureGlm(store, 'glm-global', t);
    expect(await store.read('glm-global', 'api-key')).toBe(
      '0123456789abcdef0123456789abcdef.zai',
    );
    expect(await store.read('glm', 'api-key')).toBeUndefined();
    expect(state.inputBoxOptions[0]!.prompt).toContain('z.ai');
  });
});

describe('configureKimi', () => {
  beforeEach(() => __reset());

  it('stores the global coding-plan key separately and points at the global console', async () => {
    state.inputBoxResults = ['  sk-kimi-global-key  '];
    const store = new SecretStore(SecretStorage);

    await configureKimi(store, 'kimi-global', t);

    expect(await store.read('kimi-global', 'api-key')).toBe('sk-kimi-global-key');
    expect(await store.read('kimi', 'api-key')).toBeUndefined();
    expect(state.inputBoxOptions[0]!.prompt).toContain('www.kimi.ai');
  });

  it('refuses a key that belongs to another provider', async () => {
    state.inputBoxResults = ['existing'];
    const store = new SecretStore(SecretStorage);
    await configureKimi(store, 'kimi', t);
    const validate = state.inputBoxOptions[0]!.validateInput!;
    expect(validate('sk-0123456789abcdef0123456789abcdef')).toContain('DeepSeek');
    expect(validate('sk-kimi-abc123')).toBeUndefined();
    expect(validate('')).toBeDefined();
  });

  it('offers both Kimi rows in the stored-credential picker', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('kimi', 'api-key', 'sk-kimi-cn');
    await store.write('kimi-global', 'api-key', 'sk-kimi-global');

    await pickStoredCredential(store, t);

    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual([
      t('credentials.kimi.apiKey'),
      t('credentials.kimiGlobal.apiKey'),
    ]);
  });
});

describe('configureMoonshot', () => {
  beforeEach(() => __reset());

  it('stores the global balance key separately and points at platform.moonshot.ai', async () => {
    state.inputBoxResults = ['  sk-ms-global  '];
    const store = new SecretStore(SecretStorage);

    await configureMoonshot(store, 'moonshot-global', t);

    expect(await store.read('moonshot-global', 'api-key')).toBe('sk-ms-global');
    expect(await store.read('moonshot', 'api-key')).toBeUndefined();
    expect(state.inputBoxOptions[0]!.prompt).toContain('platform.moonshot.ai');
  });

  it('refuses a Kimi coding-plan key', async () => {
    state.inputBoxResults = ['existing'];
    const store = new SecretStore(SecretStorage);
    await configureMoonshot(store, 'moonshot', t);
    const validate = state.inputBoxOptions[0]!.validateInput!;
    expect(validate('sk-kimi-abc')).toContain('Kimi');
    expect(validate('sk-ms-abc')).toBeUndefined();
  });

  it('offers both Moonshot rows in the stored-credential picker', async () => {
    const store = new SecretStore(SecretStorage);
    await store.write('moonshot', 'api-key', 'sk-ms-cn');
    await store.write('moonshot-global', 'api-key', 'sk-ms-global');

    await pickStoredCredential(store, t);

    const offered = state.quickPickOffered[0] as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual([
      t('credentials.moonshot.apiKey'),
      t('credentials.moonshotGlobal.apiKey'),
    ]);
  });
});
