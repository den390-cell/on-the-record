-- On The Record v0.29.0: per-account recommendation preferences
-- Run in Supabase SQL Editor. This creates a separate table and does not alter existing data.
create table if not exists public.note_user_recommendation_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_artists text[] not null default '{}'::text[],
  preferred_genres text[] not null default '{}'::text[],
  exclude_sung boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.note_user_recommendation_settings enable row level security;

-- Users can only read their own preferences.
drop policy if exists "Users can read own recommendation settings" on public.note_user_recommendation_settings;
create policy "Users can read own recommendation settings"
  on public.note_user_recommendation_settings for select
  to authenticated using (auth.uid() = user_id);

-- Users can only create/update their own preferences.
drop policy if exists "Users can insert own recommendation settings" on public.note_user_recommendation_settings;
create policy "Users can insert own recommendation settings"
  on public.note_user_recommendation_settings for insert
  to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own recommendation settings" on public.note_user_recommendation_settings;
create policy "Users can update own recommendation settings"
  on public.note_user_recommendation_settings for update
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- No public/anonymous policies are created. The client upserts on user_id.
