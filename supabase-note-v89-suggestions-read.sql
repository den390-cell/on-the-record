-- NOTE v89: read/unread state for the suggestion inbox.
-- Run once in Supabase Dashboard > SQL Editor AFTER the existing v84 suggestions
-- table and v86 admin RLS policies have been applied.
-- This is additive and does not alter existing suggestion content or status.
alter table public.note_suggestions
  add column if not exists is_read boolean not null default false;

create index if not exists note_suggestions_read_created_idx
  on public.note_suggestions (is_read, created_at desc);

-- Existing v86 admin SELECT/UPDATE policies remain responsible for access.
-- Keep the existing grants; this migration only adds the column and index.
