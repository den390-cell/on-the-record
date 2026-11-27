-- NOTE v73: aggregated public monthly song ranking.
-- Run in Supabase Dashboard > SQL Editor before deploying.
-- This function returns only per-song totals, never individual user activity rows.
create or replace function public.get_global_monthly_song_ranking()
returns table (song_id text, play_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select sa.song_id, count(*)::bigint as play_count
  from public.song_activity sa
  where sa.event_type = 'view'
    and sa.occurred_at >= date_trunc('month', now())
    and sa.occurred_at < date_trunc('month', now()) + interval '1 month'
  group by sa.song_id
  order by count(*) desc, sa.song_id asc
  limit 100;
$$;

revoke all on function public.get_global_monthly_song_ranking() from public;
grant execute on function public.get_global_monthly_song_ranking() to anon, authenticated;
