# MiniMax contract verification

Checked on 2026-11-20 against a live domestic Token Plan key (`sk-cp-…`) on
`https://www.minimaxi.com`. Captured payloads live in
`src/test/fixtures/minimax-cn/`. The M Plan query paths below were probed and
captured on 2026-12-30 with the same key.

| Capability | Status | Credential |
| --- | --- | --- |
| `minimax.plan` | verified | Token Plan key (all three CN paths — see the M Plan section) |
| `minimax.subscription` | verified | Token Plan key |
| `minimax.tokenUsage` | verified | Token Plan key |
| `minimax.accountBalance` | verified | Token Plan key (same key as the plan) |
| `minimax.points` | removed | needed a web-session Cookie |

## The credential check lives in the body, not the status code

A rejected credential still answers **HTTP 200**:

```json
{ "base_resp": { "status_code": 1004, "status_msg": "cookie is missing, log in again" } }
```

`base_resp.status_code === 0` is the only success marker. The provider maps a
non-zero code to an `auth` failure; without that check a revoked key looks like
an unexpected response shape.

## `minimax.plan`

`GET /v1/api/openplatform/coding_plan/remains`

The payload is `model_remains[]`, one entry per model. The domestic and
international hosts answer the same shape.

| Field | Meaning |
| --- | --- |
| `model_name` | `general` for the coding plan, `video` for the media allowance |
| `current_interval_total_count` | allowance of the 5-hour window; **0** on a Token Plan key |
| `current_interval_usage_count` | the count still **left**, not the count already spent |
| `current_interval_remaining_percent` | 5-hour window remaining percentage |
| `current_weekly_total_count` / `current_weekly_usage_count` | the same pair for the weekly window |
| `current_weekly_remaining_percent` | weekly remaining percentage |
| `current_interval_status` / `current_weekly_status` | `1` normal, `2` exhausted, `3` unlimited; when both totals are 0 and both statuses are 3, the model is not in the plan |
| `end_time` / `weekly_end_time` | window reset, epoch **milliseconds** |
| `weekly_unlimited` | legacy boolean fallback for an unlimited weekly window; `current_weekly_status: 3` is the current signal |
| `weekly_boost_permille` | extra weekly allowance granted to the account (`1500` = 1.5×); information only — the extension never scales the server percentage by it (see below) |

### The weekly window resets at Monday 00:00

`weekly_start_time` and `weekly_end_time` are epoch milliseconds. The captured
response anchors the cycle at Monday 00:00 Asia/Shanghai
(`2026-11-16 00:00` → `2026-11-23 00:00`), so the reset is **Sunday midnight
(12 AM)**, not Sunday 23:00. The UI renders that epoch in `quotaDeck.timeZone`,
so the wall-clock reading follows the configured zone.

### `current_interval_usage_count` is the remaining count

This is the field that costs a day when misread. The same record also carries
`current_interval_remaining_percent`, and the captured video allowance reports:

```json
{ "model_name": "video",
  "current_interval_total_count": 3,
  "current_interval_usage_count": 3,
  "current_interval_remaining_percent": 100 }
```

Three uses **left** of three — reading the usage count as "already spent"
turns a full allowance into `0/3`. The count fields only mean anything when
`current_interval_total_count` is greater than zero; a Token Plan key leaves
them at 0 and only the percentage fields carry the quota.

### Two windows, one weekly quota

