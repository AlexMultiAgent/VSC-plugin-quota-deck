# Adding a provider

The order below is the order the type system forces: a provider id that is
missing from any `Record<ProviderId, …>` map does not compile, and a dispatch
that forgets a provider renders another provider instead of failing.

## 1. The identity

- `src/core/types.ts` — `PROVIDER_IDS`
- `src/core/settings.ts` — `DEFAULT_ORDER`
- `src/providers/endpoints.json` — the origin, the endpoint and the credential
  environment variable
- `src/providers/registry.ts` — `buildProviders()`
- `src/providers/credentialShape.ts` — the key shape (`CREDENTIAL_SHAPES`),
  `credentialVendor()`, `FOREIGN_CREDENTIAL_PROMPT`, `FOREIGN_CREDENTIAL_ERROR`
- `package.json` — the `statusBar.providerOrder` and `statusBar.primaryProvider`
  enums, and the `providerOrder` array's `maxItems`

## 2. The provider module

- `src/providers/<id>/shape.ts` — the only file that knows the raw payload
- `src/providers/<id>/provider.ts` — assembles the capability over the endpoint
- `src/providers/<id>/shape.test.ts`, `provider.test.ts`

A provider that signs the user in adds `auth.ts` and `login.ts` beside them,
the way Qianwen's device flow does.

## 3. The maps the type system checks

- `src/presentation/display.ts` — `PROVIDER_DISPLAY_NAMES`
- `src/presentation/statusBar.ts` — `SEGMENT_LABEL`
- `src/presentation/tooltip.ts` — `REGION`, `TIP_CAPABILITIES`, `CAPABILITY_TITLE`
- `src/presentation/dashboard/viewModel.ts` — `ACCENT`
- `mcp/src/credentials.ts` — `ENV_KEYS`

`CAPABILITY_TITLE` is keyed by capability id rather than by provider, so the
compiler does not force an entry into it. The short-error map
`SHORT_ERROR_LABEL` in `src/presentation/statusBar.ts` is keyed by error key,
and needs a new entry only when the provider introduces a new kind of failure.

`scripts/provider-contract.test.ts` is the guard that mirrors these maps: it
reads the sources as text and fails when a provider id is missing from one of
them or from the overview dispatch. `src/core/types.test.ts` pins the id list
itself. `scripts/endpoints.test.ts` walks a hardcoded list of provider
sources, so a new provider has to be added to that list for the guard to reach
it; the compiler already refuses an `ENDPOINTS['<id>']` lookup that
`endpoints.json` does not define.

## 4. The surfaces

- `src/presentation/statusBar.ts` — the segment (`renderStatusBarSegments`)
- `src/presentation/tooltip.ts` — the hover card (`renderTooltip`)
- `src/presentation/overview/model.ts` — the tree node (`providerItem`) and the
  dispatch that routes a provider to its own builder (`buildOverviewItems`)
- `src/presentation/dashboard/viewModel.ts` — the meters (`mediaMeters`,
  `qwenTokenPlanMeters`) and the details (`providerDetails`)
- `src/presentation/quickPickFallback.ts` — the fallback row
  (`buildFallbackItems`)

Two places outside the surfaces carry the id as well:
`src/presentation/onboarding.ts` (`CHOICES` and `SUMMARY_PROVIDERS`) and
`src/extension.ts` (the configure command and the reconnect after a sign-in).

## 5. The strings

- `src/localization/messages.ts` — the key registry
- `src/localization/en-us.ts`, `zh-cn.ts`, `zh-tw.ts`, `ja-jp.ts`, `ko-kr.ts`, `es-es.ts`, `fr-fr.ts`, `pt-br.ts`, `nl-nl.ts`, `tr-tr.ts`, `az-az.ts` — the eleven bundles (`src/core/languages.ts` is the single list)
- `package.nls*.json` — the command title and the provider's manifest strings

The message-key families a provider adds to:

- `statusBar.segment.<provider>` — the segment's short label
- `statusBar.error.*` — the short error markers
- `capability.<provider>.<capability>` — the capability titles
- `tooltip.region.<region>` — the region badge, for a provider with regions
- `credentials.<provider>.*` — the credential prompt
- `credentials.foreignKey.<vendor>` and `error.foreignKey.<vendor>` — the
  foreign-key prompt and the foreign-key failure message
- `dashboard.<provider>.*` — the dashboard's detail rows

## 6. The two traps

- **An inverted percentage.** Some vendors report the share already used and
  some report the share left. Copying a parser from another provider without
  checking inverts the number, and the inverted number looks entirely
  plausible.
- **A cross-window blocking rule.** MiniMax's weekly window holds the 5-hour
  window back; the Qianwen Token Plan's windows are independent. Copying the
  rule hides a usable number behind a claim the contract does not support.

## 7. The quota-window template

A provider that reports quota *windows* — a remaining share, a refill instant,
per window — does not need its own rendering. `src/presentation/quotaWindow.ts`
holds the shared window view, `QuotaWindowView`, and the builders three of the
four surfaces use: `quotaWindowParts` for the status bar, `quotaWindowRow` for
the hover card and `quotaWindowMeter` for the dashboard. The Activity Bar tree
builds its rows from the same view in `src/presentation/overview/model.ts`.

`src/presentation/display.ts` holds the adapter that turns a provider's parsed
windows into that view — `miniMaxQuotaWindows` today — so no surface reads a
provider's own window shape.

Adding a quota-window provider is then a parser, a provider class, and an
adapter of a few lines:

```ts
export function <provider>QuotaWindows(
  snapshot: ProviderSnapshot | undefined,
  t: Translator,
): QuotaWindowView[] { … }
```

A provider that reports a *balance* rather than windows — DeepSeek — keeps its
own branch; a balance is a different shape from a window and the two do not
merge.

## 8. The stored order

`quotaDeck.statusBar.providerOrder` decides which providers appear at all, so a
user who saved that list before a provider existed keeps a list without it —
and the provider is then invisible in every surface, with no error and no
row. `src/core/providerOrder.ts` reconciles the two: a registered provider the
list does not mention is appended once, and the list is written back to the
level the user set it at. The appended list is persisted in `globalState`
(`quotaDeck.providerOrder.appended`) and doubles as the list of rejected
providers, so a provider the user removes after it was appended stays removed.

An integrator therefore does not have to migrate anyone's stored order: the new
provider appears on its own, and a user who had deliberately hidden an older
provider sees it once and can remove it again.
