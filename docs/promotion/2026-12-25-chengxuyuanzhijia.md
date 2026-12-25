# 程序员之家投稿文案 — QuotaDeck CN（评测视角）

- 目标读者：同时使用 MiniMax / DeepSeek / Qwen / GLM 的 VS Code 开发者
- 建议板块：开发工具 / 开源分享 / VS Code
- 配图：上传仓库 `media/screenshots/` 下三张 `zh-CN` 截图与 `media/banner.png`
- 底部外链：Marketplace、Open VSX、GitHub
- 标题：`不想再切四个控制台了：一个 VS Code 状态栏看完 MiniMax / DeepSeek / Qwen / GLM 额度`

---

## 正文

同时用 MiniMax、DeepSeek、千问、GLM 的开发者应该都经历过这几个瞬间：写着代码突然想起 Token Plan 快用完了，切到厂商控制台看一眼还剩多少；想知道现在是不是 DeepSeek 的计费高峰期；API Key 到底放在哪里才安全，才不会哪天不小心提交进仓库。

最近体验了一个开源的 VS Code 扩展 **QuotaDeck CN**，它解决的就是上面这几件事——把各家大模型的剩余额度、余额和重置倒计时直接放进编辑器状态栏。

```text
MM ⚠ 12% ⌚ 3h0m · 周 81%    DS ¥42.10    QW ¥120.50    GLM 58% ⌚ 1h15m · 周 88%
```

### 实际用下来是什么样

- **一个状态栏，七家服务商。** MiniMax 国内/国际版、DeepSeek、Qwen（千问/百炼）、QwenCloud 与 GLM（BigModel / Z.ai）并列展示，不用在多个控制台之间来回切换。
- **每个服务商独立片段、独立告警色。** 绿色正常，橙色低于预警阈值，红色临界；某一家额度告急不会把别家一起染红。
- **悬停看全貌。** 每个片段都有自己的悬停卡片，显示额度窗口、重置倒计时、套餐和账户明细；左侧 Activity Bar 有树形概览，点击状态栏片段可以打开仪表盘。
- **高峰时段一眼可见。** DeepSeek 与 GLM 的计费高峰时段会在片段后显示火焰图标，文字颜色始终只回答“还剩多少”。
- **凭据只进 Secret Storage。** API Key 只保存在 VS Code Secret Storage，不写入 `settings.json`、日志或设置页；QwenCloud 使用本机 `bailian-cli` 的登录态，不在插件里保存任何凭据。
- **只读、无遥测。** 不代理模型请求、不做聊天补全，只访问固定的厂商接口；Apache-2.0 开源。
- **11 种界面语言**，并附带 `quota-deck-mcp` MCP 服务，可以把同一份额度快照提供给 Claude Code、Cursor 等 MCP 客户端。

### 预览

（上传 `media/screenshots/status-tooltip.zh-CN.png`）
*状态栏与悬停详情*

（上传 `media/screenshots/dashboard.zh-CN.png`）
*仪表盘*

（上传 `media/screenshots/activity-bar.zh-CN.png`）
*Activity Bar 额度概览*

> 演示数据截图，不含真实账户信息。

### 安装与配置

在 VS Code 扩展视图（`Ctrl+Shift+X`）搜索 **QuotaDeck CN**，或者：

```bash
code --install-extension alexmultiagent.quota-deck
```

Cursor、Windsurf、VSCodium 用户可以从 Open VSX 安装。

点击左侧 Activity Bar 的 QuotaDeck 入口，选择服务商并填入凭据：

- **MiniMax 国内 / 国际版**：Token Plan 密钥
- **DeepSeek**：API Key
- **Qwen / 千问 / 百炼**：执行 `QuotaDeck CN: 登录千问AI平台（千问/百炼）` 完成设备码登录
- **GLM**：BigModel 或 Z.ai 的 API Key
- **QwenCloud**：安装官方 CLI（`npm install -g bailian-cli`）并执行 `bl auth login --console --console-site international`

### 值得注意的地方

- **它不是模型插件。** 不提供代码补全或对话，只负责把“现在还能用多少”放在你随时看得见的地方。
- **不替代厂商控制台。** 账单明细、模型级用量还是要去各家的控制台或计费页看。
- **QwenCloud 依赖本机 CLI。** 需要先装好 `bailian-cli` 并登录国际站；其余服务商填入密钥或走一次设备码登录即可。
- **DeepSeek 只读取公开余额接口。** 不会也不能读取更细的消费明细。

### 适合谁

- 同时在用两家以上国产大模型 API 的开发者
- 不想把 API Key 写进 `settings.json`、在意本地凭据安全的人
- 想顺手看到 5 小时 / 每周窗口重置时间的人

如果你也有同样的痛点，可以试试看：

- VS Code Marketplace：https://marketplace.visualstudio.com/items?itemName=alexmultiagent.quota-deck
- Open VSX：https://open-vsx.org/extension/alexmultiagent/quota-deck
- GitHub：https://github.com/AlexMultiAgent/VSC-plugin-quota-deck

欢迎在评论区说说你的使用场景，或者还希望它支持哪家服务商和哪些额度字段。

---

## 发布提示

- 平台若不允许 Markdown 图片外链：先把三张截图上传到帖子图床，再替换括号中的占位说明。
- 首评可置顶 Marketplace 与 GitHub 链接，减少外链折叠带来的流失。
- 标签建议：`VS Code`、`开源`、`MiniMax`、`DeepSeek`、`Qwen`、`GLM`、`效率工具`
