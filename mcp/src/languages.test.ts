import { describe, expect, it } from 'vitest';
import { LANGUAGES, languageSchema, parseLanguage, unknownLanguageMessage } from './languages';

describe('the MCP language list', () => {
  it('accepts exactly the three bundles the extension ships', () => {
    expect([...LANGUAGES]).toEqual(['en-US', 'zh-CN', 'zh-TW']);
  });

  it('parses a supported language', () => {
    expect(parseLanguage('zh-TW')).toBe('zh-TW');
    expect(parseLanguage('zh-CN')).toBe('zh-CN');
    expect(parseLanguage('en-US')).toBe('en-US');
  });

  it('rejects a locale that names no bundle', () => {
    expect(parseLanguage('zh-HK')).toBeUndefined();
    expect(parseLanguage('zh-Hant')).toBeUndefined();
    expect(parseLanguage('zh')).toBeUndefined();
    expect(parseLanguage('de-DE')).toBeUndefined();
  });

  it('accepts zh-TW in the tool schema and rejects zh-HK', () => {
    expect(languageSchema.safeParse('zh-TW').success).toBe(true);
    expect(languageSchema.safeParse('zh-HK').success).toBe(false);
  });

  it('names the accepted values when a language is unknown', () => {
    const message = unknownLanguageMessage('zh-HK');
    expect(message).toContain('zh-HK');
    expect(message).toContain('en-US');
    expect(message).toContain('zh-CN');
    expect(message).toContain('zh-TW');
  });
});
