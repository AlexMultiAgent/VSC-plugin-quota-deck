import { beforeEach, describe, expect, it } from 'vitest';
import { __reset, state } from '../test/__mocks__/vscode';
import { translatorFor } from '../localization';
import {
  QWEN_CLOUD_INSTALL_COMMAND,
  QWEN_CLOUD_LOGIN_COMMAND,
  qwenCloudSetupCommands,
  showQwenCloudSetup,
} from './qwenCloudSetup';

const t = translatorFor('en-US');

describe('qwenCloudSetupCommands', () => {
  it('lists the install and international login commands one per line', () => {
    expect(QWEN_CLOUD_INSTALL_COMMAND).toBe('npm install -g bailian-cli');
    expect(QWEN_CLOUD_LOGIN_COMMAND).toBe(
      'bl auth login --console --console-site international',
    );
    expect(qwenCloudSetupCommands()).toBe(
      `${QWEN_CLOUD_INSTALL_COMMAND}\n${QWEN_CLOUD_LOGIN_COMMAND}`,
    );
  });

  it('names both commands in the setup detail', () => {
    const detail = t('onboarding.qwenCloud.setupDetail');
    expect(detail).toContain(QWEN_CLOUD_INSTALL_COMMAND);
    expect(detail).toContain(QWEN_CLOUD_LOGIN_COMMAND);
  });
});

describe('showQwenCloudSetup', () => {
  beforeEach(() => __reset());

  it('opens a modal explainer with a copy button and copies both commands', async () => {
    const copy = t('onboarding.qwenCloud.copyCommands');
    state.informationMessageResults.push(copy);

    await showQwenCloudSetup(t);

    expect(state.output).toContain(`info:${t('onboarding.qwenCloud.setupTitle')}`);
    const offered = state.informationMessageOffered[0] as unknown[];
    expect(offered).toContain(copy);
    expect(offered[0]).toEqual({
      modal: true,
      detail: t('onboarding.qwenCloud.setupDetail'),
    });
    expect(state.clipboard).toEqual([qwenCloudSetupCommands()]);
    expect(state.output).toContain(`info:${t('onboarding.qwenCloud.copied')}`);
  });

  it('writes nothing when the dialog is dismissed', async () => {
    state.informationMessageResults.push(undefined);
    await showQwenCloudSetup(t);
    expect(state.clipboard).toEqual([]);
    expect(state.output).not.toContain(`info:${t('onboarding.qwenCloud.copied')}`);
  });

  it('writes nothing when the dialog closes with no selection', async () => {
    await showQwenCloudSetup(t);
    expect(state.clipboard).toEqual([]);
    expect(state.output).not.toContain(`info:${t('onboarding.qwenCloud.copied')}`);
  });
});
