-- NOTE v97: achievement profile settings
-- This migration only creates a small settings table; it does not modify song, bookmark, or mission records.
create table if not exists public.note_user_achievement_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  featured_badge_key text,
  updated_at timestamptz not null default now(),
  constraint note_user_achievement_settings_badge_key_check check (
    featured_badge_key is null or featured_badge_key in (
      'first_pick','pick_10','pick_50','first_sung','sung_10','sung_50',
      'bookmark_5','bookmark_25','artist_3','mission_1','mission_10'
    )
  )
);

alter table public.note_user_achievement_settings enable row level security;
drop policy if exists note_user_achievement_settings_select_own on public.note_user_achievement_settings;
create policy note_user_achievement_settings_select_own
on public.note_user_achievement_settings for select to authenticated
using (user_id = auth.uid());

drop policy if exists note_user_achievement_settings_insert_own on public.note_user_achievement_settings;
create policy note_user_achievement_settings_insert_own
on public.note_user_achievement_settings for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists note_user_achievement_settings_update_own on public.note_user_achievement_settings;
create policy note_user_achievement_settings_update_own
on public.note_user_achievement_settings for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant select, insert, update on public.note_user_achievement_settings to authenticated;
