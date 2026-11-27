# On The Record v0.24.1 — Dashboard Polish Patch

## Scope
A focused refinement of the approved v0.24.0 desktop-first Home Dashboard. Existing navigation, song APIs, Supabase integration, and PWA files are preserved.

## Changes
- Improved panel heading wrapping, spacing, chart summary readability, recent-song row feedback, and recommendation action sizing.
- Activity chart now explicitly summarizes picked vs. sung events for the last seven local-calendar days; hover hints on weekday labels expose the local date and event split.
- Genre percentages use the total genre-tag count as their denominator, preventing multi-genre songs from making the displayed distribution misleading.
- Recent history rows are sorted newest-first using event timestamp/date before rendering.
- Daily recommendation uses the user's local date rather than UTC and safely renders an empty state when the songbook is unavailable.
- Added keyboard-visible focus styling for interactive dashboard controls.
- Added responsive refinements without changing the approved desktop-first layout direction.

## Preserved
- Existing navigation and page IDs
- Song search and song detail modal
- Random pick filters and actions
- Bookmark, history, profile, karaoke, and community routes
- Existing API endpoints, Vercel configuration, Supabase configuration, and PWA assets

## Validation
- JavaScript syntax checks and HTML structural checks are run on the packaged project.
- This package has not been verified in the user's live Vercel/browser environment; please confirm visual layout and authenticated data behavior after deployment.

## Deployment
Replace the project files with this ZIP using the same Vercel deployment workflow. Keep existing environment variables. No database migration is required for this UI/data-rendering patch.
