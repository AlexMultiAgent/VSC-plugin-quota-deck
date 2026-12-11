import { z } from 'zod';

/**
 * The bundles the extension ships. The MCP input names a bundle, not a
 * locale: there is one Traditional Chinese bundle (`zh-TW`), and the other
 * Traditional regions VS Code reports resolve to it.
 */
export const LANGUAGES = ['en-US', 'zh-CN', 'zh-TW'] as const;

export type McpLanguage = (typeof LANGUAGES)[number];

export const languageSchema = z.enum(LANGUAGES);

export function parseLanguage(value: string): McpLanguage | undefined {
  return (LANGUAGES as readonly string[]).includes(value) ? (value as McpLanguage) : undefined;
}

export function unknownLanguageMessage(value: string): string {
  return `Unknown language: ${value}. Accepted values: ${LANGUAGES.join(', ')}.`;
}
