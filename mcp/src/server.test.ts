import { describe, expect, it } from 'vitest';
import { TOOL_INPUT_SCHEMA } from './server';

describe('the get_quota input schema', () => {
  it('accepts Traditional Chinese', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-TW').success).toBe(true);
  });

  it('rejects a locale that names no bundle', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-HK').success).toBe(false);
  });

  it('tells the client that the value is a bundle identifier', () => {
    const description = String(TOOL_INPUT_SCHEMA.language.description);

    expect(description).toContain('bundle');
    expect(description).toContain('zh-HK');
  });
});
