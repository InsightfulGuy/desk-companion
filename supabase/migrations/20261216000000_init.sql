-- Desk Companion: initial schema
-- Run this once in the Supabase dashboard (SQL Editor) or with `supabase db push`.
--
-- Design rules this file enforces in the database itself, not only in the app:
--   * every user can only see and change their own rows (Row Level Security)
--   * a check can only be confirmed once per logical day (UNIQUE constraint)
--   * a confirmation can only be undone within 10 minutes (delete policy)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  timezone      text not null default 'Europe/Zurich',
  -- Anything before day_start counts for the previous day (e.g. 01:30 belongs to "yesterday").
  day_start     time not null default '04:00',
  home_stop     text,
  walk_minutes  int  not null default 5 check (walk_minutes between 0 and 120),
  -- Wizard-of-Oz control: when set, the desk shows this moment instead of the one from the clock.
  desk_override text check (desk_override in ('morning', 'day', 'feierabend', 'night')),
  created_at    timestamptz not null default now()
);

create table public.routines (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('check', 'info', 'task')),
  source       text check (source in ('manual', 'transit', 'weather', 'events')),
  label        text not null,
  moment       text not null check (moment in ('morning', 'day', 'feierabend', 'night')),
  window_start time,
  window_end   time,
  remind_at    time,
  sort_order   int  not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.routine_log (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  routine_id    uuid not null references public.routines (id) on delete cascade,
  day           date not null,
  done_at       timestamptz not null default now(),
  source_device text not null check (source_device in ('phone', 'laptop', 'desk', 'voice')),
  added_later   boolean not null default false,
  created_at    timestamptz not null default now(),
  -- The database itself prevents "did I take it twice?".
  unique (user_id, routine_id, day)
);

create table public.tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  day        date not null,
  done       boolean not null default false,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);

create index routine_log_user_day on public.routine_log (user_id, day);
create index tasks_user_day on public.tasks (user_id, day);

-- ---------------------------------------------------------------------------
-- Row Level Security: each user only reads and writes their own rows.
-- (select auth.uid()) is evaluated once per query, which is faster than auth.uid() per row.
-- ---------------------------------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.routines    enable row level security;
alter table public.routine_log enable row level security;
alter table public.tasks       enable row level security;

create policy "own profile: read"   on public.profiles for select using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own routines" on public.routines for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own log: read"   on public.routine_log for select using (user_id = (select auth.uid()));
create policy "own log: insert" on public.routine_log for insert with check (user_id = (select auth.uid()));
-- Undo is only allowed for 10 minutes after confirming (for mis-taps). No update policy: the log is append-only.
create policy "own log: undo within 10 minutes" on public.routine_log for delete
  using (user_id = (select auth.uid()) and created_at > now() - interval '10 minutes');

create policy "own tasks" on public.tasks for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- New user setup: create a profile and the default v1 routines.
-- v1 is limited on purpose to three routines: taking care of yourself (checks),
-- leaving on time (transit + weather info) and what's next (tasks table).
-- Labels are generic on purpose: no medication names are needed.
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);

  insert into public.routines (user_id, kind, source, label, moment, window_start, window_end, sort_order) values
    (new.id, 'check', 'manual',  'Morning dose', 'morning',    '05:00', '10:00', 1),
    (new.id, 'check', 'manual',  'Evening dose', 'feierabend', '17:00', '22:00', 2),
    (new.id, 'info',  'transit', 'Next tram',    'morning',    null,    null,    3),
    (new.id, 'info',  'weather', 'Weather',      'morning',    null,    null,    4),
    (new.id, 'info',  'transit', 'Next tram',    'feierabend', null,    null,    5);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Realtime: every open device gets told when these tables change.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.profiles, public.routines, public.routine_log, public.tasks;
