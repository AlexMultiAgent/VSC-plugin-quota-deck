import { describe, expect, it } from 'vitest';
import { makeSnapshot } from '../../test/helpers/snapshot';
import { translatorFor } from '../../localization';
import { isHostMessage, isWebviewMessage } from './protocol';
import { buildDashboardModel, type DashboardModel } from './viewModel';

function emptyModel(): DashboardModel {
  return {
    hero: null,
    historyTiles: [],
    hasHistoryData: false,
    hasAnyHistory: false,
    providers: [],
    range: 'last7',
    rangeLabel: 'Last 7 days',
    ranges: [{ id: 'last7', label: 'Last 7 days' }],
    labels: {
      configureProviders: 'Configure providers',
      configureProvidersInternational: 'Configure providers (International)',
      refreshNow: 'Refresh now',
      openSettings: 'Settings',
      historyRange: 'History usage range',
      historyUsage: 'Historical usage',
      historyEmpty: 'No MiniMax usage records for this range',
      liveQuotaNote: 'The range affects only MiniMax Token history.',
      legendTitle: 'Legend',
      legendPositive: 'Healthy ≥ 10%',
      legendWarning: 'Low < 10%',
      legendCritical: 'Critical ≤ 3%',
      legendPeakBadge: 'Peak',
      legendOffPeakBadge: 'Off-peak',
      legendPeak: 'Peak billing hours: DeepSeek charges peak prices and GLM deducts the standard credits',
      legendOffPeak: 'Off-peak billing: DeepSeek charges discounted prices and GLM deducts half the credits',
    },
    lastUpdated: null,
  };
}

