-- NOTE v71: run in Supabase Dashboard > SQL Editor before deploying.
-- Stores one nickname per account and prevents case-insensitive duplicates.
create table if not exists public.note_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 2 and 20),
  updated_at timestamptz not null default now()
);

create unique index if not exists note_profiles_nickname_lower_uidx
  on public.note_profiles (lower(nickname));

alter table public.note_profiles enable row level security;

drop policy if exists "Authenticated users can read nicknames" on public.note_profiles;
create policy "Authenticated users can read nicknames"
  on public.note_profiles for select to authenticated using (true);

drop policy if exists "Users can insert own profile" on public.note_profiles;
create policy "Users can insert own profile"
  on public.note_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own profile" on public.note_profiles;
create policy "Users can update own profile"
  on public.note_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update on table public.note_profiles to authenticated;
