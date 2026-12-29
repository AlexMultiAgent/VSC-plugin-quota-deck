import { describe, expect, it } from 'vitest';
import {
  applyProviderOrder,
  EMPTY_PROVIDER_ORDER_STATE,
  parseProviderOrderState,
  reconcileProviderOrder,
  type ProviderOrderPersistence,
} from './providerOrder';

function recorder(): ProviderOrderPersistence & {
  states: unknown[];
  settings: unknown[];
  errors: unknown[];
  flush: () => Promise<void>;
} {
  const states: unknown[] = [];
  const settings: unknown[] = [];
  const errors: unknown[] = [];
  return {
    states,
    settings,
    errors,
    flush: () => Promise.resolve().then(() => Promise.resolve()),
    saveState: (state) => {
      states.push(state);
    },
    saveSetting: (order) => {
      settings.push(order);
      return Promise.resolve();
    },
    onError: (error) => {
      errors.push(error);
    },
  };
}

describe('applyProviderOrder', () => {
  it('appends a missing provider and writes the order back', async () => {
    const persist = recorder();
    const order = applyProviderOrder(
      ['deepseek', 'minimax-global', 'minimax-cn', 'qwen'],
      EMPTY_PROVIDER_ORDER_STATE,
      persist,
    );
    expect(order).toEqual([
      'deepseek',
      'minimax-global',
      'minimax-cn',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
    await persist.flush();
    expect(persist.settings).toEqual([order]);
    expect(persist.states).toEqual([
      { appended: ['qwen-global', 'glm', 'glm-global', 'kimi', 'kimi-global', 'moonshot', 'moonshot-global'] },
    ]);
    expect(persist.errors).toEqual([]);
  });

  it('writes nothing when the order already lists every provider', () => {
    const persist = recorder();
    const order = applyProviderOrder(
      [
        'minimax-cn',
        'minimax-global',
        'deepseek',
        'qwen',
        'qwen-global',
        'glm',
        'glm-global',
        'kimi',
        'kimi-global',
        'moonshot',
        'moonshot-global',
      ],
      EMPTY_PROVIDER_ORDER_STATE,
      persist,
    );
    expect(persist.settings).toEqual([]);
    expect(persist.states).toEqual([]);
    expect(order).toHaveLength(11);
  });

  it('does not write again once the provider is in the order', async () => {
    const persist = recorder();
    const first = applyProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE, persist);
    await persist.flush();
    expect(persist.settings).toHaveLength(1);
    const second = applyProviderOrder(first, { appended: ['glm'] }, persist);
    await persist.flush();
    expect(persist.settings).toHaveLength(1);
    expect(second).toEqual(first);
  });

  it('leaves a provider the user removed after it was appended alone', async () => {
    const persist = recorder();
    const first = applyProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE, persist);
    await persist.flush();
    const withoutGlm = first.filter((id) => id !== 'glm');
    const second = applyProviderOrder(withoutGlm, { appended: ['glm'] }, persist);
    await persist.flush();
    expect(persist.settings).toHaveLength(1);
    expect(second).toEqual(withoutGlm);
  });

  it('records the state only after the write resolved', async () => {
    const states: unknown[] = [];
    const order = applyProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE, {
      saveSetting: () => new Promise<void>(() => {}),
      saveState: (state) => {
        states.push(state);
      },
      onError: () => {},
    });
    expect(order).toContain('glm');
    await Promise.resolve();
    expect(states).toEqual([]);
  });

  it('reports a failed write and keeps the state unrecorded', async () => {
    const errors: unknown[] = [];
    const states: unknown[] = [];
    const order = applyProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE, {
      saveSetting: () => Promise.reject(new Error('read only')),
      saveState: (state) => {
        states.push(state);
      },
      onError: (error) => {
        errors.push(error);
      },
    });
    await Promise.resolve().then(() => Promise.resolve());
    expect(order).toContain('glm');
    expect(errors).toHaveLength(1);
    expect(states).toEqual([]);
  });
});

describe('reconcileProviderOrder', () => {
  it('leaves a complete order untouched', () => {
    const stored = [
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ] as const;
    const result = reconcileProviderOrder([...stored], EMPTY_PROVIDER_ORDER_STATE);
    expect(result.order).toEqual([...stored]);
    expect(result.added).toEqual([]);
  });

  it('appends a provider the stored order does not mention', () => {
    const result = reconcileProviderOrder(
      ['deepseek', 'minimax-global', 'minimax-cn', 'qwen'],
      EMPTY_PROVIDER_ORDER_STATE,
    );
    expect(result.added).toEqual([
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
    expect(result.order).toEqual([
      'deepseek',
      'minimax-global',
      'minimax-cn',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
  });

  it('appends the missing providers in the registered order', () => {
    const result = reconcileProviderOrder(['qwen'], EMPTY_PROVIDER_ORDER_STATE);
    expect(result.added).toEqual([
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
    expect(result.order).toEqual([
      'qwen',
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
  });

  it('keeps the user order first and the appended providers last', () => {
    const result = reconcileProviderOrder(['deepseek', 'qwen'], EMPTY_PROVIDER_ORDER_STATE);
    expect(result.order.slice(0, 2)).toEqual(['deepseek', 'qwen']);
    expect(result.order.slice(2)).toEqual([
      'minimax-cn',
      'minimax-global',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
  });

  it('appends a provider only once', () => {
    const first = reconcileProviderOrder(
      ['deepseek', 'minimax-global', 'minimax-cn', 'qwen'],
      EMPTY_PROVIDER_ORDER_STATE,
    );
    // The appended order is what the user's settings hold after the write.
    const second = reconcileProviderOrder(first.order, first.state);
    expect(second.added).toEqual([]);
    expect(second.order).toEqual(first.order);
  });

  it('does not bring back a provider the user removed after it was appended', () => {
    const appended = reconcileProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE);
    expect(appended.added).toContain('glm');
    // The user drops GLM from the order by hand.
    const withoutGlm = appended.order.filter((id) => id !== 'glm');
    const again = reconcileProviderOrder(withoutGlm, appended.state);
    expect(again.added).not.toContain('glm');
    expect(again.order).toEqual(withoutGlm);
  });

  it('brings a provider back when the user puts it in the order again', () => {
    const appended = reconcileProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE);
    const again = reconcileProviderOrder([...appended.order], appended.state);
    expect(again.added).toEqual([]);
    expect(again.order).toContain('glm');
  });

  it('records the appended providers in the state it returns', () => {
    const result = reconcileProviderOrder(['deepseek'], EMPTY_PROVIDER_ORDER_STATE);
    expect(result.state.appended).toEqual([
      'minimax-cn',
      'minimax-global',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
  });
});

describe('parseProviderOrderState', () => {
  it('reads a persisted list of provider ids', () => {
    expect(parseProviderOrderState(['glm', 'deepseek']).appended).toEqual(['glm', 'deepseek']);
  });

  it('drops unknown ids and duplicates', () => {
    expect(parseProviderOrderState(['glm', 'anthropic', 'glm', 7]).appended).toEqual(['glm']);
  });

  it('treats a missing or malformed value as an empty state', () => {
    expect(parseProviderOrderState(undefined).appended).toEqual([]);
    expect(parseProviderOrderState('glm').appended).toEqual([]);
  });
});
