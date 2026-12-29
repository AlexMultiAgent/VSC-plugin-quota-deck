import type { CredentialKind, ProviderId, SecretReader } from '../../src/core/types';
import { CREDENTIAL_ENV } from '../../src/providers/endpoints';

/**
 * The MCP server reads credentials from the environment only. It never touches
 * VS Code Secret Storage and never logs a value it reads.
 */
const ENV_KEYS: Record<ProviderId, Partial<Record<CredentialKind, string>>> = {
  'minimax-cn': { 'token-plan-key': CREDENTIAL_ENV['minimax-cn'].tokenPlanEnv },
  'minimax-global': { 'token-plan-key': CREDENTIAL_ENV['minimax-global'].tokenPlanEnv },
  deepseek: { 'api-key': CREDENTIAL_ENV.deepseek.apiKeyEnv },
  qwen: { 'management-token': CREDENTIAL_ENV.qwen.managementTokenEnv },
  'qwen-global': {},
  glm: { 'api-key': CREDENTIAL_ENV.glm.apiKeyEnv },
  'glm-global': { 'api-key': CREDENTIAL_ENV['glm-global'].apiKeyEnv },
  kimi: { 'api-key': CREDENTIAL_ENV.kimi.apiKeyEnv },
  'kimi-global': { 'api-key': CREDENTIAL_ENV['kimi-global'].apiKeyEnv },
  moonshot: { 'api-key': CREDENTIAL_ENV.moonshot.apiKeyEnv },
  'moonshot-global': { 'api-key': CREDENTIAL_ENV['moonshot-global'].apiKeyEnv },
};

/** The environment variables that can configure a provider, for messages. */
export function credentialEnvNames(providerId: ProviderId): string[] {
  return Object.values(ENV_KEYS[providerId]).filter(
    (name): name is string => typeof name === 'string',
  );
}

/**
 * Every environment variable the server reads, in one list.
 *
 * The CLI's help text and the tool's description both name these variables,
 * and a hand-written copy of the list in either place goes stale the moment a
 * provider is added — the CLI help kept listing four providers long after the
 * tool description knew about the fifth. Both read this instead.
 */
export function allCredentialEnvNames(): string[] {
  return Object.values(ENV_KEYS).flatMap((entry) =>
    Object.values(entry).filter((name): name is string => typeof name === 'string'),
  );
}

export function envSecretReader(env: NodeJS.ProcessEnv = process.env): SecretReader {
  return {
    async read(providerId: ProviderId, credential: CredentialKind): Promise<string | undefined> {
      const name = ENV_KEYS[providerId][credential];
      if (name === undefined) return undefined;
      const value = env[name];
      if (value === undefined) return undefined;
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    },
  };
}
