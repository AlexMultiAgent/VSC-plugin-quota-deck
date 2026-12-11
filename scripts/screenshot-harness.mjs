/**
 * The mock workbench the screenshots are taken in.
 *
 * The extension's own output — the hover card, the dashboard, the Activity Bar
 * tree, the status bar items — is produced by the real rendering code and
 * dropped into these pages as-is. What lives here is only the *frame*: the
 * VS Code chrome around it, which no screenshot pipeline can take for real
 * without launching the editor.
 */

/** VS Code's dark theme colours, as the workbench publishes them. */
export const THEME_VARIABLES = `
:root {
  --vscode-editor-background: #1f1f1f;
  --vscode-editor-foreground: #cccccc;
  --vscode-foreground: #cccccc;
  --vscode-descriptionForeground: #9d9d9d;
  --vscode-panel-border: #252526;
  --vscode-widget-border: #454545;
  --vscode-editorWidget-background: #252526;
  --vscode-editorHover-background: #202020;
  --vscode-editorHover-border: #454545;
  --vscode-charts-green: #89d185;
  --vscode-charts-orange: #d18616;
  --vscode-charts-red: #f14c4c;
  --vscode-errorForeground: #f14c4c;
  --vscode-button-background: #0e639c;
  --vscode-button-foreground: #ffffff;
  --vscode-button-hoverBackground: #1177bb;
  --vscode-focusBorder: #007fd4;
  --vscode-list-activeSelectionBackground: #04395e;
  --vscode-list-activeSelectionForeground: #ffffff;
  --vscode-testing-iconPassed: #73c991;
  --vscode-sideBar-background: #252526;
  --vscode-sideBar-border: #2b2b2b;
  --vscode-activityBar-background: #181818;
  --vscode-activityBar-foreground: #d7d7d7;
  --vscode-activityBar-inactiveForeground: #868686;
  --vscode-activityBar-border: #2b2b2b;
  --vscode-titleBar-activeBackground: #323233;
  --vscode-titleBar-activeForeground: #cccccc;
  --vscode-tab-activeBackground: #1f1f1f;
  --vscode-tab-inactiveBackground: #2d2d2d;
  --vscode-tab-activeForeground: #ffffff;
  --vscode-tab-border: #252526;
  --vscode-editorGroupHeader-tabsBackground: #252526;
  --vscode-statusBar-background: #181818;
  --vscode-statusBar-foreground: #cccccc;
  --vscode-statusBarItem-remoteBackground: #007acc;
  --vscode-badge-background: #4d4d4d;
}
`;

const ICON_STYLE =
  'width="1em" height="1em" viewBox="0 0 16 16" fill="none" ' +
  'style="vertical-align:-0.15em;flex:none"';

/**
 * The codicons the extension's status bar and hover card ask for with
 * `$(name)`. VS Code rewrites those into glyphs before painting, so the mock
 * has to do the same or the text would show a literal `$(clock)`.
 */
const CODICONS = {
  clock:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3">` +
    '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.3V8l2.6 1.6" stroke-linecap="round"/></svg>',
  check:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
    '<path d="M3.2 8.4 6.3 11.5 12.8 5"/></svg>',
  warning:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">` +
    '<path d="M8 2.2 14.8 13.6H1.2z"/><path d="M8 6.4v3" stroke-linecap="round"/>' +
    '<circle cx="8" cy="11.4" r="0.75" fill="currentColor" stroke="none"/></svg>',
  error:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linecap="round">` +
    '<circle cx="8" cy="8" r="6.2"/><path d="M5.9 5.9 10.1 10.1M10.1 5.9 5.9 10.1"/></svg>',
  'circle-slash':
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linecap="round">` +
    '<circle cx="8" cy="8" r="6.2"/><path d="M3.7 12.3 12.3 3.7"/></svg>',
  dashboard:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">` +
    '<path d="M2.4 12.6a7.4 7.4 0 1 1 11.2 0z"/><path d="M8 8.6 10.6 5.4" stroke-linecap="round"/></svg>',
  pulse:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">` +
    '<path d="M1.5 8h3l1.8-4.6L9 12.4l1.8-4.4h3.7"/></svg>',
  refresh:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">` +
    '<path d="M13.4 8a5.4 5.4 0 1 1-1.6-3.8"/><path d="M13.8 2.6v3h-3"/></svg>',
  gear:
    `<svg ${ICON_STYLE} stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">` +
    '<circle cx="8" cy="8" r="2.6"/><path d="M8 1.7v1.8M8 12.5v1.8M14.3 8h-1.8M3.5 8H1.7' +
    'M12.4 3.6 11 5M5 11l-1.4 1.4M12.4 12.4 11 11M5 5 3.6 3.6"/></svg>',
};

