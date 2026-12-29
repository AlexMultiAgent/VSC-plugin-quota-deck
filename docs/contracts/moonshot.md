# Moonshot (Kimi open platform) verified contract

Checked on 2026-12-30 with a Moonshot CN platform API key (`sk-ms-…`). Account
values in the committed fixture are anonymized to zero while preserving the
response shape and JSON types. Official docs: `platform.kimi.com/docs/api/balance`
(the global platform mirrors the page at `platform.kimi.ai/docs/api/balance`).

## moonshot.balance

Endpoint: `GET https://api.moonshot.cn/v1/users/me/balance` (Mainland China),
`GET https://api.moonshot.ai/v1/users/me/balance` (international).

Authentication: `Authorization: Bearer <api key>`.

The platform API key observed on the probe account is `sk-ms-` followed by
about 48 alphanumeric characters. The public docs only write a generic `sk-…`
example. `src/providers/credentialShape.ts` matches `sk-ms-` to recognise a
Moonshot key pasted into another provider's prompt; an unrecognised shape is
still accepted.

| Question | Confirmed answer |
| --- | --- |
| Envelope success | `code` `0` and `status` `true` |
| Data object | `data` |
| Available amount | `data.available_balance` |
| Voucher share | `data.voucher_balance` |
| Cash share | `data.cash_balance` |
| Currency field | **none** — label CN amounts CNY and global amounts USD at display time |
| Relationship | `available_balance = voucher_balance + cash_balance` |
| Negative values | `cash_balance` may be negative (owed) |
| `scode` | `"0x0"` on success |

Success payload observed (values redacted):

```json
{"code":0,"data":{"available_balance":0,"voucher_balance":0,"cash_balance":0},"scode":"0x0","status":true}
```

## Key isolation (probed 2026-12-30)

`platform.kimi.com` (国内) and `platform.kimi.ai` (国际) issue **separate** keys.
The CN probe key on `https://api.moonshot.ai/v1/users/me/balance` answered
HTTP 401:

```json
{"error":{"message":"Invalid Authentication","type":"invalid_authentication_error"}}
```

Each provider therefore stores its own credential (`moonshot` and
`moonshot-global`), and the credential prompt names the two platforms.

## capability status

| Capability | Status | Reason |
| --- | --- | --- |
| `moonshot.balance` | verified | live response captured 2026-12-30 and shape checked |

The extension exposes only `moonshot.balance`. The balance endpoint is
account-level; detailed usage, per-key spending and billing stay on
`platform.kimi.com`. The Admin API (`/v1/admin/organizations/*`) needs a
separate organisation-certified `sk-admin-*` key and serves T+1 billing data,
so it is not integrated.

## Endpoints

Every endpoint lives in `src/providers/endpoints.json`, which both the
extension and `scripts/capture-fixture.mjs` read. A capture therefore always
targets the URL the extension actually calls.

| Capability | Endpoint |
| --- | --- |
| `moonshot.balance` | `GET https://api.moonshot.cn/v1/users/me/balance` |
| `moonshot.balance` (global) | `GET https://api.moonshot.ai/v1/users/me/balance` |

## Parsing rules

- A missing or non-numeric amount is contract drift. The parser throws, the
  capability becomes `failed` with a `malformed` error, and the last good value
  stays visible as `stale`. A malformed amount never becomes `0`.
- A payload whose `code` is not `0` or whose `status` is not `true` is not a
  success; the parser throws.
- The payload carries no currency. The provider id decides the label at display
  time: `moonshot` → CNY, `moonshot-global` → USD.
- Monetary amounts are never summed across currencies.
