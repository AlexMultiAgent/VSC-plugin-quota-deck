# Changelog

Entries before 0.4.24 are Chinese-only; from 0.4.24 on, each release opens with an English summary.

## 0.5.6 — 2026-12-31

**English summary** — The README's project-documents list now links `SUPPORT.md` in both the English and Chinese halves, so the issue tracker, feature-request and private security-reporting channels are one click from the Marketplace listing. Repository documentation was synced alongside it: `CLAUDE.md` records the MiniMax M Plan plan fallback chain and the two 2026-12-30 design specs, `docs/superpowers/specs/` now carries a README pointing at the current sources of truth, and the OpenSSF root-document list names `SUPPORT.md`. No runtime code, provider, MCP bundle or manifest behaviour changed; the MCP package version is unchanged.

- `README.md` 中英文「项目文档」列表补上 `SUPPORT.md` 链接，指向问题反馈、功能请求与私密安全上报渠道。
- `CLAUDE.md` 同步 MiniMax M Plan 计划额度的 CN 三段回退链与 `remains_percent` 反算规则（完整说明见 `docs/agent-notes/gotchas.md`），Reference 补入 `2026-12-30-kimi-quota-design.md` 与 `2026-12-30-minimax-m-plan-design.md`，OpenSSF 根文档清单补全 `SUPPORT.md` 等文件。
- 新增 `docs/superpowers/specs/README.md`，说明设计规格是历史记录、与代码冲突时以代码为准；`docs/README.md` 的 specs 链接改为指向该 README。
- `mcp/package.json` 保持 `0.1.13`：本次未改动任何 bundled 源码。

## 0.5.5 — 2026-12-30

**English summary** — The Marketplace display name is now the bare brand `QuotaDeck CN` in all eleven manifest bundles; the v0.5.4 title (`QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi Quota`) still read too long in the Extensions list, and the five product names remain in the 64 keyword slots. The generated banner (`media/banner.png`, `scripts/make-banner.mjs`) now lists all six providers — Kimi and Moonshot were missing — and its status bar preview shows a segment for each inside a widened panel. Documentation was reorganized: CLAUDE.md's long gotchas and Marketplace measurements moved to `docs/agent-notes/` with short rules and links left behind, `docs/promotion/` became `docs/marketing/`, `docs/README.md` indexes the tree, historical plans carry an archive note, and `.claude/` is excluded from the VSIX by `.vscodeignore` and the package-contents guard.

- 市场显示名（11 个 `package.nls*.json` 的 `extension.displayName`）统一缩短为 `QuotaDeck CN`（v0.5.4 的标题在扩展列表里仍然偏长）；五个产品名继续由 64 个关键词槽位承载，关键词本身未改动。`CLAUDE.md` 与 `docs/agent-notes/marketplace-discovery.md` 同步更新规则与历史记录。
- 横幅重做（`scripts/make-banner.mjs` → `npm run banner`）：主标语补齐 Kimi 与 Moonshot 六家，状态栏预览新增 Kimi（`5h 64%`）与 Moonshot（`¥42.10`）两段并加宽面板，文字不再超出背景框；`media/banner.png` 重新生成。
- 文档结构整理：`CLAUDE.md` 的 Gotchas 完整说明与 Marketplace 测量历史下沉到 `docs/agent-notes/`，正文保留简明规则与链接；`docs/promotion/` 重命名为 `docs/marketing/`；新增 `docs/README.md` 索引与 `docs/superpowers/plans/README.md` 归档说明；`ARCHITECTURE.md` 与 `CLAUDE.md` 互链。
- `.claude/` 加入 `.vscodeignore` 与 `scripts/package-contents.mjs` 禁止清单（含测试用例），本地工具目录不会被打入 VSIX。
- 新增微信公众号推文素材（`docs/marketing/`，不随 VSIX 发布）。

## 0.5.4 — 2026-12-30

**English summary** — The extension title is now brand-first and short in every manifest bundle: `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi Quota` (50 characters, down from 92), with the localized bundles trimmed to the same shape (`QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi 额度监控` for zh-CN). The v0.4.41 SEO title wrapped in the Extensions list and pushed the brand name to the end; this trades the contiguous `Quota Monitor`, `Balance Monitor` and `Usage Tracker` title phrases for a readable name while keeping the five product names and one category word in the title. Keywords stay at the measured 64 slots (the five `<brand> quota` phrases remain), because the Marketplace gallery endpoint reset from this network and a keyword rotation needs a fresh index measurement.

- 扩展标题改为**品牌优先短标题**（11 个 `package.nls*.json` 同步）：英文 `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi Quota`（50 字符，原 92 字符），中文 `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi 额度监控`（原 60 字符），其余语言用对应本地化「额度」词（Cuota / Quota / Cota / Kota / Kvota / クォータ / 할당량）。保留五个产品名与一个品类词，去掉连续短语 `Quota Monitor`、`Balance Monitor`、`Usage Tracker`；扩展列表里不再折行、品牌名可直接看到。
- **搜索排名权衡**：`Quota Monitor` 等连续短语的标题匹配丢失，`<品牌> quota` 类查询从标题匹配退回 keywords 匹配（`minimax quota`、`deepseek quota`、`qwen quota`、`glm quota`、`kimi quota` 均在 64 个关键词内）。
- 本轮**未改关键词**：办公网络到 Marketplace 查询接口 ECONNRESET，无法按仓库规则先跑 `node scripts/marketplace-audit.mjs` 取得新鲜索引测量再换词；待索引可达时再评估。
- `CLAUDE.md` 的 Marketplace discovery 一节更新为品牌优先标题的规则与历史测量记录。

## 0.5.3 — 2026-12-30

**English summary** — Fixed the status bar flipping to the stale marker when a vendor response is slow. The coordinator's per-provider 15 s timeout and the HTTP client's 15 s per-attempt timeout expired together, and the coordinator's abort reached the client as an external abort — which is never retried — so `maxAttempts: 3` never ran and a slow provider painted as stale every round. The HTTP client now allows 30 s per attempt (3 attempts, 1 s/2 s backoff; 93 s worst case) and the coordinator gets a 98 s per-provider budget derived from those constants so the client's retries finish first. The coordinator also fetches providers in parallel, so one slow vendor bounds the round instead of adding to the others, and the webview's 120 s loading timeout still clears only after the worst-case round (98 s). The MCP package version is bumped to 0.1.13 for its next publish.

- 修复状态栏在厂商响应慢时频繁显示「过期」：Coordinator 的每服务商 15 秒超时与 HttpClient 单次 15 秒超时同时到点，Coordinator 的 abort 以外部中止（`externalAbort`）传到客户端，而外部中止从不重试，`maxAttempts: 3` 实际从未生效，慢响应每轮都被判失败并把旧值包成 stale。现在 `HttpClient` 单次超时 30 秒（3 次尝试 + 1s/2s 退避，最坏 93 秒），`Coordinator` 每服务商预算 98 秒且由这些常量推导（`PROVIDER_TIMEOUT_MS`），保证客户端自身的重试先跑完；此前 17–30 秒才返回的供应商不再被 15 秒掐断。
- Coordinator 改为**并行**拉取各服务商（结果顺序仍按注册顺序），单个慢厂商的耗时不再累加到其他服务商上，整轮刷新上限 ≈ 最慢服务商（98 秒）而不是各家超时之和；`main.ts` 的 120 秒加载超时仍覆盖最坏整轮刷新。
- 新增测试：HttpClient 超时后重试成功；Coordinator 并行拉取（慢 provider 未返回时快的已被调用）；`extension.test.ts` 固定预算不等式 `PROVIDER_TIMEOUT_MS > 最坏 HTTP 耗时`，以及激活后首次请求超时、重试成功并显示实时余额而非「过期」。
- `mcp/package.json` 升至 0.1.13：`src/core/coordinator.ts` 变化，下次 `mcp-v*` 发布需新版本号。

## 0.5.2 — 2026-12-30

**English summary** — OpenSSF Best Practices Silver preparation: the repository now holds the governance, roadmap, architecture and assurance-case documents and the evidence the Silver criteria ask for, plus a strict linter. Added `GOVERNANCE.md`, `ROADMAP.md`, `ARCHITECTURE.md` and `docs/ASSURANCE_CASE.md`; `SECURITY.md` gained the security requirements, a response process and release verification, `CONTRIBUTING.md` gained the coding standards, testing policy and contribution licensing, and the README links the new documents. Added oxlint (`npm run lint`) with the `correctness`, `suspicious` and `perf` categories as errors in `.oxlintrc.json`, wired into CI and the publish workflow, and fixed the findings it surfaced with no behaviour change; `tsconfig.json` `lib` moved to ES2023. `.bestpractices.json` answers every Silver criterion and the tests validate the Silver criteria snapshot. The MCP package version is bumped to 0.1.12 for its next publish.

- 为 OpenSSF Best Practices **Silver** 徽章补齐文档与证据：新增 `GOVERNANCE.md`（角色职责、决策方式与访问连续性）、`ROADMAP.md`（未来一年计划与明确非目标）、`ARCHITECTURE.md`（组件、数据流与关键性质）、`docs/ASSURANCE_CASE.md`（威胁模型、信任边界、安全设计论证与常见弱点的防护）；`SECURITY.md` 补充安全需求说明（能保证什么/不能保证什么）、漏洞响应流程与发布产物校验（`gh attestation verify`）；`CONTRIBUTING.md` 补充编码规范、测试政策（重大新功能必须带自动化测试）与贡献许可声明；README 中英文项目文档列表同步链接新文档。
- 新增 oxlint 严格检查：`.oxlintrc.json` 启用 `correctness`、`suspicious`、`perf` 分类为 error，并按文档化理由关闭 5 条项目特例规则；`npm run lint` 覆盖 `src mcp/src scripts`，接入 `ci.yml` 与 `publish.yml`。修复 lint 发现的问题（未使用参数/导入、变量遮蔽、`Array.prototype.findLast`、`Set` 查找、`Intl.DateTimeFormat` 无 `new` 调用、mock 的 `with` 参数等），无行为变化；`tsconfig.json` 的 `lib` 升至 ES2023。注：`typescript-eslint` 8.79 的 peerDependencies 不支持 TypeScript 7.1，因此选用独立解析 TS 的 oxlint。
- `.bestpractices.json` 补全全部 Silver 条目答案（49 条新增 + `warnings_strict` 改为 Met + 7 条版本理由更新到 `v0.5.2`）；`scripts/bestpractices.test.ts` 增加 Silver 判定快照 `SILVER_CRITERIA`、每条理由非空断言与“所有 Silver 条目满足 badge 规则（MUST 为 Met/N/A，SHOULD 可为带理由的 Unmet）”断言。
- 修正 `SECURITY.md` 与 `CONTRIBUTING.md` 中过时的服务商与语言包列举（四家 → 六家；四个语言包 → 十一个），README 顶部标语补入 Kimi 与 Moonshot。
- `GOVERNANCE.md`、`ROADMAP.md`、`ARCHITECTURE.md` 加入 `.vscodeignore`，不打入 VSIX。
- `mcp/package.json` 升至 0.1.12：`src/core`、`src/providers`、`src/localization` 与 `mcp/src` 因 lint 修复发生变化，下次 `mcp-v*` 发布需新版本号。

## 0.5.1 — 2026-12-30

**English summary** — The onboarding provider picker now states each provider's product line beside its name, and DeepSeek and Moonshot share one pair of balance amount thresholds instead of four vendor-specific settings. Every Quick Pick item in `runOnboarding` carries a translated `description` (from the eleven new `onboarding.describe.*` keys) so Kimi (`sk-kimi-` coding plan) and Moonshot (`sk-ms-` open platform) no longer read as the same account configured twice, and QwenCloud warns up front that `bailian-cli` is required. `quotaDeck.statusBar.balanceWarningAmount` (default `10`) and `quotaDeck.statusBar.balanceCriticalAmount` (default `3`) replace `deepseekWarningAmount`/`deepseekCriticalAmount` and `moonshotWarningAmount`/`moonshotCriticalAmount` with the same clamping rules; the old four keys are removed from the manifest and ignored at runtime, so anyone who changed them sets the new pair once. The OpenSSF proposal script (`scripts/bestpractices-proposal.mjs`) now proposes metadata fields (`name`, `description`, `license`, …) as well as justifications, and `.bestpractices.json` names all six providers in its description.

- 引导选单（`runOnboarding`）为每个服务商选项增加本地化 `description`，标明产品线：Kimi 为「编码套餐额度 · sk-kimi- 密钥」，Moonshot 为「开放平台余额 · sk-ms- 密钥」，避免同一家公司被误认为要配两次同一账号；QwenCloud 标注「需安装 bailian-cli」。新增 `onboarding.describe.*` 11 个键到 `messages.ts` 与全部 11 个语言包。
- **设置变更（不兼容）**：DeepSeek 与 Moonshot 的金额阈值合并为一组——新增 `quotaDeck.statusBar.balanceWarningAmount`（默认 `10`）与 `quotaDeck.statusBar.balanceCriticalAmount`（默认 `3`），删除 `deepseekWarningAmount`、`deepseekCriticalAmount`、`moonshotWarningAmount`、`moonshotCriticalAmount` 四个旧键（manifest 移除且运行时不再读取）。钳制规则不变：下限 0，warning 非零时 critical 收敛到 warning，warning 为 0 只关橙色不关红色；金额按显示的余额计（人民币为元，美元为美元）。改过旧值的用户需在新键上重设一次。
- OpenSSF Best Practices：`scripts/bestpractices-proposal.mjs` 的提案字段从仅 `*_justification` 扩展为 metadata（`name`、`description`、`license`、`implementation_languages`、`homepage_url`、`repo_url`）加 justification，修正线上仍为 `MIT` 的许可证等元数据字段无法随提案更新的问题；`.bestpractices.json` 的 `description` 补入 Kimi 与 Moonshot。
- `CLAUDE.md` 同步引导列表（含 Kimi/Moonshot）、共享金额阈值与 OpenSSF 提案保存流程的说明；README 中英文设置说明同步。
- 新增测试：选单描述与共享金额阈值（DeepSeek/Moonshot 同一对阈值同时生效）、旧金额键忽略、设置集合钉住测试、提案字段覆盖 metadata。

## 0.5.0 — 2026-12-30

**English summary** — Kimi joins QuotaDeck as two API-key provider families. The Kimi coding plan (`kimi` / `kimi-global`) reads the usage route the official CLI uses (`GET https://api.kimi.com/coding/v1/usages`, international `api.kimi.ai`) and renders its 5-hour, weekly and grayscale monthly windows through the shared window template — the five-hour pool as the status-bar headline, a countdown on every rolling window, and the booster wallet balance as a row — with a 403/429 carrying quota-exhausted copy reported as quota exhaustion instead of an auth failure and a 404 reported as not supported. The Moonshot open platform (`moonshot` / `moonshot-global`) reads the officially documented `GET https://api.moonshot.cn/v1/users/me/balance` (international `api.moonshot.ai`) and mirrors DeepSeek's amount path, including its own `moonshotWarningAmount` / `moonshotCriticalAmount` thresholds and a CNY/USD label chosen by provider id. The `sk-kimi-` and `sk-ms-` credential shapes are recognised so a key pasted into the wrong prompt is refused, both families are configurable through the new `Configure Kimi Coding Plan` and `Configure Moonshot Balance` commands and both onboarding scopes, and they are carried through all eleven language bundles, the MCP server and its environment variables. The Kimi coding contract is community-verified only — live capture is still pending — while the Moonshot balance contract was verified live on 2026-12-30.

