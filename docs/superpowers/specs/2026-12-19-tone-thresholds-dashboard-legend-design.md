# 状态栏配色阈值调整与仪表盘图例(2026-12-19)

## 意图

把配色阈值收紧到用户实际可感知的水平,并在仪表盘上解释配色与计费时段的含义;
同时让「历史用量」区块在没有数据可能性的账号上不再占位。

## 决策

1. **阈值调整**(经 `quotaTone()` 作用于状态栏、悬浮卡、仪表盘、活动栏树全部表面):
   - 警告(橙)默认:剩余 < 20% → **< 10%**;设置下限随之从 11 降到 **4**
     (不降则默认 10 落在下限之下;4 是还能留出橙区的最低值)
   - 严重(红):剩余 ≤ 5% → **≤ 3%**(仍硬编码,`CRITICAL_THRESHOLD_PERCENT`)
   - DeepSeek 金额阈值默认:橙 ≤ 5 → **≤ 10**,红 ≤ 2 → **≤ 3**
   - 收敛规则不变:红值高于橙值时压到橙值,负值钳 0
2. **文档同步**:README 中英两节、三个 `package.nls*.json` 描述中的数字
   (「默认 5」「5% 及以下」「支持 11 到 99」)、CLAUDE.md、CHANGELOG(英文摘要开头)、
   版本号 0.4.35(shipped 变更)。
3. **仪表盘图例**:操作行下方一行浅色小字(沿用 `filter-note` 样式),两行内容:
   `🟢 充足 · 🟠 低于警告阈值 · 🔴 剩余 ≤3% 或余额触底`
   `🔥 高峰计费时段(DeepSeek 高峰电价 / GLM Coding Plan 峰时),无标记即闲时`
   按仓库规矩动四处:messages.ts 键 → 三个语言 bundle → `DashboardLocalization`
   payload → protocol 校验器。
4. **历史用量空状态**:六个范围的缓存快照里,任一可见 MiniMax 的
   `minimax.tokenUsage`(`ok` 或 `stale`)从未有过 `hasUsageRecords: true` 时,
   整个「历史用量」区块不渲染;有过记录时保持现状(按钮常驻 + 空范围提示)。
   extension.ts 读缓存算出该标志,经 `DashboardOptions` 传入 `buildDashboardModel`。

## Approaches(取舍)

- 历史空状态:**所有范围无记录即隐藏**(选定)/ 没配 MiniMax 才隐藏 /
  选中范围空即隐藏 / 保持现状。选定方案对纯套餐账号(本机即此情况)隐藏死 UI,
  对按量付费账号保留功能;「范围空即隐藏」会藏掉切换范围的唯一入口,弃。
- 图例位置:**操作行下方**(选定)/ 页面底部页脚(需滚动才可见)/ 卡片内(重复三遍)。

## 调试记录(2026-12-19,根因已查证)

`minimax.tokenUsage` 查询 `/account/amount`(现金账户流水),已验证契约见
`docs/contracts/minimax.md`。真实 fixture 只含 `*_purchase` 购买事件;套餐内消耗
不产生流水记录。本机缓存六个范围全部 `hasUsageRecords: false`,而 5 小时窗口
在实时消耗 —— 纯 Coding Plan 账号的历史用量结构性为空,不是解析缺陷。
这也是决策 4 采用「有无记录」而非「是否配置」作为隐藏条件的原因。

## 非目标

- 不改 `quotaTone()` 的三段式结构(没有第四段)
- 不动 MCP 包版本;但 `quotaTone.ts`、`dashboard/viewModel.ts` 在 watched list,
  下次 `mcp-v*` 发布前需 bump `mcp/package.json`
- 不为历史用量新增按量付费数据源

## 交付物

阈值与文档改动、图例四处编辑、历史区块隐藏逻辑 + `DashboardOptions` 标志、
`npm run screenshots` 重跑、CHANGELOG + `chore(release): v0.4.35`。