MiniMax's published usage rules for the plan
([platform.minimax.cn/docs/m-plan/usage-rules](https://platform.minimax.cn/docs/m-plan/usage-rules))
state two rules that decide what the extension may show:

> 图片和视频模型仅受周窗口限制；文本、声音等模型需要两个窗口都有剩余额度才能使用。
>
> 两个窗口独立刷新，5 小时窗口刷新不会恢复本周已用的额度。

So the weekly window is the master limit for text and voice models: once it is empty, the
5-hour window's remaining balance cannot be spent, and refreshing the 5-hour window does not
restore the week's usage. Image and video models are limited by their own weekly pool, which the
endpoint reports per model (`current_weekly_total_count` / `current_weekly_remaining_percent`).

The extension derives this from the percentages the endpoint already reports — see
`withAvailability()` in `src/providers/minimax/shape.ts`:

- a weekly percentage that is 0 **after** the `weekly_boost_permille` multiplier exhausts the
  week and blocks the 5-hour window (a boost of 0 leaves nothing either way);
- a media model whose own weekly pool is empty is blocked the same way;
- an unlimited window is never exhausted.

The flags are derived at read time rather than only at parse time, so a snapshot cached before
this rule existed still reads correctly when the cache is painted at startup.

### The weekly percentage is the share of the weekly total

`current_weekly_remaining_percent` is the remaining share of the weekly total
and is bounded by 0–100. `weekly_boost_permille` (`1500` = 1.5×) reports the
extra allowance the account was granted; it is **information only**.

v0.3.3–v0.4.9 multiplied the server percentage by the boost factor for
display, the same arithmetic the official `MiniMax-AI/cli` uses in
`mmx quota show` (PR #177), which deliberately renders up to 150 %. In a meter
whose denominator is the weekly total that produces impossible values: the
account owner read `131%` beside a saturated 100 % bar on 2026-12-04 and
reported it as a logic error. Since v0.4.10 the extension shows the server
percentage unchanged and labels the weekly total in the tooltip and dashboard
as `周额度上限 150% · 1.5×`. Do not scale a quota percentage by the boost again:
no window can have more than 100 % of its total left.

A plan cached before v0.4.10 holds the scaled percentages, so
`withoutLegacyMiniMaxPlan()` drops a boosted plan that lacks the
`weeklyPercentBasis: 'total'` marker. Plans parsed since then carry the
marker.

### The console and the extension report the same window in different units

The console reports the weekly allowance in base-100 points: the total is
`100 × (weekly_boost_permille / 1000)` — `150 %` for a 1.5× plan — and its
weekly card pairs the consumed part with that total
(`周限额 … 74 % / 150 %`, `3 天 16 小时后重置`), while the extension reports the
remaining *share* of the same total. The two describe one window, so
`150 − 74 = 76` points left is `76 / 150 ≈ 50.7 %` — the server truncates the
share, so the extension shows `50 %`.

Reported on 2026-12-10: the owner compared the tooltip's `每周 50 %` with the
console's `周限额 74 % / 150 %` and read them as contradictory. Nothing was
wrong with the percentage, but a bare share is not reconcilable with the
console's pair, so the extension shows the total the share is taken of —
`周额度上限 150% · 1.5×` in the tooltip and the dashboard.

The official `MiniMax-AI/cli` multiplies the server percentage for display
(`50 % × 1.5 = 75 %`, the remaining in base-100 points), which is the same
arithmetic the console's pair uses; the extension keeps the share and shows
the total instead of copying that rendering.

## `minimax.subscription`

`GET /v1/api/openplatform/charge/combo/cycle_audio_resource_package?biz_line=2&cycle_type=1&resource_package_type=7`

Top-level keys: `cycle_resource_packages` (the catalogue of plans for sale),
`current_subscribe`, `invoice_info`, `voice_slot_info`, `credit_info`,
`current_combo_card`, `base_resp`.

| Field | Meaning |
| --- | --- |
| `current_subscribe_end_time` | locale date string such as `"07/06/2027"` — ambiguous, and `Date.parse` resolves it to **local** midnight |
| `current_subscribe_end_time_ts` | the same expiry as epoch milliseconds — this is the one to read |
| `current_subscribe_title` | plan name, e.g. `TokenPlanMax-年度会员` |
| `voice_slot_info.voice_slot_total` / `voice_slot_used` | voice slots owned and used; the dashboard shows `used/total` |
| `current_combo_card.price_data.renew_price_tag` | renewal price in the account currency; the dashboard labels it as the renewal price |

### Credits (积分) are console-only

`credit_info.total_credit` is a legacy field (0.00 on an annual Token Plan) and is **not** the
balance the console labels 积分. The console reads `/backend/account/token_plan_credit`
(`balance_breakdown.total_balance` and its per-source `buckets`) through a Cookie-authenticated
console session. The extension accepts API credentials only, so it does not surface a credit
number; the dashboard and tooltip say the balance is console-only.

## `minimax.tokenUsage`

`GET /account/amount?page=1&limit=100&aggregate=false`

`charge_records[]` entries carry `created_at` in **epoch seconds**,
`consume_token` and `consume_cash` as **strings**. Purchase events
(`method` ending in `_purchase`) are excluded from usage. The response also
carries `total_cnt`, `consume_token_sum`, `consume_cash_sum` and
`consume_cash_after_voucher_sum`; the dashboard aggregates token and cash
totals for the selected range instead of showing the all-time sums.

Records are listed **newest first** across pages (verified live 2026-12-04 and
in the captured fixture), so paging may stop once a page's oldest record
predates the selected range: every later page is older still. The loop pages
by `total_cnt` (not by assuming a full page of 100) and stops on an empty page,
on `records.length >= total_cnt`, or after a hard page cap. The sums do not
assume any ordering; only the early stop relies on newest-first.

`readMiniMaxTokenUsage` also reports `hasAnyUsageRecord`: a non-purchase record
with a readable timestamp counts as a usage record wherever it falls in the
fetched pages, and the dashboard hides its history section only while it is
false.

## `minimax.accountBalance`

`GET /account/query_balance`

Live-verified on 2026-11-20 with the same `sk-cp-…` Token Plan key used for
`minimax.plan`. The official CLI normally selects this endpoint for `sk-api-…`
keys, but the Token Plan key answers it as well.

| Field | Meaning |
| --- | --- |
| `available_amount` | spendable balance |
| `cash_balance` | cash balance |
| `voucher_balance` | voucher balance |
| `credit_balance` | credit balance |
| `owed_amount` | outstanding amount |
| `balance_alert_switch` / `balance_alert_threshold` | alert settings; not surfaced |
| `base_resp.status_code` | `0` on success; the same body-level credential check applies |

The response has **no currency field**. The extension labels `minimax-cn`
amounts as `CNY` and `minimax-global` amounts as `USD`; if MiniMax ever returns
a different settlement currency for an account, that assumption is contract
drift.

## `minimax.points`

Removed in v0.2.11: the endpoint is cookie-authenticated, and the extension no
longer accepts a web-session Cookie. `src/core/cache.ts` lists the capability in
`RETIRED_MINIMAX_CAPABILITIES` so snapshots cached before the removal are
stripped of it.

## The M Plan generation and the two new query paths

The new M Plan (Go / Explore / Build / Scale) is the official successor to the
Token Plan. Both query paths below were probed and captured on 2026-12-30 with
a CN Token Plan key; every rejection keeps the body-level envelope rule
(**HTTP 200** + `base_resp.status_code` ≠ 0).

### `GET https://api.minimaxi.com/v1/token_plan/remains`

The official CLI's quota endpoint. The payload is **isomorphic to
`coding_plan/remains`** — same `model_remains[]`, same fields, same
remaining-count semantics — verified against same-minute fetches of both
hosts. Rejection: `base_resp.status_code` 1004. The extension uses it as the
second link of the plan fallback chain.

### `GET https://api.minimax.cn/backend/account/token_plan/remains_percent`

The official docs' authoritative percent endpoint; it answers a Token Plan
key too. Same `model_remains[]` rows, but:

- counts are **`-1` sentinels** on count-free rows (Token Plan `general`),
  while counted rows (video) carry an **explicit
  `total_count` / `used_count` / `remains_count`** triple — the
  remaining/used ambiguity of the old endpoint does not exist here. The
  extension reads `total_count` and `remains_count` only; the explicit
  `used_count` is not read, so a self-inconsistent triple surfaces as the
  conservative `remains`-based value;
- `current_interval_used_percent` / `current_weekly_used_percent` are
  **strings with `%` and used semantics** (`"100%"`, `"41%"`), paired with
  `current_interval_total_percent` / `current_weekly_total_percent`
  (`"100%"`, `"150%"`);
- **no `weekly_boost_permille`** anywhere; `base_resp` envelope present
  (1016 "invalid api key" on a bad key, still HTTP 200).

**The inversion is `remaining = (total − used) / total`, not `100 − used`.**
Live cross-check in the same minute: this endpoint reported weekly used
41 % of total 150 % while `coding_plan/remains` reported weekly remaining
72 % — `1 − 41/150 ≈ 72.7 %`, which the server truncates to 72. A parser
that subtracts the used share from 100 reads 59 % and is wrong by 13 points.

### Pending observation

- `interval_boost_permille` (a 5-hour-window boost, reported by community
  tools) has never appeared in a captured payload. The parser reads it from
  the `general` row first (beside `weekly_boost_permille`), then from the
  plan root, accepting the `interval_boost_permill` spelling; the display
  row ships dark until a payload carries it.
- The global hosts (`api.minimax.io` / a global backend) were not probed —
  a CN key cannot answer them. `minimax-global` keeps the old endpoint
  alone until a global-key probe lands.
