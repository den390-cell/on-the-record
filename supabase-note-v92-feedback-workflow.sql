-- NOTE v92: suggestion status history and user response notifications.
-- Run once in Supabase SQL Editor after the existing v84/v86/v89 suggestion SQL.
alter table public.note_suggestions
  add column if not exists status_history jsonb not null default '[]'::jsonb,
  add column if not exists response_seen boolean not null default true;

-- Existing rows start as seen to avoid showing false unread-reply badges.
-- Users may only update their own response_seen flag; admins retain the v86 update policy.
drop policy if exists note_suggestions_response_seen_own_v92 on public.note_suggestions;
create policy note_suggestions_response_seen_own_v92
on public.note_suggestions for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant update (response_seen) on public.note_suggestions to authenticated;
grant select on public.note_suggestions to authenticated;

create index if not exists note_suggestions_response_seen_user_v92_idx
  on public.note_suggestions (user_id, response_seen);
