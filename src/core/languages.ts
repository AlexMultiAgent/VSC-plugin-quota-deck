/**
 * The language bundles the extension ships and the values the
 * `quotaDeck.language` setting stores. The list is the single source shared by
 * the setting validation, the runtime resolver, the dashboard protocol and the
 * MCP package, so a new bundle cannot be accepted in one place and rejected in
 * another.
 */
export const RESOLVED_LANGUAGES = [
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
] as const;

export type ResolvedLanguage = (typeof RESOLVED_LANGUAGES)[number];

/** `auto` follows the VS Code display language; every other value is a bundle. */
export const LANGUAGE_PREFERENCES = ['auto', ...RESOLVED_LANGUAGES] as const;

export type Language = (typeof LANGUAGE_PREFERENCES)[number];
