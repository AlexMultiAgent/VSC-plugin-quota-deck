# Tone thresholds, dashboard legend and history switch — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tighten the default colour thresholds, add a colour / billing-period legend to the dashboard, and hide the dashboard's historical usage section while the MiniMax ledger holds no usage record.

**Architecture:** The thresholds stay where they live today (one severity function, one settings reader, one manifest); only their values change. The history switch is derived in the MiniMax parser from the ledger rows the provider already fetches and surfaces through the dashboard view model, so no new state and no change in `extension.ts` is needed. The legend is model-carried text, composed in the view model and rendered by the webview.

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Vitest via `scripts/run-vitest.mjs`, esbuild, VS Code webview.

**Spec:** `docs/superpowers/specs/2026-12-19-tone-thresholds-dashboard-legend-design.md`

## Global Constraints

- Warning default **10 %**, accepted range **4–99** (manifest `minimum: 4`, code clamp `clamp(v, 4, 99, 10)`).
- Critical is hard-coded **≤ 3 %** (`CRITICAL_THRESHOLD_PERCENT = 3`). The warning band is `3 < percent < threshold`; nothing else changes in `quotaTone()`.
- DeepSeek amount defaults: warning **10**, critical **3**. Clamp rules unchanged (negative → 0, critical above warning → pulled down to warning).
- Never write a threshold number as a literal where a constant exists: print `warningThresholdPercent` and the exported `CRITICAL_THRESHOLD_PERCENT`.
- No Chinese string literal in a production source (`npm run check:i18n` fails). Every new UI string is a key in `src/localization/messages.ts` plus `en-us.ts`, `zh-cn.ts`, `zh-tw.ts`.
- `src/presentation/dashboard/protocol.ts` validates exact key sets. Any new model field or label key must be added to the validator in the same commit, or the webview rejects every state message.
- Run tests only through `npm test` (never `npx vitest`; see CLAUDE.md Gotchas). `scripts/` is outside `tsconfig.json`, so nothing type-checks `scripts/screenshot-demo.ts` — update it by hand.
- No MCP-bundled module may import `src/core/settings.ts`: it does `import * as vscode from 'vscode'`, and CI fails the MCP build on a `vscode` import in `mcp/dist/index.js`. That rules out `dashboard/viewModel.ts`, `display.ts`, `labels.ts`, `quotaTone.ts`, `quotaWindow.ts`, everything under `core/` that is bundled, and `providers/`.
- Commit messages use the repo's prefixes and carry **no `Co-Authored-By` trailer** (CLAUDE.md → Commits).
- Do **not** tag and do **not** push. A `v*` tag publishes to the Marketplace.
- `mcp/` is not version-bumped here; Task 6 records that its next publish needs `mcp/package.json` bumped because bundled sources change.

## Review Focus

1. Usage records that all predate the selected range (range "yesterday", last use a week ago): the section and its range buttons must stay, because the buttons are the only way to reach a wider range → Task 2 (shape test "flags a usage record that predates the selected range", view-model test "keeps the history section …").
2. A snapshot cached by 0.4.34 has no `hasAnyUsageRecord`; painted at startup it must still show the section when its range held records → Task 2 ("reads a snapshot cached before the ledger flag existed").
3. MiniMax usage fetch failed with no cached value: the section hides; it must not print "no usage records" for a failure → Task 2 ("hides the history section when the usage fetch failed").
4. A user who raised the threshold to 35 must see 35 in the legend, not 10 → Task 3 ("prints the configured warning threshold in the legend").
5. Values at the new boundaries: 10 → positive, 9 → warning, 4 → warning, 3 → critical; DeepSeek 10 → warning, 3.01 → warning, 3 → critical → Task 1.

---

### Task 1: Threshold defaults

