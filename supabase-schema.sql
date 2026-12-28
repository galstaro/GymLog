-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/licakihxejajmzimbwqt/sql

create extension if not exists "uuid-ossp";

-- Exercises
create table if not exists public.exercises (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  muscle_group  text not null check (muscle_group in ('chest','back','legs','shoulders','arms','core')),
  created_at    timestamptz not null default now()
);
alter table public.exercises enable row level security;
drop policy if exists "Users manage own exercises" on public.exercises;
create policy "Users manage own exercises" on public.exercises for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Workouts
create table if not exists public.workouts (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  date             date not null,
  notes            text,
  duration_seconds integer,
  created_at       timestamptz not null default now()
);
-- Add duration_seconds if the table was created with an older schema (duration_minutes)
alter table public.workouts add column if not exists duration_seconds integer;
alter table public.workouts enable row level security;
drop policy if exists "Users manage own workouts" on public.workouts;
create policy "Users manage own workouts" on public.workouts for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Sets
create table if not exists public.sets (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  workout_id    uuid not null references public.workouts(id) on delete cascade,
  exercise_id   uuid not null references public.exercises(id) on delete cascade,
  set_number    integer not null,
  weight_kg     numeric(6,2) not null default 0,
  reps          integer not null default 0,
  created_at    timestamptz not null default now()
);
alter table public.sets enable row level security;
drop policy if exists "Users manage own sets" on public.sets;
create policy "Users manage own sets" on public.sets for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- User settings (weekly goal)
create table if not exists public.user_settings (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  weekly_workout_goal  integer not null default 3,
  created_at           timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists "Users manage own settings" on public.user_settings;
create policy "Users manage own settings" on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Streak & stats columns on user_settings
alter table public.user_settings add column if not exists current_streak    integer not null default 0;
alter table public.user_settings add column if not exists longest_streak    integer not null default 0;
alter table public.user_settings add column if not exists last_streak_week  text;
alter table public.user_settings add column if not exists total_workouts    integer not null default 0;
alter table public.user_settings add column if not exists total_volume_kg   float   not null default 0;

-- User milestones
create table if not exists public.user_milestones (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  milestone_id text not null,
  unlocked_at  timestamptz not null default now(),
  unique(user_id, milestone_id)
);
alter table public.user_milestones enable row level security;
drop policy if exists "Users manage own milestones" on public.user_milestones;
create policy "Users manage own milestones" on public.user_milestones for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Personal records (all-time PR per exercise — full history, no unique constraint)
create table if not exists public.personal_records (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  exercise_id  uuid not null references public.exercises(id) on delete cascade,
  weight_kg    numeric(6,2) not null,
  achieved_at  timestamptz not null default now()
);
alter table public.personal_records enable row level security;
drop policy if exists "Users manage own records" on public.personal_records;
create policy "Users manage own records" on public.personal_records for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Indexes
create index if not exists idx_sets_user_exercise on public.sets(user_id, exercise_id);
create index if not exists idx_sets_workout on public.sets(workout_id);
create index if not exists idx_workouts_user_date on public.workouts(user_id, date desc);
create index if not exists idx_exercises_user on public.exercises(user_id);

-- Account deletion RPC (required by Apple App Store).
-- Deletes the caller's auth.users row; all data cascades automatically.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public;
grant execute on function public.delete_account() to authenticated;

-- Workout templates (added Dec 2026 — see supabase-migrations/2026-12-templates.sql)
create table if not exists public.workout_templates (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 40),
  exercise_ids  uuid[] not null default '{}',
  plan          jsonb not null default '[]'::jsonb,   -- [{exercise_id, sets, reps}]
  created_at    timestamptz not null default now()
);
alter table public.workout_templates enable row level security;
drop policy if exists "Users manage own templates" on public.workout_templates;
create policy "Users manage own templates" on public.workout_templates for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists idx_templates_user on public.workout_templates(user_id);
