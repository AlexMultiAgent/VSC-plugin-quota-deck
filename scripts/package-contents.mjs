const FORBIDDEN = [
  /^src\//,
  /^mcp\//,
  /^docs\//,
  /^scripts\//,
  /^\.github\//,
  /^\.claude\//,
  /^\.vscode\//,
  /^\.vscode-test\//,
  /^\.remember\//,
  /^\.superpowers\//,
  /^\.playwright-cli\//,
  /^\.gitignore$/,
  /^CLAUDE(?:\.local)?\.md$/,
  /^(?:CONTRIBUTING|CODE_OF_CONDUCT|SECURITY|SUPPORT)\.md$/,
  /(^|\/)node_modules\//,
  /(^|\/)\.vitest-cache\//,
  /(^|\/)\.vite\//,
  // `tmp/` is where scratch artifacts live, and `tmp-*` / `tmp.*` are the
  // same kind of directory under another name. Matching only `tmp-`/`tmp.`
  // once let the whole `tmp/` scratch tree into the VSIX.
  /^tmp(?:[-./]|$)/,
  /^vitest\.tmp/,
  /\.map$/,
  /\.ts$/,
  /\.vsix$/,
  /^out\//,
  /^output\//,
  /^coverage\//,
  /^\.bestpractices\.json$/,
  /^\.oxlintrc\.json$/,
  /^(?:esbuild\.mjs|tsconfig\.json|vitest\.config\.ts|package-lock\.json)$/,
];

export function forbiddenPackageEntry(entry) {
  return FORBIDDEN.some((pattern) => pattern.test(entry));
}

export function activityIconFailure(entries) {
  return entries.includes('media/activity-bar.svg')
    ? undefined
    : 'media/activity-bar.svg is not shipped';
}
