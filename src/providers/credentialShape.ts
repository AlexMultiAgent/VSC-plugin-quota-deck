import type { MessageKey } from '../localization/messages';

/**
 * The credential shapes the providers issue.
 *
 * A key pasted into the wrong provider's prompt is the one configuration
 * mistake the extension cannot recover from on its own: the credential is
 * stored, the provider answers a rejection, and every surface then reports an
 * authentication failure for a provider the user never configured — while the
 * provider the key actually belongs to stays invisible, because it has no
 * credential of its own.
 *
 * The patterns below come from the verified contracts in `docs/contracts/` and
 * from the upstream `MiniMax-AI/cli`, so a value that matches one of them can
 * be refused at the input box and named in the failure message.
 *
 * A value nobody recognises is never refused — only a positive match for
 * another provider's documented shape is. A MiniMax key is `sk-cp-…`
 * (Token Plan) or `sk-api-…` (pay-as-you-go), a Qianwen Token Plan key is
 * `sk-sp-…`, and a DeepSeek API key is `sk-` followed by 32 hex characters.
 */

export type CredentialVendor = 'minimax' | 'deepseek' | 'qwen' | 'glm' | 'kimi' | 'moonshot';

const CREDENTIAL_SHAPES: readonly {
  readonly vendor: CredentialVendor;
  readonly pattern: RegExp;
}[] = [
  { vendor: 'minimax', pattern: /^sk-(?:cp|api)-/i },
  { vendor: 'qwen', pattern: /^sk-sp-/i },
  { vendor: 'deepseek', pattern: /^sk-[0-9a-f]{32}$/i },
  { vendor: 'glm', pattern: /^[0-9a-f]{32}\.[A-Za-z0-9]{16,}$/i },
  { vendor: 'kimi', pattern: /^sk-kimi-/i },
  { vendor: 'moonshot', pattern: /^sk-ms-/i },
];

/** What the credential prompt says when the pasted key belongs to another provider. */
export const FOREIGN_CREDENTIAL_PROMPT: Record<CredentialVendor, MessageKey> = {
  minimax: 'credentials.foreignKey.minimax',
  deepseek: 'credentials.foreignKey.deepseek',
  qwen: 'credentials.foreignKey.qwen',
  glm: 'credentials.foreignKey.glm',
  kimi: 'credentials.foreignKey.kimi',
  moonshot: 'credentials.foreignKey.moonshot',
};

/** What a provider reports when the stored credential belongs to another provider. */
export const FOREIGN_CREDENTIAL_ERROR: Record<CredentialVendor, MessageKey> = {
  minimax: 'error.foreignKey.minimax',
  deepseek: 'error.foreignKey.deepseek',
  qwen: 'error.foreignKey.qwen',
  glm: 'error.foreignKey.glm',
  kimi: 'error.foreignKey.kimi',
  moonshot: 'error.foreignKey.moonshot',
};

/**
 * The provider whose credential shape a value matches, or undefined when the
 * value matches none of them.
 */
export function credentialVendor(value: string): CredentialVendor | undefined {
  const trimmed = value.trim();
  for (const shape of CREDENTIAL_SHAPES) {
    if (shape.pattern.test(trimmed)) return shape.vendor;
  }
  return undefined;
}

/**
 * The provider a value belongs to when that provider is not the expected one.
 * Undefined means the value is either the expected provider's own credential
 * or a shape nobody recognises — neither is worth refusing.
 */
export function foreignCredentialVendor(
  value: string,
  expected: CredentialVendor,
): CredentialVendor | undefined {
  const vendor = credentialVendor(value);
  if (vendor === undefined || vendor === expected) return undefined;
  return vendor;
}
