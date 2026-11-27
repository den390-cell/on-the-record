# On The Record v0.29.0 — Personal Taste Recommendations

- Personalized recommendation scoring from history, bookmarks, preferred artists and genres.
- Visible reason labels for each recommended song.
- Account-level preference persistence with Supabase RLS.
- New SQL migration: `supabase-note-v0.29.0-recommendation-settings.sql`.
- Fallback recommendations remain available if settings are not configured.

## Upgrade
1. Deploy the project files to Vercel.
2. Run `supabase-note-v0.29.0-recommendation-settings.sql` in Supabase SQL Editor to enable account-level settings.
3. Sign in and open the home page's “내 취향으로 고른 추천곡” settings section.

No existing table is altered by this migration.
