import { describe, expect, it } from 'vitest';
import { TOOL_INPUT_SCHEMA } from './server';

describe('the get_quota input schema', () => {
  it('accepts Traditional Chinese', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-TW').success).toBe(true);
  });

  it('rejects a locale that names no bundle', () => {
    expect(TOOL_INPUT_SCHEMA.language.safeParse('zh-HK').success).toBe(false);
  });
});
