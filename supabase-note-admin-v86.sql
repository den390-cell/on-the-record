-- NOTE v86: grant suggestion administration only to the verified owner email.
-- Run in Supabase Dashboard > SQL Editor after the v84 suggestion table migration.
-- Supabase RLS evaluates the authenticated JWT email; this does not expose admin credentials in the browser.
drop policy if exists note_suggestions_select_admin_v86 on public.note_suggestions;
create policy note_suggestions_select_admin_v86
on public.note_suggestions for select to authenticated
using (lower(coalesce(auth.jwt() ->> 'email','')) = 'leepanda2004@gmail.com');

drop policy if exists note_suggestions_update_admin_v86 on public.note_suggestions;
create policy note_suggestions_update_admin_v86
on public.note_suggestions for update to authenticated
using (lower(coalesce(auth.jwt() ->> 'email','')) = 'leepanda2004@gmail.com')
with check (lower(coalesce(auth.jwt() ->> 'email','')) = 'leepanda2004@gmail.com');

grant update on public.note_suggestions to authenticated;