- 新增 Kimi 编码套餐服务商 `kimi`（`https://api.kimi.com/coding/v1/usages`）与 `kimi-global`（`https://api.kimi.ai/coding/v1/usages`）：API Key（`sk-kimi-…`）读取 5 小时、每周与灰度月度窗口（`used_ratio` 是已用比例，解析时取反为剩余比例），走共享的额度窗口模板渲染——5 小时窗口作为状态栏片段头条、每个滚动窗口带重置倒计时；加油包余额以独立行出现在悬停卡片、Activity Bar 树与仪表盘。
- 额度用尽的 403/429（响应体带官方额度文案）按 `error.quotaExhausted.fiveHour|monthly|credit` 提示「已用尽」，不再被当成认证失败；没有编码套餐的密钥（404）显示「不支持」。服务端接口返回的缓存值被耗尽提示替换时，工具提示、树与仪表盘显示「额度已用尽」及具体池名，而不是通用的「数据已过期」。
- 新增 Moonshot 开放平台余额服务商 `moonshot`（`https://api.moonshot.cn/v1/users/me/balance`）与 `moonshot-global`（`https://api.moonshot.ai/v1/users/me/balance`）：官方文档化的余额接口，API Key（`sk-ms-…`），展示可用余额 / 代金券余额 / 现金余额；响应没有币种字段，国内按人民币、国际版按美元标注；两个平台的 Key 不通用（跨平台 401）。
- 新增设置 `quotaDeck.statusBar.moonshotWarningAmount`（默认 `10`）与 `quotaDeck.statusBar.moonshotCriticalAmount`（默认 `3`），与 DeepSeek 金额阈值同规则；百分比阈值同时作用于 Kimi 编码套餐窗口。
- 凭据形状识别新增 `sk-kimi-`（Kimi 编码套餐）与 `sk-ms-`（Moonshot 开放平台），输错输入框或已保存的异家密钥会被拒绝并点名归属服务商，且在发出请求前拦截。
- 新增命令「配置 Kimi 编码套餐（API Key）」与「配置 Moonshot 余额（API Key）」，国内 / 国际版两个配置入口分别列出 `kimi`/`moonshot` 与 `kimi-global`/`moonshot-global`；清除凭据列表、切换主服务商、providerOrder 枚举与 `maxItems`（7 → 11）同步更新。
- 11 个语言包与 11 个 `package.nls*.json` 新增 Kimi / Moonshot 文案（含 displayName 与服务商列表），`docs/contracts/` 新增 `kimi.md`（社区证据，待实机抓包）与 `moonshot.md`（2026-12-30 实测），并抓取匿名化的 Moonshot 余额 fixture。
- `HttpClient` 的失败结果现在附带解析后的 JSON 响应体（可选 `body` 字段），供服务商按响应文案分类拒绝原因；`http.test.ts` 覆盖带 JSON 体与非 JSON 体的失败响应。
- MCP 包同步：`KIMI_CN_API_KEY`、`KIMI_GLOBAL_API_KEY`、`MOONSHOT_CN_API_KEY`、`MOONSHOT_GLOBAL_API_KEY` 环境变量，工具描述与 README 更新，`mcp/package.json` 升至 0.1.11。
- 市场关键词按 2026-12-30 实测换槽（共 64 槽不变）：`glm coding plan`（第 8，被竞品标题压制且 `glm quota`/`glm coding plan usage` 已覆盖）与 `tongyi`（第 8，被 `tongyiqianwen`/`通义` 覆盖）换入零结果的 `kimi quota` 与 `moonshot quota`；`scripts/marketplace-audit.mjs` 的查询清单同步加入 kimi/moonshot 探针。
- MiniMax 适配新的 M Plan 套餐代际：`minimax.plan` 建立按区域的回退链——官方 CLI 的 `api.minimaxi.com/v1/token_plan/remains`（与旧端点同构）与权威百分比端点 `api.minimax.cn/backend/account/token_plan/remains_percent` 依次作为回退；信封拒绝（1004/1016）不回退，HTTP/形状失败才切下一链，全链失败报最后一链。`remains_percent` 解析器按实测语义换算：**剩余 = (total − used) / total**（同分钟交叉验证：used 41%/total 150% ↔ 旧端点剩余 72%），`-1` 计数哨兵按无计数处理，计数行使用显式 `remains_count`；服务端声明的 `current_weekly_total_percent` 优先作为「周额度上限」（M Plan 账户无 boost 字段也能正确显示），乘数后缀仅在有 boost 时渲染；`interval_boost_permille`（5 小时加成）解析就绪、出现前不显示。两份新 fixture 与契约文档（含全球主机待验证项）同步落库。
- 新增测试：两个服务商的解析器、provider 分类、四界面渲染、设置钳制、凭据拒绝、过期文案；反转 `types`/`settings`/`providerOrder`/`onboarding`/`switcher`/`commands`/`extension` 等固定 7 个服务商 ID 的断言至 11 个。

## 0.4.46 — 2026-12-25

**English summary** — Reliability fixes across the painted surfaces, no new features. Switching the primary provider no longer repaints the status bar with the default 3% critical threshold: every repaint now reads the same settings snapshot through one helper, so the configured red line survives a switch. A failed or stale capability that sits beside a provider's main quota can no longer hide behind it: the Qwen Token Plan subscription joins the balance and the plan in the status bar segment's error marker and stale marker, and the MiniMax subscription and account balance do the same in the status bar segment and the Activity Bar node, which also lists each failed MiniMax sibling as its own failed row. At startup one unreadable snapshot cache key no longer blanks every provider, and a snapshot stored under another provider's key is rejected instead of being painted as that provider's data. The regional onboarding picker titles now match the buttons that open them. The README and `CLAUDE.md` document the sibling-failure rule.

- 修复切换主服务商（`Switch Provider`）后状态栏退回默认 3% 红线的问题：该处理函数按位置传参时漏掉了后来加入的 `criticalThresholdPercent`，切换后的片段在下次刷新前一直按默认阈值着色；现在所有状态栏重绘统一经过 `extension.ts` 的 `updateStatusBar()`，读取同一份设置。
- 状态栏：Qwen 的 Token Plan 订阅（`qwen.tokenPlanSubscription`）与账户余额、Token Plan 一样独立降级——任一失败时片段追加去重后的简短错误标记并改用 `$(error)` 图标，任一过期时显示过期标记，绿色不再盖过失败或过期的兄弟能力。
- 状态栏：MiniMax 的订阅（`minimax.subscription`）与账户余额（`minimax.accountBalance`）失败或过期时，片段不再因为 Token Plan 窗口充足而显示为绿色；失败原因以简短标记追加在片段末尾，图标改为 `$(error)`，过期标记覆盖三项能力。
- Activity Bar 树：MiniMax 节点按 失败 > 过期 > 额度色调 聚合 Token Plan、订阅与账户余额三项能力（与 Qwen 节点一致）；失败的订阅或账户余额各自单列一条失败行（`provider:minimax-…:subscriptionFailed` / `accountBalanceFailed`），不再因为「没有数值可列」而静默消失。
- 启动缓存：`Coordinator.loadCached()` 改经 `loadPrevious()` 读取，单个 `globalState` 键读取抛错时只跳过该服务商，其余服务商的缓存照常绘制；`SnapshotCache.load()` 拒绝 `providerId` 与键不一致的快照，避免把别的服务商的数据画到当前服务商上。
- 引导弹窗：「配置 MiniMax」「配置 GLM」两个命令的区域选择标题改用 `onboarding.chooseProviderAll`（「选择要配置的服务商」），与其按钮一致；中国大陆 / 国际版两个入口的标题改为「选择要配置的服务商（中国大陆）」/「（国际版）」，11 个语言包同步。
- 新增测试：主服务商切换后阈值保持、跨服务商缓存拒绝、单键缓存读取失败容错，以及状态栏与 Activity Bar 树对兄弟能力失败的聚合。
- README 中英文功能说明与 `CLAUDE.md` 同步补充兄弟能力独立降级的规则。
- MCP 包未改代码，但 `src/localization/*` 在其打包范围内，`src/core` 也在 `publish-npm.yml` 的看守路径内，下次 `mcp-v*` 发布前需升版 `mcp/package.json`。

## 0.4.45 — 2026-12-25

**English summary** — The percentage critical threshold becomes a setting. `quotaDeck.statusBar.criticalThresholdPercent` (default 3, 0 to 99, clamped to the warning threshold, 0 keeps only a 0% window red) now drives the red line on every surface — status bar, hover tooltip, Activity Bar tree and dashboard legend — instead of the hard-coded 3%, and `quotaTone()` takes the critical threshold as a required argument so a surface cannot silently fall back to the old constant. Setting DeepSeek's orange threshold to 0 no longer drags its red threshold to 0: 0 switches off only the orange warning. The onboarding picker opened before any credential exists (opening the dashboard from the icon) now has its own “Choose a provider to configure” title instead of borrowing the Mainland China title while listing all seven providers. The walkthrough, the 11 manifest locale bundles and the README document both thresholds.

- 新增设置 `quotaDeck.statusBar.criticalThresholdPercent`（默认 `3`，支持 `0` 到 `99`，高于橙色阈值时收敛到橙色阈值，设为 `0` 时仅 0% 的窗口显示为红色）；状态栏、悬浮提示、Activity Bar 树与仪表盘图例统一读取该值，取代原先写死的 3%。
- `quotaTone()` 的临界阈值参数改为必填，漏传即编译失败，避免某个表面悄悄退回旧的固定 3%。
- 修复 DeepSeek 把橙色金额阈值设为 `0` 时连带把红色阈值压成 0 的问题：设为 `0` 现在只关闭橙色预警，红色预警仍按 `criticalAmount` 生效；说明文案同步为「橙色预警开启时…收敛」。
- 11 个 `package.nls*.json` 新增 `config.criticalThresholdPercent.description`，更新 `config.warningThresholdPercent.description` 中写死的「3%」、walkthrough 第 3 步（警告与严重警告阈值）与 DeepSeek 临界金额说明；README 中英文搜索提示改为 `QuotaDeck threshold`。
- 新增 `docs/superpowers/specs/2026-12-25-critical-threshold-design.md`，并同步 `CLAUDE.md` 的阈值规则。
- 新增测试覆盖设置钳制、`quotaTone` 可配置红线，以及状态栏、悬浮卡、Activity Bar 树、仪表盘与计量条的自定义阈值。
- 修复未配置凭据时「打开仪表盘」进入的通用引导复用了中国大陆标题的问题：列表包含全部 7 个服务商，标题却写着「选择要配置的中国大陆服务商」；现新增 `onboarding.chooseProviderAll`（「选择要配置的服务商」）在 11 个语言包中，标题按列表范围区分。
- MCP 包未改代码，但 `dashboard/viewModel.ts` 与 `quotaTone.ts` 在其打包范围内，下次 `mcp-v*` 发布前需升版 `mcp/package.json`。

## 0.4.44 — 2026-12-25

**English summary** — Marketplace listing polish. The README adds an Open VSX download badge to both hero strips and a recorded hover-card demo GIF (`media/screenshots/hover-demo.zh-CN.gif`) in the top hero, rewrites the MiniMax FAQ question to name Token Plan, and adds a troubleshooting question explaining why a configured provider may be absent from the status bar. Two keywords that measured poorly on the fresh 2026-12-25 audit (`deepseek`, outside the top 50, and `balance`, rank 27) are replaced by two zero-result Chinese long-tail queries (`深度求索余额`, `大模型余额监控`); the keyword count stays at 64. No runtime code changed — the extension bundle is identical to 0.4.43.

- README 中英文首屏徽章条增加 Open VSX 下载量徽章；顶部 hero 增加真实状态栏悬停演示 GIF（`media/screenshots/hover-demo.zh-CN.gif`，660×352，约 8 秒，482 KB）。
- README 常见搜索 / FAQ：MiniMax 问题改为明确包含“MiniMax Token Plan”的问法；中英文各新增“配置后状态栏为什么没有显示某个服务商？”排查说明（指向配置入口、Activity Bar 概览树与 `检查额度连接` 命令）。
- Marketplace 关键词按 2026-12-25 新鲜索引审计调整：移除排名失效的 `deepseek`（50 名外）与 `balance`（第 27），补入全市场零结果的 `深度求索余额`、`大模型余额监控`，总数保持 64。
- 本版本无运行时逻辑改动，仅商店文案、README 与关键词更新。

## 0.4.43 — 2026-12-24

**English summary** — Dependency and supply-chain maintenance. The MCP lockfile moves `hono` from 4.13.20 to 4.13.28 (clearing the low-severity GHSA-fchq-xxfc-3c5m Dependabot alert), `@modelcontextprotocol/sdk` moves from 1.32.2 to 1.32.3, and TypeScript moves from 7.0.2 to 7.1.2 in both packages; the UI-localization scanner now imports the scanner API from `typescript/ast`, where TypeScript 7.1 exports it. The npm publish workflow drops its global `npm install -g npm@11.21.3` step because Node 24 already bundles npm 11.21.3, which clears Scorecard's Pinned-Dependencies alert on that command. All open Dependabot alerts are resolved.

- MCP 锁文件中的 `hono` 从 4.13.20 升级到 4.13.28，修复低危 advisory GHSA-fchq-xxfc-3c5m（Dependabot 告警 #5 已自动关闭）。
- MCP 的 `@modelcontextprotocol/sdk` 从 1.32.2 升级到 1.32.3；根项目与 MCP 的 TypeScript 从 7.0.2 升级到 7.1.2（`@types/node` 保持 22.x 以匹配 Node 22.14 的引擎下限）。
- `scripts/check-ui-localization.mjs` 改用 TypeScript 7.1 的 `typescript/ast` 入口（7.0 为 `typescript/unstable/ast`），`CLAUDE.md` 同步说明。
- 发布 npm 工作流移除冗余的 `npm install -g npm@11.21.3` 步骤：Node 24 自带 npm 11.21.3，已满足 trusted publishing 的 11.5.1 下限，同时消除 Scorecard Pinned-Dependencies 告警（`publish-npm.yml` 未固定安装命令）。
- 新增测试约束 npm 发布工作流使用 Node 24 且不包含未固定的 `npm install` 命令。
- Dependabot 告警清零；剩余 2 条 Scorecard 告警为仓库级状态（仓库创建不足 90 天的 Maintained，以及 Branch-Protection 设置），不属于依赖问题。

## 0.4.42 — 2026-12-24

**English summary** — A robustness pass over every surface and guard. The Qwen status-bar segment now reports a failed account balance beside a live Token Plan (with the warning tone and error icon) instead of hiding it, and the Activity Bar tree labels a failed Token Plan subscription with its own capability. GLM windows are deduplicated: when the server sends both weekly markers (`6/1` and `6/7`) the newer one wins regardless of order, and a cached snapshot with duplicate window kinds drops the extra row. The GLM monthly MCP tool allowance shows `Exhausted` at zero. All MiniMax `model_remains` surfaces share one media-row filter (`general` and `MiniMax-M*` are excluded). The release gate now checks uncommitted working-tree changes as well as committed history, so a dirty shipping file can no longer be packaged under an already-tagged version. Smaller fixes: provider-order reconciliation now survives the switch-provider and time-zone commands, the fixture guard resolves the repository root from its own location and fails on a missing fixtures directory, the package guard's forbidden list covers the repository maintenance files, the Scorecard job repeats `contents: read`, and the OpenSSF Best Practices self-attestation now names the current release with a test pinning it. The MCP package is bumped to 0.1.9 because its bundle carries the changed provider and presentation sources.

- 修复 Qwen 状态栏在 Token Plan 仍可用时静默隐藏余额获取失败的问题：失败标记与错误图标纳入 segment，tone 不再显示为健康绿色；余额与 Token Plan 的失败文案会去重。
- 修复 Activity Bar 树在 `qwen.tokenPlanSubscription` 失败时误标为「Token Plan 额度」的问题，按实际失败的 capability 选择标题与节点 id。
- GLM 额度解析按窗口类型去重：`6/7` 与 `6/1` 同时返回时不受顺序影响地优先保留较新的 `6/7` 标记，并去重同一窗口的重复 limit 行；缓存中旧解析留下的重复窗口也会在展示层丢弃。
- GLM 月度 MCP 工具调用额度剩余为 0 时，在悬停卡片、仪表盘与 Activity Bar 树统一显示「已用尽 / Exhausted」。
- MiniMax `model_remains` 的媒体模型筛选收拢到共享 helper：tooltip、Activity Bar 树与仪表盘一致排除 `general` 与 `MiniMax-M*` 行。
- release gate 现在同时检查未提交的工作区改动与未跟踪文件；当发布文件有未提交改动且版本已打 tag 时拒绝打包。
- `switchProvider` 与 `pickTimeZone` 改用 `currentSettings()`，保留 `providerOrder` 的追加协调结果。
- `guard-fixtures.mjs` 改为相对脚本自身位置定位仓库根目录，fixtures 缺失或为空时直接失败，不再静默输出 0 files scanned。
- `package-contents.mjs` 的禁止打包列表补齐 `.vscodeignore` 中的仓库维护文件、`.ts` 源码与 `.vsix` 产物。
- Scorecard 作业显式声明 `contents: read`，与 job 级权限替换规则保持一致。
- `.bestpractices.json` 更新至 0.4.42 的发布信息与最新测试规模，并新增测试断言版本说明与 `package.json` 当前版本一致。
- README 中英文徽章条上移到首屏 hero，并补齐 OpenSSF Best Practices、npm 与 GitHub Releases 徽章。
- MCP 包升版至 0.1.9（捆绑的服务商与展示源码有变化）。

