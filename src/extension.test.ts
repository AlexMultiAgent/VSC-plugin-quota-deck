import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __reset,
  fireConfigurationChange,
  state,
  ViewColumn,
  window as mockWindow,
} from './test/__mocks__/vscode';
import { DEFAULT_SNAPSHOT_MAX_AGE_MS } from './core/cache';
import {
  activate,
  cacheMaxAgeMs,
  HTTP_BACKOFF_BASE_MS,
  HTTP_MAX_ATTEMPTS,
  HTTP_TIMEOUT_MS,
  PROVIDER_TIMEOUT_MS,
} from './extension';

function context(
  secrets: Readonly<Record<string, string>> = {},
  globalState: Record<string, unknown> = {},
) {
  return {
    subscriptions: [] as Array<{ dispose(): void }>,
    globalState: {
      get: (key: string) => globalState[key],
      update: (key: string, value: unknown) => {
        globalState[key] = value;
        return Promise.resolve();
      },
    },
    secrets: {
      get: async (key: string) => secrets[key],
      store: async () => undefined,
      delete: async () => undefined,
    },
    extensionUri: { scheme: 'file', authority: '', path: '/ext', query: '', fragment: '', fsPath: '/ext', with: () => undefined, toString: () => 'file:///ext', toJSON: () => ({}) },
  };
}

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('extension configuration changes', () => {
  beforeEach(() => __reset());

  it('registers a configuration listener on activation', async () => {
    const ctx = context();
    await activate(ctx as never);
    expect(state.configurationListeners.length).toBeGreaterThan(0);
  });

  it('re-renders the status bar when the language setting changes', async () => {
    const ctx = context();
    await activate(ctx as never);
    const item = state.statusBarItems[0]!;
    const before = item.text;
    state.configuration.set('quotaDeck.language', 'en-US');
    fireConfigurationChange();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(item.text).not.toBe(before);
  });
});

function changingBalanceFetch() {
  let calls = 0;
  return vi.fn().mockImplementation(async () => {
    calls += 1;
    const total = `${calls * 10}.00`;
    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      text: async () =>
        JSON.stringify({
          is_available: true,
          balance_infos: [
            {
              currency: 'CNY',
              total_balance: total,
              granted_balance: '0.00',
              topped_up_balance: total,
            },
          ],
        }),
    };
  });
}

