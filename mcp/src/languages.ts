import { z } from 'zod';
import { RESOLVED_LANGUAGES } from '../../src/core/languages';

/**
 * The bundles the extension ships, imported from the extension's single list so
 * the MCP schema and the setting enum cannot drift apart. The input names a
 * bundle, not a locale: there is one Traditional Chinese bundle (`zh-TW`), and
 * the other Traditional regions VS Code reports resolve to it.
 */
export const LANGUAGES = RESOLVED_LANGUAGES;

export type McpLanguage = (typeof LANGUAGES)[number];

export const languageSchema = z.enum(LANGUAGES);

export function parseLanguage(value: string): McpLanguage | undefined {
  const parsed = languageSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function unknownLanguageMessage(value: string): string {
  return `Unknown language: ${value}. Accepted values: ${LANGUAGES.join(', ')}.`;
}
