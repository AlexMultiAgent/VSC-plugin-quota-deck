import * as vscode from 'vscode';
import type { Translator } from '../localization';

/**
 * The flag lives in the extension's global state, so it survives a reload and
 * is cleared by a reinstall — which is exactly when the prompt is wanted.
 */
const WELCOME_SHOWN_KEY = 'quotaDeck.welcomeShown';

/** The slice of `Memento` this module needs, so it can be tested without VS Code. */
export interface WelcomeStorage {
  get(key: string): unknown;
  update(key: string, value: unknown): Thenable<void> | Promise<void>;
}

/**
 * A fresh install shows nothing but "not configured" until a credential
 * exists, which reads as an extension that does not work. One prompt on the
 * first activation points at the configuration flow.
 *
 * The prompt appears once: the flag is set as soon as it is shown, and an
 * install that already has a credential never sees it at all.
 */
export function showFirstRunWelcome(
  storage: WelcomeStorage,
  t: Translator,
  onConfigure: () => void,
  onConfigureInternational: () => void,
  hasCredential: boolean,
): void {
  if (hasCredential) {
    void storage.update(WELCOME_SHOWN_KEY, true);
    return;
  }
  if (storage.get(WELCOME_SHOWN_KEY) === true) return;
  void storage.update(WELCOME_SHOWN_KEY, true);
  // `showInformationMessage` resolves when the notification is dismissed, not
  // when it is shown, so the configuration must run from the click handler and
  // must never be awaited before the work it triggers.
  const configure = t('welcome.configure');
  const configureInternational = t('welcome.configureInternational');
  void vscode.window
    .showInformationMessage(t('welcome.message'), configure, configureInternational)
    .then((choice) => {
      if (choice === configure) onConfigure();
      if (choice === configureInternational) onConfigureInternational();
    });
}
