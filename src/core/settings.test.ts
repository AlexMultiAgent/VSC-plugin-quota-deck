import { beforeEach, describe, expect, it } from 'vitest';
import { __reset } from '../test/__mocks__/vscode';
import { seedConfiguration } from '../test/helpers/settings';
import { CRITICAL_THRESHOLD_PERCENT } from '../presentation/quotaTone';
import { readSettings } from './settings';
import { systemTimeZone } from './time';

describe('readSettings', () => {
  beforeEach(() => __reset());

  it('returns defaults when nothing is configured', () => {
    const settings = readSettings();
    expect(settings.language).toBe('auto');
    expect(settings.refreshIntervalSeconds).toBe(30);
    expect(settings.pauseWhenUnfocused).toBe(true);
    expect(settings.statusBarMode).toBe('all');
    expect(settings.primaryProvider).toBe('minimax-cn');
    expect(settings.providerOrder).toEqual([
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
    ]);
    expect(settings.warningThresholdPercent).toBe(10);
    expect(settings.criticalThresholdPercent).toBe(3);
    expect(settings.criticalThresholdPercent).toBe(CRITICAL_THRESHOLD_PERCENT);
    expect(settings.balanceWarningAmount).toBe(10);
    expect(settings.balanceCriticalAmount).toBe(3);
    expect(settings.timeZone).toBe(systemTimeZone());
  });

  it('accepts every language bundle identifier', () => {
    for (const language of [
      'zh-CN',
      'zh-TW',
      'en-US',
      'ja-JP',
      'ko-KR',
      'es-ES',
      'fr-FR',
      'pt-BR',
      'nl-NL',
      'tr-TR',
      'az-AZ',
    ] as const) {
      seedConfiguration({ language });
      expect(readSettings().language).toBe(language);
    }
  });

  it('reads configured values', () => {
    seedConfiguration({
      refreshIntervalSeconds: 45,
      'statusBar.primaryProvider': 'minimax-global',
      'statusBar.warningThresholdPercent': 25,
      'statusBar.criticalThresholdPercent': 8,
      'statusBar.balanceWarningAmount': 8,
      'statusBar.balanceCriticalAmount': 3,
    });
    const settings = readSettings();
    expect(settings.refreshIntervalSeconds).toBe(45);
    expect(settings.primaryProvider).toBe('minimax-global');
    expect(settings.warningThresholdPercent).toBe(25);
    expect(settings.criticalThresholdPercent).toBe(8);
    expect(settings.balanceWarningAmount).toBe(8);
    expect(settings.balanceCriticalAmount).toBe(3);
  });

  it('clamps balance thresholds at zero and keeps critical at or below a non-zero warning', () => {
    seedConfiguration({
      'statusBar.balanceWarningAmount': -4,
      'statusBar.balanceCriticalAmount': 3,
    });
    expect(readSettings().balanceWarningAmount).toBe(0);
    // Switching the orange warning off must not silence the red one as well.
    expect(readSettings().balanceCriticalAmount).toBe(3);

    seedConfiguration({
      'statusBar.balanceWarningAmount': 5,
      'statusBar.balanceCriticalAmount': 9,
    });
    expect(readSettings().balanceWarningAmount).toBe(5);
    expect(readSettings().balanceCriticalAmount).toBe(5);
  });

  it('clamps the percentage critical threshold to zero and to the warning threshold', () => {
    seedConfiguration({
      'statusBar.warningThresholdPercent': 20,
      'statusBar.criticalThresholdPercent': 35,
    });
    expect(readSettings().criticalThresholdPercent).toBe(20);

    seedConfiguration({ 'statusBar.criticalThresholdPercent': -5 });
    expect(readSettings().criticalThresholdPercent).toBe(0);

    seedConfiguration({ 'statusBar.criticalThresholdPercent': 'soon' });
    expect(readSettings().criticalThresholdPercent).toBe(3);
  });

  it('lowers the critical threshold when the warning threshold is lowered below it', () => {
    seedConfiguration({
      'statusBar.warningThresholdPercent': 6,
      'statusBar.criticalThresholdPercent': 8,
    });
    expect(readSettings().warningThresholdPercent).toBe(6);
    expect(readSettings().criticalThresholdPercent).toBe(6);
  });

  it('parses numeric strings and falls back for invalid balance thresholds', () => {
    seedConfiguration({
      'statusBar.balanceWarningAmount': '6',
      'statusBar.balanceCriticalAmount': 'soon',
    });
    expect(readSettings().balanceWarningAmount).toBe(6);
    expect(readSettings().balanceCriticalAmount).toBe(3);
  });

  it('ignores the retired per-provider amount settings', () => {
    seedConfiguration({
      'statusBar.deepseekWarningAmount': 50,
      'statusBar.deepseekCriticalAmount': 40,
      'statusBar.moonshotWarningAmount': 60,
      'statusBar.moonshotCriticalAmount': 45,
    });
    expect(readSettings().balanceWarningAmount).toBe(10);
    expect(readSettings().balanceCriticalAmount).toBe(3);
  });

  it('ignores the removed legacy minutes setting', () => {
    seedConfiguration({ refreshIntervalMinutes: 15 });
    expect(readSettings().refreshIntervalSeconds).toBe(30);
  });

  it('clamps the refresh interval into 15..3600 seconds', () => {
    seedConfiguration({ refreshIntervalSeconds: 999_999 });
    expect(readSettings().refreshIntervalSeconds).toBe(3600);
    seedConfiguration({ refreshIntervalSeconds: 1 });
    expect(readSettings().refreshIntervalSeconds).toBe(15);
  });

  it('parses a numeric string interval', () => {
    seedConfiguration({ refreshIntervalSeconds: '45' });
    expect(readSettings().refreshIntervalSeconds).toBe(45);
  });

  it('falls back to the default interval when the setting is not a number', () => {
    seedConfiguration({ refreshIntervalSeconds: 'soon' });
    expect(readSettings().refreshIntervalSeconds).toBe(30);
  });

  it('falls back to the default threshold when the setting is not a number', () => {
    seedConfiguration({ 'statusBar.warningThresholdPercent': '20' });
    expect(readSettings().warningThresholdPercent).toBe(20);
  });

  it('clamps the warning threshold above the critical threshold', () => {
    seedConfiguration({ 'statusBar.warningThresholdPercent': 1 });
    expect(readSettings().warningThresholdPercent).toBe(4);
  });

  it('clamps an excessive warning threshold to 99', () => {
    seedConfiguration({ 'statusBar.warningThresholdPercent': 120 });
    expect(readSettings().warningThresholdPercent).toBe(99);
  });

  it('drops unknown ids and duplicates from the provider order', () => {
    seedConfiguration({ 'statusBar.providerOrder': ['deepseek', 'anthropic', 'deepseek', 'qwen'] });
    expect(readSettings().providerOrder).toEqual(['deepseek', 'qwen']);
  });

  it('falls back to the default order when every id is invalid', () => {
    seedConfiguration({ 'statusBar.providerOrder': ['anthropic', 'moonshot-legacy'] });
    expect(readSettings().providerOrder).toEqual([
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
    ]);
  });

  it('keeps a valid time zone', () => {
    seedConfiguration({ timeZone: 'America/New_York' });
    expect(readSettings().timeZone).toBe('America/New_York');
  });

  it('falls back to the system time zone for an unknown zone', () => {
    seedConfiguration({ timeZone: 'Not/AZone' });
    expect(readSettings().timeZone).toBe(systemTimeZone());
  });

  it('resolves auto to the system time zone', () => {
    seedConfiguration({ timeZone: 'auto' });
    expect(readSettings().timeZone).toBe(systemTimeZone());
  });

  it('falls back when enum, boolean, or time zone settings have invalid types', () => {
    seedConfiguration({
      language: 'fr-CA',
      'statusBar.mode': 'everything',
      pauseWhenUnfocused: 'false',
      timeZone: 8,
    });

    const settings = readSettings();
    expect(settings.language).toBe('auto');
    expect(settings.statusBarMode).toBe('all');
    expect(settings.pauseWhenUnfocused).toBe(true);
    expect(settings.timeZone).toBe(systemTimeZone());
  });

  it('keeps only the providers named in the order, so a removed provider is hidden', () => {
    seedConfiguration({ 'statusBar.providerOrder': ['qwen', 'deepseek'] });
    expect(readSettings().providerOrder).toEqual(['qwen', 'deepseek']);
  });
});
