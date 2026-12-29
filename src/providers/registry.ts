import type { HttpClient } from '../core/http';
import type { QuotaProvider } from '../core/types';
import { DeepSeekProvider } from './deepseek/provider';
import { GlmProvider } from './glm/provider';
import { KimiProvider } from './kimi/provider';
import { MiniMaxProvider } from './minimax/provider';
import { MoonshotProvider } from './moonshot/provider';
import { QwenProvider } from './qwen/provider';
import { QwenCloudProvider } from './qwen/globalProvider';
import { BailianCli } from './qwen/blcli';
import { ORIGINS } from './endpoints';

export const MINIMAX_CN_ORIGIN = ORIGINS['minimax-cn'];
export const MINIMAX_GLOBAL_ORIGIN = ORIGINS['minimax-global'];
export const QWEN_AUTH_ORIGIN = ORIGINS['qwen-auth'];
export const QWEN_CLI_ORIGIN = ORIGINS['qwen-cli'];
export const QWEN_DATA_ORIGIN = ORIGINS['qwen-data'];

export interface BuildProvidersOptions {
  /** Overrides the Bailian CLI adapter; tests and the MCP may inject a stub. */
  readonly qwenCloudCli?: BailianCli;
}

export function buildProviders(http: HttpClient, options: BuildProvidersOptions = {}): QuotaProvider[] {
  return [
    new MiniMaxProvider('minimax-cn', MINIMAX_CN_ORIGIN, http),
    new MiniMaxProvider('minimax-global', MINIMAX_GLOBAL_ORIGIN, http),
    new DeepSeekProvider(http),
    new QwenProvider(
      {
        cli: QWEN_CLI_ORIGIN,
        data: QWEN_DATA_ORIGIN,
      },
      http,
    ),
    new QwenCloudProvider(options.qwenCloudCli ?? new BailianCli()),
    new GlmProvider('glm', ORIGINS['glm'], http),
    new GlmProvider('glm-global', ORIGINS['glm-global'], http),
    new KimiProvider('kimi', ORIGINS['kimi'], http),
    new KimiProvider('kimi-global', ORIGINS['kimi-global'], http),
    new MoonshotProvider('moonshot', ORIGINS['moonshot'], http),
    new MoonshotProvider('moonshot-global', ORIGINS['moonshot-global'], http),
  ];
}
