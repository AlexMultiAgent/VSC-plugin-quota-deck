# 状态栏配色阈值调整与仪表盘图例(2026-12-19)

## 意图

把配色阈值收紧到用户实际可感知的水平,并在仪表盘上解释配色与计费时段的含义;
同时让「历史用量」区块在没有可展示记录时不再占位。

## 决策

1. **阈值调整**(经 `quotaTone()` 作用于状态栏、悬浮卡、仪表盘、活动栏树全部表面):
   - 警告(橙)默认:剩余 < 20% → **< 10%**;设置下限随之从 11 降到 **4**
     (不降则默认 10 落在下限之下;4 是不与 3% 红线重叠的最低值)
   - 严重(红):剩余 ≤ 5% → **≤ 3%**(仍硬编码,`CRITICAL_THRESHOLD_PERCENT`,改为导出)
   - DeepSeek 金额阈值默认:橙 ≤ 5 → **≤ 10**,红 ≤ 2 → **≤ 3**
   - 收敛规则不变:红值高于橙值时压到橙值,负值钳 0
   - 默认值散落在四处,必须一起改:`src/core/settings.ts`、`package.json` 的 `default` /
     `minimum`、`dashboard/viewModel.ts` 的 `?? 20`、`scripts/screenshot-demo.ts` 的
     `DEMO_WARNING_THRESHOLD_PERCENT`
2. **文档同步**:README 中英两节(What's new、设置说明、功能条目)、三个
   `package.nls*.json` 描述里的数字(「默认 5」「5% 及以下」「支持 11 到 99」)、CLAUDE.md、
   CHANGELOG(英文摘要开头)、版本号 0.4.35(shipped 变更)。
3. **仪表盘图例**:操作行下方,两行 11px 说明文字。
   - 第一行(页面有服务商卡片时显示):三个着色文字 —— `充足 ≥ 10%`(绿)、
     `偏低 < 10%`(橙)、`告急 ≤ 3%`(红)。数字取自当前生效的警告阈值与硬编码的临界值,
     不写死;文字颜色与额度数字使用同一组 CSS 变量。
   - 第二行(可见服务商含 DeepSeek 或 GLM 时显示):用与卡片相同的徽章样式展示
     `峰时` / `闲时`,后接一句计费含义。
   - 文案经 `DashboardModel.labels` 下发 —— webview 不持有翻译字符串;不走
     `DashboardLocalization`(那只是模型到达前的加载态文案)。四处:
     messages.ts 键 → 三个语言 bundle → `DashboardLabels` 与构建器 → protocol `LABEL_KEYS`;
     渲染在 `webview/render.ts`,样式在 `panel.ts`。
4. **历史用量区块**:MiniMax 账单接口本次取回的记录里没有任何用量记录时(既不在所选
   范围内,也不在范围之前的已取回页内),整个区块 —— 标题、范围按钮、说明 —— 不渲染。
   - `readMiniMaxTokenUsage` 新增 `hasAnyUsageRecord`:任一非购买且时间可解析的记录即置真,
     不受范围过滤影响。provider 取页直到某页最旧记录早于范围起点,所以范围之前的记录
     一定会被看到。
   - 视图模型新增 `hasAnyHistory`:任一可见 MiniMax 的
     `hasAnyUsageRecord === true || hasUsageRecords === true`(后者兼容升级前的缓存)。
     渲染器以它取代 `ranges.length > 0` 作为区块开关。
   - `extension.ts` 不动:该值由已有的当前快照推导。

## Approaches(取舍)

- 历史区块开关:
  - **按账单记录判断(选定)**:有无用量记录由接口返回本身回答,与用户点过哪些范围无关。
  - 按其它范围的缓存判断(本稿初版):缓存只含用户点开过的范围(本机 5 个,`lastMonth`
    没有),其它范围的快照冻结在最后一次被选中时的结果。按它判断会让区块随「点过哪些
    范围」忽隐忽现,并在「所选范围无记录、更宽范围有记录」时把范围按钮一起藏掉 ——
    正是 0.4.34 为此改回常显按钮的问题。弃。
  - 没配 MiniMax 才隐藏:本机配置了 MiniMax 仍永远为空,不解决问题。弃。
  - 整个功能移除:是否所有套餐账号都不产生用量记录未经证实,不可逆。弃。
- 图例位置:**操作行下方**(选定)/ 页面底部页脚(需滚动才可见)/ 卡片内(重复三遍)。

## 调试记录(2026-12-19)

**已查证**:本机缓存中 `minimax-cn` 的 `minimax.tokenUsage` 在已缓存的五个范围
(today / yesterday / last7 / last30 / thisMonth)全部为 `ok`,且全部
`hasUsageRecords: false`;同一时刻 `minimax.plan` 的 5 小时窗口剩余 0%。
仓库里唯一真实抓包的 fixture(`minimax-cn/tokenUsage/standard.json`,2026-12-11 抓取)
`total_cnt` 为 3,三条记录全是 `*_purchase`。

**据此推断、未直接查证**:Coding Plan 内的消耗不写入 `/account/amount` 现金流水,所以
纯套餐账号的这个区块结构性为空。没有看过接口的原始响应 —— 不排除解析器把某些记录
当作范围外或购买事件丢掉的可能;要坐实需要对原始响应做一次只读探测。

**对本设计的影响**:决策 4 不依赖这个推断。`hasAnyUsageRecord` 与 `hasUsageRecords`
用同一条判据,无论空的原因是什么,对同一账号给出的显示/隐藏结论一致。

## 已知局限

- 用量记录若早于「范围起点所在页」之前(该页更近的记录超过一页),不会被取回,
  区块会隐藏,直到所选范围内出现新的用量记录。
- MiniMax 用量能力查询失败且没有缓存值时,区块隐藏(此前会显示「暂无记录」,把失败
  说成了没有记录)。

## 非目标

- 不改 `quotaTone()` 的三段式结构(没有第四段)
- 不动 MCP 包版本;但 `quotaTone.ts`、`providers/minimax/shape.ts`、`dashboard/viewModel.ts`
  都在 MCP 打包范围内,下次 `mcp-v*` 发布前需 bump `mcp/package.json`
- 不为历史用量新增按量付费数据源
- 不打标签、不推送

## 交付物

阈值与文档改动、图例、历史区块隐藏逻辑、`npm run screenshots` 重跑、
CHANGELOG + `chore(release): v0.4.35`。
