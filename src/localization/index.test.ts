import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages';
import { azAz } from './az-az';
import { enUs } from './en-us';
import { esEs } from './es-es';
import { frFr } from './fr-fr';
import { jaJp } from './ja-jp';
import { koKr } from './ko-kr';
import { nlNl } from './nl-nl';
import { ptBr } from './pt-br';
import { trTr } from './tr-tr';
import { zhCn } from './zh-cn';
import { zhTw } from './zh-tw';
import { resolveLanguage, translatorFor } from './index';
import type { ResolvedLanguage } from './index';
import type { MessageBundle } from './messages';

const ALL_BUNDLES: ReadonlyArray<readonly [ResolvedLanguage, MessageBundle]> = [
  ['en-US', enUs],
  ['zh-CN', zhCn],
  ['zh-TW', zhTw],
  ['ja-JP', jaJp],
  ['ko-KR', koKr],
  ['es-ES', esEs],
  ['fr-FR', frFr],
  ['pt-BR', ptBr],
  ['nl-NL', nlNl],
  ['tr-TR', trTr],
  ['az-AZ', azAz],
];

describe('bundles', () => {
  it('covers every message key in every language', () => {
    for (const [, bundle] of ALL_BUNDLES) {
      expect(Object.keys(bundle).sort()).toEqual(Object.keys(MESSAGES).sort());
    }
  });

  it('has no empty strings', () => {
    for (const [, bundle] of ALL_BUNDLES) {
      for (const value of Object.values(bundle)) expect(value.length).toBeGreaterThan(0);
    }
  });

  it('carries the circle-arrow update glyph in every bundle', () => {
    for (const [, bundle] of ALL_BUNDLES) expect(bundle['tooltip.updated']).toBe('⟳');
  });

  it('keeps status-bar segment abbreviations untranslated', () => {
    for (const [, bundle] of ALL_BUNDLES) {
      expect(bundle['statusBar.segment.minimaxCn']).toBe('MM');
      expect(bundle['statusBar.segment.minimaxGlobal']).toBe('MG');
      expect(bundle['statusBar.segment.deepseek']).toBe('DS');
      expect(bundle['statusBar.segment.qwen']).toBe('QW');
      expect(bundle['statusBar.segment.qwenGlobal']).toBe('QC');
      expect(bundle['statusBar.segment.glm']).toBe('GLM');
      expect(bundle['statusBar.segment.glmGlobal']).toBe('Z.ai');
    }
  });

  it('keeps Traditional Chinese distinct from Simplified', () => {
    expect(zhTw['statusBar.noData']).toBe('未設定');
    expect(zhCn['statusBar.noData']).toBe('未配置');
  });

  it('translates the interface in every non-English bundle', () => {
    for (const [language, bundle] of ALL_BUNDLES) {
      if (language === 'en-US') continue;
      expect(bundle['statusBar.noData']).not.toBe(enUs['statusBar.noData']);
    }
  });
});

describe('QwenCloud strings', () => {
  it('keeps the bailian-cli commands verbatim in every bundle', () => {
    for (const [, bundle] of ALL_BUNDLES) {
      expect(bundle['error.qwenCloud.loginRequired']).toContain(
        'bl auth login --console --console-site international',
      );
      expect(bundle['onboarding.qwenCloud.setupDetail']).toContain('npm install -g bailian-cli');
      expect(bundle['onboarding.qwenCloud.setupDetail']).toContain(
        'bl auth login --console --console-site international',
      );
    }
  });
});

describe('resolveLanguage', () => {
  it('resolves a Chinese display language to zh-CN', () => {
    expect(resolveLanguage('auto', 'zh-cn')).toBe('zh-CN');
  });

  it('resolves a Chinese display language with a region to zh-CN', () => {
    expect(resolveLanguage('auto', 'zh')).toBe('zh-CN');
  });

  it('resolves a Traditional Chinese display language to zh-TW', () => {
    expect(resolveLanguage('auto', 'zh-tw')).toBe('zh-TW');
    expect(resolveLanguage('auto', 'zh-HK')).toBe('zh-TW');
    expect(resolveLanguage('auto', 'zh-Hant')).toBe('zh-TW');
  });

  it('resolves each supported display language to its bundle', () => {
    expect(resolveLanguage('auto', 'ja')).toBe('ja-JP');
    expect(resolveLanguage('auto', 'ja-JP')).toBe('ja-JP');
    expect(resolveLanguage('auto', 'ko-KR')).toBe('ko-KR');
    expect(resolveLanguage('auto', 'es')).toBe('es-ES');
    expect(resolveLanguage('auto', 'es-419')).toBe('es-ES');
    expect(resolveLanguage('auto', 'fr')).toBe('fr-FR');
    expect(resolveLanguage('auto', 'pt-BR')).toBe('pt-BR');
    expect(resolveLanguage('auto', 'pt-PT')).toBe('pt-BR');
    expect(resolveLanguage('auto', 'nl-NL')).toBe('nl-NL');
    expect(resolveLanguage('auto', 'tr-TR')).toBe('tr-TR');
    expect(resolveLanguage('auto', 'az')).toBe('az-AZ');
  });

  it('resolves an explicit language over the display language', () => {
    expect(resolveLanguage('en-US', 'zh-cn')).toBe('en-US');
    expect(resolveLanguage('zh-TW', 'en-us')).toBe('zh-TW');
    expect(resolveLanguage('zh-CN', 'zh-tw')).toBe('zh-CN');
    expect(resolveLanguage('ja-JP', 'fr')).toBe('ja-JP');
    expect(resolveLanguage('pt-BR', 'en-us')).toBe('pt-BR');
    expect(resolveLanguage('az-AZ', 'tr')).toBe('az-AZ');
  });

  it('falls back to en-US for any other display language', () => {
    expect(resolveLanguage('auto', 'de-DE')).toBe('en-US');
  });
});

describe('translatorFor', () => {
  it('returns Simplified Chinese strings for the zh-CN bundle', () => {
    const t = translatorFor('zh-CN');
    expect(t('statusBar.noData')).toBe('未配置');
  });

  it('returns Traditional Chinese strings for the zh-TW bundle', () => {
    const t = translatorFor('zh-TW');
    expect(t('statusBar.noData')).toBe('未設定');
    expect(t('dashboard.refreshNow')).toBe('⟳ 立即重新整理');
  });

  it('returns English strings for the en-US bundle', () => {
    const t = translatorFor('en-US');
    expect(t('statusBar.noData')).toBe('Not configured');
  });

  it('returns the selected bundle for every shipped language', () => {
    for (const [language, bundle] of ALL_BUNDLES) {
      const t = translatorFor(language);
      expect(t('statusBar.noData')).toBe(bundle['statusBar.noData']);
      expect(t('tooltip.updated')).toBe('⟳');
    }
  });
});