describe('host messages', () => {
  it('accepts a state message', () => {
    expect(isHostMessage({ kind: 'state', model: emptyModel(), range: 'last7' })).toBe(true);
  });

  it('rejects a model without a legend label', () => {
    const base = emptyModel();
    const labels: Record<string, unknown> = { ...base.labels };
    delete labels.legendTitle;
    const model: Record<string, unknown> = { ...base, labels };
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('rejects a model without the history switch', () => {
    const model: Record<string, unknown> = { ...emptyModel() };
    delete model.hasAnyHistory;
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('accepts a localization message', () => {
    expect(isHostMessage({
      kind: 'locale',
      localization: {
        language: 'en-US',
        title: 'QuotaDeck CN',
        loading: 'Loading quota data…',
        reloading: 'Reloading quota data…',
        loadFailed: 'Quota data is temporarily unavailable.',
        retry: 'Reload',
      },
    })).toBe(true);
  });

  it('rejects an incomplete localization message', () => {
    expect(isHostMessage({
      kind: 'locale',
      localization: {
        language: 'en-US',
        title: 'QuotaDeck CN',
        loading: 'Loading quota data…',
      },
    })).toBe(false);
  });

  it('accepts a hero with a live percentage', () => {
    const model: DashboardModel = {
      ...emptyModel(),
      hero: { label: 'Lowest remaining quota', value: '20%', sourceLabel: 'MiniMax CN · Weekly' },
    };
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(true);
  });

  it('accepts a last-updated label and rejects a non-string one', () => {
    expect(
      isHostMessage({
        kind: 'state',
        model: { ...emptyModel(), lastUpdated: 'Updated 2026-11-23 08:12' },
        range: 'last7',
      }),
    ).toBe(true);
    expect(
      isHostMessage({
        kind: 'state',
        model: { ...emptyModel(), lastUpdated: 42 },
        range: 'last7',
      }),
    ).toBe(false);
  });

  it('rejects an unknown kind', () => {
    expect(isHostMessage({ kind: 'evil' })).toBe(false);
  });

  it('rejects a malformed model', () => {
    expect(
      isHostMessage({
        kind: 'state',
        model: { hero: { label: 1, value: '1' } },
        range: 'last7',
      }),
    ).toBe(false);
  });

  it('validates provider account values and detail rows', () => {
    const model = emptyModel();
    model.providers.push({
      id: 'qwen',
      name: 'Qwen',
      state: 'ok',
      stateLabel: 'Available',
      accent: { light: '#eb6834', dark: '#d95926' },
      meters: [],
      accountValue: { key: 'balance', label: 'Account balance', value: '¥10.00' },
      details: [
        { label: 'Available cash', value: '¥12.00' },
        { label: 'Credit', value: '¥5.00' },
      ],
      hoursLabel: null,
      hoursState: null,
      note: 'Account balance only.',
      message: null,
      fetchedAt: null,
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(true);

    const provider = model.providers[0]!;
    model.providers.splice(0, 1, {
      ...provider,
      accountValue: {
        key: 'points' as never,
        label: 'Points',
        value: '10',
      },
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('rejects retired account history fields from the host contract', () => {
    const model = emptyModel() as DashboardModel & { accountTotals?: unknown; usage?: unknown };
    model.usage = { available: true };
    model.accountTotals = [{ currency: 'CNY', amount: 2 }];
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('rejects malformed provider details', () => {
    const model = emptyModel();
    model.providers.push({
      id: 'deepseek',
      name: 'DeepSeek',
      state: 'partial',
      stateLabel: 'Partially available',
      accent: { light: '#2a78d6', dark: '#3987e5' },
      meters: [],
      accountValue: null,
      details: [{ label: 'Credit', value: 1 as never }],
      hoursLabel: 'Peak',
      hoursState: 'peak',
      note: null,
      message: null,
      fetchedAt: null,
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('rejects an unknown pricing period', () => {
    const model = emptyModel();
    model.providers.push({
      id: 'deepseek',
      name: 'DeepSeek',
      state: 'ok',
      stateLabel: 'Available',
      accent: { light: '#2a78d6', dark: '#3987e5' },
      meters: [],
      accountValue: null,
      details: [],
      hoursLabel: 'Peak',
      hoursState: 'rush' as never,
      note: null,
      message: null,
      fetchedAt: null,
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('accepts meters with count labels and resets', () => {
    const model = emptyModel();
    model.providers.push({
      id: 'minimax-cn',
      name: 'MiniMax CN',
      state: 'ok',
      stateLabel: 'Healthy',
      accent: { light: '#1baf7a', dark: '#199e70' },
      meters: [{
        key: 'model:video:current',
        label: 'Video · Current window',
        percent: 100,
        valueLabel: '3/3 · 100%',
        resetLabel: 'Next reset 2026-11-20 00:00',
        tone: 'positive',
      }],
      accountValue: null,
      details: [],
      hoursLabel: null,
      hoursState: null,
      note: null,
      message: null,
      fetchedAt: '2026-11-19T01:00:00.000Z',
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(true);

    model.providers[0]!.meters.splice(0, 1, {
      key: 'legacy',
      label: 'Legacy',
      percent: 50,
      resetLabel: null,
      tone: 'positive',
    } as never);
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(false);
  });

  it('accepts meter records built from live MiniMax plan data', () => {
    const model = buildDashboardModel({
      snapshots: {
        'minimax-cn': makeSnapshot('minimax-cn', {
          'minimax.plan': {
            kind: 'ok',
            fetchedAt: '2026-11-20T00:00:00.000Z',
            data: {
              windows: [
                { window: 'fiveHour', remainingPercent: 88, resetAt: null, unlimited: false },
              ],
              models: [],
            },
          },
        }),
      },
      order: ['minimax-cn'],
      t: translatorFor('en-US'),
      range: 'last7',
      pricing: 'peak',
      timeZone: 'Asia/Shanghai',
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(true);
  });

  it('accepts grouped detail rows built from live Qwen balance data', () => {
    const model = buildDashboardModel({
      snapshots: {
        qwen: makeSnapshot('qwen', {
          'qwen.accountBalance': {
            kind: 'ok',
            fetchedAt: '2026-11-20T00:00:00.000Z',
            data: {
              availableAmount: 1,
              availableCashAmount: 1,
              creditAmount: 0,
              quotaLimit: null,
              currency: 'CNY',
            },
          },
        }),
      },
      order: ['qwen'],
      t: translatorFor('en-US'),
      range: 'last7',
      pricing: 'peak',
      timeZone: 'Asia/Shanghai',
    });
    expect(isHostMessage({ kind: 'state', model, range: 'last7' })).toBe(true);
  });

  it('rejects a non-object', () => {
    expect(isHostMessage('state')).toBe(false);
  });
});

describe('webview messages', () => {
  it('accepts a ready message', () => {
    expect(isWebviewMessage({ kind: 'ready' })).toBe(true);
  });

  it('accepts a range change', () => {
    expect(isWebviewMessage({ kind: 'setRange', range: 'last7' })).toBe(true);
  });

  it('accepts a request to configure providers', () => {
    expect(isWebviewMessage({ kind: 'configure' })).toBe(true);
  });

  it('accepts a request to configure international providers', () => {
    expect(isWebviewMessage({ kind: 'configureInternational' })).toBe(true);
    expect(isWebviewMessage({ kind: 'configureInternational', extra: true })).toBe(false);
  });

  it('accepts a request to refresh quota data', () => {
    expect(isWebviewMessage({ kind: 'refresh' })).toBe(true);
  });

  it('accepts a request to open the extension settings', () => {
    expect(isWebviewMessage({ kind: 'settings' })).toBe(true);
    expect(isWebviewMessage({ kind: 'settings', extra: true })).toBe(false);
  });

  it('rejects an unknown range', () => {
    expect(isWebviewMessage({ kind: 'setRange', range: 'forever' })).toBe(false);
  });

  it('rejects extra properties', () => {
    expect(isWebviewMessage({ kind: 'ready', extra: true })).toBe(false);
  });
});
