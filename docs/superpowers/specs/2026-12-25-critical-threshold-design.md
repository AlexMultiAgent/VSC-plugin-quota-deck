# 百分比严重警告阈值可配置(2026-12-25)

## 意图

DeepSeek 的两个阈值都可调(金额橙色、金额红色),而百分比只有橙色阈值可调、红色写死在
3%。用户希望对称起来:百分比也能配置严重(红)警告线。

## 决策

1. **新增设置 `quotaDeck.statusBar.criticalThresholdPercent`**
   - `type: number`、`minimum: 0`、`maximum: 99`、`default: 3`、`scope: window`、
     `order: 71`(DeepSeek 两项顺延为 72/73)。
   - `readSettings()`:负数钳到 0;`criticalThresholdPercent = min(raw, warningThresholdPercent)`,
     规则与 DeepSeek 的 `critical <= warning` 一致;设为 0 时只有 0% 的窗口是红色。
   - `quotaTone(percent, warningThresholdPercent, criticalThresholdPercent)` 第三参数改为
     **必填**,漏传是编译错误,不会悄悄退回旧的写死 3%。
   - 渲染层(状态栏、悬浮提示、Activity Bar 树、仪表盘含图例)透传该值;对外部入口函数与
     `OverviewOptions` / `DashboardOptions` 以可选参数/字段接入,默认 `CRITICAL_THRESHOLD_PERCENT`
     (= 3),保持测试与 MCP 调用兼容;MCP 通过 `buildDashboardModel` 默认值,无需改代码。
   - 仪表盘图例 `legendCritical` 改为读取当前生效的临界值,不再引用常量。
2. **DeepSeek 0 值语义修正**:`deepseekWarningAmount = 0` 只关闭橙色预警,不再把
   `deepseekCriticalAmount` 压成 0;只有 warning > 0 时才把 critical 收敛到 warning。
   说明文案同步为「橙色预警开启时…收敛」。
3. **文案**:11 个 `package.nls*.json` 新增 `config.criticalThresholdPercent.description`,
   并更新 `config.warningThresholdPercent.description` 里写死的「3%」、
   walkthrough 第 3 步(改为「警告与严重警告阈值」)与 README 的搜索提示(`QuotaDeck threshold`)。
4. **文档**:README 中英两节阈值说明、CLAUDE.md 阈值规则与本文件。
5. **版本**:shipped 变更,随 0.4.45 发布。

## 非目标

- 不改三段式结构与 0/4/99 的既有默认值(警告阈值默认仍 10)。
- 不改 MCP 代码;但 `viewModel.ts`/`quotaTone.ts` 在 MCP 打包范围内,下次 `mcp-v*` 发布前
  需 bump `mcp/package.json`。

## 交付物

`settings.ts` + `quotaTone.ts` + 四个渲染表面 + 清单与 11 个 nls 包 + 测试 + 文档 +
`chore(release): v0.4.45`。