## 0.4.41 — 2026-12-21

**English summary** — Third Marketplace pass, aimed at the three weakest keywords of the 0.4.40 audit: `deepseek balance` (rank 19), `通义千问` (13) and `用量` (15). The ranking data showed the top results for `deepseek balance` all carry both "DeepSeek" and "Balance" in their titles and the top `用量` results carry `用量` in their titles, so the default displayName becomes "MiniMax DeepSeek Qwen GLM Quota Monitor, Balance Monitor & Usage Tracker — QuotaDeck CN" — adding Balance Monitor while keeping Quota Monitor and Usage Tracker contiguous, product names first and the brand last — and the zh-CN/zh-TW titles add 余额监控. The keyword set grows from 51 to 64 with terms probed on the live index: `deepseek`, `balance`, `deepseek balance monitor`, `deepseek 余额`, `tongyi`, `tongyiqianwen`, `通义`, `通义千问余额`, `用量统计`, `用量查询`, `用量提醒`, `用量预警` and `模型用量`.

- 针对 0.4.40 审计中最弱的三个关键词（`deepseek balance` 第 19、`通义千问` 第 13、`用量` 第 15）做第三轮优化。
- 默认 `displayName` 改为 `MiniMax DeepSeek Qwen GLM Quota Monitor, Balance Monitor & Usage Tracker — QuotaDeck CN`：新增 `Balance Monitor`，同时保持 `Quota Monitor` 与 `Usage Tracker` 连续、产品名前置、品牌名置尾；`zh-CN` / `zh-TW` 标题同步加入「余额监控 / 餘額監控」。
- 关键词从 51 个扩充到 64 个：补入 `deepseek`、`balance`、`deepseek balance monitor`、`deepseek 余额`（对应 `deepseek balance` 第 19 与前排标题均为 DeepSeek + Balance 的实测）、`tongyi`、`tongyiqianwen`、`通义`、`通义千问余额`（对应 `通义千问` 的多标签写法）、`用量统计`、`用量查询`、`用量提醒`、`用量预警`、`模型用量`（对应 `用量` 第 15 与多个零结果中文查询）。

## 0.4.40 — 2026-12-21

**English summary** — Second Marketplace keyword rotation, driven by the fresh 0.4.39 audit where all 51 keywords ranked inside the top 50. Seven weak or title-redundant keywords (`usage tracker`, `ai quota`, `deepseek api`, `quota monitor`, `minimax`, `qwen`, `ai usage tracker`) are replaced while keeping 51 slots: `z.ai quota`, `token plan quota`, `token plan monitor`, `vscode quota monitor`, `mcp quota`, `余额查询` and `额度预警`. Each replacement was probed on the live index — `z.ai quota`, `vscode quota monitor` and `额度预警` currently return no result for this listing, `余额查询` has one competitor with 3 installs, and the token-plan terms ranked 5–14 behind rivals with fewer than 250 installs.

- 按 2026-12-21 新鲜索引的 0.4.39 审计（51 个关键词全部在前 50 内）进行第二轮关键词轮换，仍保持 51 个。
- 移除 7 个偏低或与标题重复的词：`usage tracker`、`ai quota`、`deepseek api`、`quota monitor`、`minimax`、`qwen`、`ai usage tracker`（其中 `usage tracker`、`quota monitor`、`minimax`、`qwen` 已出现在 displayName 中）。
- 补入 7 个实测词：`z.ai quota`、`token plan quota`、`token plan monitor`、`vscode quota monitor`、`mcp quota`、`余额查询`、`额度预警`；前三个英文词与 `vscode quota monitor` 当前未进前 50，`余额查询` 仅有 1 个 3 安装竞品，`额度预警` 全市场零结果，`token plan quota` / `token plan monitor` 分别排第 5 / 第 14 且前排竞品安装量均低于 250。

## 0.4.39 — 2026-12-21

**English summary** — Marketplace listing conversion pass. The README now opens with a centered hero (icon, tagline, one-row badge strip, install links and a real status bar sample, followed by the preview screenshots), replaces the long introduction with short feature bullets, adds a three-step Quick start with credential links and answers three pre-install questions (license, Cursor/Windsurf/VSCodium, data destinations). The duplicated "What's new" sections are removed from the README — the Marketplace Changelog tab renders `CHANGELOG.md` — and the OpenSSF Scorecard badge is dropped, with Best Practices, npm and Releases moved to the footer. The listing description in `package.nls.json`, `package.nls.zh-cn.json` and `package.nls.zh-tw.json` is rewritten as a single sentence with the provider names and features up front. Six keywords that ranked outside the top 50 in the 2026-12-21 audit (`deepseek`, `quota`, `coding plan`, `mcp`, `mcp server`, `token usage`) are replaced by measured terms: `llm quota` (already ranked 5 with sub-100-install rivals at the top) and five Chinese queries that returned zero results marketplace-wide (`余额提醒`, `额度提醒`, `配额提醒`, `千问余额`, `大模型余额`).

- 重排 README 首屏（中英文）：居中 hero（图标、一句话、单行徽章、安装链接、真实状态栏片段）→ 三张预览截图 → 为什么选（5 条短 bullet）→ 快速开始（3 步 + 各平台凭据获取链接）→ 常见问题（新增免费/开源、Cursor/Windsurf/VSCodium、数据去向 3 条）→ 其余详情。
- 删除 README 中重复的「更新内容」段落（0.4.37 / 0.4.36 / 0.4.31），版本记录统一由 `CHANGELOG.md` 承载（Marketplace 的 Changelog 标签）。
- 移除 OpenSSF Scorecard 徽章；OpenSSF Best Practices、npm 与 GitHub Releases 徽章移至文末「项目文档」。
- `package.nls.json`、`package.nls.zh-cn.json`、`package.nls.zh-tw.json` 的 `extension.description` 改写为单句，前置服务商与核心能力。
- Marketplace 关键词按 2026-12-21 实测（`scripts/marketplace-audit.mjs`，索引新鲜）调整：移除 6 个在前 50 名外的词（`deepseek`、`quota`、`coding plan`、`mcp`、`mcp server`、`token usage`），补入 `llm quota`（实测第 5，前排竞品安装量均不足 100）与 5 个全市场零结果的中文查询（`余额提醒`、`额度提醒`、`配额提醒`、`千问余额`、`大模型余额`）。关键词仍为 51 个。

## 0.4.38 — 2026-12-20

**English summary** — The Configure Providers entries now say which platform region they configure in every one of the eleven languages — the Mainland China entry is labelled as such and the international entry carries a globe icon instead of a second key — and the README explains that `quotaDeck.language` controls the runtime interface while command titles, settings and the walkthrough follow the VS Code display language through `package.nls`. USD balances render with the dollar sign (`$12.30`, other non-CNY currencies keep their ISO code), and the project moves from MIT to Apache-2.0 with a `NOTICE` file carried by both the VSIX and the MCP tarball. The MCP package is bumped to 0.1.8 because its bundle carries the changed presentation and localization sources.

- 配置服务商入口在 11 套语言包中加注平台地区限定：中国大陆入口显示为「配置服务商（中国大陆）」及对应翻译，国际版入口图标由 🔑 改为 🌐；命令面板标题、walkthrough、viewsWelcome、欢迎通知与 onboarding 选择标题同步更新。
- 美元余额改用 `$` 符号显示（`formatMoney`：`CNY` → `¥`、`USD` → `$`，其余币种保留 ISO 代码）；状态栏、悬停卡片、仪表盘、Activity Bar 树、Quick Pick 降级与 MCP 报告一致，测试与截图同步更新。
- README（中英文）修正多语言说明：明确 `quotaDeck.language` 仅控制运行时界面，命令标题、设置说明与 walkthrough 通过 `package.nls` 跟随 VS Code 显示语言；对比表语言标识 `EN` 改为 `EN-US`；命令表与配置步骤同步新入口名称。
- 许可证由 MIT 切换为 Apache License 2.0（根项目与 MCP 包），新增 `NOTICE` 与 `mcp/NOTICE`，并登记进 VSIX/npm 打包守卫与 release gate；README、mcp/README 与 `.bestpractices.json` 同步。此前已发布的 0.4.37 及更早版本、`quota-deck-mcp@0.1.7` 仍为 MIT。
- MCP 包升版至 0.1.8（捆绑的展示与本地化源码有变）；npm tarball 现包含 `LICENSE` 与 `NOTICE`。
- 测试更新：格式化、状态栏、仪表盘与本地化断言按新文案与 `$` 格式同步；根项目 993 项、MCP 24 项全部通过。

## 0.4.37 — 2026-12-20

**English summary** — QuotaDeck CN now ships eleven interface languages (Simplified Chinese, Traditional Chinese, English, Japanese, Korean, Spanish, French, Brazilian Portuguese, Dutch, Turkish and Azerbaijani). Every runtime message and every `package.nls` manifest bundle is translated, `quotaDeck.language` offers all eleven bundle identifiers, `auto` resolves the matching display language, and the MCP `language` input accepts the same list. The MCP package is bumped to 0.1.7 because its bundle carries the new localization sources. It also adds GLM on Z.ai (`glm-global`) beside Zhipu BigModel, each platform storing its own API key while sharing the quota windows and peak/off-peak rule, and QwenCloud (international personal Token Plan, `qwen-global`) read through the locally installed official `bailian-cli` (`bl`) without storing any credential, replaces the README per-competitor comparison table with a short positioning section, and splits Configure Providers into a standard entry and an international entry (DeepSeek appears in both).

- 新增 8 套运行时语言包（日语、韩语、西班牙语、法语、巴西葡萄牙语、荷兰语、土耳其语、阿塞拜疆语），`src/localization` 共 11 套文案；`src/core/languages.ts` 成为语言清单单一来源，设置校验、解析器、仪表盘协议与 webview 均从该清单读取。
- 新增 8 份 `package.nls` 文件（ja、ko、es、fr、pt-br、nl、tr、az），设置页、命令面板、快速上手与商店描述共 11 种语言；`package.nls.json` / `zh-cn` / `zh-tw` 补齐 `config.language.*` 新值说明。
- `quotaDeck.language` 枚举扩展为 `auto` + 11 个语言包标识；`auto` 把 VS Code 显示语言前缀映射到对应语言包（`ja`→`ja-JP`、`ko`→`ko-KR`、`es`→`es-ES`、`fr`→`fr-FR`、`pt`→`pt-BR`、`nl`→`nl-NL`、`tr`→`tr-TR`、`az`→`az-AZ`），中文规则保持不变，其余回退 `en-US`。
- MCP `language` 输入与 CLI 帮助改为共享扩展的 11 个语言包标识（新增 `ja-JP`、`ko-KR`、`es-ES`、`fr-FR`、`pt-BR`、`nl-NL`、`tr-TR`、`az-AZ`），MCP 包升版至 0.1.7。
- 测试更新：语言包键位/非空/符号校验覆盖全部 11 套；`resolveLanguage` 覆盖新语言前缀；`package.nls` 键位一致性检查覆盖全部 11 份文件；MCP 联合类型与接受列表断言同步。
- 新增 GLM Z.ai 平台（`glm-global`）：`PROVIDER_IDS` 新增 `glm-global`，端点 `https://api.z.ai`、MCP 凭据 `ZAI_API_KEY`，扩展内使用独立 Secret Storage 槽位，与智谱 BigModel（`glm`）并存；复用同一 `glm.plan` 解析器、额度窗口与高峰/闲时规则（`src/providers/glm/period.ts`，周一至周五 14:00–18:00 UTC+8），显示名 `GLM (Z.ai)`，状态栏短标签 `Z.ai`；周窗口同时兼容 `unit 6 / number 1`（BigModel）与 `unit 6 / number 7`（Z.ai / 新积分制套餐）两种上报写法。
- `quotaDeck.configureGlm` 改为先以 Quick Pick 选择 GLM（BigModel）或 GLM (Z.ai)，流程与 `configureMiniMax` 一致；快速上手（onboarding）服务商列表、凭据清除列表、`quotaDeck.statusBar.primaryProvider` 与 `quotaDeck.statusBar.providerOrder` 及默认顺序均纳入 `glm-global`。
- 新增 3 个运行消息键（`statusBar.segment.glmGlobal`、`credentials.glmGlobal.apiKey`、`credentials.glmGlobal.apiKeyPrompt`）与 `config.primaryProvider.glmGlobal`，11 套语言包与 `package.nls` 同步；未新增命令或默认快捷键。
- MCP 新增 `ZAI_API_KEY`（GLM (Z.ai)），`get_quota` 的 `provider` 接受 `glm-global`。
- README 删除与同类插件的逐项对比表，改为简短定位说明（「为什么选 QuotaDeck CN」/「Why QuotaDeck CN」）；0.4.36 更新说明中的对比表描述同步改为中性表述。
- 测试更新：GLM provider 测试参数化覆盖两个平台主机与独立密钥，registry / settings / providerOrder / switcher / onboarding / credentials / 端点 / MCP 凭据与额度测试同步至全部 7 个 provider。
- 新增国际版 QwenCloud 服务商（`qwen-global`，显示名 `QwenCloud`，状态栏短标签 `QC`，位于 `qwen` 之后）：`PROVIDER_IDS` 共 7 个；复用 `qwen.tokenPlan` 能力与三窗口展示，`QwenTokenPlanWindow.cycle` 新增 `fiveHour`；菜单/开关的 `primaryProvider` 与 `providerOrder` 枚举及默认顺序、`providerOrder.maxItems`（6 → 7）同步纳入。
- QwenCloud 取数跟随官方 `bailian-cli`（`bl`）路线：通过 `execFile` 以固定 argv 调用本机 CLI（无 shell、15 秒超时、失败不泄露 stderr）；先执行 `bl usage token-plan --output json --console-region ap-southeast-1 --console-site international`，没有可解析窗口时回退 `bl console call --api zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage --data {} --output json --console-region ap-southeast-1 --console-site international`；解析 `per5HourPercentage` / `per1WeekPercentage` / `per1MonthPercentage` 与对应 `ResetTime`（`≤ 1` 视为小数用量比、`> 1` 视为百分数，恰好 `1` 视为 100% 已用），Windows 上把 npm 的 `bl.cmd` shim 映射到 `node_modules/bailian-cli/dist/bailian.mjs` 由 Node 执行。
- QwenCloud 不保存凭据：新增 `CredentialKind` `cli-session` 仅作能力描述，`connect()` 以 PATH 中是否存在 `bl` 判定已配置/未配置，每次刷新重新探测（安装/卸载 CLI 无需重载窗口）；在配置流程中选择 QwenCloud 会弹出安装/登录引导弹窗，可一键复制 `npm install -g bailian-cli` 与 `bl auth login --console --console-site international`；不新增命令或默认快捷键。
- 新增 7 个运行消息键（`statusBar.segment.qwenGlobal`、`error.qwenCloud.loginRequired`、`error.qwenCloud.cliFailed`、`onboarding.qwenCloud.setupTitle` / `setupDetail` / `copyCommands` / `copied`）与 `config.primaryProvider.qwenGlobal`，11 套运行时语言包与 11 份 `package.nls` 同步。
- MCP：`get_quota` 的 `provider` 接受 `qwen-global`；它没有环境变量凭据，从进程 `PATH` 探测本机 `bailian-cli`，不进入 `missingCredentials`。
- 测试更新：新增 `blcli.test.ts`、`globalProvider.test.ts`、`qwenCloudSetup.test.ts`，并补充状态栏、悬停卡片、Activity Bar 树、仪表盘、Quick Pick 降级、显示工具与本地化断言；根项目 982 项、MCP 24 项全部通过。
- 拆分“配置服务商”为“配置服务商”（国内/主组：MiniMax CN、DeepSeek、Qwen、GLM）与“配置服务商（国际版）”（MiniMax Global、DeepSeek、QwenCloud、GLM (Z.ai)）：新增命令 `quotaDeck.configureProvidersInternational`，命令面板、欢迎页与快速上手提供第二入口；仪表盘动作行新增第二个配置按钮，首次欢迎通知与 Activity Bar 概览空态同步显示两个入口。引导流程新增作用域参数，按入口过滤可选服务商，“再配置一个”保留当前作用域与待配置清单；DeepSeek 为单一全球账户，因此同时出现在两个入口。无凭据时从“打开额度仪表盘”进入的首次引导仍显示全部服务商（不属于两个命名入口）。
- 新增 3 个运行消息键（`dashboard.configureProvidersInternational`、`welcome.configureInternational`、`onboarding.chooseProviderInternational`）与清单键 `command.configureProvidersInternational.title`，11 套运行时语言包与 11 份 `package.nls` 同步；补充两个作用域选项、保留作用域、两个欢迎按钮、两个概览空态项与仪表盘国际版消息的测试，根项目共 991 项测试通过。
- 文档：README 中英文、`docs/contracts/qwen.md`（注明 QwenCloud 是「默认不依赖单独安装 CLI」约定的例外、CLI 输出契约未经过真实账号实测）、`CLAUDE.md`、`mcp/README.md` 同步。