**Files:**
- Modify: `src/presentation/quotaTone.ts`, `src/core/settings.ts`, `src/presentation/dashboard/viewModel.ts` (line 601 only), `package.json`, `package.nls.json`, `package.nls.zh-cn.json`, `package.nls.zh-tw.json`
- Test: `src/presentation/quotaTone.test.ts`, `src/core/settings.test.ts`, `src/presentation/statusBar.test.ts`

**Interfaces:**
- Produces: `export const CRITICAL_THRESHOLD_PERCENT = 3;` and `export const DEFAULT_WARNING_THRESHOLD_PERCENT = 10;` (in `quotaTone.ts` and `settings.ts` respectively) — Task 3 and Task 4 import them.

- [ ] **Step 1: Write the failing tests**

`quotaTone.test.ts` — first test asserts `quotaTone(4, 20)` → `'warning'`, `quotaTone(3, 20)` → `'critical'` (replacing the `6`/`5` pair); third test becomes `quotaTone(3, 4)` → `'critical'` and `quotaTone(4, 4)` → `'positive'`, renamed to `'keeps the critical stage below the lowest threshold'`.

`settings.test.ts` — defaults are `10`, `10`, `3`; `'statusBar.warningThresholdPercent': 1` clamps to `4`; the unparseable-critical fallback is `3`.

`statusBar.test.ts` → `'colours the DeepSeek segment by the remaining balance, not the pricing period'` asserts, with the defaults:
```ts
expect(toneFor(10.01, 'peak')).toBe('positive');
expect(toneFor(10, 'peak')).toBe('warning');
expect(toneFor(3.01, 'offPeak')).toBe('warning');
expect(toneFor(3, 'offPeak')).toBe('critical');
expect(toneFor(0, 'offPeak')).toBe('critical');
```
and its comment reads "At or below 10 is orange, at or below 3 is red."

- [ ] **Step 2: Run the three files and see them fail**

Run: `npm test -- src/presentation/quotaTone.test.ts src/core/settings.test.ts src/presentation/statusBar.test.ts`
Expected: FAIL on the changed assertions.

- [ ] **Step 3: Change the values**

- `quotaTone.ts`: `CRITICAL_THRESHOLD_PERCENT = 3`, add `export`; fix the doc comment ("red at or under 3%").
- `settings.ts`: `DEFAULT_WARNING_THRESHOLD_PERCENT = 10` (add `export`), `DEFAULT_DEEPSEEK_WARNING_AMOUNT = 10`, `DEFAULT_DEEPSEEK_CRITICAL_AMOUNT = 3`, clamp floor `11` → `4`.
- `viewModel.ts:601`: `?? 20` → `?? 10`, with a comment that it mirrors `DEFAULT_WARNING_THRESHOLD_PERCENT` in `core/settings.ts`, which this module cannot import (it is bundled into the MCP; see Global Constraints).
- `package.json`: `warningThresholdPercent` → `"minimum": 4, "default": 10`; `deepseekWarningAmount` → `"default": 10`; `deepseekCriticalAmount` → `"default": 3`.
- The three `package.nls*.json`, `config.warningThresholdPercent.description`: "5% or less" → "3% or less", "11 to 99" → "4 to 99" (zh: `5% 及以下` → `3% 及以下`, `11 到 99` → `4 到 99`; zh-tw: `5% 以下` → `3% 以下`, `支援 11 到 99` → `支援 4 到 99`). `config.deepseekWarningAmount.description`: "Default 5" → "Default 10" (`默认 5` → `默认 10`, `預設 5` → `預設 10`). `config.deepseekCriticalAmount.description`: "Default 2" → "Default 3" (`默认 2` → `默认 3`, `預設 2` → `預設 3`).

- [ ] **Step 4: Targeted tests pass, then sweep the suite**

