import { beforeEach, describe, expect, it } from 'vitest';
import { __reset, state } from '../test/__mocks__/vscode';
import { registerCommands } from './commands';

describe('registerCommands', () => {
  beforeEach(() => __reset());

  it('registers every documented command', () => {
    registerCommands({
      refresh: async () => undefined,
      openDashboard: async () => undefined,
      switchProvider: async () => undefined,
      pickTimeZone: async () => undefined,
      configureMiniMax: async () => undefined,
      configureDeepSeek: async () => undefined,
      configureGlm: async () => undefined,
      configureKimi: async () => undefined,
      configureMoonshot: async () => undefined,
      loginQwen: async () => undefined,
      configureProviders: async () => undefined,
      configureProvidersInternational: async () => undefined,
      showHelp: async () => undefined,
      checkConnection: async () => undefined,
      openSettings: async () => undefined,
    });
    expect([...state.registeredCommands.keys()].sort()).toEqual([
      'quotaDeck.checkConnection',
      'quotaDeck.configureDeepSeek',
      'quotaDeck.configureGlm',
      'quotaDeck.configureKimi',
      'quotaDeck.configureMiniMax',
      'quotaDeck.configureMoonshot',
      'quotaDeck.configureProviders',
      'quotaDeck.configureProvidersInternational',
      'quotaDeck.loginQwen',
      'quotaDeck.openDashboard',
      'quotaDeck.openSettings',
      'quotaDeck.pickTimeZone',
      'quotaDeck.refresh',
      'quotaDeck.showHelp',
      'quotaDeck.switchProvider',
    ]);
  });

  it('registers the settings handler', async () => {
    let calls = 0;
    registerCommands({
      refresh: async () => undefined,
      openDashboard: async () => undefined,
      switchProvider: async () => undefined,
      pickTimeZone: async () => undefined,
      configureMiniMax: async () => undefined,
      configureDeepSeek: async () => undefined,
      configureGlm: async () => undefined,
      configureKimi: async () => undefined,
      configureMoonshot: async () => undefined,
      loginQwen: async () => undefined,
      configureProviders: async () => undefined,
      configureProvidersInternational: async () => undefined,
      showHelp: async () => undefined,
      checkConnection: async () => undefined,
      openSettings: async () => {
        calls += 1;
      },
    });

    await state.registeredCommands.get('quotaDeck.openSettings')!();

    expect(calls).toBe(1);
  });
});
