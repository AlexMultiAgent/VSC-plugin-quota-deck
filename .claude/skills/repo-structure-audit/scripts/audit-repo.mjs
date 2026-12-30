#!/usr/bin/env node
// Repository structure audit — read-only.
// Usage: node audit-repo.mjs [repo-root] [--fail]
// Prints findings and exits 0. With --fail, exits 1 when any WARN is reported.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const failOnFindings = args.includes('--fail');
const rootArg = args.find((arg) => !arg.startsWith('--'));
const root = resolve(rootArg ?? process.cwd());

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage', 'out', '.vscode-test']);
const ARTIFACT_FILE = /\.(vsix|tgz|tar\.gz|zip|log|bak|orig)$/i;
const SCRATCH_DIR = /^tmp(?:[-.]|$)/;
const DATED_FILE = /^\d{4}-\d{2}-\d{2}/;
const ARCHIVE_DIR_NAMES = new Set(['plan', 'plans', 'archive', 'archives', 'historical']);
const AGENT_DOC_LIMIT = 800; // lines
const HUGE_MD_LIMIT = 1000; // lines

const findings = [];
function add(level, check, message, path) {
  findings.push({ level, check, message, path });
}

function shouldSkipDir(name) {
  return SKIP_DIRS.has(name) || name.startsWith('.') || SCRATCH_DIR.test(name);
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!shouldSkipDir(entry.name)) walk(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function isGitIgnored(relPath) {
  try {
    execFileSync('git', ['-C', root, 'check-ignore', '-q', relPath], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function linesOf(file) {
  return readFileSync(file, 'utf8').split(/\r?\n/).length;
}

function rel(file) {
  return relative(root, file).split('\\').join('/');
}

// --- 1. Root build artifacts and scratch directories -----------------------
for (const entry of readdirSync(root, { withFileTypes: true })) {
  const relPath = entry.name;
  if (entry.isFile() && ARTIFACT_FILE.test(entry.name)) {
    add('WARN', 'root-artifacts', `build artifact at repo root: ${relPath} (move to a git-ignored scratch dir or delete)`, relPath);
  }
  if (entry.isDirectory() && SCRATCH_DIR.test(entry.name)) {
    if (isGitIgnored(relPath)) {
      add('INFO', 'scratch-dir', `scratch directory at repo root (git-ignored): ${relPath}/`, relPath);
    } else {
      add('WARN', 'scratch-dir', `scratch directory at repo root is not git-ignored: ${relPath}/`, relPath);
    }
  }
}

// --- 1b. VS Code extension packaging exclusions (.vscodeignore) -------------
// In an extension repo a tool/scratch directory at the top level ships in the
// VSIX unless .vscodeignore excludes it, and the packer's forbidden-path list
// must agree. Flag any well-known developer directory that is neither.
const DEV_DIRS = ['.claude', '.superpowers', '.playwright-cli', '.remember', '.vscode-test', 'tmp'];
const vscodeignorePath = join(root, '.vscodeignore');
if (existsSync(vscodeignorePath)) {
  const ignoreLines = readFileSync(vscodeignorePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
  const isIgnoredByList = (dirName) =>
    ignoreLines.some((line) => {
      const trimmed = line.replace(/\/\*\*$/, '').replace(/\/$/, '');
      if (trimmed === dirName || trimmed === `${dirName}/**` || trimmed === `${dirName}/`) return true;
      return trimmed.startsWith(`${dirName}/`);
    });
  for (const dirName of DEV_DIRS) {
    const full = join(root, dirName);
    if (!existsSync(full) || !statSync(full).isDirectory()) continue;
    if (/^tmp(?:[-.]|$)/.test(dirName) && ignoreLines.some((line) => /^tmp(?:\[[^\]]+\]|[-.''])/.test(line) || line === 'tmp/**')) {
      continue;
    }
    if (!isIgnoredByList(dirName)) {
      add('WARN', 'packaging-exclusion', `${dirName}/ exists but .vscodeignore does not exclude it; it would ship in the VSIX (also add it to the packer's forbidden-path list)`, dirName);
    }
  }
}

// --- 2. docs/ index --------------------------------------------------------
const docsDir = join(root, 'docs');
if (existsSync(docsDir)) {
  const docsFiles = walk(docsDir);
  const docsMarkdown = docsFiles.filter((file) => file.toLowerCase().endsWith('.md'));
  const hasIndex = ['README.md', 'index.md'].some((name) => existsSync(join(docsDir, name)));
  const nonIndex = docsMarkdown.filter((file) => dirname(file) !== docsDir);
  if (!hasIndex && nonIndex.length >= 2) {
    add('WARN', 'docs-index', `docs/ has ${nonIndex.length} markdown files but no docs/README.md index`, 'docs/');
  }
}

// --- 3. Oversized agent instruction docs -----------------------------------
for (const name of ['CLAUDE.md', 'AGENTS.md']) {
  const file = join(root, name);
  if (!existsSync(file)) continue;
  const lines = linesOf(file);
  if (lines > AGENT_DOC_LIMIT) {
    add('WARN', 'agent-doc-size', `${name} is ${lines} lines (> ${AGENT_DOC_LIMIT}); move long detail to docs/ and link`, name);
  }
}

// --- 4. Archive directories (plans / archive / historical) -----------------
const allFiles = walk(root);
const archiveDirs = new Set();
if (existsSync(docsDir)) {
  const stack = [docsDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || shouldSkipDir(entry.name)) continue;
      const full = join(dir, entry.name);
      if (ARCHIVE_DIR_NAMES.has(entry.name.toLowerCase())) {
        const md = walk(full).filter((file) => file.toLowerCase().endsWith('.md'));
        if (md.some((file) => basename(file).toLowerCase() !== 'readme.md')) {
          archiveDirs.add(full);
          if (!existsSync(join(full, 'README.md'))) {
            add('WARN', 'archive-note', `archive directory has no README.md stating it is historical: ${rel(full)}/`, rel(full));
          }
        }
      }
      stack.push(full);
    }
  }
}
for (const name of ['plans', 'plan', 'archive']) {
  const full = join(docsDir, name);
  if (existsSync(full) && statSync(full).isDirectory()) archiveDirs.add(full);
}

// --- 5. Broken relative links in markdown ----------------------------------
const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
const REF_DEF_RE = /^\s*\[[^\]]+\]:\s*(\S+)/;
const SCHEME_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

const markdownFiles = allFiles.filter((file) => {
  if (!file.toLowerCase().endsWith('.md')) return false;
  if (DATED_FILE.test(basename(file))) return false;
  for (const archiveDir of archiveDirs) {
    if (file.startsWith(archiveDir + '\\') || file.startsWith(archiveDir + '/')) return false;
  }
  return true;
});

for (const file of markdownFiles) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  let inFence = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const stripped = line.replace(/`[^`]*`/g, '');
    const targets = [];
    for (const match of stripped.matchAll(LINK_RE)) targets.push(match[1]);
    const ref = stripped.match(REF_DEF_RE);
    if (ref) targets.push(ref[1]);
    for (const raw of targets) {
      if (!raw || raw.startsWith('#') || SCHEME_RE.test(raw)) continue;
      if (raw.includes('<') || raw.includes('>')) continue;
      const pathPart = raw.split('#')[0].split('?')[0];
      if (!pathPart) continue;
      let decoded = pathPart;
      try {
        decoded = decodeURIComponent(pathPart);
      } catch {
        // keep raw
      }
      const target = resolve(dirname(file), decoded);
      if (!existsSync(target)) {
        add('WARN', 'broken-link', `broken relative link "${raw}" in ${rel(file)}:${i + 1}`, rel(file));
      }
    }
  }
}

// --- 6. Very large markdown files ------------------------------------------
for (const file of markdownFiles) {
  if (basename(file).toLowerCase() === 'changelog.md') continue;
  const lines = linesOf(file);
  if (lines > HUGE_MD_LIMIT) {
    add('INFO', 'large-markdown', `${rel(file)} is ${lines} lines (> ${HUGE_MD_LIMIT}); consider splitting`, rel(file));
  }
}

// --- Report ----------------------------------------------------------------
const warns = findings.filter((finding) => finding.level === 'WARN');
const infos = findings.filter((finding) => finding.level === 'INFO');

console.log(`Documentation structure audit — ${root}`);
if (findings.length === 0) {
  console.log('No findings.');
} else {
  for (const finding of findings) {
    const location = finding.path ? ` (${finding.path})` : '';
    console.log(`  ${finding.level.padEnd(4)} [${finding.check}] ${finding.message}${location}`);
  }
}
console.log(`Summary: ${warns.length} warning(s), ${infos.length} info.`);

if (failOnFindings && warns.length > 0) process.exit(1);
