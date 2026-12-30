import * as vscode from 'vscode';
import { SnapshotCache, DEFAULT_SNAPSHOT_MAX_AGE_MS } from './core/cache';
import { Coordinator } from './core/coordinator';
import { HttpClient } from './core/http';
import {
  applyProviderOrder,
  parseProviderOrderState,
  type ProviderOrderState,
} from './core/providerOrder';
import { Scheduler } from './core/scheduler';
import { SecretStore } from './core/secrets';
import { readSettings, type Settings } from './core/settings';
import { AUTO_TIME_ZONE } from './core/time';
import type { RangeId } from './core/time';
import type { ConnectionState, ProviderId, ProviderSnapshot } from './core/types';
import { resolveLanguage, translatorFor } from './localization';
import { pricingState, type PricingState } from './providers/deepseek/pricing';
import { ENDPOINTS } from './providers/endpoints';
import { buildProviders, QWEN_AUTH_ORIGIN } from './providers/registry';
import { registerCommands } from './presentation/commands';
import {
  clearCredential,
  configureDeepSeek,
  configureGlm,
  configureKimi,
  configureMoonshot,
  configureMiniMax,
  pickStoredCredential,
} from './presentation/credentials';
import { buildHealthReport, writeHealthReport } from './presentation/health';
import { providerDisplayName } from './presentation/display';
import { showHelp } from './presentation/help';
import { DashboardPanel, DASHBOARD_VIEW_TYPE } from './presentation/dashboard/panel';
import { dashboardLocalization } from './presentation/dashboard/locale';
import { isRangeId } from './presentation/dashboard/protocol';
import { buildDashboardModel, type DashboardModel } from './presentation/dashboard/viewModel';
import { runOnboarding } from './presentation/onboarding';
import { buildOverviewItems } from './presentation/overview/model';
import { QuotaOverviewProvider } from './presentation/overview/provider';
import { loginQwen } from './presentation/qwenLogin';
import { showQwenCloudSetup } from './presentation/qwenCloudSetup';
import { buildFallbackItems } from './presentation/quickPickFallback';
import { StatusBarPresenter, visibleProviderIds } from './presentation/statusBar';
import { buildSwitcherItems } from './presentation/switcher';
import { buildTimeZoneItems } from './presentation/timeZonePicker';
import { renderTooltip } from './presentation/tooltip';
import { showFirstRunWelcome } from './presentation/welcome';

/**
 * The providers this extension has appended to the user's provider order.
 * The record is also the record of what the user rejected, so a provider
 * removed after it was appended is not offered again.
 */
const PROVIDER_ORDER_STATE_KEY = 'quotaDeck.providerOrder.appended';

/**
 * How old a cached snapshot may be before it reads as out of date. The floor
 * keeps a user who slowed the refresh down to an hour from watching every
 * snapshot expire before the next tick; the same rule is re-applied when the
 * refresh interval setting changes.
 */
export function cacheMaxAgeMs(refreshIntervalSeconds: number): number {
  return Math.max(DEFAULT_SNAPSHOT_MAX_AGE_MS, refreshIntervalSeconds * 2_000);
}

/**
 * One HTTP attempt budget. Slow vendor responses measured 17–30 s, so the old
 * 15 s attempt timeout aborted them before the client could ever retry.
 */
export const HTTP_TIMEOUT_MS = 30_000;

/** Attempts per request; timeouts and network failures are retried. */
export const HTTP_MAX_ATTEMPTS = 3;

/** Retry backoff base: 1 s after the first attempt, 2 s after the second. */
export const HTTP_BACKOFF_BASE_MS = 1_000;

/**
 * Per-provider coordinator budget. It must outlast the HTTP client's worst
 * case — three 30 s attempts plus 1 s + 2 s backoff = 93 s — or the
 * coordinator's abort reaches the client as an external abort, which is
 * never retried, and every slow vendor paints as stale. Providers are fetched
 * in parallel, so one provider's budget bounds the whole refresh round.
 */
