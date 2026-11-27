# v0.34.0 Stability cleanup report

## What changed
- Moved version-specific release notes, checklists, patch notes and change summaries into `docs/archive/releases/`.
- Moved four old, large generated check snapshots into `scripts/archive/`; preserved them for audit, but they are not the current checker.
- Added `scripts/check-release.js` and `npm run check`.
- Updated package version and rewrote the README around the current release and compatibility warnings.
- Kept SQL migration files in their original paths because documentation or deployment instructions may reference them.
- Kept internal `note`, `tempo`, and `heonjeokbang` identifiers unchanged to avoid breaking existing users' data.

## Validation performed
- ZIP CRC/integrity test
- `npm run check` (HTML inline JS syntax + key deployment files)
- package JSON parse

## Not performed
- Live Supabase schema/RLS test
- Browser visual / mobile device test
- Vercel deployment test
- SQL migration order proof. SQL files remain untouched.
