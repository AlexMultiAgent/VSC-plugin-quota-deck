import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { RANGE_IDS, type RangeId } from '../../src/core/time';
import { PROVIDER_IDS, type ProviderId } from '../../src/core/types';
import { collectQuota, renderMarkdown, type CollectQuotaOptions } from './quota';
import { allCredentialEnvNames } from './credentials';
import { languageSchema } from './languages';

declare const __QUOTA_DECK_MCP_VERSION__: string;

export const SERVER_NAME = 'quota-deck-mcp';
export const SERVER_VERSION = __QUOTA_DECK_MCP_VERSION__;

/**
 * The extension release this bundle was built from. The MCP package keeps its
 * own version line, but it bundles the extension's provider and core sources,
 * so the two are not interchangeable and this records which one it matches.
 */
declare const __QUOTA_DECK_EXTENSION_VERSION__: string;

export const EXTENSION_VERSION = __QUOTA_DECK_EXTENSION_VERSION__;

/**
 * The tool's input schema, exported so the accepted values can be tested
 * against the schema the tool is actually registered with.
 */
export const TOOL_INPUT_SCHEMA = {
  provider: z
    .enum(PROVIDER_IDS)
    .optional()
    .describe('Limit the report to one provider.'),
  range: z
    .enum(RANGE_IDS)
    .optional()
    .describe('MiniMax usage range; defaults to last7.'),
  language: languageSchema
    .optional()
    .describe(
      'Report label language; defaults to en-US. A bundle identifier, not a locale: ' +
        'zh-HK, zh-MO and zh-Hant are not accepted.',
    ),
};

export function createServer(): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    'get_quota',
    {
      title: 'Get AI quota, balance and reset windows',
      description:
        'Read MiniMax CN/Global, DeepSeek, Qwen/QwenCloud, GLM (BigModel / Z.ai), Kimi Coding ' +
        'Plan and Moonshot account balances, quota windows and reset times. Credentials are read ' +
        `from the server environment (${allCredentialEnvNames().join(', ')}); ` +
        'this tool never accepts or returns secrets. A provider without a configured ' +
        'credential is reported as not-configured instead of a zero value.',
      inputSchema: TOOL_INPUT_SCHEMA,
    },
    async ({ provider, range, language }) => {
      const options: CollectQuotaOptions = {
        ...(provider !== undefined ? { provider: provider as ProviderId } : {}),
        ...(range !== undefined ? { range: range as RangeId } : {}),
        ...(language !== undefined ? { language } : {}),
      };
      const report = await collectQuota(options);
      return {
        content: [
          { type: 'text' as const, text: renderMarkdown(report) },
          { type: 'text' as const, text: JSON.stringify(report, null, 2) },
        ],
      };
    },
  );

  return server;
}
