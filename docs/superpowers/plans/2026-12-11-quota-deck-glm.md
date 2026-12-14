# GLM (Zhipu BigModel) Coding Plan quota — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add GLM as a fifth quota provider — its Coding Plan's 5-hour pool, weekly pool and monthly MCP allowance — and extract the window rendering that GLM and MiniMax share into one module, so the next provider is a template application.

**Architecture:** Two commit groups in one release. The first extracts the quota-window rendering into `src/presentation/quotaWindow.ts` and moves MiniMax onto it with no change in rendered output. The second adds the GLM provider: a parser, a provider class, and one adapter that turns the parsed plan into the shared window view the four surfaces already consume.

**Tech Stack:** TypeScript 7, Node 22.14, vitest 5 (through `scripts/run-vitest.mjs`), esbuild, VS Code 1.101.

**Spec:** `docs/superpowers/specs/2026-12-11-quota-deck-glm-design.md`

## Global Constraints

- **The key never touches a file.** It is read from `ZHIPU_API_KEY`/`GLM_API_KEY` in the environment, or from VS Code Secret Storage. It is never written to a script, a fixture, a log, or a command-line argument.
- **The success path is unverified.** The probe account has no Coding Plan, so `data.limits[]` was never observed on the wire. The GLM tests build their payloads inline, transcribed from the vendor's document; no fixture is committed under `src/test/fixtures/glm/`.
- **`percentage` is the share already used.** `remainingPercent = 100 - percentage`, clamped to 0..100. Copying MiniMax's parser unchanged would render a 20%-used pool as "20% remaining" — the exact inverse.
- **GLM's pools do not block each other.** `blocked` is always `false`; MiniMax's "the empty weekly quota holds the 5-hour window back" rule is not carried over.
- **`null` is never zero.** A number the server did not supply stays unknown. `clampPercent(null)` returns `0`, so every shared helper checks for `null` before clamping.
- **The four surfaces stay in step.** The status bar, the hover card, the Activity Bar tree and the dashboard render the same coordinator snapshot. A new surface needs a paint line in `refreshAll()` and in the startup cache block.
- **Currencies are never added together.** GLM's counts are plan credits and tool calls, never money: no currency symbol, no `formatMoney`, no summation.
- **`npm run check:i18n` fails the build on any Han character in a production source.** Every new string goes through `src/localization/messages.ts` and all three bundles. A `CapabilityState.reason` is English.
- **The MCP bundle must stay free of `vscode` imports**, and a new module that enters `mcp/dist/index.js` must be added to `publish-npm.yml`'s `watched` list.
- **Commit as AlexMultiAgent only.** No `Co-Authored-By:` trailer.
- **Line endings:** LF for code, matching the committed blobs. `git config core.autocrlf` is `false` on this machine, so a whole-file flip shows up as a full-file diff — check `git diff --stat` before committing.

## Commands

```bash
npm run typecheck        # tsc --noEmit
npm test                 # the whole suite (61 files, 709 tests at the start of this work)
npm run build            # esbuild → dist/extension.js + dist/webview.js
npm run check:locales    # package.nls*.json key parity + manifest %placeholder% resolution
npm run check:i18n       # no hardcoded Chinese in production sources
npm run guard:fixtures   # committed fixtures: no secrets, no non-zero financial values
npm run guard:package    # shipped files (needs `npm run build` first)
node scripts/run-vitest.mjs run src/providers/glm/shape.test.ts   # one test file
npm --prefix mcp test    # the MCP package's own suite
```

Never run `npx vitest` directly: on this machine the lowercase `d:\` drive letter makes Node evaluate the Vitest runtime twice and every `describe()` fails with `Cannot read properties of undefined (reading 'config')`. Always go through `scripts/run-vitest.mjs`.

## Review Focus

- A GLM plan is parsed, and the status bar shows `GL $(check) 5h 42% · 周 88%` — the percentage is the share **left**.
- A GLM account with no Coding Plan shows `GL $(circle-slash) 不支持` in the status bar **and** a hover card that says the same thing. The two must not disagree.
- An exhausted GLM window shows `0%` and `已用尽`. A window whose percentage the server did not send shows neither — it is omitted.
- A GLM key pasted into DeepSeek's prompt is refused by name, and a DeepSeek key pasted into GLM's is refused too.
- The MCP allowance never competes for the segment's colour, the dashboard hero's "lowest remaining quota", or a quota bar.
- After the template extraction, MiniMax's status bar, hover card, tree and dashboard render byte-for-byte what they rendered before.

---

## Commit group 1 — the quota-window template

### Task 1: The shared window module

**Files:**

- Create: `src/presentation/quotaWindow.ts`
- Create: `src/presentation/quotaWindow.test.ts`
- Modify: `src/presentation/tooltip.ts` (move `bar`, `quotaValue`, `quotaStateSuffix`, `resetCell`, `RESET_ICON` out)
- Modify: `src/presentation/dashboard/viewModel.ts` (move `resetLabel`, `meterStateLabel`, `QuotaMeter` out)
- Modify: `src/presentation/statusBar.ts` (move `resetCountdown`, `RESET_ICON` out)

**Interfaces:**

- Consumes: `Translator` from `../localization`, `MessageKey` from `../localization/messages`, `formatCompactDuration` / `formatDateTime` / `formatDuration` / `escapeHtml` / `quotaStateText` from `./display`, `quotaTone` / `QuotaTone` from `./quotaTone`.
- Produces: `QuotaWindowView`, `quotaWindowParts`, `quotaWindowRow`, `quotaWindowMeter`, `QuotaMeter`, `RESET_ICON`, `resetCountdown`.

This task moves code and adds the shared functions. **It changes no rendered output.** The three call sites are rewired in Task 2.

- [ ] **Step 1: Write the failing test**

Create `src/presentation/quotaWindow.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { quotaWindowMeter, quotaWindowParts, quotaWindowRow } from './quotaWindow';
import type { QuotaWindowView } from './quotaWindow';
import { translatorFor } from '../localization';

const t = translatorFor('zh-CN');

function window(overrides: Partial<QuotaWindowView> = {}): QuotaWindowView {
  return {
    key: 'fiveHour',
    label: '5 小时',
    shortLabel: '5h',
    remainingPercent: 42,
    unlimited: false,
    blocked: false,
    resetAt: 1_800_000_000_000,
    rolling: true,
    ...overrides,
  };
}

describe('quotaWindowParts', () => {
  it('labels the window and rounds the share', () => {
    expect(quotaWindowParts([window({ rolling: false })], 1_799_999_000_000)).toEqual(['5h 42%']);
  });

  it('adds the countdown only to a rolling window', () => {
    expect(quotaWindowParts([window({ rolling: true })], 1_799_999_000_000)).toEqual([
      '5h 42% $(clock) 16m',
    ]);
    expect(quotaWindowParts([window({ rolling: false })], 1_799_999_000_000)).toEqual(['5h 42%']);
  });

  it('omits a window whose share is unknown', () => {
    expect(quotaWindowParts([window({ remainingPercent: null })], 0)).toEqual([]);
  });

  it('omits a window another window holds back', () => {
    expect(quotaWindowParts([window({ blocked: true })], 0)).toEqual([]);
  });

  it('writes "unlimited" instead of a share', () => {
    expect(quotaWindowParts([window({ unlimited: true })], 0)).toEqual(['5h 无限']);
  });
});

describe('quotaWindowRow', () => {
  it('draws the track and the share', () => {
    const row = quotaWindowRow(window(), t, 20, 1_799_999_000_000);
    expect(row).toContain('42%');
    expect(row).toContain('▰');
  });

  it('marks an exhausted window', () => {
    const row = quotaWindowRow(window({ remainingPercent: 0 }), t, 20, 0);
    expect(row).toContain('已用尽');
  });

  it('omits a window whose share is unknown', () => {
    expect(quotaWindowRow(window({ remainingPercent: null }), t, 20, 0)).toBe('');
  });

  it('never claims another window blocks it', () => {
    const row = quotaWindowRow(window({ remainingPercent: 10 }), t, 20, 0);
    expect(row).not.toContain('受每周额度限制');
  });
});

