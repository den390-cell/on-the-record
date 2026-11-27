-- NOTE v83: robust friend recommendation insert policy.
-- Run this entire file once in Supabase SQL Editor.
-- This helper checks accepted friendship with the table owner's privileges,
-- avoiding a false RLS denial when note_friendships policies hide the row.
create or replace function public.note_users_are_friends(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.note_friendships f
    where f.status = 'accepted'
      and ((f.requester_id = user_a and f.recipient_id = user_b)
        or (f.requester_id = user_b and f.recipient_id = user_a))
  );
$$;
revoke all on function public.note_users_are_friends(uuid, uuid) from public, anon;
grant execute on function public.note_users_are_friends(uuid, uuid) to authenticated;

alter table public.note_song_recommendations enable row level security;
drop policy if exists "Friends can recommend songs" on public.note_song_recommendations;
drop policy if exists "Authenticated users can recommend to friends" on public.note_song_recommendations;
create policy "Authenticated users can recommend to friends"
on public.note_song_recommendations
for insert to authenticated
with check (
  auth.uid() = sender_id
  and sender_id <> recipient_id
  and public.note_users_are_friends(sender_id, recipient_id)
);
grant insert on public.note_song_recommendations to authenticated;
