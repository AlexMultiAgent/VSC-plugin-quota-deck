# Provider contracts

This directory records what was actually verified against provider endpoints.
It deliberately distinguishes verified capabilities from capabilities that were
removed, and from those that were not tested because no test credential was
available.

- [MiniMax](minimax.md): plan, subscription and token usage verified against a live Token Plan
  key; the points capability was removed in v0.2.11 because it needed a web-session Cookie.
- [DeepSeek](deepseek.md): balance verified; detailed usage and billing stay on the official website.
- [Qwen / Model Studio](qwen.md): account balance and personal Token Plan quota integrated through one Qianwen sign-in; public usage APIs remain candidates
  and `bl quota show` recorded as stronger candidate sources.
- [GLM / Zhipu BigModel](glm.md): the quota envelope, the three authentication codes and the
  absence of a key-accessible balance endpoint verified live; the success payload's shape is
  cross-checked from the vendor's ZCode document and two third-party implementations, not
  observed on the probe account.
- [Moonshot / Kimi open platform](moonshot.md): balance endpoint verified live (2026-12-30), CN
  and global hosts, key isolation confirmed.
- [Kimi coding plan](kimi.md): usage windows from the official CLI's managed-usage endpoint;
  community evidence only, live capture pending an `sk-kimi-` key.
- [Adding a provider](provider-integration.md): the checklist every provider
  follows, in the order the type system forces.

Fixtures under `src/test/fixtures/` are sanitized, anonymized, and guarded
against credential-shaped values and non-zero financial values. Re-run
`npm run guard:fixtures` after adding or changing a fixture.

## Re-verification

1. Export the required variables without writing them to a file or command line. The MiniMax
   Token Plan key is the `sk-cp-…` key Claude Code sends to
   `ANTHROPIC_BASE_URL=https://api.minimax.cn/anthropic`; export it as `MINIMAX_CN_TOKEN_PLAN`.
2. Run the relevant command from `scripts/capture-fixture.mjs`.
3. Run `npm run guard:fixtures`.
4. Review the sanitized fixture and update the contract document.
5. Commit the fixture and contract together.