describe('provider order reconciliation in commands', () => {
  beforeEach(() => __reset());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('keeps a reconciled provider order after switching the primary provider', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      text: async () => JSON.stringify({ is_available: true, balance_infos: [] }),
    });
    const ctx = context({
      'quotaDeck.deepseek.apiKey': `sk-${'a'.repeat(32)}`,
      'quotaDeck.glm.apiKey': `${'a'.repeat(32)}.secret`,
    });
    const vscodeModule = await import('vscode');
    const original = vscodeModule.workspace.getConfiguration.bind(vscodeModule.workspace);
    vi.spyOn(vscodeModule.workspace, 'getConfiguration').mockImplementation((section?: string) => {
      const config = original(section);
      return {
        ...config,
        update(key: string, value: unknown, target?: unknown) {
          if (key === 'statusBar.providerOrder') {
            return Promise.reject(new Error('settings are read-only'));
          }
          return config.update(key, value, target as never);
        },
      };
    });

    await activate(ctx as never);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const visibleTexts = (): string[] =>
      state.statusBarItems.filter((item) => item.visible).map((item) => item.text);
    expect(visibleTexts().some((text) => text.includes('DS'))).toBe(true);
    expect(visibleTexts().some((text) => text.includes('GLM'))).toBe(true);

    state.quickPickResults.push('GLM');
    await state.registeredCommands.get('quotaDeck.switchProvider')!();

    expect(visibleTexts().some((text) => text.includes('GLM'))).toBe(true);
    expect(visibleTexts().some((text) => text.includes('DS'))).toBe(true);
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('switch provider repaint', () => {
  beforeEach(() => __reset());

  it('keeps the configured critical threshold after switching the primary provider', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['qwen']);
    state.configuration.set('quotaDeck.statusBar.warningThresholdPercent', 50);
    state.configuration.set('quotaDeck.statusBar.criticalThresholdPercent', 20);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      headers: new Headers(),
    });
    const fetchedAt = new Date().toISOString();
    const store: Record<string, unknown> = {
      'quotaDeck.snapshot.qwen.last7': {
        providerId: 'qwen',
        fetchedAt,
        capabilities: {
          'qwen.tokenPlan': {
            kind: 'ok',
            fetchedAt,
            data: { windows: [{ cycle: 'monthly', usedRatio: 0.9, resetAt: null }] },
          },
        },
      },
    };
    const ctx = context(
      {
        'quotaDeck.qwen.managementToken': JSON.stringify({
          accessToken: 'token',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
      },
      store,
    );

    await activate(ctx as never);
    const item = state.statusBarItems[0]!;
    expect((item.color as { id: string }).id).toBe('charts.red');

    // Let the refresh activation started settle before the test ends: the
    // switch repaint reads that snapshot, and a still-pending refresh must
    // not repaint after the subscription disposal into the next test.
    await vi.waitFor(() => expect(item.text).toContain('过期'));
    expect((item.color as { id: string }).id).toBe('charts.red');

    state.quickPickResults.push('Qwen');
    await state.registeredCommands.get('quotaDeck.switchProvider')!();

    expect((item.color as { id: string }).id).toBe('charts.red');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('status bar refresh', () => {
  beforeEach(() => __reset());
  afterEach(() => vi.useRealTimers());

  it('shows the refreshed balance after a manual refresh', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    globalThis.fetch = changingBalanceFetch();
    const ctx = context({ 'quotaDeck.deepseek.apiKey': 'sk-test' });
    await activate(ctx as never);

    const item = state.statusBarItems[0]!;
    await vi.waitFor(() => expect(item.text).toContain('¥10.00'));

    await state.registeredCommands.get('quotaDeck.refresh')!();

    expect(item.text).toContain('¥20.00');
    expect(item.text).not.toContain('¥10.00');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('shows the refreshed balance after an automatic interval tick', async () => {
    vi.useFakeTimers();
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    globalThis.fetch = changingBalanceFetch();
    const ctx = context({ 'quotaDeck.deepseek.apiKey': 'sk-test' });
    await activate(ctx as never);
    await vi.advanceTimersByTimeAsync(0);

    const item = state.statusBarItems[0]!;
    expect(item.text).toContain('¥10.00');

    await vi.advanceTimersByTimeAsync(30_000);

    expect(item.text).toContain('¥20.00');
    expect(item.text).not.toContain('¥10.00');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('retries a timed-out request instead of painting the stale marker', async () => {
    vi.useFakeTimers();
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    let calls = 0;
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      calls += 1;
      if (calls === 1) {
        return new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          );
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () =>
          JSON.stringify({
            is_available: true,
            balance_infos: [
              {
                currency: 'CNY',
                total_balance: '10.00',
                granted_balance: '0.00',
                topped_up_balance: '10.00',
              },
            ],
          }),
      });
    });
    const ctx = context({ 'quotaDeck.deepseek.apiKey': `sk-${'a'.repeat(32)}` });
    await activate(ctx as never);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);

    await vi.advanceTimersByTimeAsync(HTTP_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(HTTP_BACKOFF_BASE_MS);
    await vi.advanceTimersByTimeAsync(0);

    const item = state.statusBarItems[0]!;
    expect(calls).toBe(2);
    expect(item.text).toContain('¥10.00');
    expect(item.text).not.toContain('过期');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('refresh timeout budget', () => {
  it('gives the coordinator more time than one HTTP request can spend with its retries', () => {
    const worstCaseHttpMs =
      HTTP_TIMEOUT_MS * HTTP_MAX_ATTEMPTS +
      HTTP_BACKOFF_BASE_MS * (2 ** (HTTP_MAX_ATTEMPTS - 1) - 1);
    expect(PROVIDER_TIMEOUT_MS).toBeGreaterThan(worstCaseHttpMs);
  });
});

describe('dashboard restoration', () => {
  beforeEach(() => __reset());

  it('registers a serializer for the dashboard webview', async () => {
    const ctx = context();
    await activate(ctx as never);
    expect(state.webviewPanelSerializers.has('quotaDeck.dashboard')).toBe(true);
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('reattaches a restored dashboard at its saved range and repaints it', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    globalThis.fetch = changingBalanceFetch();
    const ctx = context({ 'quotaDeck.deepseek.apiKey': 'sk-test' });
    await activate(ctx as never);
    const serializer = state.webviewPanelSerializers.get('quotaDeck.dashboard')!;
    const panel = mockWindow.createWebviewPanel(
      'quotaDeck.dashboard',
      'QuotaDeck CN',
      ViewColumn.Active,
      {},
    );

    await serializer.deserializeWebviewPanel(panel, { range: 'last30' });

    type StateMessage = {
      kind: 'state';
      model: { range: string; providers: Array<{ accountValue: { value: string } | null }> };
    };
    const lastState = panel.webview.postedMessages.findLast(
      (message): message is StateMessage =>
        typeof message === 'object' &&
        message !== null &&
        'kind' in message &&
        message.kind === 'state',
    );
    expect(lastState?.model.range).toBe('last30');
    expect(lastState?.model.providers[0]?.accountValue?.value).toContain('¥');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('opening the dashboard', () => {
  beforeEach(() => __reset());
  afterEach(() => vi.useRealTimers());

  it('pushes refreshed data to the open dashboard when it asks to refresh', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    let calls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async () => {
      calls += 1;
      const total = `${calls * 10}.00`;
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () =>
          JSON.stringify({
            is_available: true,
            balance_infos: [
              {
                currency: 'CNY',
                total_balance: total,
                granted_balance: '0.00',
                topped_up_balance: total,
              },
            ],
          }),
      };
    });
    const ctx = context({ 'quotaDeck.deepseek.apiKey': 'sk-test' });
    await activate(ctx as never);
    await vi.waitFor(() => expect(state.statusBarItems[0]!.text).toContain('¥10.00'));

    await state.registeredCommands.get('quotaDeck.openDashboard')!();
    const webview = state.webviewPanels[0]!.webview;
    type StateMessage = {
      kind: 'state';
      model: { providers: Array<{ accountValue: { value: string } | null }> };
    };
    const lastState = (): StateMessage | undefined =>
      webview.postedMessages.findLast(
        (message): message is StateMessage =>
          typeof message === 'object' &&
          message !== null &&
          'kind' in message &&
          message.kind === 'state',
      );
    await vi.waitFor(() =>
      expect(lastState()?.model.providers[0]?.accountValue?.value).toBe('¥20.00'),
    );

    webview.receiveMessage({ kind: 'refresh' });

    await vi.waitFor(() =>
      expect(lastState()?.model.providers[0]?.accountValue?.value).toBe('¥30.00'),
    );
    expect(state.statusBarItems[0]!.text).toContain('¥30.00');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('pushes refreshed data to an open dashboard on an automatic interval tick', async () => {
    vi.useFakeTimers();
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    globalThis.fetch = changingBalanceFetch();
    const ctx = context({ 'quotaDeck.deepseek.apiKey': 'sk-test' });
    await activate(ctx as never);
    await vi.advanceTimersByTimeAsync(0);

    await state.registeredCommands.get('quotaDeck.openDashboard')!();
    const webview = state.webviewPanels[0]!.webview;
    type StateMessage = {
      kind: 'state';
      model: { providers: Array<{ accountValue: { value: string } | null }> };
    };
    const lastState = (): StateMessage | undefined =>
      webview.postedMessages.findLast(
        (message): message is StateMessage =>
          typeof message === 'object' &&
          message !== null &&
          'kind' in message &&
          message.kind === 'state',
      );
    expect(lastState()?.model.providers[0]?.accountValue?.value).toBe('¥20.00');

    await vi.advanceTimersByTimeAsync(30_000);

    expect(lastState()?.model.providers[0]?.accountValue?.value).toBe('¥30.00');
    expect(state.statusBarItems[0]!.text).toContain('¥30.00');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('refreshes provider data instead of only redrawing cached snapshots', async () => {
    state.configuration.set('quotaDeck.statusBar.providerOrder', ['deepseek']);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      text: async () => JSON.stringify({ is_available: true, balance_infos: [] }),
    });
    globalThis.fetch = fetchMock;
    const ctx = context({
      'quotaDeck.deepseek.apiKey': 'sk-test',
    });
    await activate(ctx as never);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const before = fetchMock.mock.calls.length;
    expect(before).toBeGreaterThan(0);

    await state.registeredCommands.get('quotaDeck.openDashboard')!();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock.mock.calls.length).toBeGreaterThan(before);
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('Activity Bar overview', () => {
  beforeEach(() => __reset());

  it('creates the overview tree and updates it with the cached snapshot state', async () => {
    const ctx = context();
    await activate(ctx as never);
    const view = state.treeViews.find((entry) => entry.viewId === 'quotaDeck.overview');
    expect(view).toBeDefined();
    expect(view?.options.showCollapseAll).toBe(true);
    expect(view?.options.canSelectMany).toBe(false);
    const provider = view?.treeDataProvider as {
      getChildren(): Array<{ action: { kind: string } | null }>;
    };
    const items = provider.getChildren();
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.action?.kind)).toEqual([
      'configureProviders',
      'configureProvidersInternational',
    ]);
  });

  it('opens the extension-scoped Settings editor', async () => {
    const vscodeModule = await import('vscode');
    const execute = vi.spyOn(vscodeModule.commands, 'executeCommand')
      .mockResolvedValue(undefined);
    const ctx = context();
    await activate(ctx as never);

    await state.registeredCommands.get('quotaDeck.openSettings')!();

    expect(execute).toHaveBeenCalledWith(
      'workbench.action.openSettings',
      '@ext:alexmultiagent.quota-deck',
    );
  });
});

describe('cacheMaxAgeMs', () => {
  it('keeps the default floor for the default refresh interval', () => {
    expect(cacheMaxAgeMs(30)).toBe(DEFAULT_SNAPSHOT_MAX_AGE_MS);
  });

  it('lifts the limit to twice a slow refresh interval', () => {
    expect(cacheMaxAgeMs(3600)).toBe(7_200_000);
  });
});

describe('MiniMax configuration command', () => {
  beforeEach(() => __reset());

  it('offers only the two MiniMax regions and configures the picked one', async () => {
    state.configuration.set('quotaDeck.language', 'en-US');
    state.quickPickResults = ['MiniMax Global'];
    const ctx = context();
    await activate(ctx as never);

    await state.registeredCommands.get('quotaDeck.configureMiniMax')!();

    const offered = state.quickPickOffered.at(-1) as Array<{ label: string }>;
    expect(offered.map((item) => item.label)).toEqual(['MiniMax CN', 'MiniMax Global']);
    // The picker offers both regions, so its title must not name one of them.
    expect(state.quickPickOptions.at(-1)?.title).toBe('Choose a provider to configure');
    expect(state.inputBoxOptions[0]?.title).toBe('MiniMax Global — Token Plan Key');
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});

describe('activation resilience', () => {
  beforeEach(() => __reset());

  it('activates even when Secret Storage rejects a credential read', async () => {
    const ctx = context();
    ctx.secrets.get = async () => {
      throw new Error('keychain locked');
    };

    await expect(activate(ctx as never)).resolves.toBeUndefined();
    expect(state.statusBarItems.length).toBeGreaterThan(0);
  });
});

describe('QwenCloud configuration entry', () => {
  beforeEach(() => __reset());
  afterEach(() => vi.unstubAllEnvs());

  it('shows the bailian-cli setup dialog when QwenCloud is picked without the CLI on PATH', async () => {
    vi.stubEnv('PATH', '');
    state.configuration.set('quotaDeck.language', 'en-US');
    state.quickPickResults = ['QwenCloud'];
    const ctx = context();
    await activate(ctx as never);

    await state.registeredCommands.get('quotaDeck.configureProvidersInternational')!();

    const modal = state.informationMessageOffered.find((items) =>
      items.some(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          (item as { modal?: boolean }).modal === true,
      ),
    ) as Array<{ modal?: boolean; detail?: string } | string> | undefined;
    expect(modal).toBeDefined();
    expect(modal?.[0]).toEqual({
      modal: true,
      detail: expect.stringContaining('npm install -g bailian-cli'),
    });
    expect(modal).toContain('Copy commands');
    const providerChoices = state.quickPickOffered.find((items) =>
      (items as Array<{ id?: string }>).some((item) => item?.id === 'qwen-global'),
    ) as Array<{ id: string }> | undefined;
    expect(providerChoices?.map((item) => item.id)).toEqual([
      'minimax-global',
      'deepseek',
      'qwen-global',
      'glm-global',
      'kimi-global',
      'moonshot-global',
    ]);
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });

  it('offers the domestic providers from the standard configuration entry', async () => {
    state.configuration.set('quotaDeck.language', 'en-US');
    state.quickPickResults = [undefined];
    const ctx = context();
    await activate(ctx as never);

    await state.registeredCommands.get('quotaDeck.configureProviders')!();

    const providerChoices = state.quickPickOffered.find((items) =>
      (items as Array<{ id?: string }>).some((item) => item?.id === 'deepseek'),
    ) as Array<{ id: string }> | undefined;
    expect(providerChoices?.map((item) => item.id)).toEqual([
      'minimax-cn',
      'deepseek',
      'qwen',
      'glm',
      'kimi',
      'moonshot',
    ]);
    for (const subscription of ctx.subscriptions) subscription.dispose();
  });
});
