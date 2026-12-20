import * as vscode from 'vscode';
import type { Translator } from '../localization';

export const QWEN_CLOUD_INSTALL_COMMAND = 'npm install -g bailian-cli';
export const QWEN_CLOUD_LOGIN_COMMAND =
  'bl auth login --console --console-site international';

/** The two terminal commands a QwenCloud user needs, one per line. */
export function qwenCloudSetupCommands(): string {
  return `${QWEN_CLOUD_INSTALL_COMMAND}\n${QWEN_CLOUD_LOGIN_COMMAND}`;
}

/**
 * Explains that QwenCloud quota comes from the locally installed Bailian CLI,
 * with a button that copies the install and login commands. The extension
 * never handles the CLI's login itself.
 */
export async function showQwenCloudSetup(t: Translator): Promise<void> {
  const copy = t('onboarding.qwenCloud.copyCommands');
  const picked = await vscode.window.showInformationMessage(
    t('onboarding.qwenCloud.setupTitle'),
    { modal: true, detail: t('onboarding.qwenCloud.setupDetail') },
    copy,
  );
  if (picked !== copy) return;
  await vscode.env.clipboard.writeText(qwenCloudSetupCommands());
  void vscode.window.showInformationMessage(t('onboarding.qwenCloud.copied'));
}
