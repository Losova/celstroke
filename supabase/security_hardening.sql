-- Harden Translate's server-owned tables.
-- The React client should never access these tables directly; all reads/writes
-- go through the Express API using SUPABASE_SECRET_KEY.

alter table if exists public.translate_projects enable row level security;
alter table if exists public.video_annotations enable row level security;
alter table if exists public.timestamped_notes enable row level security;
alter table if exists public.projects enable row level security;
alter table if exists public.annotations enable row level security;
alter table if exists public.notes enable row level security;

revoke all on table public.translate_projects from anon, authenticated;
revoke all on table public.video_annotations from anon, authenticated;
revoke all on table public.timestamped_notes from anon, authenticated;
do $$
declare
  legacy_table text;
begin
  foreach legacy_table in array array['projects', 'annotations', 'notes'] loop
    if to_regclass('public.' || legacy_table) is not null then
      execute format('revoke all on table public.%I from anon, authenticated', legacy_table);
    end if;
  end loop;
end $$;