export const PROVIDER_TIMEOUT_MS =
  HTTP_TIMEOUT_MS * HTTP_MAX_ATTEMPTS +
  HTTP_BACKOFF_BASE_MS * (2 ** (HTTP_MAX_ATTEMPTS - 1) - 1) +
  5_000;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  let orderState: ProviderOrderState = parseProviderOrderState(
    context.globalState.get(PROVIDER_ORDER_STATE_KEY),
  );
  let settings = currentSettings();
  let language = resolveLanguage(settings.language, vscode.env.language);
  let t = translatorFor(language);

  /**
   * The provider order decides which providers appear at all, in every
   * surface. A user who set the list before a provider was registered keeps
   * a list without it, and that provider is then invisible everywhere: no
   * segment, no row, no error, while the credential sits in Secret Storage
   * and the refresh reports itself healthy.
   *
   * A missing provider is therefore appended once, and the appended list is
   * persisted: the user's own removal of that provider afterwards is
   * honoured from then on.
   */
  function currentSettings(): Settings {
    const raw = readSettings();
    const providerOrder = applyProviderOrder(raw.providerOrder, orderState, {
      saveSetting: (order) => writeProviderOrder(order),
      saveState: (next) => {
        orderState = next;
        void context.globalState.update(PROVIDER_ORDER_STATE_KEY, next.appended);
      },
      onError: (error) => {
        healthChannel.appendLine(`[provider order] ${String(error)}`);
      },
    });
    return { ...raw, providerOrder };
  }

  /**
   * Writes the reconciled order back to the level the user set it at, so the
   * setting and the surfaces agree and the provider can be removed again.
   */
  async function writeProviderOrder(order: ProviderId[]): Promise<void> {
    const config = vscode.workspace.getConfiguration('quotaDeck');
    const inspected = config.inspect<unknown[]>('statusBar.providerOrder');
    const target =
      inspected?.workspaceFolderValue !== undefined
        ? vscode.ConfigurationTarget.WorkspaceFolder
        : inspected?.workspaceValue !== undefined
          ? vscode.ConfigurationTarget.Workspace
          : vscode.ConfigurationTarget.Global;
    await config.update('statusBar.providerOrder', order, target);
  }

  const cache = new SnapshotCache(
    {
      get: (key) => context.globalState.get(key),
      set: (key, value) => context.globalState.update(key, value),
    },
    {
      // A snapshot older than this is read as stale, so a value from a
      // previous session is never painted as if it were live. The floor keeps
      // a user who slowed the refresh down to an hour from seeing every
      // snapshot expire.
      maxAgeMs: cacheMaxAgeMs(settings.refreshIntervalSeconds),
    },
  );
  const http = new HttpClient({
    timeoutMs: HTTP_TIMEOUT_MS,
    maxAttempts: HTTP_MAX_ATTEMPTS,
    backoffBaseMs: HTTP_BACKOFF_BASE_MS,
  });
  const providers = buildProviders(http);
  const statusBar = new StatusBarPresenter(t);
  const overview = new QuotaOverviewProvider();
  const healthChannel = vscode.window.createOutputChannel('QuotaDeck CN');
  const overviewView = vscode.window.createTreeView('quotaDeck.overview', {
    treeDataProvider: overview,
    canSelectMany: false,
    showCollapseAll: true,
  });
  const scheduler = new Scheduler({
    refreshIntervalSeconds: settings.refreshIntervalSeconds,
    pauseWhenUnfocused: settings.pauseWhenUnfocused,
    // The extension writes no console output, so a credential can never reach
    // a log. The connection-check channel is the project's existing
    // diagnostic outlet, and it is where a failed background refresh is
    // reported.
    onError: (error) => healthChannel.appendLine(`[scheduler] ${String(error)}`),
  });
  const coordinator = new Coordinator({
    providers,
    cache,
    timeoutMs: PROVIDER_TIMEOUT_MS,
    timeZone: settings.timeZone,
    onRateLimited: (retryAfterMs) => scheduler.pauseUntil(Date.now() + retryAfterMs),
  });
  const secrets = new SecretStore(context.secrets);
  const connectionState = new Map<ProviderId, ConnectionState>();

  /**
   * Reads one provider's credential. Secret Storage can reject (a locked
   * keychain), and a failure there must not abort activation or a command:
   * the provider reads as not configured and the error is reported through
   * the connection-check channel instead.
   */
  async function connectProvider(provider: (typeof providers)[number]): Promise<ConnectionState> {
    try {
      return await provider.connect(secrets);
    } catch (error) {
      healthChannel.appendLine(`[${provider.id}] ${String(error)}`);
      return { kind: 'not-configured' };
    }
  }

  for (const provider of providers) {
    connectionState.set(provider.id, await connectProvider(provider));
  }

  let range: RangeId = 'last7';
  // The range the painted snapshots were fetched for. `range` changes as soon
  // as the user picks another option, while the coordinator may still be
  // fetching it, so a repaint outside `refreshAll()` must label the data it
  // actually has.
  let appliedRange: RangeId = range;
  let lastRefreshIso: string | undefined;
  /**
   * Incremented for every refresh attempt. Only the newest attempt may paint:
   * an older coordinator result can arrive after a range switch and would
   * render the previous range's history under the new labels.
   */
  let refreshGeneration = 0;
  const dashboard = new DashboardPanel(context.extensionUri, dashboardLocalization(language, t), (next) => {
    void selectRange(next).catch((error: unknown) => {
      healthChannel.appendLine(`[range] ${String(error)}`);
    });
  }, () => {
    void configureProviders();
  }, () => {
    void configureProvidersInternational();
  }, () => {
    // An explicit click is allowed to fail, but the failure must not become an
    // unhandled rejection: the scheduler's own error channel already reports
    // it, and the panel shows the state that arrived.
    void scheduler.refreshNow(true).catch((error: unknown) => {
      healthChannel.appendLine(`[refresh] ${String(error)}`);
    });
  }, () => {
    void openSettings();
  });

  context.subscriptions.push(
    vscode.window.registerWebviewPanelSerializer(DASHBOARD_VIEW_TYPE, {
      /**
       * VS Code restores the tab after a window reload but not the host-side
       * panel. Reattach it and paint the current snapshot; otherwise the
       * restored DOM keeps displaying the pre-reload values forever.
       */
      async deserializeWebviewPanel(panel: vscode.WebviewPanel, state: unknown): Promise<void> {
        const savedRange =
          typeof state === 'object' && state !== null && 'range' in state
            ? (state as { range?: unknown }).range
            : undefined;
        if (isRangeId(savedRange)) range = savedRange;
        dashboard.restore(panel);
        const cached = await coordinator.loadCached(range);
        appliedRange = range;
        const pricing = pricingState(Date.now());
        dashboard.update(currentModel(cached, pricing));
        refreshTooltip(pricing);
        await refreshAll();
      },
    }),
  );

  function configuredProviders(): Partial<Record<ProviderId, boolean>> {
    const result: Partial<Record<ProviderId, boolean>> = {};
    for (const [id, state] of connectionState) {
      result[id] = state.kind === 'ready' || state.kind === 'partial';
    }
    return result;
  }

  function anyConfigured(): boolean {
    return Object.values(configuredProviders()).some((value) => value === true);
  }

  /**
   * The Activity Bar tree is empty until a credential exists, which reads as a
   * broken view. The `viewsWelcome` contribution in the manifest shows a
   * "configure a provider" message instead, gated on this context key.
   */
  function updateConfiguredContext(): void {
    void vscode.commands.executeCommand('setContext', 'quotaDeck.unconfigured', !anyConfigured());
  }

  /**
   * Open the settings editor filtered to this extension. The dashboard's
   * Settings button and the `quotaDeck.openSettings` command share it, so the
   * two entry points cannot drift to different pages.
   */
  async function openSettings(): Promise<void> {
    await vscode.commands.executeCommand(
      'workbench.action.openSettings',
      '@ext:alexmultiagent.quota-deck',
    );
  }

  function currentModel(
    snapshots = coordinator.getLast(),
    pricing: PricingState = pricingState(Date.now()),
  ): DashboardModel {
    return buildDashboardModel({
      snapshots,
      order: settings.providerOrder,
      t,
      range: appliedRange,
      pricing,
      timeZone: settings.timeZone,
      warningThresholdPercent: settings.warningThresholdPercent,
      criticalThresholdPercent: settings.criticalThresholdPercent,
    });
  }

  function refreshTooltip(pricing: PricingState = pricingState(Date.now())): void {
    const snapshots = coordinator.getLast();
    const tooltips = new Map<ProviderId, vscode.MarkdownString>();
    for (const id of visibleProviderIds(
      settings.providerOrder,
      settings.statusBarMode,
      settings.primaryProvider,
      configuredProviders(),
    )) {
      const markdown = new vscode.MarkdownString(
        renderTooltip(
          snapshots,
          [id],
          t,
          lastRefreshIso,
          settings.timeZone,
          pricing,
          Date.now(),
          settings.warningThresholdPercent,
          settings.criticalThresholdPercent,
        ),
      );
      markdown.supportHtml = true;
      markdown.supportThemeIcons = true;
      markdown.isTrusted = false;
      tooltips.set(id, markdown);
    }
    statusBar.setTooltips(tooltips);
  }

  /**
   * Every status-bar repaint reads the same live settings snapshot. Passing
   * the settings fields from several call sites positionally let the primary
   * provider switch drop `criticalThresholdPercent` when that setting was
   * added; one helper keeps the argument list complete.
   */
  function updateStatusBar(
    snapshots: Partial<Record<ProviderId, ProviderSnapshot>> = coordinator.getLast(),
    pricing: PricingState = pricingState(Date.now()),
  ): void {
    statusBar.update(
      snapshots,
      settings.providerOrder,
      settings.statusBarMode,
      settings.primaryProvider,
      settings.warningThresholdPercent,
      configuredProviders(),
      pricing,
      undefined,
      undefined,
      settings.balanceWarningAmount,
      settings.balanceCriticalAmount,
      settings.criticalThresholdPercent,
    );
  }

  function updateOverview(
    snapshots = coordinator.getLast(),
    pricing: PricingState = pricingState(Date.now()),
  ): void {
    overview.update(buildOverviewItems({
      snapshots,
      configured: configuredProviders(),
      order: settings.providerOrder,
      t,
      pricing,
      timeZone: settings.timeZone,
      warningThresholdPercent: settings.warningThresholdPercent,
      criticalThresholdPercent: settings.criticalThresholdPercent,
      lastRefreshIso,
    }));
  }

  /**
   * Re-probes the QwenCloud CLI on every refresh so installing or removing
   * bailian-cli takes effect at the next refresh without a window reload.
   */
  async function refreshQwenCloudConnection(): Promise<void> {
    const provider = providers.find((candidate) => candidate.id === 'qwen-global');
    if (provider === undefined) return;
    const next = await connectProvider(provider);
    if (connectionState.get('qwen-global')?.kind !== next.kind) {
      connectionState.set('qwen-global', next);
    }
  }

  async function refreshAll(): Promise<void> {
    await refreshQwenCloudConnection();
    const generation = ++refreshGeneration;
    const requestedRange = range;
    const snapshots = await coordinator.refreshAll(requestedRange);
    if (generation !== refreshGeneration) return;
    appliedRange = requestedRange;
    const pricing = pricingState(Date.now());
    lastRefreshIso = new Date().toISOString();
    updateStatusBar(snapshots, pricing);

    dashboard.update(currentModel(snapshots, pricing));
    refreshTooltip(pricing);
    updateOverview(snapshots, pricing);
    updateConfiguredContext();
  }

  async function selectRange(next: RangeId): Promise<void> {
    range = next;
    await refreshAll();
  }

  async function reconnect(providerId: ProviderId): Promise<void> {
    const provider = providers.find((candidate) => candidate.id === providerId);
    if (provider === undefined) return;
    provider.dispose();
    connectionState.set(providerId, await connectProvider(provider));
    updateConfiguredContext();
  }

  const writer = {
    configureMiniMax: async (providerId: 'minimax-cn' | 'minimax-global'): Promise<void> => {
      await configureMiniMax(secrets, providerId, t);
      await reconnect(providerId);
      await refreshAll();
    },
    configureDeepSeek: async (): Promise<void> => {
      await configureDeepSeek(secrets, t);
      await reconnect('deepseek');
      await refreshAll();
    },
    configureGlm: async (providerId: 'glm' | 'glm-global'): Promise<void> => {
      await configureGlm(secrets, providerId, t);
      await reconnect(providerId);
      await refreshAll();
    },
    configureKimi: async (providerId: 'kimi' | 'kimi-global'): Promise<void> => {
      await configureKimi(secrets, providerId, t);
      await reconnect(providerId);
      await refreshAll();
    },
    configureMoonshot: async (providerId: 'moonshot' | 'moonshot-global'): Promise<void> => {
      await configureMoonshot(secrets, providerId, t);
      await reconnect(providerId);
      await refreshAll();
    },
    loginQwen: async (): Promise<void> => {
      const signedIn = await loginQwen(secrets, context, t, http, {
        origin: QWEN_AUTH_ORIGIN,
        codePath: ENDPOINTS['qwen.deviceCode'],
        tokenPath: ENDPOINTS['qwen.devicePoll'],
      });
      if (!signedIn) return;
      await reconnect('qwen');
      await refreshAll();
    },
    configureQwenCloud: async (): Promise<void> => {
      await reconnect('qwen-global');
      await refreshAll();
      const ready = connectionState.get('qwen-global')?.kind === 'ready';
      const capability = coordinator.getLast()['qwen-global']?.capabilities['qwen.tokenPlan'];
      const needsSetup =
        !ready ||
        (capability?.kind === 'failed' &&
          capability.error.message === 'error.qwenCloud.loginRequired');
      if (needsSetup) await showQwenCloudSetup(t);
    },
  };

  async function configureProviders(): Promise<void> {
    await runOnboarding(writer, t, configuredProviders, 'domestic');
  }

  async function configureProvidersInternational(): Promise<void> {
    await runOnboarding(writer, t, configuredProviders, 'international');
  }

  context.subscriptions.push(
    statusBar,
    dashboard,
    overview,
    overviewView,
    healthChannel,
    { dispose: () => scheduler.stop() },
    { dispose: () => coordinator.dispose() },
    ...registerCommands({
      refresh: () => scheduler.refreshNow(),
      openDashboard: async () => {
        if (!anyConfigured()) {
          // Opening the dashboard without a credential is a general first-run
          // gate, not one of the two Configure Providers entries, so it still
          // offers every provider.
          await runOnboarding(writer, t, configuredProviders, 'all');
          return;
        }
        try {
          dashboard.show();
        } catch {
          // The panel could not be opened at all; offer the Quick Pick instead.
          const items = buildFallbackItems(coordinator.getLast(), settings.providerOrder, t);
          await vscode.window.showQuickPick(items, { title: 'QuotaDeck CN' });
          return;
        }
        const pricing = pricingState(Date.now());
        dashboard.update(currentModel(undefined, pricing));
        refreshTooltip(pricing);
        await refreshAll().catch((error: unknown) => {
          healthChannel.appendLine(`[refresh] ${String(error)}`);
        });
      },
      switchProvider: async () => {
        const items = buildSwitcherItems(
          configuredProviders(),
          t,
          settings.primaryProvider,
          settings.providerOrder,
        );
        const picked = await vscode.window.showQuickPick(items, { title: t('switcher.title') });
        if (picked === undefined || typeof picked !== 'object' || !('id' in picked)) return;
        await vscode.workspace
          .getConfiguration('quotaDeck')
          .update('statusBar.primaryProvider', picked.id);
        settings = currentSettings();
        const pricing = pricingState(Date.now());
        updateStatusBar(coordinator.getLast(), pricing);

        refreshTooltip(pricing);
      },
      pickTimeZone: async () => {
        const raw = vscode.workspace
          .getConfiguration('quotaDeck')
          .get<unknown>('timeZone', AUTO_TIME_ZONE);
        // A hand-edited settings.json may hold a non-string; treat it as the
        // runtime resolves it — unusable values follow the system zone.
        const current = typeof raw === 'string' ? raw : AUTO_TIME_ZONE;
        const items = buildTimeZoneItems(current, t);
        const picked = await vscode.window.showQuickPick(items, {
          title: t('timeZone.title'),
          placeHolder: t('timeZone.placeholder'),
        });
        if (picked === undefined || typeof picked !== 'object' || !('zone' in picked)) return;
        await vscode.workspace.getConfiguration('quotaDeck').update('timeZone', picked.zone);
        settings = currentSettings();
        coordinator.setTimeZone(settings.timeZone);
        const pricing = pricingState(Date.now());
        refreshTooltip(pricing);
        updateOverview(undefined, pricing);
        dashboard.update(currentModel(undefined, pricing));
      },
      configureMiniMax: async () => {
        const picked = await vscode.window.showQuickPick(
          [
            { label: providerDisplayName('minimax-cn'), id: 'minimax-cn' as const },
            { label: providerDisplayName('minimax-global'), id: 'minimax-global' as const },
          ],
          { title: t('onboarding.chooseProviderAll') },
        );
        if (picked === undefined || typeof picked !== 'object' || !('id' in picked)) return;
        await writer.configureMiniMax(picked.id);
      },
      configureDeepSeek: async () => {
        await writer.configureDeepSeek();
      },
      configureGlm: async () => {
        const picked = await vscode.window.showQuickPick(
          [
            { label: providerDisplayName('glm'), id: 'glm' as const },
            { label: providerDisplayName('glm-global'), id: 'glm-global' as const },
          ],
          { title: t('onboarding.chooseProviderAll') },
        );
        if (picked === undefined || typeof picked !== 'object' || !('id' in picked)) return;
        await writer.configureGlm(picked.id);
      },
      configureKimi: async () => {
        const picked = await vscode.window.showQuickPick(
          [
            { label: providerDisplayName('kimi'), id: 'kimi' as const },
            { label: providerDisplayName('kimi-global'), id: 'kimi-global' as const },
          ],
          { title: t('onboarding.chooseProviderAll') },
        );
        if (picked === undefined || typeof picked !== 'object' || !('id' in picked)) return;
        await writer.configureKimi(picked.id);
      },
      configureMoonshot: async () => {
        const picked = await vscode.window.showQuickPick(
          [
            { label: providerDisplayName('moonshot'), id: 'moonshot' as const },
            { label: providerDisplayName('moonshot-global'), id: 'moonshot-global' as const },
          ],
          { title: t('onboarding.chooseProviderAll') },
        );
        if (picked === undefined || typeof picked !== 'object' || !('id' in picked)) return;
        await writer.configureMoonshot(picked.id);
      },
      loginQwen: async () => {
        await writer.loginQwen();
      },
      configureProviders,
      configureProvidersInternational,
      showHelp: () => showHelp(t),
      checkConnection: async () => {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: t('health.checking'),
          },
          async () => {
            await refreshAll();
          },
        );
        writeHealthReport(
          healthChannel,
          buildHealthReport({
            providers,
            snapshots: coordinator.getLast(),
            connection: connectionState,
            order: settings.providerOrder,
            t,
            timeZone: settings.timeZone,
            now: Date.now(),
          }),
        );
      },
      openSettings: async () => {
        await openSettings();
      },
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('quotaDeck.clearCredential', async () => {
      const target = await pickStoredCredential(secrets, t);
      if (target === undefined) return;
      const cleared = await clearCredential(secrets, target.providerId, target.credential, t);
      if (!cleared) return;
      await reconnect(target.providerId);
      await refreshAll();
    }),
  );
  context.subscriptions.push(
    vscode.window.onDidChangeWindowState((state) => scheduler.setFocused(state.focused)),
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration('quotaDeck')) return;
      settings = currentSettings();
      language = resolveLanguage(settings.language, vscode.env.language);
      t = translatorFor(language);
      statusBar.setTranslator(t);
      dashboard.setLocalization(dashboardLocalization(language, t));
      coordinator.setTimeZone(settings.timeZone);
      cache.setMaxAgeMs(cacheMaxAgeMs(settings.refreshIntervalSeconds));
      scheduler.reconfigure({
        refreshIntervalSeconds: settings.refreshIntervalSeconds,
        pauseWhenUnfocused: settings.pauseWhenUnfocused,
      });
      void refreshAll().catch((error: unknown) => {
        healthChannel.appendLine(`[refresh] ${String(error)}`);
      });
    }),
  );

  scheduler.start(refreshAll);
  const cached = await coordinator.loadCached(range);
  appliedRange = range;
  settings = currentSettings();
  const pricing = pricingState(Date.now());
  updateStatusBar(cached, pricing);
  dashboard.update(currentModel(cached, pricing));
  refreshTooltip(pricing);
  updateOverview(cached, pricing);
  updateConfiguredContext();
  void refreshAll().catch((error: unknown) => {
        healthChannel.appendLine(`[refresh] ${String(error)}`);
      });
  showFirstRunWelcome(
    {
      get: (key) => context.globalState.get(key),
      update: (key, value) => context.globalState.update(key, value),
    },
    t,
    () => void configureProviders(),
    () => void configureProvidersInternational(),
    anyConfigured(),
  );
}

export function deactivate(): void {}