Run: the command from Step 2. Expected: PASS.
Run: `npm run typecheck && npm test && npm run check:locales && npm run check:i18n`
Every failure now is a test that encoded an old default. For each one: if the test exists to exercise a tone, change its **input** into the new band (warning = 4–9, critical = 0–3; DeepSeek warning = 3 < x ≤ 10) so the path stays covered; if the value was incidental, change the expectation. Do not touch production logic to silence a test.
Expect fixtures with a DeepSeek balance of 5–10 (e.g. `8.05`, `10`) or a window percentage of 10–19 to flip from positive to warning in `statusBar.test.ts`, `tooltip.test.ts`, `overview/model.test.ts`, `quickPickFallback.test.ts` and any `viewModel.test.ts` case that relies on the implicit `?? 10` default (no `warningThresholdPercent` passed) — classify each one with the rule above.
Run: `npm --prefix mcp test` (the MCP renders tones through `buildDashboardModel`).
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add src/presentation/quotaTone.ts src/presentation/quotaTone.test.ts src/core/settings.ts src/core/settings.test.ts src/presentation/dashboard/viewModel.ts src/presentation/statusBar.test.ts package.json package.nls.json package.nls.zh-cn.json package.nls.zh-tw.json
git commit -m "fix: tighten the default quota and balance warning thresholds"
```

---

### Task 2: Hide the history section when the ledger holds no usage record

**Files:**
- Modify: `src/providers/minimax/shape.ts`, `src/presentation/dashboard/viewModel.ts`, `src/presentation/dashboard/protocol.ts`, `src/presentation/dashboard/webview/render.ts`
- Test: `src/providers/minimax/shape.test.ts`, `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/dashboard/protocol.test.ts`

**Interfaces:**
- Produces: `MiniMaxTokenUsage.hasAnyUsageRecord: boolean`; `DashboardModel.hasAnyHistory: boolean`.

- [ ] **Step 1: Write the failing tests**

`shape.test.ts`, in `describe('readMiniMaxTokenUsage')`:
```ts
it('flags a usage record that predates the selected range', () => {
  const records = [{ consume_token: 30, created_at: Date.parse('2026-02-20T17:00:00Z') / 1000 }];
  expect(readMiniMaxTokenUsage({ charge_records: records }, 'last7', now))
    .toMatchObject({ tokens: 0, hasUsageRecords: false, hasAnyUsageRecord: true });
});
```
Update `'aggregates the records inside the requested range'` (`toEqual`) with `hasAnyUsageRecord: true`; add `hasAnyUsageRecord: false` to the expectations of `'does not present plan purchases as Token usage'` and `'reads the captured charge records without counting a purchase as usage'`.

`viewModel.test.ts`, next to `'hides history when MiniMax returned purchases but no usage records'` (which gains `expect(model.hasAnyHistory).toBe(false)`), using the same `makeSnapshot('minimax-cn', { 'minimax.tokenUsage': { kind: 'ok', fetchedAt: 'x', data } })` shape:
```ts
it('keeps the history section when a usage record lies outside the selected range', …)
  // data: { rangeId: 'last7', tokens: 0, currency: null, hasUsageRecords: false, hasAnyUsageRecord: true }
  expect(model.hasAnyHistory).toBe(true); expect(model.hasHistoryData).toBe(false);
it('hides the history section when the ledger holds no usage record', …)
  // data: { …, hasUsageRecords: false, hasAnyUsageRecord: false }
  expect(model.hasAnyHistory).toBe(false);
it('reads a snapshot cached before the ledger flag existed', …)
  // data: { …, hasUsageRecords: true } — no hasAnyUsageRecord
  expect(model.hasAnyHistory).toBe(true);
it('hides the history section when the usage fetch failed', …)
  // 'minimax.tokenUsage': { kind: 'failed', error: { kind: 'timeout', message: 'error.timeout' } }
  expect(model.hasAnyHistory).toBe(false);
