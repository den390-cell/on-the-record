# On The Record v0.40.8 — Theme Regression Audit

## Scope
- Continue from v0.40.7 without changing the Supabase schema, stored user data, or authentication flow.
- Extend the theme audit with checks for semantic/legacy color reset coverage, thumbnail fallback implementation, and audit command wiring.
- Bump package metadata to 0.40.8.

## Verification
- `npm run check` — run during packaging.
- `npm run audit:theme` — run during packaging.
- These checks are static source checks only. They do not certify visual rendering, mobile layout, authenticated Supabase responses, or real user-data coverage.

## Still requiring manual/browser verification
- Light/pastel and dark/photo themes across all pages.
- Independent changes and persistence for all five palette colors, reset, and older four-color settings.
- Friend profile ranking/recent song covers with real RPC payloads.
- The UI referred to as “반다그램”; that literal label was not found in source search.
