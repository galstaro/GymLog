-- GymLog — December 2026 update
-- Run once in the Supabase SQL editor. Safe to run more than once.

-- Workout templates: a named, ordered list of exercises to start a workout from.
create table if not exists public.workout_templates (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 40),
  exercise_ids  uuid[] not null default '{}',
  created_at    timestamptz not null default now()
);
alter table public.workout_templates enable row level security;
drop policy if exists "Users manage own templates" on public.workout_templates;
create policy "Users manage own templates" on public.workout_templates for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists idx_templates_user on public.workout_templates(user_id);

-- Sets are now written with client-generated ids and upsert (offline sync).
-- Nothing to change in the table, but upsert needs UPDATE permission, which the
-- existing "for all" policy already grants.

-- Logged-out visitors don't need the account-deletion RPC (it already rejects them).
revoke execute on function public.delete_account() from anon;