```

`protocol.test.ts`: `emptyModel()` gains `hasAnyHistory: false`. Add `'rejects a model without the history switch'` (`delete` the key from a copy → `isHostMessage(...)` is `false`).

- [ ] **Step 2: Run the three files and see them fail**

Run: `npm test -- src/providers/minimax/shape.test.ts src/presentation/dashboard/viewModel.test.ts src/presentation/dashboard/protocol.test.ts`
Expected: FAIL (missing field / `undefined`).

- [ ] **Step 3: Implement**

- `shape.ts`: add `readonly hasAnyUsageRecord: boolean;` to `MiniMaxTokenUsage` with a doc comment saying it is true for any non-purchase record with a readable timestamp wherever it falls in the fetched pages, that the dashboard hides its history section only while it is false, and that snapshots cached before the field existed carry only `hasUsageRecords`. In `readMiniMaxTokenUsage`: set `hasAnyUsageRecord = true` right after the timestamp check, **before** the range check.
- `viewModel.ts`: after the `historyTiles` loop, `const hasAnyHistory = order.some((id) => …)` over `minimax-cn` / `minimax-global` returning `usage.hasAnyUsageRecord === true || usage.hasUsageRecords === true` (tolerate the missing field — do not trust the type); return it in the model. Comment the second term as the pre-0.4.35 cache fallback.
- `protocol.ts`: add `'hasAnyHistory'` to the model's exact key list (after `'hasHistoryData'`) and `typeof value.hasAnyHistory !== 'boolean'` to the same check.
- `render.ts`: replace `if (model.ranges.length > 0)` with `if (model.hasAnyHistory)`; replace the "only way back" comment in the empty branch with one saying the section hides only while the ledger holds no usage record at all, so a record outside the selected range keeps the buttons on the page.

- [ ] **Step 4: Verify**

Run: the command from Step 2. Expected: PASS.
Run: `npm run typecheck && npm test`. A provider or MCP test that compares token-usage data with `toEqual` needs the new field added to its expected object.

- [ ] **Step 5: Commit**

```bash
git add src/providers/minimax/shape.ts src/providers/minimax/shape.test.ts src/presentation/dashboard/viewModel.ts src/presentation/dashboard/viewModel.test.ts src/presentation/dashboard/protocol.ts src/presentation/dashboard/protocol.test.ts src/presentation/dashboard/webview/render.ts
git commit -m "fix: hide the dashboard history section while the ledger holds no usage record"
```

---

### Task 3: Dashboard legend

**Files:**
- Modify: `src/localization/messages.ts`, `src/localization/en-us.ts`, `src/localization/zh-cn.ts`, `src/localization/zh-tw.ts`, `src/presentation/dashboard/viewModel.ts`, `src/presentation/dashboard/protocol.ts`, `src/presentation/dashboard/webview/render.ts`, `src/presentation/dashboard/panel.ts`
- Test: `src/presentation/dashboard/viewModel.test.ts`, `src/presentation/dashboard/protocol.test.ts`

**Interfaces:**
- Consumes: `CRITICAL_THRESHOLD_PERCENT` (Task 1).
- Produces: eight `DashboardLabels` keys — `legendTitle`, `legendPositive`, `legendWarning`, `legendCritical`, `legendPeakBadge`, `legendOffPeakBadge`, `legendPeak`, `legendOffPeak`.

- [ ] **Step 1: Write the failing tests**

`viewModel.test.ts`:
```ts
it('prints the configured warning threshold in the legend', () => {
  const model = buildDashboardModel(options({ warningThresholdPercent: 25 }));
  expect(model.labels.legendPositive).toBe('Healthy ≥ 25%');
  expect(model.labels.legendWarning).toBe('Low < 25%');
  expect(model.labels.legendCritical).toBe('Critical ≤ 3%');
  expect(buildDashboardModel(options({ t: zh })).labels.legendCritical).toBe('告急 ≤ 3%');
});
it('uses the default warning threshold when none is configured', () => {
  expect(buildDashboardModel(options()).labels.legendWarning).toBe('Low < 10%');
});
```
`protocol.test.ts`: `emptyModel().labels` gains the eight keys; add `'rejects a model without a legend label'`.

- [ ] **Step 2: Run and see them fail**

Run: `npm test -- src/presentation/dashboard/viewModel.test.ts src/presentation/dashboard/protocol.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

