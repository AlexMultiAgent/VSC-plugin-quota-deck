## What this changes

<!-- One or two sentences: the behaviour that changes, and why. -->

## Why

<!-- The problem this solves. Link the issue if there is one. -->

## How it was verified

<!-- The checks you ran and what you saw. If a provider response changed, say which
     capture script you used and which contract file you updated. -->

- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run check:i18n` (if you touched a label)
- [ ] `npm run check:locales` (if you touched a manifest string)

## Checklist

- [ ] A test covers the new behaviour, next to the source it covers.
- [ ] No provider payload was invented; a real response was captured and the contract updated.
- [ ] No hardcoded UI text; every label is in `messages.ts` and every bundle.
- [ ] No version bump and no `Co-Authored-By:` trailer.