describe('quotaWindowMeter', () => {
  it('carries the share and the refill instant', () => {
    const meter = quotaWindowMeter(window(), t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBe(42);
    expect(meter.valueLabel).toContain('42%');
    expect(meter.resetLabel).toContain('下次重置');
  });

  it('has no track for an unlimited window', () => {
    const meter = quotaWindowMeter(window({ unlimited: true }), t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBeNull();
    expect(meter.valueLabel).toBe('无限');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/run-vitest.mjs run src/presentation/quotaWindow.test.ts`
Expected: FAIL — `Cannot find module './quotaWindow'`.

- [ ] **Step 3: Create the shared module**

Create `src/presentation/quotaWindow.ts`:

```ts
import type { Translator } from '../localization';
import {
  escapeHtml,
  formatCompactDuration,
  formatDateTime,
  formatDuration,
  quotaStateText,
} from './display';
import { quotaTone, type QuotaTone } from './quotaTone';

/**
 * A quota window, as the four surfaces show it.
 *
 * A provider that reports a remaining quota — MiniMax's two credit pools,
 * the Qianwen Token Plan's cycles, GLM's Coding Plan pools — describes each
 * window with the same facts: what to call it, how much is left, when it
 * refills, whether it is unlimited, and whether a countdown to the refill
 * means anything. The surfaces render those facts and nothing else, so the
 * window rendering lives here once.
 */
export interface QuotaWindowView {
  /** Stable identity of the window within its provider. */
  readonly key: string;
  /** The spelled-out label the tooltip, the tree and the dashboard print. */
  readonly label: string;
  /** The compact label the status bar prints. */
  readonly shortLabel: string;
  /** The share that is left, 0..100, or null when the provider did not say. */
  readonly remainingPercent: number | null;
  /** A window with no limit has no percentage and no track. */
  readonly unlimited: boolean;
  /** Another window's empty quota holds this one back. */
  readonly blocked: boolean;
  /** When the window refills, in epoch milliseconds. */
  readonly resetAt: number | null;
  /**
   * Whether a countdown to the refill means anything.
   *
   * A rolling window resets a fixed time after the request that consumed
   * it. A window on a fixed calendar boundary does not roll: its countdown
   * would only widen the status bar segment.
   */
  readonly rolling: boolean;
}

/** The clock glyph the tooltip uses, so a segment and a card mean the same. */
export const RESET_ICON = '$(clock)';

/** The compact countdown the status bar and the hover card print. */
export function resetCountdown(resetAt: number | null, now: number): string {
  return resetAt === null ? '' : ` ${RESET_ICON} ${formatCompactDuration(resetAt - now)}`;
}

/**
 * The status bar's parts for a list of windows: `5h 42%`, `周 88%`.
 *
 * A window the server did not report a share for is omitted rather than
 * printed as `0%`: an unknown share is not an exhausted one. A window
 * another window holds back is omitted too, because a segment answers "how
 * much can I use right now".
 */
export function quotaWindowParts(
  windows: readonly QuotaWindowView[],
  now: number,
  t: Translator,
): string[] {
  return windows.flatMap((window) => {
    const countdown = window.rolling ? resetCountdown(window.resetAt, now) : '';
    if (window.unlimited) return [`${window.shortLabel} ${t('tooltip.unlimited')}${countdown}`];
    if (window.remainingPercent === null) return [];
    if (window.blocked) return [];
    return [`${window.shortLabel} ${Math.round(window.remainingPercent)}%${countdown}`];
  });
}

const BAR_CELLS = 16;
const BAR_FILLED = '▰';
const BAR_EMPTY = '▱';

/**
 * The quota track is text because VS Code strips much of the styling in a
 * hover, and a bar that disappears is worse than a plain one. The empty part
 * is therefore a hollow cell rather than a solid block: the shape has to
 * carry the value, because colour alone leaves a nearly spent window looking
 * like a full bar.
 *
 * The two glyphs must also have the *same advance width* in the font that
 * renders the hover. U+25B0 `▰` and U+25B1 `▱` are the pair that matches:
 * a parallelogram and its hollow twin come from the same box in the same
 * font, so they share an advance width in every stack measured. `█` and `░`
 * drift by 30.3 px in the system-ui stack.
 */
export function bar(percent: number, tone: QuotaTone): string {
  const width = Math.min(100, Math.max(0, percent));
  const filled = width > 0 ? Math.max(1, Math.round((width / 100) * BAR_CELLS)) : 0;
  const color =
    tone === 'critical'
      ? 'var(--vscode-charts-red)'
      : tone === 'warning'
        ? 'var(--vscode-charts-orange)'
        : 'var(--vscode-charts-green)';
  return (
    `<span style="color:${color};">${BAR_FILLED.repeat(filled)}</span>` +
    `<span style="color:var(--vscode-descriptionForeground);">${BAR_EMPTY.repeat(BAR_CELLS - filled)}</span>`
  );
}

export function quotaValue(value: string): string {
  return (
    '<span style="display:inline-block;vertical-align:middle;' +
    `min-width:42px;margin-left:10px;">${escapeHtml(value)}</span>`
  );
}

/**
 * The marker that says a window's number cannot be spent yet.
 *
 * A blocked window keeps its own percentage — that is real account data —
 * and gains a note that the empty weekly window is what holds it back. An
 * empty window is labelled instead: 0 % on its own does not say whether the
 * window is spent or merely blocked.
 */
export function quotaStateSuffix(
  blocked: boolean,
  remainingPercent: number,
  t: Translator,
): string {
  const marker = quotaStateText(blocked, remainingPercent, t);
  if (marker === '') return '';
  const color = blocked
    ? 'var(--vscode-charts-orange, #d18616)'
    : 'var(--vscode-charts-red, #f14c4c)';
  return `<span style="color:${color};"> ${escapeHtml(marker)}</span>`;
}

/** The hover card's reset cell: the compact countdown, or nothing. */
export function resetCell(resetAt: number | null | undefined, now: number): string {
  if (resetAt == null) return '<td colspan="2"></td>';
  return (
    '<td class="t-muted" colspan="2" align="left" ' +
    'style="white-space:nowrap;">' +
    `${RESET_ICON} ${escapeHtml(formatCompactDuration(resetAt - now))}</td>`
  );
}

/**
 * The hover card's row for one window.
 *
 * An empty string means "print no row": a window whose share is unknown is
 * omitted rather than drawn as a bare `0 %`.
 */
export function quotaWindowRow(
  window: QuotaWindowView,
  t: Translator,
  warningThresholdPercent: number,
  now: number,
): string {
  if (window.unlimited) {
    return (
      `<tr><td>${escapeHtml(window.label)}</td>` +
      `<td>${escapeHtml(t('tooltip.unlimited'))}</td>` +
      `${resetCell(window.resetAt, now)}</tr>`
    );
  }
  if (window.remainingPercent === null) return '';
  const remaining = Math.round(window.remainingPercent);
  return (
    `<tr><td>${escapeHtml(window.label)}</td>` +
    `<td>${bar(window.remainingPercent, quotaTone(window.remainingPercent, warningThresholdPercent))}` +
    `${quotaValue(`${remaining}%`)}` +
    `${quotaStateSuffix(window.blocked, window.remainingPercent, t)}</td>` +
    `${resetCell(window.resetAt, now)}</tr>`
  );
}

export interface QuotaMeter {
  readonly key: string;
  readonly label: string;
  readonly percent: number | null;
  readonly valueLabel: string | null;
  readonly resetLabel: string | null;
  readonly tone: 'positive' | 'warning' | 'critical' | 'muted';
  /** An unlimited window has no percentage and renders without a track. */
  readonly unlimited?: boolean;
  /** Optional section heading; consecutive meters with the same group share one. */
  readonly group?: string;
}

/**
 * The marker that says a meter's number cannot be spent yet.
 */
export function meterStateLabel(
  blocked: boolean,
  remainingPercent: number,
  t: Translator,
): string {
  const marker = quotaStateText(blocked, remainingPercent, t);
  return marker === '' ? '' : ` ${marker}`;
}

/** The dashboard's refill label: the instant, spelled out, and the time left. */
export function resetLabel(
  resetAt: number,
  timeZone: string,
  now: number,
  t: Translator,
): string {
  return (
    `${t('tooltip.resetAt')} ${formatDateTime(resetAt, timeZone)}` +
    ` · ${t('dashboard.resetRemaining')} ${formatDuration(resetAt - now, t)}`
  );
}

/** The dashboard's meter for one window. */
export function quotaWindowMeter(
  window: QuotaWindowView,
  t: Translator,
  warningThresholdPercent: number,
  timeZone: string,
  now: number,
): QuotaMeter {
  const percent = window.unlimited ? null : window.remainingPercent;
  const tone: QuotaMeter['tone'] = window.unlimited
    ? 'positive'
    : percent === null
      ? 'muted'
      : window.blocked
        ? 'muted'
        : quotaTone(percent, warningThresholdPercent);
  return {
    key: window.key,
    label: window.label,
    percent,
    valueLabel: window.unlimited
      ? t('tooltip.unlimited')
      : percent === null
        ? null
        : `${Math.round(percent)}%` + meterStateLabel(window.blocked, percent, t),
    resetLabel:
      window.resetAt === null ? null : resetLabel(window.resetAt, timeZone, now, t),
    tone,
    unlimited: window.unlimited,
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node scripts/run-vitest.mjs run src/presentation/quotaWindow.test.ts`
Expected: PASS — 12 tests.

If `translatorFor` is not exported under that name from `../localization`, open `src/localization/index.ts` and use the exported resolver instead.

- [ ] **Step 5: Move the old helpers out of their modules**

`src/presentation/tooltip.ts`: delete `BAR_CELLS`, `BAR_FILLED`, `BAR_EMPTY`, `bar`, `quotaValue`, `quotaStateSuffix`, `RESET_ICON` and `resetCell`, and import them from `./quotaWindow` instead — the Qianwen rows still call `bar()` and `quotaStateSuffix()` directly, so those four are exported:

```ts
import { bar, quotaStateSuffix, quotaValue, quotaWindowRow, resetCell, RESET_ICON } from './quotaWindow';
```

`resetCell` is also needed by the GLM branch in Task 10.

`src/presentation/dashboard/viewModel.ts`: delete `resetLabel`, `meterStateLabel` and the `QuotaMeter` interface, and import them from `../quotaWindow`; re-export `QuotaMeter` so nothing else has to change:

```ts
export type { QuotaMeter } from '../quotaWindow';
```

`src/presentation/statusBar.ts`: delete `RESET_ICON` and `resetCountdown`, and import `resetCountdown` from `./quotaWindow`.

- [ ] **Step 6: Run the whole suite**

Run: `npm test`
Expected: PASS — 709 tests, unchanged. If a test fails, the move changed behaviour; fix the move, not the test.

- [ ] **Step 7: Run the type check**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add src/presentation/quotaWindow.ts src/presentation/quotaWindow.test.ts src/presentation/tooltip.ts src/presentation/dashboard/viewModel.ts src/presentation/statusBar.ts
git commit -m "refactor: extract the quota window rendering"
```

### Task 2: MiniMax moves onto the shared module

**Files:**

- Modify: `src/presentation/statusBar.ts`
- Modify: `src/presentation/tooltip.ts`
- Modify: `src/presentation/dashboard/viewModel.ts`
- Modify: `src/presentation/overview/model.ts`
- Test: `src/presentation/statusBar.test.ts`, `src/presentation/tooltip.test.ts`, `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/overview/model.test.ts`

**Interfaces:**

- Consumes: `quotaWindowParts`, `quotaWindowRow`, `quotaWindowMeter`, `QuotaWindowView` from `./quotaWindow`.
- Produces: `miniMaxQuotaWindows(snapshot, t)` in `src/presentation/display.ts` — it needs the translator to build the labels, so it does not live in the provider module.

- [ ] **Step 1: Write the failing test**

Add to `src/presentation/statusBar.test.ts`:

```ts
it('renders the MiniMax windows through the shared parts', () => {
  const segments = renderStatusBarSegments(
    { 'minimax-cn': minimaxSnapshot() },
    ['minimax-cn'],
    translatorFor('zh-CN'),
  );
  expect(segments[0]?.text).toContain('5h 92%');
  expect(segments[0]?.text).toContain('周 13%');
});
```

Use the snapshot helper the file already has; read the top of `src/presentation/statusBar.test.ts` and reuse its existing fixture instead of inventing one.

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/run-vitest.mjs run src/presentation/statusBar.test.ts`
Expected: FAIL until the branch is rewired.

- [ ] **Step 3: Add the MiniMax adapter**

In `src/presentation/display.ts`, add:

```ts
import type { MiniMaxPlan } from '../providers/minimax/shape';
import { withAvailability } from '../providers/minimax/shape';
import type { QuotaWindowView } from './quotaWindow';

/**
 * MiniMax's quota windows, as the shared view.
 *
 * The weekly window resets on a fixed calendar boundary, so it does not
 * roll and carries no countdown in the status bar.
 */
export function miniMaxQuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  const plan = capabilityValue<MiniMaxPlan>(snapshot, 'minimax.plan');
  if (plan === undefined) return [];
  return withAvailability(plan).windows.map((window) => ({
    key: window.window,
    label: window.window === 'weekly' ? t('tooltip.window.weekly') : t('tooltip.window.fiveHour'),
    shortLabel: window.window === 'weekly' ? t('statusBar.window.weekly') : t('statusBar.window.fiveHour'),
    remainingPercent: window.remainingPercent,
    unlimited: window.unlimited,
    blocked: window.blocked,
    resetAt: window.resetAt,
    rolling: window.window !== 'weekly',
  }));
}
```

- [ ] **Step 4: Rewire the status bar**

In `src/presentation/statusBar.ts`, replace `miniMaxWindowParts` with a call to the shared one:

```ts
function miniMaxWindowParts(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  now: number,
): string[] {
  return quotaWindowParts(miniMaxQuotaWindows(snapshot, t), now, t);
}
```

and delete the local `miniMaxWindows` and `windowLabel` helpers if nothing else uses them. `tightestWindow` needs the translator too, so its signature changes and both call sites pass it:

```ts
function tightestWindow(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView | undefined {
  return pickTightestWindow(miniMaxQuotaWindows(snapshot, t));
}
```

`segmentTone` gains a `t: Translator` parameter as well, and `renderStatusBarSegments` passes it.

- [ ] **Step 5: Rewire the hover card**

In `src/presentation/tooltip.ts`, replace MiniMax's per-window row block with:

```ts
for (const window of miniMaxQuotaWindows(snapshot, t)) {
  rows.push(quotaWindowRow(window, t, warningThresholdPercent, now));
}
```

Delete the local `bar`, `quotaValue`, `quotaStateSuffix`, `resetCell` usage in that block.

- [ ] **Step 6: Rewire the dashboard**

In `src/presentation/dashboard/viewModel.ts`, replace the plan-window meter mapping with:

```ts
const meters: QuotaMeter[] = miniMaxQuotaWindows(snapshot, t).map((window) =>
  quotaWindowMeter(window, t, warningThresholdPercent, timeZone, now),
);
```

The `windows()` helper and the `window.window === 'weekly'` label logic go away.

- [ ] **Step 7: Rewire the tree**

In `src/presentation/overview/model.ts`, add a local helper and use it from `miniMaxChildren`:

```ts
function quotaWindowChildren(
  id: ProviderId,
  windows: readonly QuotaWindowView[],
  options: OverviewOptions,
): OverviewItem[] {
  return windows.flatMap((window) => {
    const reset =
      window.resetAt === null
        ? undefined
        : `${options.t('tooltip.resetAt')} ${instantLabel(window.resetAt, options.timeZone) ?? ''}`;
    if (window.unlimited) {
      return [{
        id: `provider:${id}:window:${window.key}`,
        label: window.label,
        description: options.t('tooltip.unlimited'),
        tooltip: detailTooltip(window.label, options.t('tooltip.unlimited'), reset),
        state: 'positive' as const,
        stateLabel: options.t('state.ok'),
        action: null,
        children: [],
      }];
    }
    if (window.remainingPercent === null) return [];
    const percent = Math.round(window.remainingPercent);
    const used = Math.max(0, 100 - percent);
    const quota = quotaRow(window.label, percent, options.warningThresholdPercent, options.t);
    const detail =
      `${options.t('tooltip.remaining')} ${percent}% · ` +
      `${options.t('tooltip.used')} ${used}%` +
      quotaStateLabel(window.blocked, window.remainingPercent, options.t);
    return [{
      id: `provider:${id}:window:${window.key}`,
      label: window.label,
      description: detail,
      tooltip: detailTooltip(window.label, detail, reset),
      state: quota.state,
      stateLabel: quota.stateLabel,
      action: null,
      children: [],
    }];
  });
}
```

- [ ] **Step 8: Run the whole suite**

Run: `npm test`
Expected: PASS — 709 tests. **The rendered output must be unchanged.** If a test fails, compare the produced string with the expected one before changing anything: the extraction is meant to be behaviour-preserving.

- [ ] **Step 9: Run the type check**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 10: Commit**

```bash
git add src/presentation/display.ts src/presentation/statusBar.ts src/presentation/tooltip.ts src/presentation/dashboard/viewModel.ts src/presentation/overview/model.ts
git commit -m "refactor: render MiniMax's windows through the shared module"
```

### Task 3: The provider contract guard

**Files:**

- Create: `scripts/provider-contract.test.ts`
- Modify: `src/presentation/overview/model.ts` (remove the `else` fallthrough)
- Modify: `scripts/endpoints.test.ts`

**Interfaces:**

- Consumes: `PROVIDER_IDS` from `src/core/types.ts`, the provider-keyed maps from the presentation modules.
- Produces: a test that fails when a provider id is missing from a map or from a dispatch.

- [ ] **Step 1: Write the failing test**

Create `scripts/provider-contract.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROVIDER_IDS } from '../src/core/types';

const root = join(process.cwd());

function read(relative: string): string {
  return readFileSync(join(root, relative), 'utf8');
}

describe('the provider contract', () => {
  it('gives every provider an explicit branch in the overview dispatch', () => {
    const source = read('src/presentation/overview/model.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`id === '${id}'`));
    }
  });

  it('fails loudly for a provider without a branch', () => {
    const source = read('src/presentation/overview/model.ts');
    expect(source).toContain('no overview item for provider');
  });

  it('lists every provider in the manifest enums', () => {
    const manifest = read('package.json');
    for (const id of PROVIDER_IDS) {
      expect(manifest).toContain(`"${id}"`);
    }
  });

  it('gives every provider a display name', () => {
    const source = read('src/presentation/display.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });

  it('gives every provider a segment label', () => {
    const source = read('src/presentation/statusBar.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });

  it('gives every provider an accent', () => {
    const source = read('src/presentation/dashboard/viewModel.ts');
    for (const id of PROVIDER_IDS) {
      expect(source).toMatch(new RegExp(`['"]?${id}['"]?:`));
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/run-vitest.mjs run scripts/provider-contract.test.ts`
Expected: FAIL — the overview dispatch has no explicit `id === 'deepseek'` branch and no
`no overview item for provider` throw.

- [ ] **Step 3: Remove the `else` fallthrough**

In `src/presentation/overview/model.ts`, change the dispatch in `buildOverviewItems()`:

```ts
  return selected.map((id) => {
    if (id === 'minimax-cn' || id === 'minimax-global') {
      return miniMaxItem(id, options);
    }
    if (id === 'deepseek') return deepSeekItem(options);
    if (id === 'qwen') return qwenItem(options);
    throw new Error(`no overview item for provider ${id}`);
  });
```

The `throw` is the guard's teeth: a new provider id without a branch fails loudly instead of rendering as Qwen.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node scripts/run-vitest.mjs run scripts/provider-contract.test.ts`
Expected: PASS.

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: PASS — 709 + the new guard tests.

- [ ] **Step 6: Commit**

```bash
git add scripts/provider-contract.test.ts src/presentation/overview/model.ts
git commit -m "test: guard the provider contract"
```

### Task 4: The integration checklist

**Files:**

- Create: `docs/contracts/provider-integration.md`
- Modify: `docs/contracts/README.md`

- [ ] **Step 1: Write the document**

`docs/contracts/provider-integration.md` lists, in order, every file a new provider touches, the message-key families, the tests to update, and the two traps:

```markdown
# Adding a provider

The order below is the order the type system forces: a provider id that is
missing from any `Record<ProviderId, …>` map does not compile, and a dispatch
that forgets a provider renders another provider instead of failing.

## 1. The identity

- `src/core/types.ts` — `PROVIDER_IDS`
- `src/core/settings.ts` — `DEFAULT_ORDER`
- `src/providers/endpoints.json` — the origin, the endpoint and the credential
  environment variable
- `src/providers/registry.ts` — `buildProviders()`
- `src/providers/credentialShape.ts` — the key shape, `FOREIGN_CREDENTIAL_PROMPT`,
  `FOREIGN_CREDENTIAL_ERROR`

## 2. The provider module

- `src/providers/<id>/shape.ts` — the only file that knows the raw payload
- `src/providers/<id>/provider.ts` — assembles the capability over the endpoint
- `src/providers/<id>/shape.test.ts`, `provider.test.ts`

## 3. The maps the type system checks

- `src/presentation/display.ts` — `PROVIDER_DISPLAY_NAMES`
- `src/presentation/statusBar.ts` — `SEGMENT_LABEL`
- `src/presentation/tooltip.ts` — `REGION`, `TIP_CAPABILITIES`, `CAPABILITY_TITLE`
- `src/presentation/dashboard/viewModel.ts` — `ACCENT`
- `mcp/src/credentials.ts` — `ENV_KEYS`

## 4. The four surfaces

- `src/presentation/statusBar.ts` — the segment
- `src/presentation/tooltip.ts` — the hover card
- `src/presentation/overview/model.ts` — the tree node and its branch
- `src/presentation/dashboard/viewModel.ts` — the meters and the details
- `src/presentation/quickPickFallback.ts` — the fallback row

## 5. The strings

- `src/localization/messages.ts` — the key registry
- `src/localization/en-us.ts`, `zh-cn.ts`, `zh-tw.ts` — the three bundles
- `package.nls*.json` — the command title and the provider's manifest strings

## 6. The two traps

- **An inverted percentage.** Some vendors report the share already used and
  some report the share left. Copying a parser from another provider without
  checking inverts the number, and the inverted number looks entirely
  plausible.
- **A cross-window blocking rule.** MiniMax's weekly window holds the 5-hour
  window back; the Qianwen Token Plan's windows are independent. Copying the
  rule hides a usable number behind a claim the contract does not support.
```

Add the entry to `docs/contracts/README.md`:

```markdown
- [Adding a provider](provider-integration.md): the checklist every provider
  follows, in the order the type system forces.
```

- [ ] **Step 2: Commit**

```bash
git add docs/contracts/provider-integration.md docs/contracts/README.md
git commit -m "docs: record how to add a provider"
```

---

## Commit group 2 — GLM

### Task 5: Harden the shared module for the count allowance

**Files:**

- Modify: `src/presentation/quotaWindow.ts`
- Modify: `src/presentation/quotaWindow.test.ts`
- Modify: `src/presentation/dashboard/protocol.ts`
- Modify: `src/presentation/dashboard/webview/render.ts`
- Modify: `src/presentation/overview/model.ts`
- Modify: `.github/workflows/publish-npm.yml`

**Why this comes before GLM:** GLM's monthly MCP allowance is a **count of calls**, not a share of a quota. The shared view carries only a percentage, so without this task the GLM adapter would either fake a percentage (drawing a quota bar over a call counter) or set the share to null (making every surface omit the row). Both are wrong, and both would force a change to the module that exists so that a new provider does not force a change.

The same pass fixes two defects the module carries today, and adds the new shared module to the MCP bundle's watched list — that last one is not cosmetic: `.github/workflows/publish-npm.yml` fails the next `mcp-v*` publish as soon as `quotaWindow.ts` is in the bundle and not on the list, and the next `mcp-v*` publish is part of this release.

**Interfaces:**

- Produces: `QuotaWindowQuantity`, `QuotaWindowView.quantity`, `QuotaMeter.trackless`.

- [ ] **Step 1: Write the failing tests**

Add to `src/presentation/quotaWindow.test.ts`:

```ts
describe('a count allowance', () => {
  const count = window({
    remainingPercent: null,
    quantity: { remaining: 120, total: 500, label: '120/500 次' },
  });

  it('is omitted from the status bar, which answers "how much can I use"', () => {
    expect(quotaWindowParts([count], 0, t)).toEqual([]);
  });

  it('prints its count on the hover card, with no track', () => {
    const row = quotaWindowRow(count, t, 20, 0);
    expect(row).toContain('120/500 次');
    expect(row).not.toContain('▰');
    expect(row).not.toContain('▱');
  });

  it('gives the dashboard a trackless meter', () => {
    const meter = quotaWindowMeter(count, t, 20, 'Asia/Shanghai', 0);
    expect(meter.percent).toBeNull();
    expect(meter.valueLabel).toBe('120/500 次');
    expect(meter.trackless).toBe(true);
  });
});

describe('an unknown share', () => {
  it('treats a missing field as unknown, not as zero', () => {
    const broken = { ...window(), remainingPercent: undefined } as unknown as QuotaWindowView;
    expect(quotaWindowParts([broken], 0, t)).toEqual([]);
    expect(quotaWindowRow(broken, t, 20, 0)).toBe('');
    expect(quotaWindowMeter(broken, t, 20, 'Asia/Shanghai', 0).valueLabel).toBeNull();
  });

  it('draws no track on the dashboard', () => {
    const meter = quotaWindowMeter(window({ remainingPercent: null }), t, 20, 'Asia/Shanghai', 0);
    expect(meter.trackless).toBe(true);
  });
});

describe('a share outside the scale', () => {
  it('prints the clamped value beside a clamped track', () => {
    expect(quotaWindowParts([window({ remainingPercent: 150 })], 0, t)).toEqual(['5h 100%']);
    expect(quotaWindowRow(window({ remainingPercent: 150 }), t, 20, 0)).toContain('100%');
    expect(
      quotaWindowMeter(window({ remainingPercent: 150 }), t, 20, 'Asia/Shanghai', 0).percent,
    ).toBe(100);
  });
});
```

The `window()` helper needs `quantity: null` added to its defaults, or every existing call breaks under `exactOptionalPropertyTypes`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node scripts/run-vitest.mjs run src/presentation/quotaWindow.test.ts`
Expected: FAIL — `quantity` and `trackless` do not exist yet.

- [ ] **Step 3: Extend the view and the builders**

In `src/presentation/quotaWindow.ts`:

```ts
import { clampPercent } from '../core/capability';

/**
 * An allowance counted in calls rather than in a share of a quota.
 *
 * GLM's monthly MCP allowance is "120 of 500 calls left", not a percentage
 * of anything. It is printed as a count and never drawn as a track, so it
 * carries the ready-made text — the unit is a word, and the surfaces should
 * not each have to format it.
 */
export interface QuotaWindowQuantity {
  readonly remaining: number;
  readonly total: number;
  /** The value as it should be printed, e.g. `120/500 次`. */
  readonly label: string;
}
```

`QuotaWindowView` gains:

```ts
  /** The allowance, when this window is counted rather than shared. */
  readonly quantity: QuotaWindowQuantity | null;
```

Add one private helper and use it in all three builders:

```ts
/**
 * The share, clamped to the scale the surfaces draw on, or null.
 *
 * `Number.isFinite` rather than `=== null`: a snapshot cached by an older
 * version may omit the field, and `Math.round(undefined)` is `NaN` while
 * `quotaTone(undefined)` is `positive` — an unknown share would read as
 * "NaN %" on a green bar. `clampPercent(null)` is `0`, so the clamp must
 * only run on a number that exists.
 */
function share(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? clampPercent(value) : null;
}
```

`quotaWindowParts` becomes:

```ts
export function quotaWindowParts(
  windows: readonly QuotaWindowView[],
  now: number,
  t: Translator,
): string[] {
  return windows.flatMap((window) => {
    const countdown = window.rolling ? resetCountdown(window.resetAt, now) : '';
    if (window.unlimited) return [`${window.shortLabel} ${t('tooltip.unlimited')}${countdown}`];
    // A count window has no share; the segment answers "how much can I use".
    if (window.quantity !== null) return [];
    const percent = share(window.remainingPercent);
    if (percent === null) return [];
    if (window.blocked) return [];
    return [`${window.shortLabel} ${Math.round(percent)}%${countdown}`];
  });
}
```

`quotaWindowRow` gains a branch before the percentage one:

```ts
  if (window.quantity !== null) {
    return (
      `<tr><td>${escapeHtml(window.label)}</td>` +
      `<td>${escapeHtml(window.quantity.label)}</td>` +
      `${resetCell(window.resetAt, now)}</tr>`
    );
  }
```

and its percentage branch uses `share(...)`.

`quotaWindowMeter` becomes:

```ts
export function quotaWindowMeter(
  window: QuotaWindowView,
  t: Translator,
  warningThresholdPercent: number,
  timeZone: string,
  now: number,
): QuotaMeter {
  const percent = window.unlimited ? null : share(window.remainingPercent);
  const tone: QuotaMeter['tone'] = window.unlimited
    ? 'positive'
    : percent === null
      ? 'muted'
      : window.blocked
        ? 'muted'
        : quotaTone(percent, warningThresholdPercent);
  const valueLabel = window.unlimited
    ? t('tooltip.unlimited')
    : window.quantity !== null
      ? window.quantity.label
      : percent === null
        ? null
        : `${Math.round(percent)}%` + meterStateLabel(window.blocked, percent, t);
  return {
    key: window.key,
    label: window.label,
    percent,
    valueLabel,
    resetLabel: window.resetAt === null ? null : resetLabel(window.resetAt, timeZone, now, t),
    tone,
    unlimited: window.unlimited,
    // An unlimited window already renders without a track; a count or an
    // unknown share needs the flag of its own.
    ...(window.unlimited || (window.quantity === null && percent !== null)
      ? {}
      : { trackless: true }),
  };
}
```

`QuotaMeter` gains:

```ts
  /** No share, so no track: a count, or a share the provider did not send. */
  readonly trackless?: boolean;
```

- [ ] **Step 4: Draw no track for a trackless meter**

`src/presentation/dashboard/webview/render.ts`, where it decides to draw the track:

```ts
if (meter.unlimited !== true && meter.trackless !== true) {
```

The current code fills `meter.percent ?? 0`, so an unknown share drew a 0 % bar beside its "—" — the one reading the null discipline exists to prevent.

`src/presentation/dashboard/protocol.ts`, `isMeters`:

```ts
      hasAllowedKeys(
        meter,
        ['key', 'label', 'percent', 'valueLabel', 'resetLabel', 'tone'],
        ['group', 'unlimited', 'trackless'],
      ) &&
      ...
      (meter.trackless === undefined || typeof meter.trackless === 'boolean'),
```

- [ ] **Step 5: Route the tree's summary through the adapter**

In `src/presentation/overview/model.ts`, `miniMaxItem` still reads `plan?.windows ?? []` and labels through a local `windowLabel`, while its child rows go through `miniMaxQuotaWindows`. Make the summary read the shared view too:

```ts
  const windows = miniMaxQuotaWindows(snapshot, options.t);
  const tightest = pickTightestWindow(windows);
```

and replace the two `windowLabel(tightest.window, options.t)` calls with `tightest.label`, and `(plan?.windows ?? []).some((window) => window.unlimited)` with `windows.some((window) => window.unlimited)`. Delete the now-unused `windowLabel` helper and any import only it used.

The tree's own markup stays as it is — it is a different surface (absolute instant, remaining/used, tree badge) — but its decisions come from the shared view.

- [ ] **Step 6: Put the shared module on the MCP bundle's watched list**

`.github/workflows/publish-npm.yml` fails the next `mcp-v*` publish because `quotaWindow.ts` is in the bundle and not on the list. Two edits, both needed:

The bundled-source pathspec:

```yaml
            ':(top)src/presentation/quotaWindow.ts' ```

after `':(top)src/presentation/quotaTone.ts'`, and the watched list:

```bash
          watched="display.ts labels.ts quotaTone.ts dashboard/viewModel.ts quotaWindow.ts"
```

- [ ] **Step 7: Run the whole suite**

Run: `npm test`
Expected: PASS — every existing test, plus the new ones. MiniMax's rendered output must not change: the adapter's labels are the same strings the local helper produced, and the new branches only fire for a window MiniMax never produces.

- [ ] **Step 8: Run the type check and the static gate**

Run: `npm run typecheck && node scripts/release-gate.mjs --static`
Expected: no errors.

- [ ] **Step 9: Commit**

```bash
git add src/presentation/quotaWindow.ts src/presentation/quotaWindow.test.ts src/presentation/dashboard/protocol.ts src/presentation/dashboard/webview/render.ts src/presentation/overview/model.ts .github/workflows/publish-npm.yml
git commit -m "feat: let the shared window view carry a count allowance"
```

### Task 6: The message keys

**Files:**

- Modify: `src/localization/messages.ts`
- Modify: `src/localization/en-us.ts`, `src/localization/zh-cn.ts`, `src/localization/zh-tw.ts`

**Interfaces:**

- Produces: eleven new `MessageKey`s plus `config.primaryProvider.glm` in the manifest bundles. `MessageBundle = Record<MessageKey, string>`, so a missing bundle key is a compile error.

- [ ] **Step 1: Add the keys to the registry**

In `src/localization/messages.ts`, add to the `MESSAGES` record — the segment label next to the other three, the capability title next to the other providers', the dashboard keys next to their family, the credential keys next to `credentials.deepseek.*`:

```ts
  'statusBar.segment.glm': 'GL',
  'capability.glm.plan': 'GLM Coding Plan quota',
  'dashboard.glm.planName': 'Plan',
  'dashboard.glm.mcpQuota': 'MCP tool allowance',
  'dashboard.glm.balanceConsoleOnly': 'The pay-as-you-go balance is available in the Zhipu console only.',
  'credentials.glm.apiKey': 'GLM — API key',
  'credentials.glm.apiKeyPlaceholder': 'Paste the full API key (required, id.secret)',
  'credentials.glm.apiKeyPrompt': 'Create and copy it at bigmodel.cn → API keys. The Coding Plan quota needs an account with GLM Coding Plan enabled. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.',
  'credentials.glm.apiKeyRequired': 'Enter an API key; it is used to query the GLM Coding Plan quota.',
  'credentials.foreignKey.glm': 'This looks like a GLM API key (id.secret). Use "Configure GLM" to store it.',
  'error.foreignKey.glm': 'The key belongs to GLM. Use "Configure GLM".',
```

Also update `command.showHelp.message`, whose text names the providers: append GLM to the list of three in all three bundles.

- [ ] **Step 2: Add the three bundles**

`src/localization/en-us.ts`:

```ts
  'statusBar.segment.glm': 'GL',
  'capability.glm.plan': 'GLM Coding Plan quota',
  'dashboard.glm.planName': 'Plan',
  'dashboard.glm.mcpQuota': 'MCP tool allowance',
  'dashboard.glm.balanceConsoleOnly': 'The pay-as-you-go balance is available in the Zhipu console only.',
  'credentials.glm.apiKey': 'GLM — API key',
  'credentials.glm.apiKeyPlaceholder': 'Paste the full API key (required, id.secret)',
  'credentials.glm.apiKeyPrompt': 'Create and copy it at bigmodel.cn → API keys. The Coding Plan quota needs an account with GLM Coding Plan enabled. The saved value is pre-filled — press Enter to keep it, or Ctrl+A to type a new one.',
  'credentials.glm.apiKeyRequired': 'Enter an API key; it is used to query the GLM Coding Plan quota.',
  'credentials.foreignKey.glm': 'This looks like a GLM API key (id.secret). Use "Configure GLM" to store it.',
  'error.foreignKey.glm': 'The key belongs to GLM. Use "Configure GLM".',
```

`src/localization/zh-cn.ts`:

```ts
  'statusBar.segment.glm': 'GL',
  'capability.glm.plan': 'GLM Coding Plan 额度',
  'dashboard.glm.planName': '套餐',
  'dashboard.glm.mcpQuota': 'MCP 工具额度',
  'dashboard.glm.balanceConsoleOnly': '按量付费余额需在智谱开放平台查看。',
  'credentials.glm.apiKey': 'GLM — API 密钥',
  'credentials.glm.apiKeyPlaceholder': '粘贴完整 API Key（必填，格式为 id.secret）',
  'credentials.glm.apiKeyPrompt': '在 bigmodel.cn → API 密钥 创建并复制。Coding Plan 额度需要该账号已开通 GLM Coding Plan。已保存值已预填，直接回车保留；Ctrl+A 后可重新输入。',
  'credentials.glm.apiKeyRequired': '请填写 API Key；它用于查询 GLM Coding Plan 额度。',
  'credentials.foreignKey.glm': '这看起来是 GLM 的 API 密钥（id.secret 格式）。请改用「配置 GLM」保存它。',
  'error.foreignKey.glm': '密钥属于 GLM，请改用「配置 GLM」',
```

`src/localization/zh-tw.ts`:

```ts
  'statusBar.segment.glm': 'GL',
  'capability.glm.plan': 'GLM Coding Plan 額度',
  'dashboard.glm.planName': '套餐',
  'dashboard.glm.mcpQuota': 'MCP 工具額度',
  'dashboard.glm.balanceConsoleOnly': '按量付費餘額需在智譜開放平台查看。',
  'credentials.glm.apiKey': 'GLM — API 密鑰',
  'credentials.glm.apiKeyPlaceholder': '貼上完整 API Key（必填，格式為 id.secret）',
  'credentials.glm.apiKeyPrompt': '在 bigmodel.cn → API 密鑰 建立並複製。Coding Plan 額度需要該帳號已開通 GLM Coding Plan。已儲存值已預填，直接按 Enter 保留；Ctrl+A 後可重新輸入。',
  'credentials.glm.apiKeyRequired': '請填寫 API Key；它用於查詢 GLM Coding Plan 額度。',
  'credentials.foreignKey.glm': '這看起來是 GLM 的 API 密鑰（id.secret 格式）。請改用「配置 GLM」儲存它。',
  'error.foreignKey.glm': '密鑰屬於 GLM，請改用「配置 GLM」',
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck && npm run check:i18n`
Expected: no errors. `check:i18n` ignores `src/localization` — that directory is where the Chinese may live.

- [ ] **Step 4: Commit**

```bash
git add src/localization
git commit -m "feat: add the GLM message keys"
```

### Task 7: The contract document

**Files:**

- Create: `docs/contracts/glm.md`
- Modify: `docs/contracts/README.md`

**Interfaces:**

- Consumes: the probe results recorded in the spec's §1.1 and §1.2.
- Produces: the authoritative record the parser is written against.

The contract document is a **prerequisite** for the parser, not a follow-up: the repository's rule is that a provider payload is never invented, and the contract document is where a measured fact and a cross-checked fact are told apart.

- [ ] **Step 1: Write `docs/contracts/glm.md`**

Follow the structure of `docs/contracts/deepseek.md`: a title, one H2 per capability, a section on what the API key can and cannot reach, a capability-status table, an endpoint table, and the parsing rules. The first paragraph must state plainly what was measured and what was not:

````markdown
# GLM verified contract

Probed 2026-12-11 against `https://open.bigmodel.cn` with a real GLM API key
(`GLM_API_KEY`).

**What was measured.** The response envelope, the three authentication codes,
and the absence of any key-accessible pay-as-you-go balance endpoint.

**What was not measured.** The success payload. The account used for the probe
has no GLM Coding Plan, so `data.limits[]` was never observed on the wire.
Its shape comes from the vendor's ZCode integration document and from two
independent third-party implementations that agree with each other. The parser
is written against that cross-check, and the values below are the ones to
re-verify the moment an account with a plan is available.

## glm.plan

Endpoint: `GET https://open.bigmodel.cn/api/monitor/usage/quota/limit`

Authentication: `Authorization: <id>.<secret>` — the **bare** key, without a
`Bearer` prefix, which is what the vendor's client sends. The prefix form is
accepted by the same host, but the bare form is the documented one.

Key shape: 32 lowercase hex characters, a dot, then 16 or more alphanumeric
characters. Recognised in `src/providers/credentialShape.ts`.

### The envelope

```jsonc
{
  "code": 200,          // 200 | 1000 | 1001 | 500
  "msg": "…",
  "success": true,
  "data": { "level": "lite", "limits": [ /* … */ ] }
}
```

The outcome arrives inside an HTTP 200: the transport status says nothing.

### The codes

| Code | Meaning | The extension's state |
| --- | --- | --- |
| 200 | the plan | `ok` |
| 1000 | the credential is not accepted | `failed` / `auth` |
| 1001 | no `Authorization` header | `failed` / `auth` |
| 500 | the account has no Coding Plan | `unsupported` |

`500` is overloaded — it also covers a server error and a wrong method — and
the extension cannot tell those apart without reading the server's Chinese
`msg`. It reports the generic "not supported".

### The windows

`data.limits[]` entries carry `type`, `unit`, `number`, `usage`,
`currentValue`, `remaining`, `percentage` and `nextResetTime`.

`type` is not a usable discriminator: `CREDIT_LIMIT` and `TOKENS_LIMIT`
describe the same credit pool under different plan generations, and the tool
allowance comes back as either. The `unit`/`number` pair is stable.

| `unit` | `number` | Window |
| --- | --- | --- |
| 3 | 5 | 5-hour credit pool |
| 6 | 1 | weekly credit pool |
| 5 | 1 | monthly MCP / tool-call allowance |

### The percentage is the share already used

`percentage` is the share **spent**. `remainingPercent = 100 - percentage`,
clamped to 0..100. The vendor's own client performs the same inversion. When
`percentage` is absent the share is computed as `remaining / usage * 100`.

### The refill instant

`nextResetTime` is Unix milliseconds. A value below ten billion is read as
seconds and scaled, so a server that switches units produces a 1970 date
rather than a plausible one.

### The two pools are independent

The 5-hour pool and the weekly pool are separate allowances. Nothing in the
vendor's documentation couples them, so the extension does **not** carry over
MiniMax's rule that an empty weekly window holds the 5-hour window back.

## What the API key can and cannot reach (probed 2026-12-11)

| Route | Result with the API key |
| --- | --- |
| `GET /api/monitor/usage/quota/limit` | 200 with the envelope above |
| `GET /api/paas/v4/models` | 200, 13 model descriptors — the key itself is valid |
| `GET /api/paas/v4/users/me/balance` | 404 |
| `GET /api/paas/v4/user/balance` | 404 |
| `GET /api/paas/v4/account/balance` | 404 |
| `GET /api/paas/v4/billing/balance` | 404 |
| `GET /api/paas/v4/finance/balance` | 404 |
| `GET /api/paas/v4/user/amount` | 404 |
| `GET /api/paas/v4/users/balance` | 404 |
| `GET /api/paas/v4/users/me` | 404 |
| `GET /api/paas/v4/amount` | 404 |
| `GET /api/billing` | 404 |
| `GET /api/monitor/usage/quota/balance` | 404 |
| `GET /api/monitor/account/balance` | 404 |
| `GET /api/monitor/usage/balance` | 404 |
| `GET /api/v1/balance`, `GET /api/balance` | 404 |

The console's own `bigmodel.cn/api/biz/*` namespace answers only for a browser
session; to an API key it answers `{"code":404,"msg":"接口不存在: …"}`. The
extension never requests a browser session, so **there is no balance row for
GLM at all** — not a zero, not a dash. The dashboard says where the
pay-as-you-go balance is readable instead.

## capability status

| Capability | Status | Reason |
| --- | --- | --- |
| `glm.plan` | cross-checked | the envelope and the codes are measured; the success payload is not |

## Endpoints

| Capability | Endpoint |
| --- | --- |
| `glm.plan` | `GET /api/monitor/usage/quota/limit` |

Every endpoint is in `src/providers/endpoints.json`, which the extension and
`scripts/capture-fixture.mjs` both read.

## Parsing rules

These hold whether or not the live shape has been confirmed.

- The outcome lives inside an HTTP 200, so the envelope's `code` decides the
  capability state. `1000` and `1001` are authentication failures; `500` means
  the account has no Coding Plan and becomes `unsupported`, not `failed`.
- `percentage` is the share already used. `remainingPercent = 100 -
  percentage`, clamped to 0..100. Copying a parser from another provider
  without inverting it would render a 20%-used pool as "20% remaining".
- A missing number is unknown, never zero. `usage === 0` means the plan
  reports only percentages, not an exhausted window.
- A window the extension does not recognise is skipped, so a new server-side
  window type does not break the provider. A non-empty `limits` array in which
  *nothing* was recognised is contract drift and becomes `malformed` — an
  empty quota card would be a wrong answer with no way to act on it.
- The 5-hour pool and the weekly pool do not block each other. MiniMax's
  blocking rule is not carried over.
- The MCP allowance counts tool calls, not credits. It is never rendered as a
  percentage of a quota and never competes with a credit pool for a tone.

## Capturing a fixture

```bash
export GLM_API_KEY=…
node scripts/capture-fixture.mjs --provider glm --capability glm.plan --case standard
npm run guard:fixtures
```

Until an account with a Coding Plan is available, the capture returns the
`code: 500` body and the script refuses to write it.
````

- [ ] **Step 2: Add the entry to `docs/contracts/README.md`**

```markdown
- [GLM / Zhipu BigModel](glm.md): the quota envelope, the three authentication codes and the
  absence of a key-accessible balance endpoint verified live; the success payload's shape is
  cross-checked from the vendor's ZCode document and two third-party implementations, not
  observed on the probe account.
```

- [ ] **Step 3: Commit**

```bash
git add docs/contracts/glm.md docs/contracts/README.md
git commit -m "docs: record the verified GLM contract"
```

### Task 8: The GLM quota parser

**Files:**

- Create: `src/providers/glm/shape.ts`
- Create: `src/providers/glm/shape.test.ts`

**Interfaces:**

- Consumes: `asRecord`, `numberOrNull`, `ShapeError` from `../shape`; `readBoundedNumber`, `clampPercent` from `../../core/capability`.
- Produces: `GlmWindow`, `GlmPlan`, `GlmEnvelope`, `readGlmEnvelope(body)`, `readGlmPlan(body)`.

- [ ] **Step 1: Write the failing test**

Create `src/providers/glm/shape.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { readGlmEnvelope, readGlmPlan } from './shape';

/**
 * The success payload is transcribed from the vendor's ZCode document, not
 * captured: the probe account has no Coding Plan. A committed fixture would
 * read as proof of the contract when it is proof of nothing.
 */
function envelope(limits: unknown[]): unknown {
  return { code: 200, msg: 'ok', success: true, data: { level: 'lite', limits } };
}

function limit(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'CREDIT_LIMIT',
    unit: 3,
    number: 5,
    usage: 2000,
    currentValue: 412,
    remaining: 1587,
    percentage: 20,
    nextResetTime: 1_800_000_000_000,
    ...overrides,
  };
}

describe('readGlmEnvelope', () => {
  it('reads the authentication codes', () => {
    expect(readGlmEnvelope({ code: 1000, msg: 'x' })).toEqual({ kind: 'auth' });
    expect(readGlmEnvelope({ code: 1001, msg: 'x' })).toEqual({ kind: 'auth' });
  });

  it('reads the no-plan answer', () => {
    expect(readGlmEnvelope({ code: 500, msg: 'x' })).toEqual({ kind: 'unsupported' });
  });

  it('reads a success', () => {
    expect(readGlmEnvelope({ code: 200, msg: 'ok' })).toEqual({ kind: 'ok' });
  });
});

describe('readGlmPlan', () => {
  it('identifies the three windows by unit and number', () => {
    const plan = readGlmPlan(
      envelope([limit({ unit: 3, number: 5 }), limit({ unit: 6, number: 1 }), limit({ unit: 5, number: 1 })]),
    );
    expect(plan.windows.map((window) => window.window)).toEqual([
      'fiveHour',
      'weekly',
      'toolMonthly',
    ]);
  });

  it('inverts the percentage, which is the share already used', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 20 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(80);
    expect(plan.windows[0]?.remainingPercentSource).toBe('field');
  });

  it('computes the share from the counts when the percentage is missing', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: undefined })]));
    expect(plan.windows[0]?.remainingPercent).toBeCloseTo(79.35, 1);
    expect(plan.windows[0]?.remainingPercentSource).toBe('computed');
  });

  it('keeps an absent number unknown rather than zero', () => {
    const plan = readGlmPlan(
      envelope([limit({ percentage: undefined, usage: undefined, remaining: undefined })]),
    );
    expect(plan.windows[0]?.remainingPercent).toBeNull();
    expect(plan.windows[0]?.total).toBeNull();
  });

  it('reads a percentage of zero as a full pool, not an unknown one', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 0 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(100);
  });

  it('clamps a share outside the scale', () => {
    const plan = readGlmPlan(envelope([limit({ percentage: 140 })]));
    expect(plan.windows[0]?.remainingPercent).toBe(0);
  });

  it('skips a window it does not know', () => {
    const plan = readGlmPlan(envelope([limit({ unit: 9, number: 9 }), limit({ unit: 6, number: 1 })]));
    expect(plan.windows.map((window) => window.window)).toEqual(['weekly']);
  });

  it('rejects a response with no known window as contract drift', () => {
    expect(() => readGlmPlan(envelope([limit({ unit: 9, number: 9 })]))).toThrow(
      /unknown response shape/,
    );
  });

  it('rejects a payload without a limits array', () => {
    expect(() => readGlmPlan({ code: 200, data: {} })).toThrow(/unknown response shape/);
  });

  it('reads the plan tier as a plain string', () => {
    expect(readGlmPlan(envelope([limit()])).level).toBe('lite');
  });

  it('reads the refill instant in milliseconds', () => {
    expect(readGlmPlan(envelope([limit()])).windows[0]?.resetAt).toBe(1_800_000_000_000);
  });

  it('reads a refill instant given in seconds', () => {
    const plan = readGlmPlan(envelope([limit({ nextResetTime: 1_800_000_000 })]));
    expect(plan.windows[0]?.resetAt).toBe(1_800_000_000_000);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/run-vitest.mjs run src/providers/glm/shape.test.ts`
Expected: FAIL — `Cannot find module './shape'`.

- [ ] **Step 3: Write the parser**

Create `src/providers/glm/shape.ts`:

```ts
import { readBoundedNumber, clampPercent } from '../../core/capability';
import { asRecord, numberOrNull, ShapeError } from '../shape';

/**
 * One quota window of the GLM Coding Plan.
 *
 * `remainingPercent` is the share that is **left**. The server reports the
 * share already used in `percentage`, and the parser inverts it — copying a
 * parser from another provider without inverting would render a 20%-used pool
 * as "20% remaining", which looks entirely plausible.
 */
export interface GlmWindow {
  readonly window: 'fiveHour' | 'weekly' | 'toolMonthly';
  readonly remainingPercent: number | null;
  readonly remainingPercentSource: 'computed' | 'field' | null;
  readonly resetAt: number | null;
  readonly total: number | null;
  readonly used: number | null;
  readonly remaining: number | null;
}

export interface GlmPlan {
  readonly level: string | null;
  readonly windows: GlmWindow[];
}

/**
 * The response envelope, which carries the outcome inside an HTTP 200.
 *
 * `1000` and `1001` are the authentication answers, `500` is the "this
 * account has no Coding Plan" answer, and `200` is the success.
 */
export type GlmEnvelope =
  | { readonly kind: 'ok' }
  | { readonly kind: 'auth' }
  | { readonly kind: 'unsupported' };

export function readGlmEnvelope(body: unknown): GlmEnvelope {
  const record = asRecord(body, 'glm');
  const code = numberOrNull(record['code']);
  if (code === 200) return { kind: 'ok' };
  if (code === 1000 || code === 1001) return { kind: 'auth' };
  if (code === 500) return { kind: 'unsupported' };
  throw new ShapeError('glm.code');
}

/**
 * The windows, identified by `unit` and `number`.
 *
 * `type` is not a usable discriminator: `CREDIT_LIMIT` and `TOKENS_LIMIT`
 * describe the same credit pool under different plan generations, and the
 * tool allowance comes back as either. The `unit`/`number` pair is stable.
 */
const WINDOW_BY_UNIT_AND_NUMBER: Record<string, GlmWindow['window']> = {
  '3/5': 'fiveHour',
  '6/1': 'weekly',
  '5/1': 'toolMonthly',
};

function windowKind(record: Record<string, unknown>): GlmWindow['window'] | undefined {
  const unit = numberOrNull(record['unit']);
  const number = numberOrNull(record['number']);
  if (unit === null || number === null) return undefined;
  return WINDOW_BY_UNIT_AND_NUMBER[`${unit}/${number}`];
}

/**
 * A timestamp, in seconds or in milliseconds.
 *
 * A value below ten billion is read as seconds and scaled, so a server that
 * switches units produces a date in 1970 rather than a plausible-looking one.
 */
function asTimestamp(value: unknown): number | null {
  const numeric = numberOrNull(value);
  if (numeric === null) return null;
  return numeric < 10_000_000_000 ? numeric * 1000 : numeric;
}

function readWindow(record: Record<string, unknown>, window: GlmWindow['window']): GlmWindow {
  const usedPercent = readBoundedNumber(record['percentage'], 0, 100);
  const total = numberOrNull(record['usage']);
  const used = numberOrNull(record['currentValue']);
  const remaining = numberOrNull(record['remaining']);
  const resetAt = asTimestamp(record['nextResetTime']);
  if (usedPercent !== undefined) {
    return {
      window,
      remainingPercent: clampPercent(100 - usedPercent),
      remainingPercentSource: 'field',
      resetAt,
      total,
      used,
      remaining,
    };
  }
  if (total !== null && total > 0 && remaining !== null) {
    return {
      window,
      remainingPercent: clampPercent((remaining / total) * 100),
      remainingPercentSource: 'computed',
      resetAt,
      total,
      used,
      remaining,
    };
  }
  return {
    window,
    remainingPercent: null,
    remainingPercentSource: null,
    resetAt,
    total,
    used,
    remaining,
  };
}

export function readGlmPlan(body: unknown): GlmPlan {
  const envelope = asRecord(body, 'glm');
  const data = asRecord(envelope['data'], 'glm.data');
  const limits = data['limits'];
  if (!Array.isArray(limits)) throw new ShapeError('glm.data.limits');
  const level = typeof data['level'] === 'string' ? data['level'] : null;
  const windows: GlmWindow[] = [];
  for (const entry of limits) {
    const record = asRecord(entry, 'glm.data.limits[]');
    const window = windowKind(record);
    if (window === undefined) continue;
    windows.push(readWindow(record, window));
  }
  // A non-empty limits array in which nothing was recognised means the
  // window table does not match the server's plan shape. Silently painting an
  // empty quota card would be a wrong answer with no way to act on it.
  if (windows.length === 0 && limits.length > 0) throw new ShapeError('glm.data.limits');
  return { level, windows };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node scripts/run-vitest.mjs run src/providers/glm/shape.test.ts`
Expected: PASS — 16 tests.

- [ ] **Step 5: Commit**

```bash
git add src/providers/glm/shape.ts src/providers/glm/shape.test.ts
git commit -m "feat: parse the GLM Coding Plan quota"
```

### Task 9: The GLM provider

**Files:**

- Create: `src/providers/glm/provider.ts`
- Create: `src/providers/glm/provider.test.ts`
- Modify: `src/providers/endpoints.json`

**Interfaces:**

- Consumes: `ENDPOINTS`, `ORIGINS` from `../endpoints`; `FOREIGN_CREDENTIAL_ERROR`, `foreignCredentialVendor` from `../credentialShape`; `readGlmEnvelope`, `readGlmPlan` from `./shape`.
- Produces: `GlmProvider`, a `QuotaProvider` whose id is `'glm'`.

- [ ] **Step 1: Write the failing test**

Create `src/providers/glm/provider.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { GlmProvider } from './provider';
import type { HttpClient, JsonResult } from '../../core/http';
import type { SecretReader } from '../../core/types';

function secretReader(values: Record<string, string>): SecretReader {
  return { read: async (providerId, credential) => values[`${providerId}:${credential}`] };
}

function httpClient(result: JsonResult): HttpClient {
  return { getJson: vi.fn().mockResolvedValue(result) } as unknown as HttpClient;
}

const PLAN_BODY = {
  code: 200,
  msg: 'ok',
  success: true,
  data: {
    level: 'lite',
    limits: [
      {
        type: 'CREDIT_LIMIT',
        unit: 3,
        number: 5,
        usage: 2000,
        currentValue: 412,
        remaining: 1587,
        percentage: 20,
        nextResetTime: 1_800_000_000_000,
      },
    ],
  },
};

describe('GlmProvider', () => {
  it('is not configured without an api key', async () => {
    const provider = new GlmProvider(
      httpClient({ ok: false, error: { kind: 'unknown', message: 'error.unknown' } }),
    );
    expect((await provider.connect(secretReader({}))).kind).toBe('not-configured');
  });

  it('is ready with only an api key', async () => {
    const provider = new GlmProvider(httpClient({ ok: true, body: PLAN_BODY }));
    const connection = await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    expect(connection).toEqual({ kind: 'ready', capabilities: ['glm.plan'] });
  });

  it('queries the quota limit endpoint with the bare key', async () => {
    const urls: string[] = [];
    const headers: Array<Record<string, string> | undefined> = [];
    const http = {
      getJson: vi.fn(async (url: string, options?: { headers?: Record<string, string> }) => {
        urls.push(url);
        headers.push(options?.headers);
        return { ok: true, body: PLAN_BODY };
      }),
    } as unknown as HttpClient;
    const provider = new GlmProvider(http);
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    await provider.fetchSnapshot(new AbortController().signal);

    expect(urls).toEqual(['https://open.bigmodel.cn/api/monitor/usage/quota/limit']);
    expect(headers[0]?.['Authorization']).toBe('a.b');
  });

  it('reads the plan', async () => {
    const provider = new GlmProvider(httpClient({ ok: true, body: PLAN_BODY }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(Object.keys(snapshot.capabilities)).toEqual(['glm.plan']);
    expect(snapshot.capabilities['glm.plan']?.kind).toBe('ok');
  });

  it('reports the authentication codes as an authentication failure', async () => {
    const provider = new GlmProvider(httpClient({ ok: true, body: { code: 1000, msg: 'x' } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.auth' },
    });
  });

  it('reports the no-plan answer as unsupported', async () => {
    const provider = new GlmProvider(httpClient({ ok: true, body: { code: 500, msg: 'x' } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'unsupported',
      reason: 'the account has no coding plan',
    });
  });

  it('names the provider a foreign credential belongs to', async () => {
    const provider = new GlmProvider(
      httpClient({ ok: true, body: { code: 200, data: { limits: [] } } }),
    );
    await provider.connect(secretReader({ 'glm:api-key': 'sk-cp-token-plan-key' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toEqual({
      kind: 'failed',
      error: { kind: 'auth', message: 'error.foreignKey.minimax' },
    });
  });

  it('reports a drifted payload as malformed rather than throwing', async () => {
    const provider = new GlmProvider(httpClient({ ok: true, body: { code: 200, data: {} } }));
    await provider.connect(secretReader({ 'glm:api-key': 'a.b' }));
    const snapshot = await provider.fetchSnapshot(new AbortController().signal);
    expect(snapshot.capabilities['glm.plan']).toMatchObject({
      kind: 'failed',
      error: { kind: 'malformed' },
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/run-vitest.mjs run src/providers/glm/provider.test.ts`
Expected: FAIL — `Cannot find module './provider'`.

- [ ] **Step 3: Add the endpoint**

In `src/providers/endpoints.json`, merge three entries into the existing objects:

```json
  "origins": {
    "glm": "https://open.bigmodel.cn"
  },
  "endpoints": {
    "glm.plan": "/api/monitor/usage/quota/limit"
  },
  "credentials": {
    "glm": {
      "apiKeyEnv": "GLM_API_KEY"
    }
  }
```

The origin key is `glm`, not `glm-cn`: the extension has one GLM region, and the other origin keys name a role (`deepseek-api`, `qwen-auth`).

- [ ] **Step 4: Write the provider**

Create `src/providers/glm/provider.ts`:

```ts
import type { HttpClient } from '../../core/http';
import type {
  CapabilityDescriptor,
  CapabilityState,
  ConnectionState,
  NormalizedError,
  ProviderCapabilities,
  ProviderSnapshot,
  QuotaProvider,
  SecretReader,
} from '../../core/types';
import { SHANGHAI, type RangeId } from '../../core/time';
import { ENDPOINTS, ORIGINS } from '../endpoints';
import { FOREIGN_CREDENTIAL_ERROR, foreignCredentialVendor } from '../credentialShape';
import { readGlmEnvelope, readGlmPlan } from './shape';

const CAPABILITIES: readonly CapabilityDescriptor[] = [
  { id: 'glm.plan', titleKey: 'capability.glm.plan', credential: 'api-key', required: true },
];

export class GlmProvider implements QuotaProvider {
  readonly id = 'glm' as const;
  readonly displayName = 'GLM';
  private apiKey: string | undefined;

  constructor(private readonly http: HttpClient) {}

  getCapabilities(): ProviderCapabilities {
    return { capabilities: CAPABILITIES };
  }

  async connect(secrets: SecretReader): Promise<ConnectionState> {
    this.apiKey = await secrets.read(this.id, 'api-key');
    if (this.apiKey === undefined) return { kind: 'not-configured' };
    return { kind: 'ready', capabilities: CAPABILITIES.map((capability) => capability.id) };
  }

  async fetchSnapshot(
    signal: AbortSignal,
    range: RangeId = 'last7',
    timeZone: string = SHANGHAI,
  ): Promise<ProviderSnapshot> {
    const fetchedAt = new Date().toISOString();
    const capabilities: Record<string, CapabilityState> = {};
    capabilities['glm.plan'] = await this.fetchPlan(fetchedAt, signal);
    return { providerId: this.id, fetchedAt, capabilities };
  }

  dispose(): void {
    this.apiKey = undefined;
  }

  /**
   * A credential that belongs to another provider is rejected here as well,
   * and the rejection names the provider the key actually belongs to.
   */
  private credentialError(fallback: NormalizedError): NormalizedError {
    if (this.apiKey === undefined) return fallback;
    const vendor = foreignCredentialVendor(this.apiKey, 'glm');
    if (vendor === undefined) return fallback;
    return { kind: 'auth', message: FOREIGN_CREDENTIAL_ERROR[vendor] };
  }

  private async fetchPlan(fetchedAt: string, signal: AbortSignal): Promise<CapabilityState> {
    if (this.apiKey === undefined) return { kind: 'unconfigured', reason: 'missing api key' };
    const result = await this.http.getJson(`${ORIGINS['glm']}${ENDPOINTS['glm.plan']}`, {
      // The key goes out bare: the vendor's client sends it that way, and the
      // `bearer` option would add a `Bearer ` prefix it does not use.
      headers: { Authorization: this.apiKey },
      signal,
    });
    if (!result.ok) return { kind: 'failed', error: this.credentialError(result.error) };
    try {
      const envelope = readGlmEnvelope(result.body);
      if (envelope.kind === 'auth') {
        return {
          kind: 'failed',
          error: this.credentialError({ kind: 'auth', message: 'error.auth' }),
        };
      }
      if (envelope.kind === 'unsupported') {
        return { kind: 'unsupported', reason: 'the account has no coding plan' };
      }
      return { kind: 'ok', fetchedAt, data: readGlmPlan(result.body) };
    } catch {
      return { kind: 'failed', error: { kind: 'malformed', message: 'error.malformed' } };
    }
  }
}
```

The `reason` strings are English — `npm run check:i18n` fails on a Han character in a production source.

- [ ] **Step 5: Run the test to verify it passes**

Run: `node scripts/run-vitest.mjs run src/providers/glm/provider.test.ts`
Expected: PASS — 8 tests.

- [ ] **Step 6: Run the type check**

Run: `npm run typecheck`
Expected: **an error** — `'glm'` is not yet a `ProviderId`, so `GlmProvider` does not satisfy `QuotaProvider`. That is the expected state; Task 10 registers the id.

**Do not commit in this state.** Leave `src/providers/glm/provider.ts`, `src/providers/glm/provider.test.ts` and the `endpoints.json` change in the working tree; Task 10 commits them together with the id registration.

### Task 10: Register GLM and wire it into every surface

**Files:**

- Modify: `src/core/types.ts`, `src/core/settings.ts`
- Modify: `src/providers/credentialShape.ts`, `src/providers/registry.ts`
- Modify: `src/presentation/display.ts`, `src/presentation/statusBar.ts`, `src/presentation/tooltip.ts`, `src/presentation/overview/model.ts`, `src/presentation/dashboard/viewModel.ts`, `src/presentation/quickPickFallback.ts`
- Modify: `src/presentation/credentials.ts`, `src/presentation/onboarding.ts`, `src/presentation/commands.ts`, `src/extension.ts`
- Modify: `package.json`, `package.nls.json`, `package.nls.zh-cn.json`, `package.nls.zh-tw.json`
- Modify: `mcp/src/credentials.ts`
- Test: `src/core/types.test.ts`, `src/core/settings.test.ts`, `src/providers/registry.test.ts`, `src/providers/credentialShape.test.ts`, `src/presentation/statusBar.test.ts`, `src/presentation/tooltip.test.ts`, `src/presentation/overview/model.test.ts`, `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/quickPickFallback.test.ts`, `src/presentation/credentials.test.ts`, `src/presentation/onboarding.test.ts`, `src/presentation/commands.test.ts`, `mcp/src/credentials.test.ts`, `mcp/src/quota.test.ts`

**Why this is one task:** `PROVIDER_IDS` is a closed union, so every `Record<ProviderId, …>` map and every `if (id === 'glm')` branch fails to compile until the id exists. The change is atomic in the type system, so it is atomic in the commit.

- [ ] **Step 1: Register the id**

`src/core/types.ts`:

```ts
export const PROVIDER_IDS = ['minimax-cn', 'minimax-global', 'deepseek', 'qwen', 'glm'] as const;
```

`src/core/settings.ts`:

```ts
const DEFAULT_ORDER: ProviderId[] = ['minimax-cn', 'minimax-global', 'deepseek', 'qwen', 'glm'];
```

- [ ] **Step 2: Update the exact-array tests**

`src/core/types.test.ts`:

```ts
  it('enumerates exactly the five providers', () => {
    expect(PROVIDER_IDS).toEqual(['minimax-cn', 'minimax-global', 'deepseek', 'qwen', 'glm']);
  });
```

`src/providers/registry.test.ts`:

```ts
    expect(providers.map((provider) => provider.id)).toEqual([
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen',
      'glm',
    ]);
```

`src/core/settings.test.ts` — the default-order assertion gains `'glm'`.

- [ ] **Step 3: Add the credential shape**

`src/providers/credentialShape.ts`:

```ts
export type CredentialVendor = 'minimax' | 'deepseek' | 'qwen' | 'glm';
```

in `CREDENTIAL_SHAPES`:

```ts
  { vendor: 'glm', pattern: /^[0-9a-f]{32}\.[A-Za-z0-9]{16,}$/i },
```

in the two records:

```ts
export const FOREIGN_CREDENTIAL_PROMPT: Record<CredentialVendor, MessageKey> = {
  minimax: 'credentials.foreignKey.minimax',
  deepseek: 'credentials.foreignKey.deepseek',
  qwen: 'credentials.foreignKey.qwen',
  glm: 'credentials.foreignKey.glm',
};

export const FOREIGN_CREDENTIAL_ERROR: Record<CredentialVendor, MessageKey> = {
  minimax: 'error.foreignKey.minimax',
  deepseek: 'error.foreignKey.deepseek',
  qwen: 'error.foreignKey.qwen',
  glm: 'error.foreignKey.glm',
};
```

The GLM pattern cannot collide with the other three: MiniMax's keys start `sk-cp-`/`sk-api-`, Qwen's `sk-sp-`, and DeepSeek's is `sk-` plus 32 hex characters with no dot.

- [ ] **Step 4: Instantiate the provider**

`src/providers/registry.ts`:

```ts
import { GlmProvider } from './glm/provider';
...
    new GlmProvider(http),
```

- [ ] **Step 5: Fill the provider-keyed maps**

`src/presentation/display.ts`:

```ts
const PROVIDER_DISPLAY_NAMES: Record<ProviderId, string> = {
  'minimax-cn': 'MiniMax CN',
  'minimax-global': 'MiniMax Global',
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
  glm: 'GLM',
};
```

`src/presentation/statusBar.ts`:

```ts
const SEGMENT_LABEL: Record<ProviderId, MessageKey> = {
  'minimax-cn': 'statusBar.segment.minimaxCn',
  'minimax-global': 'statusBar.segment.minimaxGlobal',
  deepseek: 'statusBar.segment.deepseek',
  qwen: 'statusBar.segment.qwen',
  glm: 'statusBar.segment.glm',
};
```

and in `SHORT_ERROR_LABEL`:

```ts
  'error.foreignKey.glm': 'statusBar.error.foreignKey',
```

`src/presentation/tooltip.ts`:

```ts
const REGION: Record<ProviderId, MessageKey | ''> = {
  'minimax-cn': 'tooltip.region.domestic',
  'minimax-global': 'tooltip.region.international',
  deepseek: '',
  qwen: '',
  glm: '',
};

const TIP_CAPABILITIES: Record<ProviderId, readonly string[]> = {
  'minimax-cn': ['minimax.plan', 'minimax.subscription', 'minimax.accountBalance'],
  'minimax-global': ['minimax.plan', 'minimax.subscription', 'minimax.accountBalance'],
  deepseek: ['deepseek.balance'],
  qwen: ['qwen.accountBalance', 'qwen.tokenPlan', 'qwen.tokenPlanSubscription'],
  glm: ['glm.plan'],
};

const CAPABILITY_TITLE: Record<string, MessageKey> = {
  // … the existing entries …
  'glm.plan': 'capability.glm.plan',
};
```

`src/presentation/dashboard/viewModel.ts`:

```ts
const ACCENT: Record<ProviderId, ProviderAccent> = {
  'minimax-cn': { light: '#1baf7a', dark: '#199e70' },
  'minimax-global': { light: '#1baf7a', dark: '#199e70' },
  deepseek: { light: '#2a78d6', dark: '#3987e5' },
  qwen: { light: '#eb6834', dark: '#d95926' },
  glm: { light: '#c026d3', dark: '#d946ef' },
};
```

`mcp/src/credentials.ts`:

```ts
  glm: { 'api-key': CREDENTIAL_ENV.glm.apiKeyEnv },
```

- [ ] **Step 6: Add the GLM adapter**

In `src/presentation/display.ts`:

```ts
import type { GlmPlan } from '../providers/glm/shape';
import type { QuotaWindowView } from './quotaWindow';

/**
 * GLM's quota windows, as the shared view.
 *
 * The two credit pools are shares. The MCP allowance is a count of tool
 * calls, so it carries a `quantity` and no share: it never draws a quota
 * bar and never competes with a credit pool for the tone.
 */
export function glmQuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
  if (plan === undefined) return [];
  return plan.windows.map((window) => ({
    key: window.window,
    label:
      window.window === 'weekly'
        ? t('tooltip.window.weekly')
        : window.window === 'toolMonthly'
          ? t('dashboard.glm.mcpQuota')
          : t('tooltip.window.fiveHour'),
    shortLabel:
      window.window === 'weekly'
        ? t('statusBar.window.weekly')
        : window.window === 'toolMonthly'
          ? t('dashboard.glm.mcpQuota')
          : t('statusBar.window.fiveHour'),
    remainingPercent: window.window === 'toolMonthly' ? null : window.remainingPercent,
    quantity:
      window.window === 'toolMonthly' && window.remaining !== null && window.total !== null
        ? {
            remaining: window.remaining,
            total: window.total,
            label: `${window.remaining}/${window.total} ${t('tooltip.times')}`,
          }
        : null,
    unlimited: false,
    blocked: false,
    resetAt: window.resetAt,
    rolling: window.window === 'fiveHour',
  }));
}

/** GLM's credit pools — the two windows whose share competes for the tone. */
export function glmCreditWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] {
  return glmQuotaWindows(snapshot, t).filter((window) => window.quantity === null);
}
```

- [ ] **Step 7: Add the status bar branch**

In `src/presentation/statusBar.ts`, `MAX_STATUS_BAR_SEGMENTS` moves from `3` to `4` — MiniMax's two ids share one slot, so four provider families occupy three slots today, and GLM makes four.

In `segmentTone()`, before the fallthrough:

```ts
  if (id === 'glm') {
    const window = pickTightestWindow(glmCreditWindows(snapshot, t));
    if (window !== undefined && window.remainingPercent !== null) {
      return quotaTone(window.remainingPercent, warningThresholdPercent);
    }
    return 'warning';
  }
```

`segmentTone` gains a `t: Translator` parameter and both call sites pass it.

In `renderStatusBarSegments()`, before the MiniMax fallthrough:

```ts
    if (id === 'glm') {
      const parts = quotaWindowParts(glmCreditWindows(snapshot, t), now, t);
      if (parts.length === 0) {
        const state = unavailableState(snapshot, t);
        return { id, text: `${label} ${state.icon} ${state.label}`, tone };
      }
      const window = pickTightestWindow(glmCreditWindows(snapshot, t));
      const icon =
        window === undefined || window.remainingPercent === null
          ? STATUS_ICON.positive
          : STATUS_ICON[quotaTone(window.remainingPercent, warningThresholdPercent)];
      const stale = staleMarker([snapshot.capabilities['glm.plan']], t);
      return { id, text: `${label} ${icon} ${parts.join(' · ')}${stale}`, tone };
    }
```

- [ ] **Step 8: Add the hover card branch**

In `src/presentation/tooltip.ts`, in `providerRows()`, before the MiniMax block:

```ts
  if (id === 'glm') {
    let rows = '';
    const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
    if (plan !== undefined) {
      rows += `<tr><td colspan="4">${escapeHtml(t('capability.glm.plan'))}</td></tr>`;
      if (plan.level !== null) {
        rows +=
          `<tr><td>${escapeHtml(t('dashboard.glm.planName'))}</td>` +
          `<td>${escapeHtml(plan.level)}</td><td></td><td></td></tr>`;
      }
      for (const window of glmQuotaWindows(snapshot, t)) {
        // The shared row handles both kinds: a share draws the track, a
        // count prints its value and draws nothing.
        const row = quotaWindowRow(window, t, warningThresholdPercent, now);
        if (row !== '') rows += row;
      }
    }
    if (rows.length > 0) return rows + stateRows(id, snapshot, t);
  }
```

- [ ] **Step 9: Make the hover card agree with the status bar**

In `src/presentation/tooltip.ts`, the card filter drops a provider whose capabilities are all `unconfigured` or `unsupported`. A GLM account without a Coding Plan would then have no hover card while its status bar segment read `GL ⊘ 不支持`. Change the filter to admit a provider that has an `unsupported` capability:

```ts
function hasUsableConfiguration(snapshot: ProviderSnapshot | undefined): snapshot is ProviderSnapshot {
  if (snapshot === undefined) return false;
  const states = Object.values(snapshot.capabilities);
  if (states.length === 0) return false;
  // An unsupported capability still deserves a card: the status bar says
  // "not supported", and the card has to agree with it.
  return states.some((state) => state.kind !== 'unconfigured');
}
```

No existing provider reports `unsupported`, so this changes no existing rendering.

- [ ] **Step 10: Add the tree branch**

In `src/presentation/overview/model.ts`:

```ts
function glmItem(options: OverviewOptions): OverviewItem {
  const snapshot = options.snapshots.glm;
  const status = primaryStatus(snapshot, 'glm.plan', options.t);
  const windows = glmCreditWindows(snapshot, options.t);
  const tightest = pickTightestWindow(windows);
  const children: OverviewItem[] = [];

  const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
  if (plan?.level != null) {
    children.push({
      id: 'provider:glm:plan',
      label: options.t('dashboard.glm.planName'),
      description: plan.level,
      tooltip: detailTooltip(options.t('dashboard.glm.planName'), plan.level),
      state: 'muted',
      stateLabel: '',
      action: null,
      children: [],
    });
  }
  children.push(...quotaWindowChildren('glm', windows, options));

  let state = status.state;
  let stateLabel = status.label;
  let description = stateDescription(status);
  if (tightest?.remainingPercent !== null && tightest?.remainingPercent !== undefined) {
    const percent = Math.round(tightest.remainingPercent);
    const quota = quotaRow(tightest.label, percent, options.warningThresholdPercent, options.t);
    if (status.state === 'positive') {
      state = quota.state;
      stateLabel = quota.stateLabel;
      description = `${tightest.label} ${percent}%`;
    }
  }
  return providerItem(
    'glm',
    providerDisplayName('glm'),
    state,
    stateLabel,
    description,
    children,
    options,
    status.detail,
  );
}
```

and in `buildOverviewItems()`:

```ts
    if (id === 'deepseek') return deepSeekItem(options);
    if (id === 'qwen') return qwenItem(options);
    if (id === 'glm') return glmItem(options);
    throw new Error(`no overview item for provider ${id}`);
```

- [ ] **Step 11: Add the dashboard branch**

In `src/presentation/dashboard/viewModel.ts`:

```ts
function glmMeters(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
  warningThresholdPercent: number,
  timeZone: string,
  now: number,
): QuotaMeter[] {
  // The shared meter handles both kinds: a share gets a track, a count gets
  // `trackless: true` and no percentage to compete with a credit pool.
  return glmQuotaWindows(snapshot, t).map((window) =>
    quotaWindowMeter(window, t, warningThresholdPercent, timeZone, now),
  );
}
```

concat it in `buildDashboardModel()`:

```ts
      .concat(glmMeters(snapshot, t, warningThresholdPercent, timeZone, now));
```

The `liveQuotas` filter needs no change: a count meter has `percent: null`, and the filter already
requires a non-null percentage.

in `providerAccountValue()`:

```ts
  if (id === 'minimax-cn' || id === 'minimax-global' || id === 'glm') return null;
```

in `providerDetails()`:

```ts
  if (id === 'glm') {
    const plan = capabilityValue<GlmPlan>(snapshot, 'glm.plan');
    if (plan?.level != null) {
      details.push({
        label: t('dashboard.glm.planName'),
        value: plan.level,
      });
    }
  }
```

and in the `note` chain:

```ts
            : id === 'qwen'
              ? t('dashboard.qwen.unsupportedDetail')
              : id === 'glm'
                ? t('dashboard.glm.balanceConsoleOnly')
                : null,
```

- [ ] **Step 12: Add the fallback branch**

In `src/presentation/quickPickFallback.ts`, after the MiniMax windows check and before the failed check:

```ts
    const glmWindow = pickTightestWindow(glmCreditWindows(snapshot, t));
    if (glmWindow !== undefined && glmWindow.remainingPercent !== null) {
      return {
        label: providerDisplayName(id),
        description: `${Math.round(glmWindow.remainingPercent)}%`,
      };
    }
```

The `?? 0` of the existing line is not copied: an unknown share reads `—`.

- [ ] **Step 13: Add the credential flow**

`src/presentation/credentials.ts`:

```ts
export async function configureGlm(store: SecretStore, t: Translator): Promise<void> {
  const existingApiKey = await store.read('glm', 'api-key');
  const apiKey = await askSecret({
    title: t('credentials.glm.apiKey'),
    placeHolder: t('credentials.glm.apiKeyPlaceholder'),
    prompt: t('credentials.glm.apiKeyPrompt'),
    ...(existingApiKey !== undefined ? { existing: existingApiKey } : {}),
    validateInput: (value) => {
      if (value.trim().length === 0) return t('credentials.glm.apiKeyRequired');
      return foreignCredentialMessage(value, 'glm', t);
    },
  });
  if (apiKey !== undefined && apiKey.length > 0) {
    await store.write('glm', 'api-key', apiKey);
  }
}
```

and in `CLEARABLE_CREDENTIALS`:

```ts
  { providerId: 'glm', credential: 'api-key', labelKey: 'credentials.glm.apiKey' },
```

`src/presentation/onboarding.ts`:

```ts
export interface CredentialWriter {
  configureMiniMax(providerId: 'minimax-cn' | 'minimax-global'): Promise<void>;
  configureDeepSeek(): Promise<void>;
  configureGlm(): Promise<void>;
  loginQwen(): Promise<void>;
}
```

`CHOICES` gains `{ id: 'glm', label: providerDisplayName('glm') }`, `SUMMARY_PROVIDERS` gains `'glm'`, and the dispatch gains a branch before the `else`:

```ts
  } else if (picked.id === 'glm') {
    await writer.configureGlm();
  } else {
    await writer.configureMiniMax(picked.id);
  }
```

Without that branch the `else` narrows to `'minimax-cn' | 'minimax-global' | 'glm'` and the build fails — the compiler is the backstop, but the branch still has to be written.

`src/presentation/commands.ts`:

```ts
export interface CommandHandlers {
  // … the existing handlers …
  configureGlm(): Promise<void>;
}

  const configureGlm = vscode.commands.registerCommand('quotaDeck.configureGlm', () =>
    handlers.configureGlm(),
  );
```

and add `configureGlm` to the returned disposable array.

`src/extension.ts` — in the `writer` object:

```ts
    configureGlm: async (): Promise<void> => {
      await configureGlm(secrets, t);
      await reconnect('glm');
      await refreshAll();
    },
```

in the `registerCommands({...})` call:

```ts
      configureGlm: async () => {
        await writer.configureGlm();
      },
```

and import `configureGlm` from `./presentation/credentials`.

`package.json` — in `contributes.commands`, after the `quotaDeck.loginQwen` entry:

```json
      {
        "command": "quotaDeck.configureGlm",
        "title": "%command.configureGlm.title%",
        "category": "QuotaDeck CN"
      },
```

and in `contributes.menus.commandPalette`:

```json
        {
          "command": "quotaDeck.configureGlm",
          "when": "true"
        },
```

`package.nls.json`:

```json
  "command.configureGlm.title": "Configure GLM Quota (API Key)",
```

`package.nls.zh-cn.json`:

```json
  "command.configureGlm.title": "配置 GLM 额度（API 密钥）",
```

`package.nls.zh-tw.json`:

```json
  "command.configureGlm.title": "設定 GLM 額度（API 金鑰）",
```

- [ ] **Step 14: Run the whole suite**

Run: `npm test`
Expected: PASS. Update the tests that assert an exact provider list — `src/presentation/switcher.test.ts`, `src/presentation/health.test.ts`, `src/presentation/display.test.ts`, `src/presentation/commands.test.ts`, `src/presentation/credentials.test.ts`, `src/presentation/onboarding.test.ts`, `src/presentation/dashboard/protocol.test.ts`, `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/overview/provider.test.ts`, `src/test/helpers/fixture.test.ts`, `mcp/src/credentials.test.ts`, `mcp/src/quota.test.ts`.

- [ ] **Step 15: Run the type check and the locale checks**

Run: `npm run typecheck && npm run check:locales && npm run check:i18n`
Expected: no errors.

- [ ] **Step 16: Commit**

```bash
git add src/core/types.ts src/core/settings.ts src/providers src/presentation src/extension.ts package.json package.nls.json package.nls.zh-cn.json package.nls.zh-tw.json mcp/src/credentials.ts
git commit -m "feat: add the GLM Coding Plan quota"
```

### Task 11: The manifest settings and the manifest strings

**Files:**

- Modify: `package.json`
- Modify: `package.nls.json`, `package.nls.zh-cn.json`, `package.nls.zh-tw.json`
- Test: `scripts/settings.test.ts` (no edit needed), `scripts/locales.test.ts`

**Interfaces:**

- Produces: the `providerOrder` and `primaryProvider` enums that accept `glm`, and the manifest strings a shopper reads.

- [ ] **Step 1: Extend the two enums**

`package.json`, `quotaDeck.statusBar.primaryProvider`:

```json
        "quotaDeck.statusBar.primaryProvider": {
          "type": "string",
          "enum": [
            "minimax-cn",
            "minimax-global",
            "deepseek",
            "qwen",
            "glm"
          ],
          "enumDescriptions": [
            "%config.primaryProvider.minimaxCn%",
            "%config.primaryProvider.minimaxGlobal%",
            "%config.primaryProvider.deepseek%",
            "%config.primaryProvider.qwen%",
            "%config.primaryProvider.glm%"
          ],
```

`package.json`, `quotaDeck.statusBar.providerOrder` — `maxItems` moves from `4` to `5`, and the items enum and the default both gain `glm`:

```json
          "maxItems": 5,
          "uniqueItems": true,
          "items": {
            "type": "string",
            "enum": [
              "minimax-cn",
              "minimax-global",
              "deepseek",
              "qwen",
              "glm"
            ]
          },
          "default": [
            "minimax-cn",
            "minimax-global",
            "deepseek",
            "qwen",
            "glm"
          ],
```

`maxItems: 5` is the manifest's own number and it is not the status bar's segment cap, which is `MAX_STATUS_BAR_SEGMENTS` and moved from 3 to 4 in Task 10. Two different numbers in two different files.

- [ ] **Step 2: Add `config.primaryProvider.glm` to the three bundles**

`package.nls.json`:

```json
  "config.primaryProvider.glm": "GLM Coding Plan quota.",
```

`package.nls.zh-cn.json`:

```json
  "config.primaryProvider.glm": "GLM Coding Plan 额度。",
```

`package.nls.zh-tw.json`:

```json
  "config.primaryProvider.glm": "GLM Coding Plan 額度。",
```

- [ ] **Step 3: Correct the two segment-count descriptions**

Six strings across the three bundles mention the cap; the third key of each bundle,
`config.statusBarMode.focused`, mentions no count and is left alone.

`package.nls.json:35` — "three segments" → "four segments":

```json
  "config.statusBarMode.description": "`All providers` shows every configured provider family; the status bar keeps at most four segments and combines MiniMax CN/Global into one slot. `Primary only` shows exactly the primary provider below. The legacy `focused` value means `Primary only`; it is unrelated to whether the window is focused.",
```

`package.nls.json:36`:

```json
  "config.statusBarMode.all": "Show all configured providers (up to four status bar segments).",
```

`package.nls.zh-cn.json:35` — the digit `3` becomes `4`, matching that bundle's own convention:

```json
  "config.statusBarMode.description": "`全部服务商`显示所有已配置的服务商系列；状态栏最多保留 4 段，并将 MiniMax 国内版与国际版合并为一个位置。`仅主服务商`只显示下方指定的主服务商。旧配置值 `focused` 表示“仅主服务商”，与窗口是否聚焦无关。",
```

`package.nls.zh-cn.json:36`:

```json
  "config.statusBarMode.all": "显示所有已配置的服务商（状态栏最多 4 段）。",
```

`package.nls.zh-tw.json:35` — the character `三` becomes `四`:

```json
  "config.statusBarMode.description": "`All providers` 顯示所有已設定的供應商；狀態列最多保留四個區段，並將 MiniMax 國內/國際合併為一個位置。`Primary only` 只顯示下方的首要供應商。舊值 `focused` 等同 `Primary only`，與視窗是否取得焦點無關。",
```

`package.nls.zh-tw.json:36`:

```json
  "config.statusBarMode.all": "顯示所有已設定的供應商（最多四個狀態列區段）。",
```

- [ ] **Step 4: Put GLM in the manifest's own copy of the provider list**

`package.nls.json:2`:

```json
  "extension.displayName": "MiniMax DeepSeek Qwen GLM Quota Monitor & Usage Tracker — QuotaDeck CN",
```

`package.nls.zh-cn.json:2`:

```json
  "extension.displayName": "MiniMax DeepSeek Qwen GLM 额度监控与用量追踪 — QuotaDeck CN",
```

`package.nls.zh-tw.json:2`:

```json
  "extension.displayName": "MiniMax DeepSeek Qwen GLM 額度監控與用量追蹤 — QuotaDeck CN",
```

GLM goes **after "Qwen" and before "Quota Monitor"**: the product names stay at the front and the
category phrases stay contiguous, which is the rule the Marketplace's ranking follows.

`extension.description` names the providers in prose in all three bundles — add GLM to the list.

- [ ] **Step 5: Update the manifest's hardcoded prose**

Two strings in `package.json` are English prose rather than `%placeholder%`s, so
`npm run check:locales` will not flag them — they are edited by hand:

- `package.json` `contributes.viewsWelcome[].contents`: `"No provider is configured yet.\n\n[Configure providers](command:quotaDeck.configureProviders)\n[Sign in to Qianwen AI](command:quotaDeck.loginQwen)"` — the wording stays as it is; it names commands, not providers, and both commands still exist.
- `package.json` `contributes.walkthroughs[].steps[].content` for `quotaDeck.step.connect`: `"Configure MiniMax, DeepSeek or sign in to Qianwen AI. Credentials go to Secret Storage, never to settings.\n\n[Configure providers](command:quotaDeck.configureProviders)"` — becomes `"Configure MiniMax, DeepSeek or GLM, or sign in to Qianwen AI. Credentials go to Secret Storage, never to settings.\n\n[Configure providers](command:quotaDeck.configureProviders)"`.

The walkthrough's own `walkthrough.description` and `walkthrough.step.connect.description` come from the nls bundles and gain GLM in all three.

- [ ] **Step 6: Verify**

Run: `npm run check:locales && npm test`
Expected: no errors. `scripts/settings.test.ts` needs no edit — it pins the *set* of configuration property keys, not their enum contents.

- [ ] **Step 7: Commit**

```bash
git add package.json package.nls.json package.nls.zh-cn.json package.nls.zh-tw.json
git commit -m "feat: list GLM in the manifest"
```

### Task 12: The MCP package

**Files:**

- Modify: `mcp/src/server.ts` (the tool description)
- Modify: `mcp/README.md`

**Interfaces:**

- Produces: `GLM_API_KEY` as the MCP server's fourth way to configure a provider.

- [ ] **Step 1: Extend the tool description**

In `mcp/src/server.ts`, the `get_quota` description enumerates the environment variables it reads. Add `GLM_API_KEY` to the list.

- [ ] **Step 2: Update the MCP README**

`mcp/README.md` gains a `GLM_API_KEY` row in the JSON environment example and a row in the credentials table.

- [ ] **Step 3: Verify**

Run: `npm --prefix mcp install && npm --prefix mcp run typecheck && npm --prefix mcp test && npm --prefix mcp run build`
Expected: no errors. Then check the bundle carries no `vscode` import:

```bash
grep -n "require('vscode')\|from 'vscode'" mcp/dist/index.js && echo "FAIL" || echo "OK"
```

- [ ] **Step 4: Commit**

```bash
git add mcp/src/server.ts mcp/README.md
git commit -m "feat: report GLM quota through the MCP server"
```

### Task 13: The capture script and the endpoints test

**Files:**

- Modify: `scripts/capture-fixture.mjs`
- Modify: `scripts/endpoints.test.ts`

**Interfaces:**

- Produces: `node scripts/capture-fixture.mjs --provider glm --capability glm.plan --case standard`, and a test that catches an endpoint id the extension calls but `endpoints.json` does not define.

- [ ] **Step 1: Add the GLM branch to the capture script**

`scripts/capture-fixture.mjs` currently supports bearer auth only, and GLM sends the **bare**
key. Add a second auth kind and a GLM endpoint function:

```js
function glmEndpoints(capability) {
  const path = endpoints[capability];
  if (path === undefined) throw new Error(`unknown GLM capability: ${capability}`);
  if (capability !== 'glm.plan') {
    throw new Error(`unsupported GLM capability: ${capability}`);
  }
  return [{
    url: `${origins['glm']}${path}`,
    auth: { kind: 'raw', env: credentials.glm.apiKeyEnv },
  }];
}
```

in `specsFor()`:

```js
  if (provider === 'glm') return glmEndpoints(capability);
```

in `headersFor()`:

```js
  if (spec.auth.kind === 'raw') {
    const token = process.env[spec.auth.env];
    if (!token) throw new Error(`missing environment variable ${spec.auth.env}`);
    headers.Authorization = token;
  } else {
    throw new Error(`unsupported auth kind: ${spec.auth.kind}`);
  }
```

and a `code` check before the fixture is written, because GLM's business errors arrive inside an
HTTP 200 and the script would otherwise save `{"code":500,…}` as a fixture:

```js
  const body = bodies[0];
  if (provider === 'glm' && typeof body === 'object' && body !== null && body.code !== 200) {
    console.error(`${specs[0].url} answered code ${body.code}: ${String(body.msg)}`);
    console.error('GLM reports its errors inside an HTTP 200; refusing to write a failure as a fixture.');
    process.exit(2);
  }
```

- [ ] **Step 2: Extend the endpoints test**

`scripts/endpoints.test.ts` scans the provider sources for quoted endpoint ids with
`/(?:minimax|deepseek)\.[A-Za-z]+/` and reads two files. Both halves have to change together, or
the scan is vacuous for GLM:

```ts
    const providerSources = [
      'src/providers/minimax/provider.ts',
      'src/providers/deepseek/provider.ts',
      'src/providers/glm/provider.ts',
    ];
```

```ts
      const ids = [...source.matchAll(/'(?:minimax|deepseek|glm)\.[A-Za-z]+'/g)].map((match) =>
        match[0].slice(1, -1),
      );
```

and the origin assertion, which is a hand-written list rather than a loop, gains a line:

```ts
    expect(ORIGINS['glm']).toMatch(/^https:\/\//);
```

- [ ] **Step 3: Verify**

Run: `npm test`
Expected: PASS.

Try the capture without a key, to prove the script reads only the environment:

```bash
node scripts/capture-fixture.mjs --provider glm --capability glm.plan --case standard
```

Expected: it exits with `missing environment variable GLM_API_KEY`. **Do not** export the real key
for this check.

- [ ] **Step 4: Commit**

```bash
git add scripts/capture-fixture.mjs scripts/endpoints.test.ts
git commit -m "feat: capture the GLM quota fixture"
```

### Task 14: The README and CLAUDE.md

**Files:**

- Modify: `README.md` (the English half and the Chinese half)
- Modify: `CLAUDE.md`

- [ ] **Step 1: Update the README**

Both halves:

- the H1 names the providers — `MiniMax / DeepSeek / Qwen` gains GLM,
- the **Supported providers** table gains a GLM row: what it shows (the 5-hour and weekly credit
  pools, the monthly MCP tool allowance, the plan tier) and the credential it needs (an API key),
- the **Configure** section gains a GLM paragraph: where the key comes from (bigmodel.cn → API
  keys), that the Coding Plan quota needs an account with GLM Coding Plan enabled, and that the
  pay-as-you-go balance is readable in the console only,
- the **Getting started** step that says "Choose MiniMax CN, MiniMax Global, DeepSeek or Qwen"
  gains GLM,
- the **Features** bullet that names the providers' status bar segments gains GLM's.

- [ ] **Step 2: Update CLAUDE.md**

The Architecture section gains the provider folder in the `src/providers/` list, and a new Gotcha
records the two traps:

```markdown
- **GLM's `percentage` is the share already used.** MiniMax's
  `current_interval_remaining_percent` is the share *left*; GLM's `percentage` is the share
  *spent*, so `remainingPercent = 100 - percentage`. Copying a parser from another provider
  without inverting it renders a 20%-used pool as "20% remaining", which looks entirely
  plausible. The two credit pools are also independent — MiniMax's rule that an empty weekly
  window holds the 5-hour window back is not carried over.
- **GLM reports its errors inside an HTTP 200.** The envelope carries `code`, `msg` and
  `success`; `1000` and `1001` are the authentication codes and `500` means the account has no
  Coding Plan, which is `unsupported`, not `failed`. There is no key-accessible pay-as-you-go
  balance endpoint, so GLM has no balance row at all.
```

The `providers/` folder list gains `glm/` with a note that it owns the Coding Plan quota.

- [ ] **Step 3: Verify**

Run: `npm run check:i18n && npm test`
Expected: no errors. The README is not scanned by `check:i18n` — only `src/**` is.

- [ ] **Step 4: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: document the GLM Coding Plan quota"
```

### Task 15: The listing art

**Files:**

- Modify: `scripts/make-banner.mjs`
- Modify: `scripts/make-social-preview.mjs`
- Modify: `scripts/screenshot-demo.ts`
- Regenerate: `media/banner.png`, `.github/assets/social-preview.png`, `media/screenshots/*.png`

**Interfaces:**

- Produces: the listing images, which are generated and never hand-edited.

- [ ] **Step 1: Give the banner and the social preview a GLM entry**

`scripts/make-banner.mjs` carries a hand-copied `PALETTE` with one provider entry per provider, and
`scripts/make-social-preview.mjs` carries the matching provider list. Both gain:

```js
  glm: '#d946ef',
```

```js
  { label: 'GLM', accent: PALETTE.glm, detail: '5-hour 42% · Week 88%' },
```

- [ ] **Step 2: Give the screenshot demo a GLM snapshot**

`scripts/screenshot-demo.ts` has a `DEMO_ORDER` and a `DEMO_DASHBOARD_ORDER` plus one snapshot per
provider. Add a GLM snapshot with the two credit windows and the MCP allowance, and add `'glm'` to
`DEMO_ORDER` — the status bar and the Activity Bar tree show it.

`DEMO_DASHBOARD_ORDER` shows the three providers that fit above the fold in a 1100 × 970 frame.
Adding a fourth would push one below it, so **the dashboard screenshot keeps its three** and the
demo says so in a comment.

- [ ] **Step 3: Regenerate the images**

```bash
npm run banner
node scripts/make-social-preview.mjs
npm run screenshots
```

Expected: all three succeed and the PNGs differ from the committed ones. `npm run screenshots`
prints each file's size and fails when a file is not the expected size — the `status-tooltip`
frame is 720 × 650, and a fourth status bar segment may not fit in it. If the segment overflows,
narrow the demo's status bar order (drop one provider from `DEMO_ORDER`) rather than widening the
frame, which the release gate checks.

- [ ] **Step 4: Verify the images are the right size**

```bash
node -e "const fs=require('fs');for (const f of fs.readdirSync('media/screenshots')) console.log(f, fs.statSync('media/screenshots/'+f).size)"
```

Expected: every PNG is present and non-trivial.

- [ ] **Step 5: Commit**

```bash
git add scripts/make-banner.mjs scripts/make-social-preview.mjs scripts/screenshot-demo.ts media .github/assets
git commit -m "feat: show GLM in the listing art"
```

### Task 16: The version, the changelog and the keywords

**Files:**

- Modify: `package.json` (version, keywords)
- Modify: `package-lock.json` (version)
- Modify: `CHANGELOG.md`

**Interfaces:**

- Produces: the 0.4.25 release.

- [ ] **Step 1: Swap one keyword**

The keyword list is capped at **30 entries** and the cap is real — a 31st keyword is dropped, not
truncated. The list is at 30 today, so GLM's keyword displaces one.

`token plan` goes, `智谱` comes in:

```json
    "深度求索",
    "智谱",
    "quota",
```

`智谱` is a pure-Chinese brand name, the same class as `千问`, `百炼` and `深度求索`, which the
repository's own measurements record as each ranking the extension first for its phrase. A bare
`glm` keyword is **not** added: what earns the rank is the displayName carrying the product name,
and `glm` in the title already does that.

- [ ] **Step 2: Bump the version**

```bash
npm version 0.4.25 --no-git-tag-version
```

This moves `package.json` and `package-lock.json` together, which the release gate requires.

- [ ] **Step 3: Write the changelog entry**

`CHANGELOG.md` opens each release section with an **English summary** from 0.4.24 on, followed by
Chinese bullets:

```markdown
## 0.4.25 — 2026-12-11

**English summary** — GLM (Zhipu BigModel) joins the monitored providers: the Coding Plan's
5-hour pool, weekly pool and monthly MCP allowance, read with a plain API key. The window
rendering that MiniMax and GLM share is extracted into one module, and a machine-checked
provider contract makes the next provider a checklist rather than a hunt.

- 新增 GLM（智谱）额度监测：Coding Plan 的 5 小时额度池、每周额度池与每月 MCP 工具额度，用普通 API 密钥即可查询，不需要浏览器会话。
- GLM 没有可由 API 密钥读取的按量付费余额，因此不显示余额行；仪表盘写明余额需在智谱开放平台查看，而不是显示一个 0。
- GLM 的 `percentage` 是**已用**比例，与 MiniMax 的**剩余**比例相反，解析时取反并钳到 0–100；两个额度池彼此独立，不套用 MiniMax「周额度用尽阻塞 5 小时」的规则。
- GLM 的错误在 HTTP 200 里返回：`1000`/`1001` 是认证失败，`500` 表示账号未开通 Coding Plan，呈现为「不支持」而非「失败」。
- 抽出「额度窗口型」服务商的共享渲染模块（状态栏段落、悬停详情行、Activity Bar 子节点、仪表盘计量条），MiniMax 与 GLM 共用；四个界面里重复的窗口渲染从四处收到一处。
- 新增服务商契约守卫测试：任何服务商 id 出现在所有映射里、四个界面的派发不再有 `else` 兜底，漏掉一个界面由 CI 拦截而不是画成别家。
- 状态栏段落上限由 3 段提升到 4 段（MiniMax 国内/国际本就共用一个位置），清单里的「最多 3 段」描述同步更新。
- 商店关键词按实测取舍：去掉 `token plan`，换成 `智谱`；`GLM` 本身进标题，不占关键词位。
```

- [ ] **Step 4: Verify the release gate**

```bash
node scripts/release-gate.mjs --static
```

Expected: PASS. The gate checks that the `package.json` version, the `package-lock.json` version
and the newest `## X.Y.Z` heading in `CHANGELOG.md` agree.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json CHANGELOG.md
git commit -m "chore(release): v0.4.25"
```

### Task 17: The full verification and the package

**Files:**

- No source changes. This task verifies and packages.

- [ ] **Step 1: Run everything**

```bash
npm run typecheck
npm test
npm run build
npm run check:locales
npm run check:i18n
npm run guard:fixtures
npm --prefix mcp run typecheck
npm --prefix mcp test
npm --prefix mcp run build
```

Expected: all green.

- [ ] **Step 2: Check the MCP bundle carries no vscode import**

```bash
grep -n "require('vscode')\|from 'vscode'" mcp/dist/index.js && echo "FAIL" || echo "OK"
```

Expected: `OK`.

- [ ] **Step 3: Package**

```bash
npm run package
```

Expected: `quota-deck-0.4.25.vsix` in the repo root. `npm run package` runs the build, the locale
and i18n checks, the fixture guard, the release gate, `vsce package` and the shipped-files guard.

- [ ] **Step 4: Check what shipped**

```bash
unzip -l quota-deck-0.4.25.vsix | grep -E "tmp/|tmp-|tmp\." && echo "FAIL: scratch files shipped" || echo "OK"
```

Expected: `OK` — no scratch file from `tmp/` is in the VSIX.

- [ ] **Step 5: Report, then push and publish**

The user authorised the whole outward-facing sequence up front: once every task is done, commit,
push and publish — do not stop for another go-ahead.

```bash
git log --oneline origin/main..HEAD
git status --short
git push git@github.com:AlexMultiAgent/VSC-plugin-quota-deck.git main
git push git@github.com:AlexMultiAgent/VSC-plugin-quota-deck.git refs/tags/v0.4.25
```

The tag push runs `.github/workflows/publish.yml`, which publishes the VSIX to the Marketplace
through Trusted Publishing (`npx @vscode/vsce@4.1.1 publish --oidc`, no PAT) and to Open VSX with
the namespace-scoped `OVSX_PAT` secret. Confirm with `gh run list --workflow=publish.yml` and
`gh run watch <id> --exit-status`; `api.github.com` stays reachable here even though git over
HTTPS to `github.com:443` does not.

**The MCP package cannot be published today.** npm's 72-hour read-only hold lifts around
2026-12-13, and the first version has to be published by hand — npm only lets a trusted publisher
be configured for a package that already exists on the registry. Prepare the MCP version bump and
the `mcp-v*` tag, but do not attempt the publish until the hold lifts, and never satisfy npm's
one-time password with a recovery code: npm reads that as an account-takeover signal and puts the
account into a 72-hour read-only hold of its own.

Report the state and the evidence — the test count, the gate results, the VSIX name and size, the
publish run's outcome — and name what remains blocked and why.