Keys and copy (the three tone words and the two explanations are the strings to review):
```
'dashboard.legend.title':     zh '图例'            en 'Legend'   tw '圖例'
'dashboard.legend.positive':  zh '充足'            en 'Healthy'  tw '充足'
'dashboard.legend.warning':   zh '偏低'            en 'Low'      tw '偏低'
'dashboard.legend.critical':  zh '告急'            en 'Critical' tw '告急'
'dashboard.legend.peak':      zh '高峰计费时段：DeepSeek 按高峰价计费，GLM 按标准额度扣减'
                              en 'Peak billing hours: DeepSeek charges peak prices and GLM deducts the standard credits'
                              tw '尖峰計費時段：DeepSeek 依尖峰價格計費，GLM 依標準額度扣減'
'dashboard.legend.offPeak':   zh '闲时计费：DeepSeek 按折扣价计费，GLM 扣减减半'
                              en 'Off-peak billing: DeepSeek charges discounted prices and GLM deducts half the credits'
                              tw '離峰計費：DeepSeek 依折扣價格計費，GLM 扣減減半'
```
- `DashboardLabels`: the eight keys. Builder: `legendTitle`, `legendPeak`, `legendOffPeak` from the new keys; `legendPeakBadge: t('hours.peak')`, `legendOffPeakBadge: t('hours.offPeak')`; the three tone labels are `${word} ≥ ${warningThresholdPercent}%`, `${word} < ${warningThresholdPercent}%`, `${word} ≤ ${CRITICAL_THRESHOLD_PERCENT}%`.
- `protocol.ts`: add the eight keys to `LABEL_KEYS`.
- `render.ts`: a `buildLegend(model): HTMLElement | null` appended right after the action row. Returns `null` when `model.providers.length === 0`. Row one holds three `span.legend-tone.is-positive|is-warning|is-critical`. Row two (only when some provider has `hoursLabel !== null`) holds two `span.legend-period`, each a `span.provider-state.is-hours.is-peak|is-off-peak` badge followed by the explanation. The container gets `aria-label = labels.legendTitle`.
- `panel.ts` (`DASHBOARD_STYLES`, one rule per line, after `.action-button:focus-visible`):
```
.legend { margin: -4px 0 12px; }
.legend-row { color: var(--vscode-descriptionForeground); display: flex; flex-wrap: wrap; font-size: 11px; gap: 4px 14px; }
.legend-tone { font-weight: 600; }
.legend-tone.is-positive { color: var(--vscode-testing-iconPassed); }
.legend-tone.is-warning { color: var(--vscode-charts-orange); }
.legend-tone.is-critical { color: var(--vscode-errorForeground); }
.legend-period { align-items: center; display: inline-flex; gap: 6px; }
.legend-period .provider-state { padding: 0 6px; }
```
The three tone colours are the ones `.meter-value.is-*` already uses — a comment above them says so, so a later palette change moves both.

- [ ] **Step 4: Verify**

