import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __reset, state } from '../test/__mocks__/vscode';
import { translatorFor } from '../localization';
import { showFirstRunWelcome, type WelcomeStorage } from './welcome';

const t = translatorFor('en-US');

function storage(entries: Record<string, unknown> = {}): WelcomeStorage & {
  readonly values: Map<string, unknown>;
} {
  const values = new Map(Object.entries(entries));
  return {
    values,
    get: (key) => values.get(key),
    update: (key, value) => {
      values.set(key, value);
      return Promise.resolve();
    },
  };
}

describe('showFirstRunWelcome', () => {
  beforeEach(() => __reset());

  it('prompts a fresh install that has no credential yet', () => {
    const onConfigure = vi.fn();
    const onConfigureInternational = vi.fn();
    showFirstRunWelcome(storage(), t, onConfigure, onConfigureInternational, false);

    expect(state.informationMessageOffered).toHaveLength(1);
    expect(state.informationMessageOffered[0]).toContain(t('welcome.configure'));
    expect(state.informationMessageOffered[0]).toContain(t('welcome.configureInternational'));
  });

  it('does not prompt again once the prompt has been shown', () => {
    const store = storage({ 'quotaDeck.welcomeShown': true });
    showFirstRunWelcome(store, t, vi.fn(), vi.fn(), false);

    expect(state.informationMessageOffered).toHaveLength(0);
  });

  it('does not prompt an install that already has a credential', () => {
    const store = storage();
    showFirstRunWelcome(store, t, vi.fn(), vi.fn(), true);

    expect(state.informationMessageOffered).toHaveLength(0);
    // The flag is set so a later credential-less start cannot prompt.
    expect(store.values.get('quotaDeck.welcomeShown')).toBe(true);
  });

  it('configures the provider when the user picks the action', async () => {
    state.informationMessageResults = [t('welcome.configure')];
    const onConfigure = vi.fn();
    const onConfigureInternational = vi.fn();
    showFirstRunWelcome(storage(), t, onConfigure, onConfigureInternational, false);

    await Promise.resolve();
    expect(onConfigure).toHaveBeenCalledTimes(1);
    expect(onConfigureInternational).not.toHaveBeenCalled();
  });

  it('configures international providers when the user picks the international action', async () => {
    state.informationMessageResults = [t('welcome.configureInternational')];
    const onConfigure = vi.fn();
    const onConfigureInternational = vi.fn();
    showFirstRunWelcome(storage(), t, onConfigure, onConfigureInternational, false);

    await Promise.resolve();
    expect(onConfigure).not.toHaveBeenCalled();
    expect(onConfigureInternational).toHaveBeenCalledTimes(1);
  });

  it('does not configure anything when the prompt is dismissed', async () => {
    state.informationMessageResults = [undefined];
    const onConfigure = vi.fn();
    const onConfigureInternational = vi.fn();
    showFirstRunWelcome(storage(), t, onConfigure, onConfigureInternational, false);

    await Promise.resolve();
    expect(onConfigure).not.toHaveBeenCalled();
    expect(onConfigureInternational).not.toHaveBeenCalled();
  });
});
