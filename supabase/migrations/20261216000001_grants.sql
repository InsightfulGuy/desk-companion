-- Desk Companion: explicit table privileges
-- Run this once in the Supabase dashboard (SQL Editor), after 20261216000000_init.sql.
--
-- Why this file exists:
-- Postgres checks two things before a row reaches the app:
--   1. GRANT: may this role use the table at all?      (missing → "permission denied for table …")
--   2. RLS policy: which rows of it may this user see? (missing → simply no rows)
-- Newer Supabase projects do not grant new tables to the API roles automatically,
-- so the init migration's tables had RLS policies but no grants. This file adds them.
--
-- Only the `authenticated` role (a signed-in user) gets access, and only to the
-- operations the app really uses. The `anon` role (not signed in) gets nothing:
-- demo mode never talks to the database. Privacy first: least privilege.

revoke all on public.profiles, public.routines, public.routine_log, public.tasks from anon;

-- profiles: the trigger creates the row, the user only reads and updates it.
grant select, update on public.profiles to authenticated;

-- routines: read and edit labels/windows (Settings).
grant select, insert, update, delete on public.routines to authenticated;

-- routine_log: append-only. No update grant, so a confirmation can never be changed,
-- only undone (delete), and the RLS policy limits that to 10 minutes.
grant select, insert, delete on public.routine_log to authenticated;

-- tasks: full use, today's to-do list.
grant select, insert, update, delete on public.tasks to authenticated;
