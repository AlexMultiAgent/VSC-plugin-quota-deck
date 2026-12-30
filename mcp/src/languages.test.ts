import { describe, expect, it } from 'vitest';
import type { ResolvedLanguage } from '../../src/localization';
import { LANGUAGES, languageSchema, parseLanguage, unknownLanguageMessage } from './languages';
import type { McpLanguage } from './languages';

/**
 * The MCP's list and the extension's bundles must stay the same union. Both
 * sides now read the extension's single list, and this compile-time check keeps
 * it that way.
 */
type SameUnion<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
  ? true
  : false;

const theSameUnionAsTheExtension: SameUnion<McpLanguage, ResolvedLanguage> = true;

describe('the MCP language list', () => {
  it('matches the extension language union', () => {
    expect(theSameUnionAsTheExtension).toBe(true);
  });

  it('accepts exactly the eleven bundles the extension ships', () => {
    expect([...LANGUAGES]).toEqual([
      'en-US',
      'zh-CN',
      'zh-TW',
      'ja-JP',
      'ko-KR',
      'es-ES',
      'fr-FR',
      'pt-BR',
      'nl-NL',
      'tr-TR',
      'az-AZ',
    ]);
  });

  it('parses a supported language', () => {
    expect(parseLanguage('zh-TW')).toBe('zh-TW');
    expect(parseLanguage('zh-CN')).toBe('zh-CN');
    expect(parseLanguage('en-US')).toBe('en-US');
    expect(parseLanguage('ja-JP')).toBe('ja-JP');
    expect(parseLanguage('ko-KR')).toBe('ko-KR');
    expect(parseLanguage('es-ES')).toBe('es-ES');
    expect(parseLanguage('fr-FR')).toBe('fr-FR');
    expect(parseLanguage('pt-BR')).toBe('pt-BR');
    expect(parseLanguage('nl-NL')).toBe('nl-NL');
    expect(parseLanguage('tr-TR')).toBe('tr-TR');
    expect(parseLanguage('az-AZ')).toBe('az-AZ');
  });

  it('rejects a locale that names no bundle', () => {
    expect(parseLanguage('zh-HK')).toBeUndefined();
    expect(parseLanguage('zh-Hant')).toBeUndefined();
    expect(parseLanguage('zh')).toBeUndefined();
    expect(parseLanguage('de-DE')).toBeUndefined();
    expect(parseLanguage('pt-PT')).toBeUndefined();
  });

  it('accepts zh-TW in the tool schema and rejects zh-HK', () => {
    expect(languageSchema.safeParse('zh-TW').success).toBe(true);
    expect(languageSchema.safeParse('zh-HK').success).toBe(false);
    expect(languageSchema.safeParse('az-AZ').success).toBe(true);
  });

  it('names the accepted values when a language is unknown', () => {
    const message = unknownLanguageMessage('zh-HK');
    expect(message).toContain('zh-HK');
    expect(message).toContain('en-US');
    expect(message).toContain('zh-CN');
    expect(message).toContain('zh-TW');
    expect(message).toContain('ja-JP');
    expect(message).toContain('az-AZ');
  });
});
