import * as vscode from 'vscode';

export interface CommandHandlers {
  refresh(): Promise<void>;
  openDashboard(): Promise<void>;
  switchProvider(): Promise<void>;
  pickTimeZone(): Promise<void>;
  configureMiniMax(): Promise<void>;
  configureDeepSeek(): Promise<void>;
  configureGlm(): Promise<void>;
  configureKimi(): Promise<void>;
  configureMoonshot(): Promise<void>;
  loginQwen(): Promise<void>;
  configureProviders(): Promise<void>;
  configureProvidersInternational(): Promise<void>;
  showHelp(): Promise<void>;
  checkConnection(): Promise<void>;
  openSettings(): Promise<void>;
}

export function registerCommands(handlers: CommandHandlers): vscode.Disposable[] {
  const refresh = vscode.commands.registerCommand('quotaDeck.refresh', () => handlers.refresh());
  const openDashboard = vscode.commands.registerCommand('quotaDeck.openDashboard', () =>
    handlers.openDashboard(),
  );
  const switchProvider = vscode.commands.registerCommand('quotaDeck.switchProvider', () =>
    handlers.switchProvider(),
  );
  const pickTimeZone = vscode.commands.registerCommand('quotaDeck.pickTimeZone', () =>
    handlers.pickTimeZone(),
  );
  const configureMiniMax = vscode.commands.registerCommand('quotaDeck.configureMiniMax', () =>
    handlers.configureMiniMax(),
  );
  const configureDeepSeek = vscode.commands.registerCommand('quotaDeck.configureDeepSeek', () =>
    handlers.configureDeepSeek(),
  );
  const configureGlm = vscode.commands.registerCommand('quotaDeck.configureGlm', () =>
    handlers.configureGlm(),
  );
  const configureKimi = vscode.commands.registerCommand('quotaDeck.configureKimi', () =>
    handlers.configureKimi(),
  );
  const configureMoonshot = vscode.commands.registerCommand('quotaDeck.configureMoonshot', () =>
    handlers.configureMoonshot(),
  );
  const loginQwen = vscode.commands.registerCommand('quotaDeck.loginQwen', () =>
    handlers.loginQwen(),
  );
  const configureProviders = vscode.commands.registerCommand('quotaDeck.configureProviders', () =>
    handlers.configureProviders(),
  );
  const configureProvidersInternational = vscode.commands.registerCommand(
    'quotaDeck.configureProvidersInternational',
    () => handlers.configureProvidersInternational(),
  );
  const showHelp = vscode.commands.registerCommand('quotaDeck.showHelp', () => handlers.showHelp());
  const checkConnection = vscode.commands.registerCommand('quotaDeck.checkConnection', () =>
    handlers.checkConnection(),
  );
  const openSettings = vscode.commands.registerCommand('quotaDeck.openSettings', () =>
    handlers.openSettings(),
  );

  return [
    refresh,
    openDashboard,
    switchProvider,
    pickTimeZone,
    configureMiniMax,
    configureDeepSeek,
    configureGlm,
    configureKimi,
    configureMoonshot,
    loginQwen,
    configureProviders,
    configureProvidersInternational,
    showHelp,
    checkConnection,
    openSettings,
  ];
}
