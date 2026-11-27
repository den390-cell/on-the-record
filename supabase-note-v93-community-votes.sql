-- NOTE v93: optional public suggestion board and one-vote-per-user support.
-- Run in Supabase SQL Editor AFTER v84 suggestions, v86 admin RLS,
-- v89 read-state, and v92 feedback workflow SQL.

alter table public.note_suggestions
  add column if not exists is_public boolean not null default false;

create index if not exists note_suggestions_public_created_idx
  on public.note_suggestions (created_at desc)
  where is_public = true;

-- Authenticated users may read only suggestions whose authors opted into public voting.
drop policy if exists note_suggestions_select_public on public.note_suggestions;
create policy note_suggestions_select_public
  on public.note_suggestions for select to authenticated
  using (is_public = true);

create table if not exists public.note_suggestion_votes (
  suggestion_id bigint not null references public.note_suggestions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (suggestion_id, user_id)
);

create index if not exists note_suggestion_votes_user_idx
  on public.note_suggestion_votes (user_id, created_at desc);

alter table public.note_suggestion_votes enable row level security;

drop policy if exists note_suggestion_votes_select_public on public.note_suggestion_votes;
create policy note_suggestion_votes_select_public
  on public.note_suggestion_votes for select to authenticated
  using (exists (
    select 1 from public.note_suggestions s
    where s.id = suggestion_id and s.is_public = true
  ));

drop policy if exists note_suggestion_votes_insert_own on public.note_suggestion_votes;
create policy note_suggestion_votes_insert_own
  on public.note_suggestion_votes for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.note_suggestions s
      where s.id = suggestion_id and s.is_public = true
    )
  );

drop policy if exists note_suggestion_votes_delete_own on public.note_suggestion_votes;
create policy note_suggestion_votes_delete_own
  on public.note_suggestion_votes for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.note_suggestion_votes from anon;
grant select, insert, delete on public.note_suggestion_votes to authenticated;