## 0.4.36 — 2026-12-19

**English summary** — CI and repository automation: a dependency review workflow on pull requests, a coverage job that reports coverage on pull requests, Dependabot labels, a pinned npm CLI version in the npm publish workflow, and the OpenSSF Best Practices self-attestation record with its test; the README comparison table now covers two GLM quota extensions plus extra comparison rows (GLM platform, peak hours, usage history, MCP service, interface languages); and seven display-layer fixes (empty status bar tooltip, stale hero metric in a partial provider, exhausted media weekly window, GLM monthly MCP row in the tree, unrounded tree colours, "No data" tooltip fallback, and Markdown escaping in the MCP report). Marketplace metadata and README now also cover additional search terms (AI quota, LLM usage tracker, 用量监控, 配额监控, 千问额度, 大模型额度) with a quick-install block and updated FAQ headings.

- 新增 `dependency-review.yml`：在 Pull Request 上运行 Dependency Review，按 `low` 级别与 `runtime, development` 范围拦截引入已知漏洞的依赖变更（与 `npm audit` 的阈值一致）。
- 新增 `npm run test:coverage` 与 CI 的 `coverage` 作业：使用 `@vitest/coverage-v8` 生成覆盖率，并在同仓库的 Pull Request 上以评论发布覆盖率报告。
- Dependabot 配置补上 `dependencies` / `github_actions` 标签。
- 新增 `.bestpractices.json`（OpenSSF Best Practices 自证记录）及 `scripts/bestpractices.test.ts` 校验；`coverage/` 与 `.bestpractices.json` 已加入 `.gitignore` / `.vscodeignore` 与打包守卫的排除列表。
- README 增加 OpenSSF Best Practices、CI 状态与 npm（`quota-deck-mcp`）徽章；`quotaDeck.statusBar.warningThresholdPercent` 的说明在三套语言包中补上 GLM Coding Plan 窗口（此前只列出了 MiniMax 与 Qwen）。
- README 的「与同类插件的对比 / How it compares」新增两个 GLM 额度插件列（GLM Coding Plan Usage、GLM/智谱 AI 实时用量监控），并补充 GLM 平台、高峰期标记、历史用量 / 趋势、MCP 服务与界面语言等对比项；同时更正 DeepSeek Balance Monitor 的凭据存储说明（其商店页已注明使用 Secret Storage）。
- 修复状态栏无数据项的 tooltip 被 `setTooltips()` 覆盖为通用标题的问题，点击配置的提示保持可见。
- 修复仪表盘「最低剩余」在服务商状态为 `partial` 时纳入过期指标的问题，改为只采用主额度能力为 `ok` 的指标。
- 修复 MiniMax 媒体模型每周窗口为 0% 时在仪表盘、悬停卡片与 Activity Bar 树中误标为「受每周额度限制」的问题，现显示「已用尽」。
- GLM 的 Activity Bar 节点现在列出月度 MCP 工具调用额度，且该窗口不影响节点状态色。
- Activity Bar 树改用未取整的百分比判定颜色与耗尽状态，与状态栏、悬停卡片和仪表盘一致。
- 悬停卡片在快照成功但没有可显示数据时显示「无数据」而非「未配置」。
- MCP 的 Markdown 报告折叠动态文本中的换行并转义 Markdown 控制字符。
- `.github/workflows/publish-npm.yml` 将 `npm install -g npm@^11.15.0` 固定为 `npm@11.21.3`，消除 Scorecard 的 `PinnedDependenciesID` 告警。
- Marketplace 元数据与 README 补充搜索关键词（如 `AI quota`、`LLM usage tracker`、`用量监控`、`配额监控`、`千问额度`、`大模型额度`），README 顶部新增安装命令块，中英文常见问题补充对应搜索问法与 0.4.36 更新内容。

## 0.4.35 — 2026-12-19

**English summary** — the default colour thresholds are tightened (orange below 10 %, red at or below 3 %; DeepSeek orange at or below 10 and red at or below 3), the dashboard explains its colours and the peak / off-peak badges in a legend under the action row, and its historical usage section appears only once the MiniMax billing records contain a usage record.

- 阈值默认值调整：额度剩余低于 10%（原 20%）显示橙色，低于或等于 3%（原 5%）显示红色；`quotaDeck.statusBar.warningThresholdPercent` 的可设范围从 11–99 放宽为 4–99。
- DeepSeek 余额阈值默认值调整：`quotaDeck.statusBar.deepseekWarningAmount` 默认 10（原 5），`quotaDeck.statusBar.deepseekCriticalAmount` 默认 3（原 2）。
- 仪表盘：动作行下方新增图例，说明绿 / 橙 / 红额度颜色与「峰时 / 闲时」徽章的计费含义，其中的阈值数字跟随当前设置。
- 仪表盘：MiniMax 账单记录中没有用量记录时，整个「历史用量」区块（含范围按钮）不再显示；记录在所选范围之外时区块保留，仍可切换到更宽的范围。
- 截图按新的默认阈值与图例重新生成。

## 0.4.34 — 2026-12-18

**English summary** — a consistency and hardening pass across every surface: configured-but-empty
providers no longer read as "not configured", an expired Qianwen sign-in is named even when another
capability went stale first, the dashboard keeps its range buttons visible without history and no
longer claims a fresh update time from failed fetches, activation survives a Secret Storage
failure, the MCP report carries the billing periods and runs the providers in parallel, and the
release guards, the manifest copy and the docs are aligned with shipped behavior.

- 状态栏在「已配置但无可用数据」时显示「暂无数据」（`state.noData`，三套语言包同步），不再误报「未配置」；GLM 空 `limits` 列表等场景的状态栏与仪表盘不再互相矛盾。
- 混合 stale 状态下，只要存在千问登录过期就优先显示「登录已过期」/🔑标记；Qwen stale 时状态栏图标与文字颜色同步降级为警告。
- GLM API 密钥保存前去除首尾空白（与 MiniMax/DeepSeek 一致），避免尾随换行被原样送进 `Authorization` 头；补齐 `configureGlm` 测试。
- 悬停卡片的失败/过期/弱化行改用内联颜色（VS Code hover 只认内联样式，`t-failed`/`t-muted` class 一直是惰性的）。
- 激活与重连在 Secret Storage 拒绝（如钥匙串锁定）时改为记录日志并按未配置处理，不再中止整个扩展；`selectRange`/仪表盘刷新补上未处理拒绝的捕获。
- HTTP 客户端：`Retry-After` 钳制到 1 小时上限，防止一次异常响应永久停掉定时刷新；非 2xx 响应取消 body，不再占用连接。
- 修复午夜发生夏令时跳变的时区（如 America/Havana）`toDayStart` 落到前一天的问题；启动缓存按当前 range 绘制，不再固定 `last7`；恢复的仪表盘标签页直接画出缓存快照而非空模型；加载遮罩超时从 30 秒延长到 120 秒（覆盖最坏 5×15 秒的串行刷新）。
- 仪表盘：无历史记录时保留范围按钮并显示空态文案（`dashboard.historyEmpty`），不再隐藏唯一的切换入口；「更新于」只统计真正产出数据（ok/stale）的能力，failed 快照不再冒充「刚刚更新」；stale/failed 的 provider 不再进入「最低剩余额度」大数字；`loadCached()` 同步填充 `getLast()`。
- MiniMax：epoch 时间戳 `0` 视为「无订阅/无重置」哨兵值，不再渲染 1970；用量分页改为按 `total_cnt` 续页并在空页/越界/100 页硬上限处停止，服务端限制单页条数时不再静默少算。
- Qwen：设备流轮询缺少 `Status` 字段时立即报错而非无限轮询；网关以 HTTP 401/403 拒绝派生令牌时重签 console token 一次，二次失败映射为「登录已过期」，与 body 层 NotLogined 的处理一致。
- 降级 Quick Pick（仪表盘无法打开时）补齐 Qwen 余额、Qwen Token Plan 窗口与 MiniMax 余额，共享解析器校验缓存形状，缺失数据不再显示 `0%`。
- MCP：`serverInfo.version` 改为构建时注入包版本（此前写死 0.1.0）；报告 JSON 与 Markdown 携带计费时段（`hoursLabel`/`hoursState`）与余额说明（`note`）；五个 provider 改为并行拉取；Qwen 的 `QWEN_MANAGEMENT_TOKEN` 名称纳入 `endpoints.json` 统一管理。
- 守卫与 CI：release-gate 拒绝无法解析的日历 `coverageEnd`；publish-npm 的打包源比对纳入根 `package.json`（`EXTENSION_VERSION` 来源）；endpoints 测试扫描 Qwen provider 并改按 `ENDPOINTS[...]` 字面量匹配；fixture 守卫增加凭据字段名检查（短凭据无处遁形，`consume_token` 例外保留）；guard-package 移除不随 VSIX 发布的 SUPPORT.md、加入 Activity Bar SVG、动态发现 `package.nls*.json`。
- manifest：viewsWelcome 与 walkthrough 正文从硬编码英文改为 `%placeholder%` 并补齐三份 `package.nls*.json`；zh-TW 统一「金鑰/設定/方案」用词；删除死键 `credentials.qwen.loginTitle`；修正 `statusBarMode`/`primaryProvider`/`timeZone` 描述与实际枚举值一致。
- 文档：README 中英文命令表改为与 manifest 一致的真实命令标题；SECURITY.md 补齐 GLM、支持版本改为「最新发布版本」；CONTRIBUTING/SUPPORT 同步命令名与 GLM；`docs/contracts/glm.md` 更新峰时配色规则、`docs/contracts/minimax.md` 更新分页规则；CLAUDE.md 同步。
- 重新生成商店截图（悬停卡片内联颜色）；MCP 包同步升版至 0.1.6（`src/core`、`src/providers` 与受监视模块有变）。

## 0.4.33 — 2026-12-17

**English summary** — the hover card now marks DeepSeek and GLM peak hours with a fire emoji (`🔥`)
instead of a sun (`☀️`), matching the flame the status bar carries; the off-peak label keeps `🌙`.
Both period labels stay colored emoji, so neither depends on the row's text colour. The Marketplace
screenshots are regenerated to reflect the 0.4.31 status-bar colour rules, and the MCP package is
bumped to 0.1.5 because its bundle carries the changed localization sources.

- 悬停卡片的高峰时段标签从 `☀️` 改为 `🔥`，与状态栏的火焰标记对应，空闲时段保持 `🌙`；两者都是彩色 emoji，不随文字颜色变化，三套语言包与测试同步更新。
- 重新生成商店截图，纳入 0.4.31 的状态栏配色规则与 DeepSeek 余额阈值。
- MCP 包同步升版至 0.1.5（捆绑的 `src/localization` 有变）。

## 0.4.32 — 2026-12-17

**English summary** — the Marketplace listing copy is refreshed: the README "What's new" section moves from 0.4.24 to 0.4.31 (GLM support, unified status-bar colour rules, DeepSeek balance thresholds) and both FAQ lists gain a GLM Coding Plan question. A new `scripts/marketplace-audit.mjs` compares the live listing with its gallery search snapshot and ranks keywords; the 2026-12-17 measurements show the search index serving a stale ~2026-12-03 snapshot (0.4.6 for this extension) while the listing detail is current, so no keyword rotation was made. The UI-localization scan test gets an explicit 30 s timeout, and `@types/node` moves to 22.20.8 in the root and MCP lockfiles.

- 刷新 README 商店页文案：中英文「最新更新」从 0.4.24 更新到 0.4.31，补充 GLM（智谱）支持、统一状态栏配色规则与 DeepSeek 余额阈值，并在中英文常见问题中加入 GLM Coding Plan 额度问答。
- 新增 `scripts/marketplace-audit.mjs` 及单元测试：对比线上扩展详情与 Gallery 搜索快照、判断搜索索引是否新鲜并输出关键词排名（索引滞后时退出码为 2，支持 `--json`）。
- 记录 2026-12-17 的 Marketplace 测量：搜索索引仍在提供约 2026-12-03 的旧快照（本扩展为 0.4.6，旧标题与 16 个旧标签），而详情接口已是 0.4.31，因此本轮不轮换关键词，待索引恢复新鲜后再用审计脚本复测。
- 为 UI 本地化扫描测试「passes for the current production sources」显式设置 30 秒超时，避免并发运行时超过默认 5 秒导致偶发失败。
- 开发依赖 `@types/node` 在根工程与 MCP 锁文件中升级到 22.20.8（#23、#24）。

## 0.4.31 — 2026-12-17

**English summary** — the status bar now uses one three-colour font palette across every provider: text colour answers how much quota or balance is left and changes the text only, never the background. Critical segments show red text without the red warning background. GLM's peak window no longer repaints its segment in orange, and DeepSeek's colour now follows configurable balance thresholds (orange at or below ¥5, red at or below ¥2 by default) instead of the pricing period; both providers mark peak hours with a trailing flame codicon and add nothing off-peak.

- 状态栏统一为绿色、橙色、红色三种字体颜色：颜色只表示额度或余额余量，只改变文字颜色，不再使用红色警示背景；严重告急时改为红色字体。
- GLM 高峰时段不再把整段转为橙色：文字颜色只反映额度余量，峰时在片段末尾显示 `$(flame)` 图标，闲时不加图标，与悬停卡片和仪表盘各自表达自身维度。
- DeepSeek 状态栏片段不再按时段变色，改为按剩余余额判断预警：新增 `quotaDeck.statusBar.deepseekWarningAmount`（默认 5，低于或等于该金额显示橙色字体）与 `quotaDeck.statusBar.deepseekCriticalAmount`（默认 2，低于或等于该金额显示红色字体），按状态栏展示的主币种余额金额计算，负值收敛为 0，严重阈值高于橙色阈值时收敛到橙色阈值。
- DeepSeek 峰时同样以段尾 `$(flame)` 标记，闲时不加标记；计费日历超出覆盖范围、时段未知时保留 `· 时段未知` 文字提示，避免缺少图标被误读为闲时。
- 新增设置已加入 `package.json` 与三份 `package.nls*.json` 描述；同步更新 README 中英文说明、`CLAUDE.md` 与全部相关测试。

## 0.4.30 — 2026-12-16

