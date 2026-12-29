# MiniMax M Plan compatibility enhancements — 2026-12-30

Adapt the MiniMax module to the new M Plan subscription generation with three
enhancements in one change, verified by live probes made today with the
maintainer's CN Token Plan key (`sk-cp-…`). Scope picked by the maintainer:
approach A (all three, one change); parts that only an M Plan key can
exercise stay behind the capture gate.

## Intent and why

The new M Plan (Go ¥49 / Explore ¥119 / Build ¥469 / Scale ¥1299) is the
official successor to the Token Plan. Research (official docs, the official
`MiniMax-AI/cli` and `minimax-code` sources, ~40 community tools) plus today's
probes show the current endpoints keep working — this change adds the two new
query paths and the one new field so the extension keeps working when MiniMax
steers accounts toward them, and so M Plan accounts (empty boost field,
server-declared weekly total) render their weekly total correctly.

## Live evidence (2026-12-30, Token Plan key, values real but non-financial)

1. **`GET https://api.minimaxi.com/v1/token_plan/remains`** — answers a
   Token Plan key with a payload **isomorphic to `coding_plan/remains`**
   (same `model_remains[]`, same fields; cross-checked against a same-minute
   fetch of the old endpoint: general 5h exhausted status 2 / 0 %, weekly
   72 %, `weekly_boost_permille` 1500, video rows 3/21 with the
   `usage_count`-is-remaining semantics). Rejection: HTTP 200 +
   `base_resp.status_code` 1004 — the same body-level envelope as the old
   endpoint.
2. **`GET https://api.minimax.cn/backend/account/token_plan/remains_percent`**
   — answers a Token Plan key. Same `model_remains[]` rows, but:
   - counts are `-1` sentinels on the `general` row (Token Plan) while the
     `video` row carries **explicit `total_count` / `used_count` /
     `remains_count`** — the remaining/used ambiguity of the old endpoint
     does not exist here;
   - `current_interval_used_percent` / `current_weekly_used_percent` are
     **strings with `%` and used semantics** (`"100%"`, `"41%"`), paired with
     `current_interval_total_percent` / `current_weekly_total_percent`
     (`"100%"`, `"150%"`);
   - no `weekly_boost_permille` anywhere; `base_resp` envelope present
     (1016 "invalid api key" on a bad key, still HTTP 200).
3. **The inversion math, live cross-checked.** In the same minute,
   `remains_percent` reported weekly used 41 % of total 150 % while
   `remains` reported weekly remaining 72 %: the relation is
   **remaining = (total − used) / total** (`1 − 41/150 ≈ 72.7 %` → the
   server truncates to 72). A naive `100 − used` inversion reads 59 % —
   wrong by 13 points. The parser must divide by the row's own
   `total_percent`, never subtract from 100.
4. **`interval_boost_permille`** — absent from every live payload. Build the
   tolerant parse and the display row, mark it pending-observation in the
   contract; it ships dark until a payload carries it. **Lookup position**
   (never observed, so both are accepted): read it from the `general` row
   first (beside `weekly_boost_permille`), then from the plan root; the
   contract's pending-observation entry records both positions.

## Goals

- `minimax.plan` gains a fallback chain: `coding_plan/remains` (primary,
  contract-anchored) → `token_plan/remains` → `remains_percent`, normalising
  every link to the existing `MiniMaxPlan` shape so no surface changes.
- The weekly-total display prefers a server-declared
  `current_weekly_total_percent` (present for M Plan, where the boost field
  is empty) over the `weekly_boost_permille` derivation.
- `interval_boost_permille` parses when present and renders a 5-hour
  allowance row like the weekly one.
- Contract doc and sanitized fixtures updated for both new paths.

## Non-goals

- Credit packs (cookie-only, unchanged stance) and the matrix/membership
  endpoints (account OAuth, not subscription-key reachable).
- Switching the primary endpoint — the old path stays primary.
- `minimax-global` fallback paths: the global hosts were not probed (a CN key
  cannot answer them). Global keeps the old endpoint alone until a global-key
  probe lands; the chain is per-region by construction.
- No new capability id, credential, surface, or threshold: one capability
  (`minimax.plan`), same key, same four surfaces.

## Approaches considered

- **A. One change, three enhancements (picked).** The fallback chain and the
  normalising parser are one mechanism; splitting them leaves M Plan on the
  legacy path anyway.
- **B. Only the live-verifiable subset** — rejected: `remains_percent` turned
  out to answer a Token Plan key, so the "M-Plan-only" concern is gone.
- **C. Design-only scheduling** — rejected by the maintainer.

## Decisions

- `endpoints.json`: two new origins — `minimax-api` →
  `https://api.minimaxi.com`, `minimax-backend` → `https://api.minimax.cn`;
  two new endpoints — `minimax.tokenPlanRemains` → `/v1/token_plan/remains`,
  `minimax.remainsPercent` → `/backend/account/token_plan/remains_percent`.
  Credentials unchanged (`MINIMAX_CN_TOKEN_PLAN`).
- **Fallback triggers**: an HTTP failure or a shape failure (no
  `model_remains`). A body-level rejection (`base_resp.status_code` 1004 /
  1016) is **not** a fallback trigger — the same key fails every link, and
  the contract maps a non-zero envelope to an `auth` failure. When every
  link fails, the last link's failure result is what the capability
  reports (all-shape failures collapse to `malformed`).
- **`remains_percent` parser** (`readMiniMaxRemainsPercent`, same
  `MiniMaxPlan` output): window remaining = `(total − used) / total * 100`
  from the row's own `total_percent`, clamped 0–100; counts read from
  `current_*_remains_count` only when `current_*_total_count > 0` (the `-1`
  sentinels and the explicit three-field split both handled); status fields
  keep the 1/2/3 semantics and the double-status-3/double-total-0
  not-in-plan rule; new optional plan fields `weeklyTotalPercent` (from
  `current_weekly_total_percent`) and `intervalBoostPermille` (when the
  field appears).
- **Display**: the 周额度上限 row prefers `weeklyTotalPercent`
  (server-declared, works for M Plan) and falls back to the
  `weekly_boost_permille` derivation; the multiplier suffix renders only
  when a boost exists. The 5-hour allowance row renders only when
  `intervalBoostPermille` is present. New message keys ×11 bundles.
- **Cache**: the new optional plan fields go through the existing
  `withAvailability()` normalisation (tolerant read, missing → null) — no
  retirement rule, old caches read correctly.
- **Capture**: `scripts/capture-fixture.mjs` gains branches for both new
  paths (same bearer credential); fixtures land in
  `src/test/fixtures/minimax-cn/{tokenPlanRemains,remainsPercent}/standard.json`.

## Verification status

Both new paths were live-verified today (success + rejection envelopes), so
fixtures and the contract update are unblocked now. `interval_boost_permille`
and the `minimax-global` fallback hosts are the only pending-observation
items; neither blocks shipping.

## Left to the builder

Exact message-key names and the eleven bundle translations, parser internals
per the Decisions section, test layout per the colocated conventions, and the
CHANGELOG wording (rides the unreleased 0.4.47 section — no new version).
