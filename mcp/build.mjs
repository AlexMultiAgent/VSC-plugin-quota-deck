import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const readVersion = (relative) =>
  JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8')).version;

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'dist/index.js',
  banner: { js: '#!/usr/bin/env node' },
  // The SDK and zod stay normal dependencies; only the shared QuotaDeck
  // provider/core sources are bundled into the executable.
  packages: 'external',
  sourcemap: true,
  logLevel: 'info',
  define: {
    // The MCP package has its own version line, but it bundles the
    // extension's provider and core sources, so it records which extension
    // release it was built from.
    __QUOTA_DECK_EXTENSION_VERSION__: JSON.stringify(readVersion('../package.json')),
    // The MCP package's own version, so the server reports the version that
    // was actually published instead of a hand-maintained literal.
    __QUOTA_DECK_MCP_VERSION__: JSON.stringify(readVersion('./package.json')),
  },
});
