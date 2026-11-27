# Photo-driven theme v0.37.3

- The home hero keeps only “오늘도, 좋은 노래와 함께”; supporting copy, kicker, decorative glow/orbit/music icon are removed.
- When a photo palette is active, the root page background (`html` and `body`) and primary dark surface tokens are tinted from the extracted palette, so the outermost background no longer remains fixed navy.
- Sidebar and mobile bottom navigation surfaces are also tinted.
- Resetting the personal background clears photo-specific surface tokens.

No Supabase schema changes. Static checks do not replace a real browser test.
