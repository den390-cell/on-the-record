-- On The Record v0.42.1: 개인 노래 기록 테이블. Supabase SQL Editor에서 1회 실행해야 서버 동기화가 활성화됩니다.
-- 운영 Supabase에 검토 없이 실행하지 마세요.
-- 전제: public.song_activity.id 는 bigint PK이고 event_type='sung'을 나타냅니다.

create table if not exists public.song_performance_notes (
  activity_id bigint primary key references public.song_activity(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score integer null check (score is null or score between 0 and 100),
  feedback text not null default '',
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint song_performance_notes_has_content
    check (score is not null or length(trim(feedback)) > 0 or length(trim(memo)) > 0)
);

create index if not exists song_performance_notes_user_updated_idx
  on public.song_performance_notes (user_id, updated_at desc);

alter table public.song_performance_notes enable row level security;

drop policy if exists "Users can read own performance notes" on public.song_performance_notes;
create policy "Users can read own performance notes"
  on public.song_performance_notes for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own performance notes" on public.song_performance_notes;
create policy "Users can insert own performance notes"
  on public.song_performance_notes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.song_activity a
      where a.id = activity_id
        and a.user_id = (select auth.uid())
        and a.event_type = 'sung'
    )
  );

drop policy if exists "Users can update own performance notes" on public.song_performance_notes;
create policy "Users can update own performance notes"
  on public.song_performance_notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.song_activity a
      where a.id = activity_id
        and a.user_id = (select auth.uid())
        and a.event_type = 'sung'
    )
  );

drop policy if exists "Users can delete own performance notes" on public.song_performance_notes;
create policy "Users can delete own performance notes"
  on public.song_performance_notes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- NOTE: app-level save code should set user_id from the authenticated session,
-- and update updated_at on edits. Test policies in a staging project first.
