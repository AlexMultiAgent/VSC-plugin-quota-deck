# Quota display fixes (2026-12-04)

## Problem

Two reports from the account owner against v0.4.9:

1. The MiniMax weekly window read `131%` while its bar was full. The weekly
   percentage came from `boostedWeeklyPercent()` in
   `src/providers/minimax/shape.ts`, which multiplied the server's
   `current_weekly_remaining_percent` by `weekly_boost_permille` (1.5×) and
   capped the result at 200 %. The server percentage is already the remaining
   share of the weekly total, so the display could exceed 100 % and no meter
   can show more than a full week. The official `MiniMax-AI/cli` applies the
   same multiplication for display (PR #177, up to 150 %), but that advertises
   the boost instead of reporting the remaining share.
2. The status bar showed neither a refresh countdown nor a reset countdown.
   The reset countdown lived only in the tooltip, the Activity Bar tree and
   the dashboard.

The account owner asked for the weekly denominator to be the weekly total and
for a countdown in the status bar, using a reset icon rather than a refresh
icon; the segmented check/error icon stays at the front of each provider
segment.

## Decision

### Weekly percentage

- The server percentage is the remaining share of the weekly total and is
  bounded by 0–100. `weekly_boost_permille` is information only.
- `readMiniMaxPlan()` no longer scales the weekly percentage; it stores
  `weeklyBoostPermille` and marks the plan
  `weeklyPercentBasis: 'total'`.
- `formatWeeklyBoost()` (`src/presentation/display.ts`) renders the multiplier
  as `1.5×`; the tooltip and dashboard show it as `每周额度倍数` /
  `Weekly multiplier`. The status bar does not show it.
- `withoutLegacyMiniMaxPlan()` in `src/core/cache.ts` drops a boosted plan
  that lacks the marker, so the startup cache cannot paint a scaled `126%`
  before the first refresh.

### Status bar countdowns

- Every displayed quota window ends with the reset countdown
  `$(clock) <compact duration>` (`4m`, `3h0m`, `2d9h`), the same clock glyph
  and duration format the tooltip uses. It is locale-neutral.
- MiniMax: both displayed windows (a blocked five-hour window stays hidden as
  before). Qwen: the tightest Token Plan window, which is the only one the
  segment shows. DeepSeek: no reset timestamp, so no countdown.
- The countdown is computed when the status bar is painted. The refresh
  interval (≥ 15 s) bounds its freshness; the existing pause-when-unfocused
  behavior applies.
- The segment-level check/warning/error icon keeps its current position at the
  front of the segment.

## Out of scope

- The Qwen segment still shows only its tightest window.
- The boost multiplier is not added to the status bar.
- The second screenshot (a red segment with a white pattern) was reported as
  unrelated to this change.

## Tests

- `shape.test.ts`: fixture weekly percentage is 14 %, a 1500 boost does not
  scale it, a zero boost does not empty the week, and the parsed plan carries
  `weeklyPercentBasis: 'total'`.
- `cache.test.ts`: a boosted plan without the marker is dropped; the same plan
  with the marker is kept.
- `statusBar.test.ts`: both MiniMax windows and the Qwen window render the
  clock countdown; fixed `now` values keep the strings deterministic.
- `tooltip.test.ts`: the captured fixture renders `14%`, `每周额度倍数` and
  `1.5×`.

## Documentation

`docs/contracts/minimax.md`, `CLAUDE.md`, `README.md` and `CHANGELOG.md` record
the new rule. The version becomes 0.4.10.