/** Replace `$(name)` with the codicon VS Code would paint. */
export function renderThemeIcons(text) {
  return String(text).replace(
    /\$\(([a-z-]+)\)/g,
    (match, name) => CODICONS[name] ?? match,
  );
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

/** JSON that is safe to drop inside a `<script>` element. */
export function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const BASE_CSS = `
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; height: 100%; }
body {
  font-family: "Segoe WPC", "Segoe UI", system-ui, "Ubuntu", "Droid Sans", sans-serif;
  font-size: 13px;
  color: var(--vscode-foreground);
  background: var(--vscode-editor-background);
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
.tab-bar {
  height: 35px; background: var(--vscode-editorGroupHeader-tabsBackground);
  display: flex; align-items: stretch; border-bottom: 1px solid var(--vscode-tab-border);
}
.tab {
  display: flex; align-items: center; gap: 10px; padding: 0 10px 0 18px; font-size: 13px;
  color: var(--vscode-descriptionForeground); background: var(--vscode-tab-inactiveBackground);
  border-right: 1px solid var(--vscode-tab-border);
}
.tab.is-active {
  background: var(--vscode-tab-activeBackground); color: var(--vscode-tab-activeForeground);
  border-top: 1px solid #007acc;
}
.tab .close { opacity: .8; font-size: 14px; line-height: 1; }
.gutter {
  position: absolute; left: 0; top: 0; width: 46px; padding: 8px 16px 0 0; text-align: right;
  color: #6e7681; font-family: Consolas, "Courier New", monospace; font-size: 13px; line-height: 19px;
  white-space: pre; overflow: hidden;
}
.editor-text {
  position: absolute; left: 46px; top: 8px; right: 0;
  font-family: Consolas, "Courier New", monospace; font-size: 13px; line-height: 19px; color: #cccccc;
  white-space: pre; overflow: hidden;
}
.editor-text .h { color: #569cd6; }
.editor-text .b { color: #dcdcaa; }
.editor-text .c { color: #6a9955; }
.editor-text .s { color: #ce9178; }
`;

const CHROME_CSS = `
${BASE_CSS}
.window { position: relative; overflow: hidden; width: 100%; height: 100%; }
.title-bar {
  height: 35px; background: var(--vscode-titleBar-activeBackground);
  color: var(--vscode-titleBar-activeForeground);
  display: flex; align-items: center; position: relative; font-size: 13px;
}
.traffic-lights { display: flex; gap: 8px; margin-left: 13px; }
.traffic-lights i { width: 12px; height: 12px; border-radius: 50%; background: #5b5b5c; }
.window-title { position: absolute; left: 0; right: 0; text-align: center; pointer-events: none; }
.window-controls { margin-left: auto; margin-right: 12px; display: flex; gap: 16px; align-items: center; }
.window-controls span { width: 10px; height: 10px; opacity: .9; }
.editor { position: absolute; left: 0; right: 0; top: 70px; bottom: 24px; background: var(--vscode-editor-background); overflow: hidden; }
.status-bar {
  position: absolute; left: 0; right: 0; bottom: 0; height: 24px;
  background: var(--vscode-statusBar-background); color: var(--vscode-statusBar-foreground);
  display: flex; align-items: center; font-size: 12px; padding: 0 10px;
}
.status-left { display: flex; align-items: center; gap: 8px; }
.status-right { margin-left: auto; display: flex; align-items: center; gap: 18px; }
.status-item { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.remote-badge { width: 22px; height: 13px; border-radius: 2px; background: var(--vscode-statusBarItem-remoteBackground); }
.status-item.tone-positive { color: var(--vscode-charts-green); }
.status-item.tone-warning { color: var(--vscode-charts-orange); }
.status-item.tone-critical { color: var(--vscode-charts-red); }
`;

/**
 * A source file rendered the way the editor shows it.
 *
 * The background of the tooltip and Activity Bar screenshots used to be the
 * README's own text, which made the listing look like a README reader and
 * put Chinese prose behind an English panel. A short source file is the same
 * in every language, so the screenshots no longer depend on the README's
 * wording at all.
 */
export function sourceMarkup(source) {
  return source
    .split(/\r?\n/)
    .map((line) => {
      const escaped = escapeHtml(line);
      return escaped
        .replace(/(\/\/.*)$/, '<span class="c">$1</span>')
        .replace(/(&apos;|&#39;|'|&quot;|")(.*?)\1/g, '<span class="s">$2</span>');
    })
    .join('\n');
}

/**
 * The editor background behind the hover card and the tree.
 *
 * It is an ordinary file a developer might have open, not an API of this
 * extension — the extension is a status bar, not a library, and a screenshot
 * that showed a `QuotaDeck` class would send people looking for a package
 * that does not exist.
 */
export const DEMO_SOURCE = `import { createClient } from './client';

const client = createClient({
  baseUrl: process.env.QUOTA_API_URL,
  timeout: 15_000,
});

// The upstream is slow this hour, so the request is retried twice.
export async function fetchUsage(period: 'day' | 'week') {
  try {
    const response = await client.get('/usage', { params: { period } });
    return response.data;
  } catch (error) {
    console.error('usage lookup failed', error);
    throw error;
  }
}`;

function gutterLines(count) {
  return Array.from({ length: count }, (_, index) => index + 1).join('\n');
}


function titleBar(title) {
  return (
    '<div class="title-bar">' +
    '<div class="traffic-lights"><i></i><i></i><i></i></div>' +
    `<div class="window-title">${escapeHtml(title)}</div>` +
    '<div class="window-controls">' +
    '<span><svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5h10" stroke="currentColor" stroke-width="1"/></svg></span>' +
    '<span><svg width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="currentColor"/></svg></span>' +
    '<span><svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" stroke-width="1"/></svg></span>' +
    '</div></div>'
  );
}

function tabBar(label) {
  return (
    '<div class="tab-bar">' +
    `<div class="tab is-active">${escapeHtml(label)}<span class="close">✕</span></div>` +
    '</div>'
  );
}

/**
 * The hover card page: the VS Code chrome with the tooltip the extension
 * renders floating over the editor.
 */
export function tooltipPage({ tooltipHtml, segments, source, language }) {
  const segmentHtml = segments
    .map((segment) => `<div class="status-item tone-${segment.tone}">${renderThemeIcons(segment.text)}</div>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8" />
<title>QuotaDeck CN</title>
<style>${THEME_VARIABLES}${CHROME_CSS}
.hover {
  position: absolute; left: 30px; right: 30px; top: 85px;
  background: var(--vscode-editorHover-background);
  border: 1px solid var(--vscode-editorHover-border);
  border-radius: 3px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .36);
  color: var(--vscode-editor-foreground);
  font-size: 13px;
  padding: 4px 8px;
}
.hover table { width: 100%; border-collapse: collapse; }
.hover td { padding: 0 8px 0 0; vertical-align: top; line-height: 19px; }
.hover td + td { padding-left: 0; }
.hover .t-brand { font-weight: 600; }
.hover .t-title { font-weight: 600; }
</style>
</head>
<body>
<div class="window">
  ${titleBar('QuotaDeck CN — usage.ts')}
  ${tabBar('usage.ts')}
  <div class="editor">
    <div class="gutter">${gutterLines(26)}</div>
    <div class="editor-text">${source}</div>
    <div class="hover">${renderThemeIcons(tooltipHtml)}</div>
  </div>
  <div class="status-bar">
    <div class="status-left">
      <span class="remote-badge"></span>
      <span class="status-item">main*</span>
      <span class="status-item">0 ${CODICONS.error} 0</span>
    </div>
    <div class="status-right">${segmentHtml}</div>
  </div>
</div>

<script>
(function () {
  function measure() {
    var payload = {};
    var hover = document.querySelector('.hover');
    if (hover) payload.hover = Math.round(hover.getBoundingClientRect().height);
    var tree = document.querySelector('.tree');
    if (tree) payload.tree = Math.round(tree.scrollHeight);
    var app = document.getElementById('app');
    if (app) { payload.app = Math.round(app.getBoundingClientRect().height); payload.appKids = Array.prototype.map.call(app.children, function (kid) { return kid.className + ':' + Math.round(kid.getBoundingClientRect().height) + '@' + Math.round(kid.offsetTop); }); }
    var hero = document.querySelector('.hero-section');
    if (hero) payload.hero = Math.round(hero.getBoundingClientRect().height);
    var actions = document.querySelector('.action-row');
    if (actions) payload.actions = Math.round(actions.getBoundingClientRect().height);
    var providers = document.querySelector('.providers');
    if (providers) payload.providers = Math.round(providers.getBoundingClientRect().height);
    var cards = document.querySelectorAll('.provider-card');
    payload.cards = Array.prototype.map.call(cards, function (card) { return Math.round(card.getBoundingClientRect().height); });
    payload.cardKids = Array.prototype.map.call(cards, function (card) { return Array.prototype.map.call(card.children, function (kid) { return kid.className + '=' + Math.round(kid.getBoundingClientRect().height); }); });
    payload.body = Math.round(document.body.scrollHeight);
    payload.document = Math.round(document.documentElement.scrollHeight);
    document.documentElement.setAttribute('data-measure', JSON.stringify(payload));
  }
  window.addEventListener('load', function () { setTimeout(measure, 50); });
})();
</script>
</body>
</html>`;
}

/**
 * The dashboard page. The webview bundle the extension ships is what paints
 * it; only the frame around the model is mocked here.
 */
export function dashboardPage({ model, localization, styles, bundle }) {
  const payload = jsonForScript({ model, localization });
  return `<!DOCTYPE html>
<html lang="${escapeHtml(localization.language)}">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(localization.title)}</title>
<style>${THEME_VARIABLES}</style>
<style>${styles}</style>
</head>
<body class="vscode-dark"
  data-dashboard-language="${escapeHtml(localization.language)}"
  data-title="${escapeHtml(localization.title)}"
  data-loading-label="${escapeHtml(localization.loading)}"
  data-reloading-label="${escapeHtml(localization.reloading)}"
  data-load-failed-label="${escapeHtml(localization.loadFailed)}"
  data-retry-label="${escapeHtml(localization.retry)}">
<div id="app"><div class="webview-status" role="status">${escapeHtml(localization.loading)}</div></div>
<script type="application/json" id="quota-deck-payload">${payload}</script>
<script>
window.acquireVsCodeApi = function () {
  return {
    postMessage: function () {},
    getState: function () { return undefined; },
    setState: function () {},
  };
};
</script>
<script src="${bundle}"></script>
<script>
(function () {
  var payload = JSON.parse(document.getElementById('quota-deck-payload').textContent);
  function send(message) {
    window.dispatchEvent(new MessageEvent('message', {
      data: message,
      origin: window.location.origin,
    }));
  }
  send({ kind: 'locale', localization: payload.localization });
  send({ kind: 'state', model: payload.model, range: payload.model.range });
})();
</script>

<script>
(function () {
  function measure() {
    var payload = {};
    var hover = document.querySelector('.hover');
    if (hover) payload.hover = Math.round(hover.getBoundingClientRect().height);
    var tree = document.querySelector('.tree');
    if (tree) payload.tree = Math.round(tree.scrollHeight);
    var app = document.getElementById('app');
    if (app) { payload.app = Math.round(app.getBoundingClientRect().height); payload.appKids = Array.prototype.map.call(app.children, function (kid) { return kid.className + ':' + Math.round(kid.getBoundingClientRect().height) + '@' + Math.round(kid.offsetTop); }); }
    var hero = document.querySelector('.hero-section');
    if (hero) payload.hero = Math.round(hero.getBoundingClientRect().height);
    var actions = document.querySelector('.action-row');
    if (actions) payload.actions = Math.round(actions.getBoundingClientRect().height);
    var providers = document.querySelector('.providers');
    if (providers) payload.providers = Math.round(providers.getBoundingClientRect().height);
    var cards = document.querySelectorAll('.provider-card');
    payload.cards = Array.prototype.map.call(cards, function (card) { return Math.round(card.getBoundingClientRect().height); });
    payload.cardKids = Array.prototype.map.call(cards, function (card) { return Array.prototype.map.call(card.children, function (kid) { return kid.className + '=' + Math.round(kid.getBoundingClientRect().height); }); });
    payload.body = Math.round(document.body.scrollHeight);
    payload.document = Math.round(document.documentElement.scrollHeight);
    document.documentElement.setAttribute('data-measure', JSON.stringify(payload));
  }
  window.addEventListener('load', function () { setTimeout(measure, 50); });
})();
</script>
</body>
</html>`;
}

const TREE_STATE_ICONS = {
  positive: { color: '#89d185', glyph: 'circle-filled' },
  warning: { color: '#d18616', glyph: 'warning' },
  critical: { color: '#f14c4c', glyph: 'error' },
  failed: { color: '#f14c4c', glyph: 'error' },
  stale: { color: '#9d9d9d', glyph: 'history' },
  muted: { color: '#9d9d9d', glyph: 'circle-outline' },
};

const TREE_GLYPHS = {
  'circle-filled':
    '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" style="vertical-align:-0.15em"><circle cx="8" cy="8" r="3.6"/></svg>',
  'circle-outline':
    '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" style="vertical-align:-0.15em"><circle cx="8" cy="8" r="3.6"/></svg>',
  warning: CODICONS.warning,
  error: CODICONS.error,
  history:
    '<svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" style="vertical-align:-0.15em"><path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8"/><path d="M2.2 2.6v3h3"/><path d="M8 5v3.2l2.3 1.4"/></svg>',
};

function treeIcon(state) {
  const entry = TREE_STATE_ICONS[state] ?? TREE_STATE_ICONS.muted;
  return `<span class="tree-icon" style="color:${entry.color}">${TREE_GLYPHS[entry.glyph]}</span>`;
}

/**
 * The tree the way a user leaves it: the top level rows expanded, the nested
 * groups (a balance group under a provider) collapsed. The mock expands as
 * many providers as the panel can show, the way a user opens the ones they
 * are looking at.
 */
const TREE_ROW_BUDGET = 17;

function treeRow(item, level, expanded) {
  const hasChildren = item.children.length > 0;
  const twisty = level === 0
    ? `<span class="twisty">${hasChildren ? (expanded ? '▾' : '▸') : '▸'}</span>`
    : '';
  const label = escapeHtml(item.label);
  const description =
    item.description && item.description.length > 0
      ? `<span class="tree-description">${escapeHtml(item.description)}</span>`
      : '';
  return (
    `<div class="tree-row level-${level}">${twisty}${treeIcon(item.state)}` +
    `<span class="tree-label">${label}</span>${description}</div>`
  );
}

function treeRows(items, expandedIds) {
  return items
    .map((item) => {
      const expanded = expandedIds.has(item.id);
      const children = expanded
        ? item.children.map((child) => treeRow(child, 1, false)).join('')
        : '';
      return treeRow(item, 0, expanded) + children;
    })
    .join('');
}

/** The providers the mock opens, so the tree fills the panel without scrolling. */
function expandedProviderIds(items) {
  const expanded = new Set();
  let rows = items.length;
  for (const item of items) {
    const cost = item.children.length;
    if (rows + cost > TREE_ROW_BUDGET) continue;
    expanded.add(item.id);
    rows += cost;
  }
  return expanded;
}

const ACTIVITY_ICONS = [
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/></svg>',
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6"/><path d="m20 20-4.7-4.7"/></svg>',
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="9" r="2.4"/><path d="M6 7.4v9.2M8.4 6.2 16 7.8M8.4 17.8 16 11.4"/></svg>',
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 4 4 12h4l-1 8 9-11h-5l2-5z"/></svg>',
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
];

/**
 * The Activity Bar page: the view container with the quota overview tree the
 * extension builds, next to an editor.
 */
export function activityBarPage({ items, source, containerTitle, viewTitle, footer, activityIcon }) {
  const activityBar =
    '<div class="activity-bar">' +
    `<div class="activity-item is-active">${activityIcon}</div>` +
    ACTIVITY_ICONS.map((icon) => `<div class="activity-item">${icon}</div>`).join('') +
    `<div class="activity-item is-bottom">${CODICONS.gear}</div>` +
    '</div>';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>QuotaDeck CN</title>
<style>${THEME_VARIABLES}${BASE_CSS}
.activity-bar {
  position: absolute; left: 0; top: 0; bottom: 0; width: 48px;
  background: var(--vscode-activityBar-background);
  border-right: 1px solid var(--vscode-activityBar-border);
  display: flex; flex-direction: column; align-items: center; padding-top: 8px;
}
.activity-item { width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; color: var(--vscode-activityBar-inactiveForeground); }
.activity-item.is-active { color: var(--vscode-activityBar-foreground); }
.activity-item.is-bottom { margin-top: auto; margin-bottom: 6px; }
.side-bar {
  position: absolute; left: 48px; top: 0; bottom: 0; width: 420px;
  background: var(--vscode-sideBar-background);
  border-right: 1px solid var(--vscode-sideBar-border);
  display: flex; flex-direction: column;
}
.side-bar-header {
  height: 35px; display: flex; align-items: center; padding: 0 8px 0 20px; font-size: 13px;
}
.side-bar-header .title { font-weight: 400; }
.side-bar-header .actions { margin-left: auto; display: flex; gap: 14px; color: var(--vscode-foreground); }
.section-header {
  height: 20px; display: flex; align-items: center; padding: 0 8px 0 20px; font-size: 11px;
  text-transform: uppercase; letter-spacing: .04em; color: #cccccc;
}
.section-header .more { margin-left: auto; letter-spacing: 0; }
.tree { flex: 1; overflow: hidden; padding-top: 2px; }
.tree-row { display: flex; align-items: center; height: 22px; font-size: 13px; padding-right: 12px; white-space: nowrap; }
.tree-row.level-0 { padding-left: 8px; }
.tree-row.level-1 { padding-left: 26px; }
.tree-row .twisty { width: 16px; font-size: 10px; color: var(--vscode-foreground); }
.tree-row .tree-icon { width: 16px; display: inline-flex; align-items: center; justify-content: center; margin-right: 4px; }
.tree-row .tree-label { color: #cccccc; }
.tree-row .tree-description { color: var(--vscode-descriptionForeground); margin-left: 8px; }
.side-bar-footer { height: 22px; display: flex; align-items: center; padding: 0 20px; font-size: 11px; color: var(--vscode-descriptionForeground); border-top: 1px solid #2b2b2b; }
.editor-pane { position: absolute; left: 468px; right: 0; top: 0; bottom: 0; background: var(--vscode-editor-background); }
.editor-pane .tab-bar { height: 35px; }
</style>
</head>
<body>
<div class="window">
  ${activityBar}
  <div class="side-bar">
    <div class="side-bar-header">
      <span class="title">${escapeHtml(containerTitle)}: ${escapeHtml(viewTitle)}</span>
      <span class="actions">
        <span>${CODICONS.refresh}</span>
        <span><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1.5" y="3.5" width="13" height="9" rx="1"/><path d="M5 6.5h6"/></svg></span>
        <span>${CODICONS.gear}</span>
      </span>
    </div>
    <div class="section-header">${escapeHtml(viewTitle)}<span class="more">···</span></div>
    <div class="tree">${treeRows(items, expandedProviderIds(items))}</div>
    <div class="side-bar-footer">${escapeHtml(footer)}</div>
  </div>
  <div class="editor-pane">
    ${tabBar('usage.ts')}
    <div class="editor" style="position: absolute; left: 0; right: 0; top: 35px; bottom: 0; background: var(--vscode-editor-background); overflow: hidden;">
      <div class="gutter">${gutterLines(22)}</div>
      <div class="editor-text">${source}</div>
    </div>
  </div>
</div>

<script>
(function () {
  function measure() {
    var payload = {};
    var hover = document.querySelector('.hover');
    if (hover) payload.hover = Math.round(hover.getBoundingClientRect().height);
    var tree = document.querySelector('.tree');
    if (tree) payload.tree = Math.round(tree.scrollHeight);
    var app = document.getElementById('app');
    if (app) { payload.app = Math.round(app.getBoundingClientRect().height); payload.appKids = Array.prototype.map.call(app.children, function (kid) { return kid.className + ':' + Math.round(kid.getBoundingClientRect().height) + '@' + Math.round(kid.offsetTop); }); }
    var hero = document.querySelector('.hero-section');
    if (hero) payload.hero = Math.round(hero.getBoundingClientRect().height);
    var actions = document.querySelector('.action-row');
    if (actions) payload.actions = Math.round(actions.getBoundingClientRect().height);
    var providers = document.querySelector('.providers');
    if (providers) payload.providers = Math.round(providers.getBoundingClientRect().height);
    var cards = document.querySelectorAll('.provider-card');
    payload.cards = Array.prototype.map.call(cards, function (card) { return Math.round(card.getBoundingClientRect().height); });
    payload.cardKids = Array.prototype.map.call(cards, function (card) { return Array.prototype.map.call(card.children, function (kid) { return kid.className + '=' + Math.round(kid.getBoundingClientRect().height); }); });
    payload.body = Math.round(document.body.scrollHeight);
    payload.document = Math.round(document.documentElement.scrollHeight);
    document.documentElement.setAttribute('data-measure', JSON.stringify(payload));
  }
  window.addEventListener('load', function () { setTimeout(measure, 50); });
})();
</script>
</body>
</html>`;
}
