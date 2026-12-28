-- GymLog: full templates (sets and reps per exercise)
-- Run once in the Supabase SQL editor. Safe to run more than once. Only adds a column.
-- plan: [{"exercise_id": "...", "sets": 3, "reps": 8}, ...]
alter table public.workout_templates add column if not exists plan jsonb not null default '[]'::jsonb;
