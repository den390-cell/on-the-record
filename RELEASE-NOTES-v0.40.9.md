# On The Record v0.40.9 — Theme and Friend UI Regression Fixes

## Changes
- Friend profile monthly ranking and recent activity now always render a song artwork slot. If the loaded song catalogue does not contain the RPC `song_id`, a generated cover uses available RPC title/artist fields or the ID as a last-resort label; it does not invent a catalogue match or open an unrelated song.
- Added friend-profile mobile layout safeguards for artwork sizing, wrapping, avatar sizing, and row spacing.
- Kept the five independent palette roles and semantic color-token contract in place. The existing contrast logic remains responsible for choosing readable button/input foregrounds against the control color.
- Added static audit assertions for fallback artwork and the mobile guard.

## Protected scope
- No Supabase schema, stored user data, authentication flow, or secrets intentionally changed.
- No SQL migration is required for this release.

## Verification
- `node scripts/check-release.js`
- `node scripts/audit-theme.js`
- Inline JavaScript syntax and CSS/HTML structure are statically checked.

## Limitations / follow-up
- The literal name “반다그램” is not present in source files, so its exact UI target remains unidentified and has not been claimed as fixed.
- No authenticated live Supabase RPC test or real browser visual test was available in this run. Validate theme persistence/reset, light/dark rendering, mobile screenshots, and RPC payload variations in a browser before deployment.
