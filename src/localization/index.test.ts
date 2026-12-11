import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages';
import { enUs } from './en-us';
import { zhCn } from './zh-cn';
import { zhTw } from './zh-tw';
import { resolveLanguage, translatorFor } from './index';

describe('bundles', () => {
  it('covers every message key in every language', () => {
    expect(Object.keys(enUs).sort()).toEqual(Object.keys(MESSAGES).sort());
    expect(Object.keys(zhCn).sort()).toEqual(Object.keys(MESSAGES).sort());
    expect(Object.keys(zhTw).sort()).toEqual(Object.keys(MESSAGES).sort());
  });

  it('has no empty strings', () => {
    for (const bundle of [enUs, zhCn, zhTw]) {
      for (const value of Object.values(bundle)) expect(value.length).toBeGreaterThan(0);
    }
  });

  it('carries the circle-arrow update glyph', () => {
    expect(zhCn['tooltip.updated']).toBe('⟳');
    expect(zhTw['tooltip.updated']).toBe('⟳');
    expect(enUs['tooltip.updated']).toBe('⟳');
  });

  it('keeps Traditional Chinese distinct from Simplified', () => {
    expect(zhTw['statusBar.noData']).toBe('未設定');
    expect(zhCn['statusBar.noData']).toBe('未配置');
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

  it('resolves an explicit language over the display language', () => {
    expect(resolveLanguage('en-US', 'zh-cn')).toBe('en-US');
    expect(resolveLanguage('zh-TW', 'en-us')).toBe('zh-TW');
    expect(resolveLanguage('zh-CN', 'zh-tw')).toBe('zh-CN');
  });

  it('falls back to en-US for any other display language', () => {
    expect(resolveLanguage('auto', 'fr')).toBe('en-US');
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
});