**English summary** — GLM's cached payloads now receive the same defensive reads as the other
providers: a partial or malformed `glm.plan` no longer throws or paints `undefined` / `NaN` in the
status bar, hover card, dashboard or Activity Bar tree, and a stale GLM plan no longer shows a green
segment. The MCP package is bumped to 0.1.4 because its bundle carries the hardened presentation
sources.

- 补齐 GLM 缓存容错：`glmQuotaWindows()` 读取缓存计划时校验 `windows` 是否为数组，丢弃未知窗口类型与畸形条目，并把非有限数值收敛为 `null`；残缺的 `glm.plan` 不再让状态栏、悬停卡片、仪表盘与 Activity Bar 树抛错或显示 `NaN` / `undefined`。
- GLM 计划名（`level`）在悬停卡片、仪表盘与概览树中先校验为非空字符串再展示；状态栏的 `unavailableState()` 读取能力状态时补上可选链。
- 新增回归测试：GLM 缓存窗口畸形、GLM 计划名畸形、GLM 过期计划不显示绿色。
- MCP 包同步升版至 0.1.4（捆绑的 `display.ts` 与 `dashboard/viewModel.ts` 有变）。

## 0.4.29 — 2026-12-16

**English summary** — defensive hardening across the snapshot cache, the presentation surfaces and
the MCP report: a partial or malformed cached payload no longer paints `undefined` / `NaN` or
crashes a surface, stale values never stay green on the status bar, and the MCP report now uses the
same localized wording as the extension.

- 快照缓存读取时丢弃畸形或空的能力状态，保留仍可信的其余能力；`capabilityState()` 对非对象状态返回 `undefined`。刷新间隔变化时同步更新缓存最大时效，不再只在激活时计算一次。
- 时间范围计算改为按本地日历日推进，修复跨夏令时的「昨天 / 近 7 天 / 近 30 天」边界。
- MiniMax 解析：`hasUsageRecords` 仅统计时间戳有效且落在所选范围内的记录；`withAvailability()` 对残缺的窗口与模型字段做规范化，不再让缺字段的缓存产生 `NaN` / `undefined`。
- 展示层容错：`formatMoney()`、DeepSeek 余额明细、Qwen Token Plan 窗口（继续限制在 0–100）与 MiniMax 余额/订阅字段均在读取时校验有限数值与类型；仪表盘、概览树与悬停卡片遇到残缺缓存不再崩溃或显示 `undefined` / `NaN`。
- 状态栏：DeepSeek / Qwen / MiniMax / GLM 的过期数据不再显示为绿色；仅含无限制额度的 MiniMax 快照按文本显示为绿色，同时图标跟随最终色阶。
- 千问登录：用户取消设备流程时静默退出，不再弹出错误；非 `https:` 的验证链接被拒绝，不会打开浏览器。
- 凭据输入：MiniMax / DeepSeek 密钥保存前去除首尾空白，纯空白输入不会覆盖已有密钥。
- `quotaDeck.configureMiniMax` 现在只提供 MiniMax CN / Global 两个区域选择，并写入所选区域。
- 调度器 `reconfigure()` 合并配置时保留未传入的 `onError` 回调。
- MCP 报告的「生成时间 / 无限制 / 缺少凭据」等文案接入本地化，按 `en-US` / `zh-CN` / `zh-TW` 输出。
- 测试：为图标渲染用例显式设置超时，补齐上述回归用例。

## 0.4.28 — 2026-12-14

**English summary** — GLM's segment now follows the vendor's own billing periods: peak
(Monday–Friday 14:00–18:00 Beijing time) turns the segment orange with a `峰时` marker, because
off-peak settles at half the base credit deduction and a green segment at peak would claim cheap
consumption at the most expensive time of the day. The tooltip, dashboard and Activity Bar tree
show the period on the GLM card the same way they already do for DeepSeek. The Marketplace
listing's keywords are re-measured: three dead slots are dropped and GLM phrases take their
place.

- 新增 GLM 计费时段：高峰时段为周一至周五 14:00–18:00（北京时间），非高峰按基础积分的 50% 抵扣，周末全天按非高峰计（来源：智谱官方套餐文档，无节假日例外，因此不需要日历文件，也不存在过期问题）。高峰时段整段转橙并标注 `峰时`；严重水位在高峰时仍保持红色，不会被降级为橙色。非高峰时段不在状态栏加标签——默认状态不值得拉宽段落，时段详情在悬停卡片、仪表盘徽章与 Activity Bar 树的 `provider:glm:pricing` 行展示。
- GLM 的时段与 DeepSeek 的时段相互独立（DeepSeek 有节假日表，GLM 没有），仪表盘模型分别携带 `pricing` 与 `glmPeriod`，每个界面渲染自己那一家的时段。
- 契约文档记录计费时段规则与同行扩展的数据完整性对比：`model-usage`、`tool-usage`、`credit-usage/activity` 与重置历史是同行有而本插件没有的数据，均被设计规格的 fixture 门槛拦住——需要真实套餐密钥抓到响应形状后才能排期。
- 商店关键词按实时测量置换 3 槽：移除 `minimax api`、`deepseek api`、`状态栏`（三个词在搜索结果前 30 名里都找不到本插件，是死槽）；加入 `glm coding plan`（此前完全缺席，竞品以标题占据前两位）、`智谱额度`（全市场零结果，加入后本插件是该词组唯一结果）、`zhipu quota`。实测确认 `glm quota` 仅凭标题即排第一。
- MCP 包同步升版至 0.1.2（捆绑的 providers 源码有变）。

## 0.4.27 — 2026-12-14

**English summary** — the status bar got shorter: the five-hour pool is the segment's headline
number and no longer carries a `5h` label, and GLM's segment names itself `GLM` instead of `GL`.
The GLM quota windows are reported in a fixed order, so the headline number stays the five-hour
pool whatever order the server sends.

- 状态栏的 MiniMax 段去掉 `5h` 标签：5 小时额度池就是该段的头号数字，段本身已经在回答「现在还能用多少」，再给它起个名字只会把段拉宽。每周窗口保留 `周` / `Week`，后面的第二个数字需要说明自己属于哪个池。GLM 段同理。
- GLM 在状态栏的标签由 `GL` 改为 `GLM`，与其余界面（悬停详情、Activity Bar、仪表盘）使用的名称一致。
- 修复：GLM 额度窗口改为固定顺序（5 小时、每周、MCP 工具额度）。服务端按自己的顺序返回 `data.limits[]`，而状态栏把窗口列表当作有序列表读取——去掉标签后，一次服务端重排就会把每周窗口顶到最前面，改变该段回答的问题。
- 同步重新生成商店截图的四张图（状态栏文案有变），并更新契约文档：记录智谱 2026-10-16 的密钥分类规则——套餐额度跟随**密钥**而非仅跟随账户，非套餐密钥即使账户有 Coding Plan 也会读到 `code:500`；补充按量付费余额不可由 API 密钥读取的复核结果。

## 0.4.26 — 2026-12-14

**English summary** — A provider added in a later release is no longer silently invisible. The
stored provider order is reconciled with the registered providers: a provider the order does not
mention is appended once and written back to the level the user set it at, and a provider the user
removes afterwards stays removed.

- 修复：升级后新增的服务商不再被静默隐藏。`quotaDeck.statusBar.providerOrder` 决定哪些服务商出现在哪些界面，而这份清单是用户自己保存的 —— 清单早于某个服务商注册时，那份清单里就没有它，于是它在状态栏、悬停详情、Activity Bar 概览与仪表盘里**全部消失**：没有段落、没有行、没有报错，密钥明明躺在 Secret Storage 里，刷新还报健康。用户无法从界面判断发生了什么。现在清单里缺失的服务商会被追加一次，并写回用户设置的那一层。
- 追加记录同时是被拒记录：被追加的服务商若又被用户从清单里移除，就不会再回来 —— 第二次移除是最后一次，隐藏的规则没有被削弱。
- 因此，后续版本新增的服务商对从未动过该设置的用户同样是可见的；而此前被用户手动移除的服务商会回来一次，用户再移除一次即保持隐藏。
- 设置说明同步更新（英/简中/繁中），说明这条追加规则与再次移除即可隐藏。

## 0.4.25 — 2026-12-14

**English summary** — GLM (Zhipu BigModel) joins the monitored providers: the Coding Plan's
5-hour pool, weekly pool and monthly MCP allowance, read with a plain API key. The window
rendering that MiniMax and GLM share is extracted into one module, and a machine-checked
provider contract makes the next provider a checklist rather than a hunt through four surfaces.

- 新增 GLM（智谱）额度监测：Coding Plan 的 5 小时额度池、每周额度池与每月 MCP 工具额度，用普通 API 密钥即可查询，不需要浏览器会话。
- GLM 没有可由 API 密钥读取的按量付费余额，因此不显示余额行；仪表盘写明余额需在智谱开放平台查看，而不是显示一个 0。
- GLM 的 `percentage` 是**已用**比例，与 MiniMax 的**剩余**比例相反，解析时取反并钳到 0–100；两个额度池彼此独立，不套用 MiniMax「周额度用尽阻塞 5 小时」的规则。
- GLM 的错误在 HTTP 200 里返回：`1000`/`1001` 是认证失败，`500` 表示账号未开通 Coding Plan，呈现为「不支持」而非「失败」；已存的外来密钥在发出请求前就被拒绝，不会把别家的密钥发给智谱。
- 抽出「额度窗口型」服务商的共享渲染模块（状态栏段落、悬停详情行、Activity Bar 子节点、仪表盘计量条），MiniMax 与 GLM 共用；四个界面里重复的窗口渲染从四处收到一处。
- 新增服务商契约守卫测试：每个服务商 id 必须出现在所有映射里，四个界面的派发不再有 `else` 兜底，漏掉一个界面由 CI 拦截而不是画成别家。
- 状态栏段落上限由 3 段提升到 4 段（MiniMax 国内/国际本就共用一个位置），清单里的「最多 3 段」描述同步更新。
- 未知百分比不再被画成 0：旧缓存缺字段时显示为「未知」而不是绿色 NaN% 或 0% 的空轨道；超出 0–100 的数值在数字与轨道上同时钳位。
- 商店关键词按实测取舍：去掉 `token plan`，换成 `智谱`；`GLM` 本身进标题，不占关键词位。
- MCP 服务器新增 `GLM_API_KEY`，`get_quota` 工具同时报告 GLM 额度。

## 0.4.24 — 2026-12-11

**English summary** — the hover card stopped naming the same thing three times (the brand already
says "CN"); Traditional Chinese (`zh-TW`) joins the interface languages; the dashboard gained a
Settings button; the hover card drops a note the dashboard already carries.

- 悬停卡片不再重复三遍同一件事：标题行原本是「QuotaDeck CN · [国产模型] · 国产大模型额度」，而品牌名已经含 "CN"，徽章又说一遍，标题第三次 —— 40 像素里同一件事说了三遍。徽章已删除，标题改为「大模型额度与余额」/ `LLM quota & balance`。
- 「国产」这一框架本身预设了「国产 vs 海外」的二分，那是中文用户内部的分类习惯；插件面向的是使用 MiniMax / DeepSeek / Qwen 的开发者，无论他们在哪里。现在标题描述的是**这个插件做什么**（额度与余额），而不是**这些模型来自哪个国家**；具体是哪三家，卡片里紧接着就列着。关键词表里的 `国产大模型` 等中文词不受影响 —— 关键词负责被搜到，界面文案负责被看懂，两者不必共用同一个框架。
- 悬停卡片移除「积分余额需在 MiniMax 控制台查看」一行：仪表盘里已有同样的提示，卡片重复一遍只会拉长它。卡片因此更紧凑。
- 帮助命令的说明文案同样去掉国籍框架，改为直接点名三家厂商。

## 0.4.23 — 2026-12-11

- 换掉一个无效关键词：`千问 api` 换成 `用量`。实测 Marketplace 的搜索对「中文 + 拉丁字母」混合查询会丢掉中文部分、只按拉丁词匹配 —— 搜 `千问 api` 时返回的全是 REST API 工具，没有一个是额度类扩展，所以这个标签无论写不写都不影响结果。纯中文词正常索引（`深度求索` 已生效），而 `用量` 目前有 26 个结果且本插件完全不在其中，`配额` 类的词同理留待观察。
- 纯中文长尾的效果对照（发布 0.4.22 后实测）：`深度求索` 从「不在结果中」变为结果集内第 3；`千问` 由第 2 升到第 1；`额度监控`、`国产大模型` 保持第 1。

## 0.4.22 — 2026-12-11

- 仪表盘新增设置按钮：齿轮图标，位于「配置服务商」之后，点击直接打开本插件的设置页（`@ext:alexmultiagent.quota-deck`）。此前要改语言、刷新间隔或警告阈值，必须从命令面板另找入口。
- `quotaDeck.language` 新增繁体中文（台湾）。界面全部 44 条文案都有繁体版本，`auto` 会把 `zh-TW` / `zh-HK` / `zh-Mo` / `zh-Hant` 识别为繁体，其余中文仍为简体。
- 扩展列表里的名称与简介也随显示语言切换：新增 `package.nls.zh-tw.json`，`npm run check:locales` 现在会校验每一个 `package.nls*.json` 的键与默认包完全一致，新增语言不会再悄悄缺键。
- 关键词按实测重新取舍：删掉 5 个在商店搜索结果里完全命不中的词（`status bar`、`balance monitor`、`reset countdown`、`api quota`、`balance`），换成 4 个高意图长尾（`deepseek api`、`minimax api`、`qwen api`、`千问 api`）与 DeepSeek 的中文公司名 `深度求索`。实测 `深度求索` 只有 2 个结果、我们此前完全不在其中。
- 说明：单个品牌词的排名主要由安装量决定。实测一个 3067 次安装、标题含全部三个品牌的同类扩展，在 `deepseek` 上排第 107，而本插件 9 次安装排第 125 —— 元数据已接近该路径的上限，`minimax`（第 16）与 `qwen`（第 12）已在首页。

## 0.4.21 — 2026-12-11

