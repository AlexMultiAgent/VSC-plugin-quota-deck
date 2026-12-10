import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// The build injects the extension version it was built from; the tests need
// the same value so a module that reads it behaves the same under both.
const extensionVersion = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).version as string;

export default defineConfig({
  define: {
    __QUOTA_DECK_EXTENSION_VERSION__: JSON.stringify(extensionVersion),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
  },
});
