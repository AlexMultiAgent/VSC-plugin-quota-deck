# Marketplace discovery — measurements and history

`CLAUDE.md` keeps the rules; this file holds the measurements they rest on.

Search ranking is dominated by the **displayName**; keywords contribute far less. Since
**2026-12-30** the displayName is the bare brand `QuotaDeck CN` in every locale: the v0.5.4
title `QuotaDeck CN — MiniMax DeepSeek Qwen GLM Kimi Quota` (50 chars; `zh-CN` `QuotaDeck CN —
MiniMax DeepSeek Qwen GLM Kimi 额度监控`) still read too long in the Marketplace listing. Before
that, v0.5.4 was a deliberate product decision — the v0.4.41 SEO title (92 chars) wrapped in the
Extensions list and buried the brand — dropping the contiguous `Quota Monitor`, `Balance
Monitor` and `Usage Tracker` title phrases while keeping the five product names (MiniMax,
DeepSeek, Qwen, GLM, Kimi). Now the title names no product, so expect `<brand> quota` queries to
fall back to keyword matches (all five `<brand> quota` phrases stay in the 64 slots). v0.5.4 left the keywords
unchanged because the gallery endpoint reset from the office network, so no fresh-index
measurement was possible; do not rotate keywords without a fresh `marketplace-audit.mjs` run.

Measured rules (v0.4.39–v0.4.41 index, when titles still carried the phrases): a title containing
`quota monitor` fills the first 21 slots even with 2 installs; `qwen quota`/`minimax quota` rank
us first because the title names them, while `usage tracker` and `balance monitor` ranked nowhere
because the title said neither. `glm quota` ranks first on title alone; `glm coding plan` loses to
competitors' titles; `minimax quota` is third (a 22 k-install title match beats us); `智谱额度`
returns zero results marketplace-wide, so we own it.

The manifest has **64 keywords** since v0.4.41. Every slot must come from a fresh-index
measurement: drop terms outside the top 50 or already in the title; add measured terms (`llm
quota`, `余额查询`, `额度预警`, `通义千问余额`, `用量统计`, …). Pure Chinese phrases index normally
(`深度求索`, `智谱额度`); a **mixed Chinese-and-Latin query loses its Chinese part** (`千问 api`
returns REST-API test tools, no quota extension), so never spend a slot on one. The gallery text
search can serve a **stale snapshot** (2026-12-17 showed `lastUpdated` 2026-12-03 while detail
showed 2026-12-15, and our entry 0.4.6), making ranks unusable; run
`node scripts/marketplace-audit.mjs` before any keyword change and trust ranks only when it
reports the index fresh. The 64 slots come from the v0.4.39–v0.4.41 measurements; the 2026-12-25
v0.4.44 audit swapped dead slots `deepseek` (outside top 50) and `balance` (rank 27) for the
zero-result `深度求索余额` and `大模型余额监控`.

The Marketplace renders **one** README and does not localize it: the `Details` asset returns the
same `README.md` whatever `Accept-Language` says, and `README.en.md` is never used. Keep
`README.md` one bilingual file with the English half first; screenshots use a source file as
editor background, never prose, so no screenshot mixes one language's chrome with another's prose.