- 标题改成产品名与品类词前置：Marketplace 的搜索排序主要由标题决定，实测同一查询词下「标题里含有该短语」的扩展整体排在前面，与安装量无关（安装量只有 2 次的同类扩展排在 9 次的我们前面）。原标题把自造品牌词放在最前，牺牲了最贵的曝光位；新标题为「MiniMax DeepSeek Qwen Quota Monitor & Usage Tracker — QuotaDeck CN」，三个产品名开头保住品牌词检索，「Quota Monitor」与「Usage Tracker」两段连续短语覆盖两个品类词。
- 简介补上 `usage` / `tracker` / `balance` 三个高频词：竞品的简介几乎都含这三个词，而我们的简介一个都没有。关键词表从「泛用词」换成「竞品正在赢的长尾词」，并删掉 4 个实测无用的词（`api key balance`、`coding plan`、`model studio`、`alibaba cloud`——对应的查询我们全部跌出前 200 名）。中文关键词（额度监控、国产大模型、千问、百炼、余额监控）实测稳居第一，未作改动。
- 商店首页改为中英同构的双语单文件：Marketplace 只渲染 `README.md` 且不按语言切换（`Accept-Language` 传英文或中文返回的都是同一份），英文关键词带来的国际流量此前全部落在中文页上。现在英文在前、中文在后，首屏补上「谁适合用」与竞品对比表。
- 三张英文截图里的中文消失：套餐名（`TokenPlanMax-年度会员`）改为按语言取值——套餐名是账户数据，随账户自身的语言走；编辑器背景从 README 源码换成一段源码文件，不再是一篇中英混排的文章。
- 新增 VS Code 原生发现入口：`contributes.walkthroughs`（出现在欢迎页的「Walkthroughs」）、`contributes.viewsWelcome`（Activity Bar 树未配置时不再是一片空白，而是给出配置入口）、`contributes.menus.statusBar`（可直接右键状态栏刷新）。此前插件除了状态栏那一条，没有任何入口能被新装用户发现。
- 命令标题补上检索词：`Open Dashboard` 一类的通用名改成了 `Open Quota Dashboard`、`Configure MiniMax Quota (Token Plan Key)` 等，用户在命令面板搜「额度」「余额」「minimax」现在能找到本插件。
- 清单新增 `sponsor`（商店详情页的赞助按钮）、`capabilities.untrustedWorkspaces`（扩展要读 Secret Storage 并访问厂商接口，不受信任的工作区里理应停用）、`extensionKind: ["workspace"]`；新增 `SUPPORT.md`，商店会自动渲染「Report issues on GitHub」链接。
- MiniMax 用量聚合不再把缺失的数字当成 0：服务端若改了 `consume_token` / `consume_cash` 的名字或类型，此前余额会静默显示 ¥0.00 / 0 tokens，而界面照常渲染那个格子。现在缺失即为「未知」（`null`），界面显示 `—`。金额尤其不能被当成 0。
- MiniMax 套餐找不到 `general` 行时不再拿别的模型冒充：契约规定 `general` 是 coding plan、`video` 是媒体额度，此前找不到 `general` 就回退到第一行，于是视频额度的计数会以「看起来完全正常」的数字显示成 coding plan 的额度。现在按契约漂移报错，界面显示失败原因。
- 缓存快照按时间过期：此前缓存没有任何时效规则，几周前抓的数据在启动时以正绿色画进状态栏，与刚抓的数值完全一样。现在超过时效的快照读出即为「已过期」，但数值仍然保留。
- 仪表盘的「立即刷新」不再被吞掉：手动刷新在飞行途中时，强制刷新会直接返回旧的那次，点击看起来像坏掉的按钮。
- 状态栏不再把未配置或过期的服务商涂成绿色：此前会出现一个绿色段落配一个灰色「未配置」图标，自相矛盾，而绿色在传达「一切正常」。
- 千问的剩余百分比在四个界面上现在一致：仪表盘与悬停详情夹在 0–100 之间，状态栏与 Activity Bar 不夹，缓存里存着越界值时会显示 0–100 之外的百分比。
- HTTP 响应体加了大小上限；重试退避的等待现在响应取消（此前中止请求仍要干等最多 3 秒）。
- `capabilityValue` 加了运行时校验，不再把任意形状的缓存数据直接断言成目标类型——它是缓存数据进入界面的唯一入口。
- 发布流水线：CI 现在跑 release gate 与 `vsce package`（此前只有打 tag 时才跑，PR 阶段是绿的、打 tag 才炸）；Open VSX 的令牌不再出现在命令行参数里（改为只走环境变量），并支持 Open VSX 的 OIDC 免密发布（`ovsx` ≥ 1.4.0 已支持，此前文档写「Open VSX 没有 OIDC 交换」已过时）；MCP 包的依赖树纳入 `npm audit`；MCP 的版本联动检查补上了实际被打进包的 `src/presentation/**`。
- 仓库治理：新增 `CODEOWNERS` 与 `FUNDING.yml`，开启私密漏洞上报（`SECURITY.md` 一直承诺这条通道，实际并未开启）。
- 文档：CLAUDE.md 修正三处与代码不符的描述（重置倒计时并不存在于 Activity Bar 树、DeepSeek 的 `usage.ts`/`aggregate.ts` 已不在生产链路上、状态栏错误短标签实为 9 个而非 7 个），并新增「Marketplace 可发现性」一节记录搜索排序的实测结论。

## 0.4.20 — 2026-12-10

- 状态栏的「峰时」不再显示为绿色：DeepSeek 高峰时段每 token 更贵，绿色等于在最贵的时刻告诉你「一切正常」。峰时段整段改用橙色（warning），闲时段保持绿色，与悬浮详情里已有的橙色时段标签一致。
- 仪表盘的时段徽章不再写死绿色：此前无论高峰还是闲时都渲染成绿色，与悬浮详情自相矛盾；现在按实际时段着色——高峰橙、闲时绿、日期不在定价日历覆盖范围内时用次要文字色。

## 0.4.19 — 2026-12-10

- 新装即用：首次激活且尚未配置任何凭据时，弹一次提示并直达配置流程；状态栏那枚「未配置」的提示也改成可点击说明（此前只有一个状态栏文字，新用户看不出该点哪里）。插件此前只能靠用户主动点状态栏或 Activity Bar 才会出现配置入口。
- 状态栏不再塞整句错误：认证失败、登录过期、限流、超时、网络错误、响应异常、密钥不匹配各有短标签，完整原因留在悬停详情与 Activity Bar 里。此前「Authentication failed. Reconfigure your credentials.」这样的整句会占掉大半条状态栏，把别的插件的条目挤出去。
- Marketplace 列表页补齐：分类加入 `AI`（原先只有 `Visualization`，`Other` 被商店丢弃），新增 1200×800 横幅图并置于 README 开头（商店没有独立的横幅资源位——`galleryBanner` 只认颜色与主题，列表页的 Media 区来自 README 里的图片），开启问答页，关键词把泛用词换成竞品正在赢的长尾词（`api key balance`、`reset countdown`）。README 首屏改为「英文摘要 → 徽章 → 横幅 → 截图 → 能力表」，首张真实截图不再排在第二个二级标题之后。
- 补齐 MiniMax 凭据获取指引：README 此前只有 DeepSeek 与千问两节，MiniMax（占四个位置里的两个）没有任何密钥来源说明；现在给出国内版与国际版的开放平台地址与 Token Plan 订阅地址，并说明两个区域账号独立、密钥不通用。README 中「每周额度倍数」也改成了界面里实际显示的「周额度上限」——此前照着 README 找那一行会找不到。
- 新增英文版 README（`README.en.md`）：插件界面本来就中英双语，但文档只有中文，Marketplace 的国际访客与英文检索都吃不到内容。
- 六张商店截图全部重录：旧图拍于 2026-11-20，此后的状态栏倒计时、文字额度轨道、闲时/峰时措辞、周额度上限、仪表盘按钮等改动都没有反映在图上。现在由 `scripts/capture-screenshots.mjs` 直接调用真实的渲染代码生成，可重复执行，从此不会再出现「文档过期」。
- MCP 服务器具备 npm 发布流程（`quota-deck-mcp`）：新增 `mcp-v*` 标签触发的 OIDC 发布工作流（此前只能从源码构建，`npx -y quota-deck-mcp` 用不了）；发布包只含 `dist/index.js`、README 与 LICENSE。npm 要求包已存在才能配置 trusted publishing，首个版本仍需手动发布。
- 仓库协作：新增 `CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、问题与 PR 模板，修正 `SECURITY.md` 里停在 0.4.2 的支持版本表。

## 0.4.18 — 2026-12-10

- 修复把别家的密钥填进 MiniMax 输入框后，整块界面都归咎于 MiniMax 的问题：DeepSeek 的 API 密钥（`sk-` + 32 位十六进制）误填进 MiniMax 的 Token Plan 输入框时会被照单全收并写进 Secret Storage，随后 MiniMax 以 HTTP 200 + `base_resp.status_code` 拒绝它，状态栏显示「MM ⊗ 认证失败，请重新配置凭据。」，仪表盘也只剩一张 MiniMax 卡片——而真正要配的 DeepSeek 因为自己没有凭据，被状态栏与仪表盘整体隐藏，用户完全看不出错在哪里。
- 密钥输入框现在按各家密钥形状校验：形状属于别家（MiniMax `sk-cp-` / `sk-api-`、DeepSeek `sk-` + 32 位十六进制、千问 `sk-sp-`）的密钥在输入框就被拒绝，并直接指出该用哪个命令保存；形状谁也认不出的密钥照常接受，不会误伤。形状表在 `src/providers/credentialShape.ts`，依据是 `docs/contracts/` 里已验证的字段与上游 `MiniMax-AI/cli`。
- 已经存错位置的密钥也能被诊断出来：服务商拒绝凭据时，若发现存档凭据的形状属于别家，报错改为「密钥属于 DeepSeek，请改用「配置 DeepSeek」」这类文案，而不是笼统的「认证失败，请重新配置凭据。」
- 周额度补上分母：悬浮详情与仪表盘的「每周额度倍数 1.5×」改为「周额度上限 150% · 1.5×」。控制台按 base-100 点显示周额度（`周限额 74% / 150%`），插件显示的是同一个 150 点额度的剩余比例（`50%`）——`150 − 74 = 76` 点即 `76 / 150 ≈ 50.7%`，两个数字互补而非矛盾；只给百分比、不给这个比例的分母，两边永远对不上。插件的数字本身没有错。

## 0.4.17 — 2026-12-09

- 状态栏的 DeepSeek 时段改用两字缩写「闲时 / 峰时」（`Off-peak / Peak`）；仪表盘与 Activity Bar 使用「空闲时段 / 高峰时段」（`Off-peak hours / Peak hours`），悬浮详情保留 emoji 时段标签，英文也同步为长文案。单独一个「空闲」容易被读成系统空闲，而不是 DeepSeek 的错峰时段。
- 「已用尽 / 受每周额度限制」在悬浮详情改用内联颜色：已用尽为 critical 红，受每周限制为 warning 橙。`t-muted` 在 VS Code hover 中没有样式，之前实际显示为白色；0% 时额度条没有填充格，标记本身承担严重程度提示。
- Qwen Token Plan 在 Activity Bar 中补上「已用尽 / 受每周额度限制」标记，之前只有悬浮详情和仪表盘显示。
- 高峰太阳改用 emoji 呈现「☀️」，与「🌙」一致带颜色。

## 0.4.16 — 2026-12-09

- Marketplace 搜索元数据按实际检索行为重写：标题加入「额度监控 / Quota Monitor」，关键词覆盖 minimax quota、minimax balance、deepseek balance、qwen quota、千问、通义千问、百炼、额度监控、余额监控、国产大模型等 30 个词。实测 Marketplace 稳定索引标题、关键词与 README；旧关键词里的 `API 余额`、`balance monitor` 等带空格组合无法命中，本次改为可命中的单词与中文短语。
- README 增加「一个插件，三家额度」对比表与「常见搜索」问答，明确 MiniMax 额度、DeepSeek 余额、千问/百炼 Token Plan 的搜索路径；新增 Open VSX 徽标与发布渠道说明。
- 英文简介缩短到 194 字符，避免 Marketplace 200 字符截断；中文简介补入千问/百炼与 Secret Storage。

## 0.4.15 — 2026-12-07

- 悬浮详情的额度长柱改用参照插件（MiniMax Status）的那一对字符：实心 `▰`（U+25B0）、空心 `▱`（U+25B1）。空槽从此是一只真正的空心格，而不是上一版的斜纹块——3% 的窗口一眼就能看出只剩一格。
- 这一对是唯一在所有字体栈下都等长的组合：Chromium 实测两者步进都是 13.0px，在 system-ui、Segoe WPC、Segoe UI、Consolas 与通用 sans-serif 五种栈下整条轨道的漂移都是 0.00px；上一版的 `█` + `░` 在 system-ui 栈下会漂移 30.3px。判断字符尺寸要用 Chromium 的 `canvas.measureText()`，字体文件本身的度量不作数——浏览器会逐字符挑回退字体。

## 0.4.14 — 2026-12-07

- 修复悬浮详情的额度长柱各行长度仍然不一致：v0.4.13 改用空心方框 `▢` 画空槽，但界面字体里没有和实心方块同尺寸的空心方框——Chromium 实测 `■` 11.2px、`□` 7.9px、`▢` 13.0px，空心格一多整条就变长（最多差 40 多像素）。空槽改用方块家族的 U+2591 `░`，与实心块 U+2588 `█` 同尺寸同步进，各行长度严格一致，填充与未填充仍靠形状区分。

## 0.4.13 — 2026-12-07

- 修复悬浮详情的额度长柱把「几乎用尽」画成「满格」：长柱的空槽此前也是实心块，只靠颜色区分已用与未用，因此千问每月额度只剩 3% 时，整条柱子就是一排没有填充色的实心块，看上去与 100% 无异。现在空槽改为空心方框 `▢`、剩余部分为实心方框 `■`，形状本身就带出数值——剩余不为 0 时至少填一格，0% 时整条为空并标注「已用尽」。
- 额度长柱各行长度不再随填充量变化：界面字体是比例字体，实心方框 `■` 是 0.875 em、空心方框 `□` 只有 0.625 em，填得越满整条越长（每格差 4px），各行无法横向比较。空槽改用 U+25A2 `▢`，同样是空心方框但步进与 `■` 一致，每行长度恒定。
- 悬浮详情的额度长柱改用共享的 `quotaTone` 上色：≤5% 为红色、低于 `warningThresholdPercent` 为橙色、其余为绿色，与状态栏、Activity Bar 和仪表盘一致；此前悬浮详情恒为绿色，3% 的窗口看不出告警。
- 千问 Token Plan 窗口用尽时不再只显示一个裸的「0%」：悬浮详情与仪表盘都标注「已用尽」，与 MiniMax 的额度行一致。
- 千问登录过期时不再笼统地说「数据已过期」：悬浮详情显示「登录已过期，请在仪表盘中重新配置该服务商」，Activity Bar 概览、仪表盘与连接检查报告统一显示「登录已过期」，状态栏显示「🔑过期」——只有换凭据能解决的那种过期才值得单独标记；网络等原因导致的过期仍是原来的文案。
- 状态栏的千问段不再显示套餐剩余后的重置倒计时，只保留「套餐 38%」这一个数字。
- 仪表盘的两个按钮加上标识：「立即刷新」前加 ⟳、「配置服务商」前加 🔑；Activity Bar 概览里的「配置服务商」用的是同一句文案，也一并带上。

## 0.4.12 — 2026-12-06

- 修复 `minimatch` 依赖漏洞：仓库固定在 11.0.9，命中新公告 GHSA-3924-r96c-gp9w（影响 11.0.6–11.0.9，修复于 11.0.10）。override 下限升到 `^11.0.10`，锁定文件同步到 11.0.10。
- CI 新增 `npm audit` 步骤（默认 low 阈值）。此前 CLAUDE.md 声称 CI 的 audit 覆盖 minimatch，但工作流里并没有这一步——漏洞因此只能靠 Dependabot 变红来发现。现在由构建直接拦截。
- Dependabot 的 minimatch 忽略规则收窄为只忽略有漏洞的版本区间（`< 11.0.10`），不再屏蔽全部版本；此前全量屏蔽会让 Dependabot 的安全更新直接失败（`all_versions_ignored`）并在仓库留下红色运行。
- 新增 `scripts/dependencies.test.ts`：锁定 override 下限、锁定文件解析版本与 `@vscode/vsce` 的版本范围，防止三者被静默改动。

## 0.4.11 — 2026-12-06

- 状态栏更紧凑：MiniMax 的每周窗口不再显示重置倒计时（每周窗口在固定周期边界重置，倒计时只会加宽状态栏；悬停详情、Activity Bar 与仪表盘仍显示完整倒计时），5 小时窗口的倒计时保留。
- 状态栏的过期标记由「数据已过期」缩短为「过期」；悬浮详情、仪表盘、Activity Bar 与连接检查报告仍使用完整的「数据已过期」。

## 0.4.10 — 2026-12-04

- 修正 MiniMax 每周额度百分比：`current_weekly_remaining_percent` 已经是「剩余 ÷ 周总额」的 0–100 比例，v0.3.3 起又乘了一次 `weekly_boost_permille`（1.5×），导致每周显示 131%、进度条却只能画满 100%。现在不再缩放百分比，加成倍数在悬浮详情与仪表盘单独显示为「每周额度倍数 1.5×」；启动时缓存的旧快照（缺少 `weeklyPercentBasis: 'total'` 标记）会被丢弃，不会先闪出放大后的数值。
- 状态栏的每个额度窗口在百分比后显示重置倒计时（与悬浮提示相同的 `$(clock)` 图标和 `4m` / `3h0m` / `2d9h` 紧凑格式）：MiniMax 的 5 小时与每周窗口各自带倒计时，Qwen 显示当前最紧窗口的倒计时，DeepSeek 没有重置时间因此不显示。段首的对号 / 警告 / 错误图标位置不变。
- 状态栏 MiniMax 的「5小时」窗口标签改为「5h」，压缩宽度并与重置倒计时（`4m`、`2d9h`）的风格一致；悬浮提示与仪表盘仍使用「5 小时」。
- 文档：契约记录「每周百分比是周总额的剩余占比、加成仅作信息展示」，并说明与官方 CLI 显示口径的差异。

## 0.4.9 — 2026-12-04

- 所有“上次刷新 / 更新时间”改为精确到秒（`YYYY-MM-DD HH:mm:ss`）：状态栏悬浮提示底部、Activity Bar 树节点提示、仪表盘顶栏“更新于”与各 provider 详情、`QuotaDeck: 检查连接` 报告中的“上次刷新”。默认刷新间隔已是 30 秒，分钟精度无法看出最近一次抓取发生在哪一秒；重置时间、到期时间等仍保持分钟精度。

## 0.4.8 — 2026-12-04

- 彻底移除已弃用的 `quotaDeck.refreshIntervalMinutes`：设置页只保留 `quotaDeck.refreshIntervalSeconds`（默认 30 秒，15–3600 秒）。旧项不再读取，曾修改过分钟数的用户升级后按默认 30 秒生效；本插件安装量小，未做一次性迁移。

## 0.4.7 — 2026-12-04

- 新增 `quotaDeck.refreshIntervalSeconds`（默认 30 秒，可设 15–3600 秒），取代以分钟为单位的 `quotaDeck.refreshIntervalMinutes`。旧设置保留并标记弃用，仅在未设置新项时按分钟换算生效；默认刷新间隔随之由 3 分钟缩短到 30 秒，明显缩小与其它 MiniMax 状态栏插件之间的数据滞后。
- MiniMax 账单分页不再每轮拉取全部历史：`/account/amount` 按时间倒序返回记录，某一页的最旧记录早于所选区间起点时即停止翻页；区间统计结果不变，契约已记录在 `docs/contracts/minimax.md`。
- 修复打包守卫漏掉 `tmp/` 目录的问题：守卫原先只拦截 `tmp-` / `tmp.` 前缀，`tmp/` 下的临时文件会进入 VSIX；现在三种前缀都拦截，`.vscodeignore` 也同步排除 `tmp/`。

## 0.4.6 — 2026-11-23

- 仪表盘的 webview 现在只接受来自自身 origin 的消息。扩展主机发来的消息带着与 webview 相同的 origin（桌面端 `vscode-webview://<id>`，vscode.dev 为 `https://<id>.vscode-cdn.net`），其它 origin 的消息在读取内容之前就被丢弃；原有的按字段白名单校验消息内容的检查保持不变。
- 清理了五处没有任何引用的死代码（`src/core/time.ts` 的 `HOUR`、`src/presentation/statusBar.ts` 的 `StatusTone`、`src/presentation/tooltip.ts` 的 `WindowView`，以及两个测试文件里的多余导入），并在 `tsconfig.json` 打开 `noUnusedLocals`，让同类问题以后在编译期就被发现。
- 修正 CodeQL 工作流：`init` 步骤的 `paths` 入参在 codeql-action v4 里已经不存在（运行日志里是 `Unexpected input(s) 'paths'`），此前整个仓库都被扫了一遍，注释里"只扫两个 TypeScript 根"的说法与实际不符。现在改用 `.github/codeql/` 下的配置文件按 `src` 与 `mcp/src` 两个根分别扫描，并排除测试文件与只在本机运行、不随扩展发布的 `scripts/` 工具。