Run: the command from Step 2. Expected: PASS.
Run: `npm run typecheck && npm test && npm run check:i18n`. Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add src/localization/messages.ts src/localization/en-us.ts src/localization/zh-cn.ts src/localization/zh-tw.ts src/presentation/dashboard/viewModel.ts src/presentation/dashboard/viewModel.test.ts src/presentation/dashboard/protocol.ts src/presentation/dashboard/protocol.test.ts src/presentation/dashboard/webview/render.ts src/presentation/dashboard/panel.ts
git commit -m "feat: explain the dashboard colours and billing periods in a legend"
```

---

### Task 4: Screenshots

**Files:**
- Modify: `scripts/screenshot-demo.ts`, `scripts/capture-screenshots.mjs` (only if the height needs it)
- Generated: `media/screenshots/*.png`

- [ ] **Step 1: Update the demo data**

- `DEMO_WARNING_THRESHOLD_PERCENT = 20` → `export const DEMO_WARNING_THRESHOLD_PERCENT = 10;` with a comment that it mirrors `DEFAULT_WARNING_THRESHOLD_PERCENT` in `src/core/settings.ts`. It stays a literal: `screenshot-demo.ts` is imported only as types today, and a runtime import of `core/settings` would pull its `vscode` import into the screenshot bundle (the alias in `capture-screenshots.mjs` covers it, but the literal is the existing pattern and has no tie to the mock).
- `cnPlan` weekly window `remainingPercent: 13` → `8`, so the listing keeps an orange example under the 10 % default (13 % is green now).
- `cnUsage`: `hasUsageRecords: true` and add `hasAnyUsageRecord: true`, so the dashboard screenshot shows populated history tiles instead of no section.

- [ ] **Step 2: Measure, then render**

Run: `node scripts/capture-screenshots.mjs --measure`
The legend adds about 40 px and the tiles about 70 px over the empty note. If the dashboard page's natural height exceeds the `dashboard` entry's `height` (970) in `TARGETS`, raise that entry to the measured height.
Run: `npm run screenshots`

- [ ] **Step 3: Look at the result**

Open `media/screenshots/dashboard.zh-CN.png` and `dashboard.en-US.png`: legend visible under the action row with green / orange / red words and the two period badges, one orange MiniMax weekly meter, history tiles present, nothing clipped, no large blank band. Open `status-tooltip.*.png`: the MiniMax segment is still the warning example. Fix the demo values or height and re-run until both hold.

- [ ] **Step 4: Commit**

```bash
git add scripts/screenshot-demo.ts scripts/capture-screenshots.mjs media/screenshots
git commit -m "chore: regenerate the Marketplace screenshots"
```

---

### Task 5: Documentation

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `docs/contracts/minimax.md`

- [ ] **Step 1: README, English half**

- Add a new `### What's new in 0.4.35` section **above** `### What's new in 0.4.31`, with three bullets: (a) tighter defaults — orange below 10 % (was 20 %), red at or below 3 % (was 5 %), DeepSeek orange at or below 10 (was 5) and red at or below 3 (was 2), accepted range now 4–99; (b) a legend under the dashboard's action row explaining the green / orange / red quota colours and the peak / off-peak badges; (c) the history section appears only once the MiniMax billing records hold a usage record. Do **not** rename the 0.4.31 heading and do **not** rewrite its bullets: that section records what 0.4.31 shipped (GLM support, and its then-defaults 5 / 2). 0.4.32–0.4.34 left it alone; the 0.4.35 section above supersedes the numbers.
- Status bar example `周 13%` → `周 8%` (the demo value Task 4 sets, so the example still shows an orange weekly window).
- "the range filter is hidden when there is no actual consumption record." → "the whole section, range buttons included, stays hidden until the account's billing records contain a usage record; once they do the buttons remain even when the selected range is empty, so a wider range stays reachable."
- Dashboard bullet: add that a legend under the action row explains the green / orange / red quota colours and the peak / off-peak badges.
- Threshold paragraph: default `20` → `10`, `11` to `99` → `4` to `99`, `5%` → `3%`, `5` → `10`, `2` → `3`.

- [ ] **Step 2: README, Chinese half** — the same edits: add `## 0.4.35 更新内容` above `## 0.4.31 更新内容` (the zh half's sections sit at `##`); update the history bullet (line 530) and the dashboard bullet (line 533) the same way; update the 默认值为 `20`, 支持 `11` 到 `99`, `5%` 段落 (lines 598–599) and its DeepSeek 默认 `5` / 默认 `2` (lines 604–605). The zh half has no `周 13%` example. Leave the 0.4.31 bullets untouched for the same reason.

- [ ] **Step 3: CLAUDE.md**

- DeepSeek balance paragraph: "(default 5)" → "(default 10)", "(default 2)" → "(default 3)".
- `quotaTone` paragraph: "hard-coded at 5 %" → "hard-coded at 3 %", and name the default (10) and the accepted range (4–99).
- Two new bold-led paragraphs after the dashboard webview paragraphs: **The dashboard's history section hides when the MiniMax ledger holds no usage record.** (the `hasAnyUsageRecord` → `hasAnyHistory` rule, the pre-0.4.35 cache fallback, why the selected range alone must never be the switch, and that a failed fetch without a cached value hides it too) and **The dashboard carries a legend under its action row.** (thresholds printed from the constants, same CSS variables as `.meter-value.is-*`, period row only with a DeepSeek or GLM card; model-carried webview strings belong in `DashboardLabels`, not `DashboardLocalization`).

- [ ] **Step 4: Contract** — `docs/contracts/minimax.md` → `## minimax.tokenUsage`: one sentence that a non-purchase record with a readable timestamp counts as a usage record wherever it falls in the fetched pages (`hasAnyUsageRecord`), and that the dashboard hides its history section only while it is false.

- [ ] **Step 5: Verify and commit**

`node scripts/release-gate.mjs --static` passes (it checks only manifest / version agreement and does not look at changed files). The full `node scripts/release-gate.mjs` must fail until Task 6 bumps the version — version `0.4.34` is already tagged at `713bb26` and shipped files changed since; that is expected, not a reason to edit anything here.
```bash
git add README.md CLAUDE.md docs/contracts/minimax.md
git commit -m "docs: sync README, contracts and notes with the new thresholds and dashboard legend"
```

---

### Task 6: Release 0.4.35

**Files:**
- Modify: `CHANGELOG.md`, `package.json`, `package-lock.json`

- [ ] **Step 1: Write the changelog section** at the top, newest first:

```
## 0.4.35 — 2026-12-19

**English summary** — the default colour thresholds are tightened (orange below 10 %, red at or below 3 %; DeepSeek orange at or below 10 and red at or below 3), the dashboard explains its colours and the peak / off-peak badges in a legend under the action row, and its historical usage section appears only once the MiniMax billing records contain a usage record.

- 阈值默认值调整：额度剩余低于 10%（原 20%）显示橙色，低于或等于 3%（原 5%）显示红色；`quotaDeck.statusBar.warningThresholdPercent` 的可设范围从 11–99 放宽为 4–99。
- DeepSeek 余额阈值默认值调整：`quotaDeck.statusBar.deepseekWarningAmount` 默认 10（原 5），`quotaDeck.statusBar.deepseekCriticalAmount` 默认 3（原 2）。
- 仪表盘：动作行下方新增图例，说明绿 / 橙 / 红额度颜色与「峰时 / 闲时」徽章的计费含义，其中的阈值数字跟随当前设置。
- 仪表盘：MiniMax 账单记录中没有用量记录时，整个「历史用量」区块（含范围按钮）不再显示；记录在所选范围之外时区块保留，仍可切换到更宽的范围。
- 截图按新的默认阈值与图例重新生成。
```

- [ ] **Step 2: Bump and package**

Run: `npm version 0.4.35 --no-git-tag-version`
Run: `npm run package`
Expected: every gate passes and `quota-deck-0.4.35.vsix` is written to the repo root. The release gate fails if a shipped file changed since `v0.4.34` without this bump — that is the check working, not an error to work around.

- [ ] **Step 3: Commit**

```bash
git add CHANGELOG.md package.json package-lock.json
git commit -m "chore(release): v0.4.35"
```

- [ ] **Step 4: Stop and report** — the VSIX path, the test results, and that `mcp/package.json` needs a bump before the next `mcp-v*` publish. Tagging and pushing are the user's call.
