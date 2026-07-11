-- Run this once in your Supabase project: Dashboard -> SQL Editor -> New query
-- -> paste -> Run. Creates the table the backend uses to store summaries.

create table if not exists public.summaries (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null,
  title          text        not null,
  raw_input      text        not null,
  summary        text        not null,
  action_items   jsonb       not null default '[]'::jsonb,
  decisions      jsonb       not null default '[]'::jsonb,
  open_questions jsonb       not null default '[]'::jsonb,
  word_count     integer,
  created_at     timestamptz not null default now()
);

create index if not exists summaries_user_created_idx
  on public.summaries (user_id, created_at desc);

-- Only the backend (service_role key) reads/writes this table, and it scopes
-- every query by the authenticated user_id from the verified JWT. Enabling RLS
-- with no policies blocks any direct client access; service_role bypasses RLS.
alter table public.summaries enable row level security;