## 0.4.5 — 2026-11-23

- 维护版本：把「已用尽 / 受每周额度限制」标记的判断收敛到共享 helper `quotaStateText()`（`src/presentation/display.ts`），悬浮提示、Activity Bar 与仪表盘不再各自维护一份同样的规则；界面显示不变。
- 文档：CLAUDE.md 补充发布路径（本机 `github.com:443` 被封，需走 `ssh.github.com:443`）、新增快照派生字段应在读取时推导而不是加 cache 规则、以及额度窗口两种标记的约定。

## 0.4.4 — 2026-11-23

- 每周额度用尽时，5 小时窗口不再显示成"还有余额可用"：该行数字保留（真实账户数据），但会标注"受每周额度限制"（英文 `Blocked by weekly quota`），每周窗口标注"已用尽"；状态栏只显示决定当下可用性的那个窗口，不再显示被每周额度封住的 5 小时窗口。
- 悬浮提示与 Activity Bar 新增「视频 · 每周」一行，显示视频自己的每周额度与重置时间（仪表盘原本就有）；视频自身每周额度用尽时同样标注为受限。
- 判定依据为 MiniMax 官方用量规则：文本、声音类模型需要 5 小时与每周两个窗口都还有余额，5 小时窗口刷新不会恢复本周已用额度；规则实现在 `withAvailability()`，按读取时推导，升级前缓存的快照在启动时也能立即正确显示。

## 0.4.3 — 2026-11-23

- 默认自动刷新间隔由 5 分钟调整为 3 分钟，仍可在 1–60 分钟之间设置。
- 修复窗口重载后仪表盘停留在旧数据的问题：仪表盘现在注册 `WebviewPanelSerializer`，重载后自动重新挂载、恢复历史区间并立即刷新；旧版遗留的仪表盘标签页需要关闭后重新打开一次。
- 仪表盘顶栏显示“更新于”时间；点击“立即刷新”会立即进入加载态、暂时禁用按钮并强制刷新，即使额度数值未变化也能确认刷新已发生。
- 补充仪表盘手动刷新、自动刷新、窗口重载恢复和真实缓存模型校验的回归测试。

## 0.4.2 — 2026-11-23

- 状态栏悬浮提示的重置时间改为“时钟图标 + 紧凑时长”：显示 `3h0m`、`6d22h` 这样的倒计时，不再显示“3小时后重置”（英文 `Resets in 3h0m`），中英文界面显示一致；时钟图标使用 VS Code 主题图标，颜色跟随主题。
- 时长规则：不足 1 天显示“小时 + 分钟”（分钟为 0 也保留），1 天及以上显示“天 + 小时”，不足 1 小时只显示分钟；`tooltip.resetsIn` 文案已从两个语言包移除。

## 0.4.1 — 2026-11-23

- 状态栏悬浮提示的额度行不再显示绝对重置时刻（`11-23 05:00`），改为显示距离重置还有多久，例如“4小时26分钟后重置”（英文 `Resets in 4h 26m`）；确切的重置时刻仍可在仪表盘查看。
- 悬浮提示的倒计时按列左对齐，首字母上下对齐成一列；重置行的 `↻` 图标移除（文案已包含“重置”），底部“上次刷新”前的图标改为 `⟳`。

## 0.4.0 — 2026-11-23

- **破坏性变更**：最低支持的 VS Code 版本由 1.95 提升到 1.101（Electron 35 / Node 22.14），扩展 bundle 目标同步改为 `node22`；MCP server 要求 Node `>=22.14.0`。低于该版本的 VS Code 仍在 1.95 上使用旧版扩展，不会自动获得此版本。
- 工具链升级：TypeScript 5.9 → 7.0（含 MCP 子包）、Vitest 2.1 → 5.1、esbuild 0.24 → 0.28、`@vscode/vsce` 3.9 → 4.1；GitHub Actions 升至 checkout / setup-node / upload-artifact v7。
- i18n 守卫迁移到 TypeScript 7 的 `typescript/unstable/ast` 扫描器，替换已移除的旧编译器 API；扫描结果与旧实现在全部生产源码上一致，并补充正则字面量、模板嵌套与除法边界的测试。
- 新增根包 PR CI：每次 PR 运行 typecheck、测试、构建与本地化 / fixture / 打包守卫；`@types/node` 大版本继续固定在 22，避免类型领先于运行时。
- 修复 Windows 下 Vitest 5 因盘符大小写重复加载运行时、导致所有测试在 `describe()` 失败的问题；`npm test` 与 `npm --prefix mcp test` 改为通过 `scripts/run-vitest.mjs` 启动。
- 打包守卫收紧：拒绝任意层级的 `node_modules`、Vitest / Vite 缓存、`tmp-*` 与 `output/` 文件进入 VSIX，防止开发临时文件被误打包。

## 0.3.18 — 2026-11-22

- 维护版本：DeepSeek 忙时/闲时日历扩展至 `2027-12-31`，纳入 2027 年元旦、春节、清明、劳动节、端午、中秋和国庆假期；超出覆盖范围时仍显示“时段未知”。
- 新增每月自动检查：定价日历剩余不足 60 天时创建/更新维护 issue；Dependabot 每周检查根包、MCP 子包和 GitHub Actions 依赖。
- 清理：移除无调用方的 `capabilityLabel` / `hostMessage` 与对应文案；补充 MCP 子包复用 presentation/localization 的说明，并为受门禁的 DeepSeek usage/aggregate 解析器标注用途。

## 0.3.17 — 2026-11-22

- 修复：单个能力获取失败时不再丢弃上一次的好值。MiniMax Token Plan、Qwen Token Plan 等能力失败后降级为“数据已过期”并保留原值与缓存，而不是让数值直接消失；缓存写入失败也不会再把一次成功的刷新判为失败。
- 修复：切换历史区间时刷新改为串行执行，只运行最新请求的区间。旧区间的结果不会再覆盖新数据，状态栏、悬浮详情、Activity Bar 与仪表盘不会显示错误区间的历史。
- 修复：`focused`（仅主服务商）模式现在同样遵守 `quotaDeck.statusBar.providerOrder`；从排序中移除的服务商不会再通过“切换服务商”重新出现，切换列表也只列出排序中的服务商。
- 修复：按服务商的悬浮详情会显示被其他能力遮住的失败项（例如余额正常但 Token Plan 失败），并标注“数据已过期”；Qwen 状态栏在余额正常但 Token Plan 失败时同时显示余额与失败原因。
- 修复：Qwen 在 Activity Bar 概览中的顶层状态按“失败 > 数据已过期 > 额度颜色”聚合，不再出现顶层“正常”而展开后子项“获取失败”的情况。
- 额度查询失败、没有可展示百分比的片段改为橙色警示并配错误图标，不再与正常额度一样显示为绿色。

## 0.3.16 — 2026-11-22

- 状态栏的悬浮详情改为按服务商显示：悬停某个片段只展示该服务商的详情，不再重复展示完整摘要；同时修复拆分后只有一个片段能弹出悬浮框的问题。

## 0.3.15 — 2026-11-22

- 设置页的警告阈值说明补充：警告色只作用于对应服务商自己的状态栏片段，不会把旁边的服务商一起染色。

## 0.3.14 — 2026-11-22

- 状态栏改为按服务商独立着色：MiniMax 额度耗尽时，只有 MiniMax 片段显示红色警示背景，DeepSeek 与 Qwen 保持各自颜色，不再把整条状态栏染红。
- README 恢复 VS Code Marketplace 与 GitHub Releases 徽章。

## 0.3.13 — 2026-11-22

- 修复：千问AI平台登录成功后，状态栏、悬浮详情、Activity Bar 与仪表盘仍显示“登录已过期”。登录命令在写入令牌后等待“登录成功”通知被关闭，才重连千问并刷新；而 VS Code 只在通知被关闭时才结束该等待，提示条自动隐藏不算。现在令牌写入后立即重连并刷新，不再依赖通知是否被关闭。

## 0.3.12 — 2026-11-22

- 新增配套的 MCP server（`quota-deck-mcp`）：在 Claude Code 等 MCP 客户端中查询 MiniMax / DeepSeek / Qwen 的账户余额、额度窗口与重置时间；凭据只从环境变量读取，当前通过仓库源码构建使用，npm 发布为后续可选项。
- 文档：扩展 README 增加 GitHub Releases 与 MCP server 源码的链接。
- 打包：VSIX 不再包含 `mcp/` 子包。

## 0.3.11 — 2026-11-21

- 包含 0.3.10 的状态栏修复（0.3.10 未发布到 Marketplace）：从 `quotaDeck.statusBar.providerOrder` 移除某个 MiniMax 区域后，合并槽位不再按主服务商与凭据配置重新显示该区域；槽位只在排序中仍列出的区域之间选择，与悬浮详情、Activity Bar 和仪表盘保持一致。
- 修复：时区选择器的测试不再假定 `Intl.supportedValuesOf('timeZone')` 一定包含系统时区（GitHub Actions 的 Node 运行时不列出 `UTC`），发布工作流现在能通过测试阶段。

## 0.3.10 — 2026-11-21

- 修复：从 `quotaDeck.statusBar.providerOrder` 移除某个 MiniMax 区域后，状态栏的合并槽位仍可能按主服务商与凭据配置显示该区域，导致状态栏与悬浮详情、Activity Bar 和仪表盘不一致。现在槽位只在排序中仍列出的区域之间选择：主区域在列表内且可用时优先，否则使用列表内另一个可用区域；两个区域都不在列表时不显示 MiniMax 段。

## 0.3.9 — 2026-11-21

- 额度颜色由四阶段改为三阶段：移除固定在 50% 的黄色“注意”档。该档位既不可配置，也没有出现在设置说明里，导致剩余 45% 的窗口被显示成用户无法调整的警告。现在只有绿色（不低于阈值）、橙色（低于 `warningThresholdPercent`）和红色（5% 及以下）。
- 修正警告阈值的适用范围：它作用于插件展示的每一个百分比，包括 MiniMax 的 5 小时与每周窗口，以及 Qwen Token Plan 的月度/每周窗口；DeepSeek 余额与 Qwen 账户余额是金额而非百分比，因此不适用。
- `全部服务商`模式下，主服务商的段落排到状态栏最前面。此前 `quotaDeck.statusBar.primaryProvider` 在该模式下只决定 MiniMax 位置显示国内版还是国际版，选择 DeepSeek 或 Qwen 看不出任何变化。
- `quotaDeck.timeZone` 默认值由 `Asia/Shanghai` 改为 `auto`，即跟随操作系统时区；无法识别的取值也回退到系统时区，而不是某个固定城市。
- 新增 `QuotaDeck CN: 选择时区` / `Pick Time Zone`：在可搜索的 Quick Pick 中列出运行时支持的全部 IANA 时区，每项显示 UTC 偏移与当地时刻，并标注系统时区与当前选择，首项为“跟随系统”。设置项无法用枚举列出数百个时区，因此选择入口放在命令里。

## 0.3.8 — 2026-11-20

- 状态栏的 MiniMax 段改为并排显示 5 小时与每周剩余额度（中文 `5小时 100% · 周 81%`，英文 `5h 100% · Week 81%`）；该段的重置倒计时移除，倒计时仍保留在悬停详情、Activity Bar 与仪表盘。
- 状态栏图标与颜色改为跟随两个窗口中更低的一个，避免出现绿色 ✓ 配“周 0%”的矛盾。
- 记录 MiniMax 每周窗口以周一 00:00（Asia/Shanghai）为边界，即周日午夜 12 点重置。

## 0.3.7 — 2026-11-20

- 新增 `QuotaDeck CN: 检查连接`：先刷新，再在输出面板列出每个服务商的凭据状态、上次刷新时间和各 capability 的 `ok` / `stale` / `failed` / `unconfigured` 状态。
- MiniMax 与 Qwen 的订阅到期时间旁显示“剩余 N 天”，到期后显示“已过期”；悬浮详情、Activity Bar 概览与 MiniMax 仪表盘同步。
- README 与帮助命令加入 GitHub Star 提示：如果 QuotaDeck 帮到了你，欢迎在 GitHub 点个 Star。

## 0.3.6 — 2026-11-20

- 移除 MiniMax“积分”展示：控制台积分只能通过 Cookie 会话读取，API key 无法访问；原字段 `credit_info.total_credit` 并非控制台积分，显示为 0 会误导。仪表盘与悬浮栏改为提示积分需在 MiniMax 控制台查看。

## 0.3.5 — 2026-11-20

- 修复仪表盘一直显示“暂时无法接收额度数据”：webview 的 `state` 消息校验拒绝了 `group` 与 `unlimited` 可选字段，MiniMax / Qwen 数据存在时整条消息被判无效。

## 0.3.4 — 2026-11-20

- MiniMax 仪表盘补全声音槽位、续费价格、每周额度倍数；Token 用量历史增加消费金额（按所选区间汇总非购买记录）。
- Qwen 仪表盘补全可用信控额度、已用额度、未结清/未支付金额、账户状态，以及套餐剩余天数、开始时间和自动续费状态。

## 0.3.3 — 2026-11-20

- MiniMax 新增账户余额：可用余额、现金、代金券、信用额度、欠费（`/account/query_balance`，与 Token Plan 共用同一把 key），在仪表盘、悬浮详情和 Activity Bar 中展示。
- 修正 MiniMax 每周额度：应用 `weekly_boost_permille` 放大系数（1500 表示 1.5 倍），避免每周百分比偏低。
- 修正 MiniMax 无限额度识别：`current_*_status: 3` 现在正确显示为“无限”；两个窗口都为 0 且状态都为 3 的“套餐不含该模型”不会误判为无限。

## 0.3.2 — 2026-11-20

- MiniMax 新增“积分”余额展示（订阅响应的 `credit_info.total_credit`），仪表盘、悬浮详情和 Activity Bar 树同步显示；树状图补上套餐名称。
- MiniMax 无限额度窗口不再显示为“—”或 0%：仪表盘、悬浮详情、Activity Bar 和状态栏统一显示“无限”。
- Qwen 悬浮详情精简为只显示账户余额与 Token Plan 摘要；可用现金、信控额度、额度上限等明细保留在仪表盘和 Activity Bar 中。

## 0.3.1 — 2026-11-20

- 千问余额改用“登录千问AI平台”的设备码令牌查询，与 Token Plan 共用一次登录；不再需要阿里云 AccessKey，登录成功后自动清除旧 AccessKey。
- 仪表盘、悬浮详情和 Activity Bar 概览把“账户余额”与“Token Plan”分为两个独立区块；状态栏用“套餐”标注 Token Plan 百分比。
- 余额展示改为可用余额、可用现金、信控额度、额度上限；新接口不返回“网商信控额度”，该行已移除。旧的 AccessKey 余额接口已停用。

## 0.3.0 — 2026-11-20

- 接入千问AI平台个人 Token Plan 额度：新增“登录千问AI平台”设备码登录，显示月度/每周额度剩余百分比、重置时间、套餐档位与到期时间。
- Token Plan 额度在状态栏、悬浮详情、Activity Bar 概览和仪表盘四处同步展示；额度查询失败不影响阿里云账户余额显示。
- 新增 `docs/contracts/qwen.md` Token Plan 契约小节与真实抓包 fixture；Qwen 账户余额仍使用阿里云 AccessKey。

## 0.2.18 — 2026-11-20

- 重排 Marketplace 与 GitHub 首页：增加中英文界面截图、安装命令、支持矩阵和两步上手入口。
- 补充 `token plan`、`coding plan`、`status bar`、`百炼`、`API 余额` 等 Marketplace 搜索关键词。
- 更新中英文插件描述，明确展示范围包含 Token Plan 窗口与重置倒计时。

## 0.2.17 — 2026-11-19

- 完整接通 Dashboard Webview 的中英文本地化：启动、重试和失败状态跟随语言设置，面板标题可在运行时立即切换。
- Marketplace 插件名称与描述改用 `package.nls`，并新增生产源码硬编码中文检查 `npm run check:i18n`。
- 将中英文清单与 UI 文案检查加入正式打包流水线。

## 0.2.16 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 清理 35 个已无引用的本地化文案键：v0.2.11 删除图表后遗留的图表、表格、账户汇总文案，Qwen 占位时期的文案，以及悬浮提示早已不再展示的凭据类型徽章文案。
- 发布门禁放宽：仅当改动涉及会打进 VSIX 的文件（`src/`、`media/`、manifest、`README.md`、`CHANGELOG.md`、`LICENSE`）时才要求升版本；纯文档或工具改动（`CLAUDE.md`、`docs/**`、`scripts/**`）沿用当前版本号打包。

## 0.2.15 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 刷新开发者文档 `CLAUDE.md`：补充发布门禁与 HEAD／标签的耦合关系、设置项 manifest 的测试约束、命令可达性要求，以及 `providerOrder` 决定"显示哪些服务商"的语义。

## 0.2.14 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 重写设计文档 `docs/superpowers/specs/2026-11-16-quota-deck-cn-design.md`：对齐已发布的实现，并把网页会话 Cookie 能力集与 `deepseek.usageAmount` 等已退役能力改写为「论证可行后方可选」的项目，各自附带明确的前置门槛。
- 删除没有调用方的 `remainingBar` 助手；tooltip 早已改用 16 格 `█` 彩色进度条。

## 0.2.13 — 2026-11-19

- 修复修改 `quotaDeck.timeZone` 后不生效的问题：协调器此前在构造时固定了时区，现在配置变更会同步更新。
- 设置项读取更稳健：`language`、`statusBar.mode`、`pauseWhenUnfocused`、`timeZone` 现在会校验取值并回退到默认值，不再直接采信错误类型的设置值。
- 仪表盘的重置提示新增「剩余时长」，例如「重置 2026-11-20 09:00 · 剩余 3小时20分钟」。
- 插件设置项补齐分组排序、枚举说明与窗口作用域，配置界面更易用。
- 新增 `QuotaDeck CN: Clear Credential` 命令，可从命令面板清除已保存的凭据；此前清除功能已存在但没有任何界面能触发它。
- 修正 README 中把严重警告阈值写成 10% 的笔误，实际阈值为 5%。

## 0.2.12 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 刷新开发者文档 `CLAUDE.md`：删除 v0.2.11 已移除的网页会话 Cookie 通道描述，补上时间区间（range）维度、两层视图模型与退役的 `minimax.points` 能力。
- 同步修正 `docs/contracts/` 中 `minimax.points` 的状态标注。

## 0.2.11 — 2026-11-19

- 仪表盘改为按真实账户能力展示：MiniMax 增加视频当前区间与每周剩余次数，DeepSeek 分别展示可用状态、各币种余额、赠送与充值余额，Qwen 展示完整账户余额字段与更新时间。
- 没有实际数据的用量范围、图表和空占位不再显示；历史用量筛选仅在 MiniMax 返回消费记录时出现。
- 状态栏、悬浮详情与仪表盘共用同一次实时刷新，并保留各服务商未接入模型额度或详细账单时的控制台查看说明。
- 移除网页会话 Cookie 的配置与请求路径；MiniMax、DeepSeek 和 Qwen 仅使用各自支持的 API 凭据。

## 0.2.10 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 刷新开发者文档 `CLAUDE.md`：补充「缓存保存的是解析后的快照」与「不要手写 provider 载荷」两条约定。
- 修正 `docs/contracts/README.md` 中 MiniMax 契约的描述，与已验证的实测结果一致。

## 0.2.9 — 2026-11-19

- 修复 MiniMax 视频额度被算成「剩余 0/3 次 · 已使用 3 次」的问题：接口的次数字段表示的是剩余次数而非已用次数。
- MiniMax 套餐到期时间改用接口返回的毫秒时间戳，并按所选时区显示，悬浮详情与左侧额度概览不再相差一天。
- MiniMax 凭据失效时提示「认证失败，请重新配置凭据」，不再误报为「响应结构与预期不符」。

## 0.2.8 — 2026-11-19

- 维护版本，无用户可见的功能变更。
- 补齐缺失的 `v0.2.5`、`v0.2.7` 发布标签，恢复 CHANGELOG 中被覆盖的 0.2.5 章节。
- 刷新开发者文档 `CLAUDE.md`，补充 Activity Bar 额度概览树的架构约束、发布门禁的版本一致性规则与常见陷阱。

## 0.2.7 — 2026-11-18

- 修复 MiniMax 视频额度错误展示百分比的问题，改为按剩余次数展示 `3/3`、`2/3`、`1/3`、`0/3`，并优先按总量减已使用计算。
- MiniMax 视频额度新增重置时间，与“5 小时”“每周”额度行保持一致。
- 悬浮详情改为加粗服务商名称，额度名称、窗口名称和数值恢复普通字重。
- DeepSeek 状态栏使用两字时段 `空闲` / `高峰`；悬浮详情使用官网术语 `🌙 空闲时段` / `☀ 高峰时段`。

## 0.2.6 — 2026-11-18

- 修复 VS Code 过滤悬浮详情内联样式后 MiniMax 三根额度长柱不可见的问题，改用固定宽度文本柱展示。
- MiniMax 三根额度柱统一使用实心 `█`，确保所有柱体在替代字体下仍保持完全相同的长度。
- 视频额度按剩余百分比展示；视频用量为零时显示 `100%` 满柱，不再误显示为 `0%`。
- 悬浮详情在标题后和最后两行状态信息前增加分隔线。
- DeepSeek 悬浮详情使用绿色标注“闲时”、橙色标注“忙时”。

## 0.2.5 — 2026-11-18

- 修复 VS Code 过滤悬浮详情内联样式后 MiniMax 三根额度长柱不可见的问题，改用固定宽度文本柱展示。
- MiniMax 三根额度柱统一使用实心 `█`，确保所有柱体在替代字体下仍保持完全相同的长度。
- 视频额度按剩余百分比展示；视频用量为零时显示 `100%` 满柱，不再误显示为 `0%`。
- 悬浮详情在标题后和最后两行状态信息前增加分隔线。

## 0.2.4 — 2026-11-18

- Activity Bar 仪表盘图标改为铺满可用画布，顶部刻度收进仪表盘圈内，并保留指针与左右刻度。
- MiniMax 三项额度改用粗长进度条，仅在长条后显示剩余百分比或数量，去除“剩余”“已使用”“次”等重复文字。
- 重置时间改为右侧紧凑显示，使用 `↻ MM-DD HH:mm`，完整说明保留在悬停提示中。
- 更新时间改用 `⇄` 符号，仪表盘入口提示补充“点击”。

## 0.2.3 — 2026-11-18

- 新增 VS Code 左侧 Activity Bar 额度概览树视图，支持服务商展开明细、刷新、打开仪表盘和进入原生插件设置。
- 悬浮详情将服务商之间用主题色分隔，MiniMax 同时展示剩余与已使用额度，并将 video 统一显示为“视频” / “Video”。

## 0.2.2 — 2026-11-18

- 悬浮详情的额度进度改为固定宽度双色线条轨道，移除方括号、方块字符和代码块底色。
- 悬浮详情不再逐项重复账户与凭据类型；API Key / AccessKey 移出详情，仅在底部标注一次账户实时数据来源。
- 补齐悬浮详情与仪表盘的中英文文案，统一 5 小时、每周、重置、到期、余额、用量单位和表格视图等标签。
- 重置时间现在按 `quotaDeck.timeZone` 转换并明确标注，更新时间同时显示所采用的时区。
- 发布门禁新增版本一致性检查：`package.json`、`package-lock.json`、变更日志和已有 Git 标签不一致时拒绝打包。

## 0.2.1 — 2026-11-18

- 悬浮详情的额度进度条改为固定宽度的电池样式，剩余额度用实心块显示，各行渲染宽度一致。
- 悬浮详情把进度条与百分比拆成两列，不再让图形和文字挤在同一列。
- 仪表盘余额表仅在存在多种币种时展示，单一币种与余额卡片重复时不再重复列出。
- 新增 Qwen / 百炼契约清单，登记公开 Usage API 与 `bl quota show` 为候选数据源，并写明接入前置条件。

## 0.2.0 — 2026-11-18

- Qwen 配置新增创建指引和 RAM 控制台入口，并将权限更正为 `bss:QueryAccountBalance`。
- DeepSeek 配置简化为仅填写 API Key，不再读取或请求平台会话令牌与 Cookie；详细账单请前往官网。
- DeepSeek 仪表盘只显示余额能力，避免继续呈现旧的“部分可用”会话状态。
- Qwen 能力矩阵补充说明：当前仅查询账户余额，模型额度与消费明细需在对应控制台查看。

## 0.1.9 — 2026-11-18

- 新增 Qwen / 百炼阿里云账户余额查询，显示可用余额、现金、信控额度和额度上限。
- Qwen 使用专用 RAM AccessKey 与 `bss:DescribeAcccount` 权限，不使用百炼 API Key。
- DeepSeek 忙时/闲时改按官方 UTC 高峰窗口、UTC 工作日及中国法定节假日判断。
- 状态栏、悬浮详情和仪表盘同步显示 DeepSeek 忙时/闲时，并共享同一次刷新的时段结果。
- 单击状态栏打开仪表盘时立即重新获取数据，同时更新三处展示。
- Qwen 模型额度和消费明细明确标记为暂不支持，不使用估算值代替。

## 0.1.8 — 2026-11-18

- 状态栏悬浮弹窗只显示已配置的服务商，未配置项仅在仪表盘中显示。
- DeepSeek 明细请求失败时提示更新平台 Web Session，并避免重复显示相同错误。
- 仪表盘按服务商分组账户指标，标注最低实时额度来源，并明确 DeepSeek 历史分析区域。

## 0.1.7 — 2026-11-18

- 修复仪表盘包含真实费用或账户汇总数据时无法接收状态消息、持续显示加载失败的问题。

## 0.1.6 — 2026-11-18

- 状态栏优先显示 MiniMax 5 小时额度窗口，不再被更低的 Weekly 余额覆盖。
- 正常、黄色和橙色阶段使用透明背景与对应前景色；仅红色严重警示使用红底白字。
- 仪表盘 WebView 增加加载占位、首轮状态请求重试和手动重新加载兜底。

## 0.1.5 — 2026-11-18

- 扩展 DeepSeek 平台 Cookie 白名单，支持当前请求使用的 WAF 会话 Cookie。
- 额度颜色改为绿色、黄色、橙色、红色四阶段，并在剩余 5% 时进入严重警告。
- 将历史区间选择移到用量统计区域，避免被误解为会影响实时额度窗口。
- MiniMax 卡片显示所选历史区间的 Token 用量。

## 0.1.4 — 2026-11-18

- 配置 DeepSeek 时明确提示 API Key、平台会话令牌和 Cookie 的获取方式。
- 重新配置时会以掩码形式预填已保存凭据，可直接回车保留或重新输入替换。
- 修复余额可用但详细接口不可用时被误标为“正常”的问题，改为“部分可用”。
- DeepSeek 仪表盘卡片新增账户余额和余额、用量、费用、账户汇总四项能力状态。
- 状态栏移除重复的扩展名称，并在仪表盘增加“立即刷新”入口。

## 0.1.3 — 2026-11-17

- 修复刷新超时失效：请求在协调器超时后不再继续重试，单次刷新时长回到 15 秒以内。
- 取数失败时保留服务商与上一次的数据，状态栏与仪表盘明确显示失败原因或“数据已过期”，不再误报为“未配置”。
- 修复多币种账户的数据错误：Token 数不再重复计数，费用按币种分别展示，不再把不同币种相加。
- `quotaDeck.timeZone` 现在真正生效，额度窗口、重置倒计时与用量区间按所选时区计算。
- 修改设置后立即生效，无需重启窗口。
- 修复缓存写入未落盘的问题，重启后显示的用量区间与数据一致。

## 0.1.2 — 2026-11-17

- 新增可配置的额度警告阈值，默认在 MiniMax 剩余额度低于 20% 时显示警告色。
- 状态栏只显示已配置的服务商，并在取数失败时保留对应服务商状态。
- 仪表盘新增“配置服务商”入口和 Qwen 不提供 V1 凭据配置的说明。

## 0.1.1 — 2026-11-17

- 重新设计插件图标：以额度仪表盘替代通用柱状图，并改用超采样渲染。
- 打包前校验图标尺寸，避免尺寸错误的资源静默发布。

## 0.1.0 — 2026-11-17

- MiniMax 国内与国际账户的 Token Plan 额度、积分、订阅与用量适配。
- DeepSeek 账户余额与账户用量统计。
- 状态栏、悬浮摘要、可选仪表盘与 QuickPick 降级。
- 简体中文与英文界面。
- 所有凭据保存在 VS Code Secret Storage。
- fixture 脱敏、财务值匿名化与 VSIX 包安全检查。
