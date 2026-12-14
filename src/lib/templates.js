// Saved workout templates ("Push day", "Legs"…) — a named, ordered list of exercises.
// Needs the workout_templates table (see supabase-migrations/2026-12-templates.sql).
// Every function fails soft so the app still works before the migration is run.

import { supabase } from './supabase'

export async function listTemplates(userId) {
  const { data, error } = await supabase.from('workout_templates')
    .select('id, name, exercise_ids, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) return []
  return data || []
}

export async function saveTemplate(userId, name, exerciseIds) {
  const { error } = await supabase.from('workout_templates')
    .insert({ user_id: userId, name: name.trim().slice(0, 40), exercise_ids: exerciseIds })
  return !error
}

export async function deleteTemplate(id) {
  const { error } = await supabase.from('workout_templates').delete().eq('id', id)
  return !error
}

/** Is a workout already in progress? Starting another would be ignored by the logger. */
export function hasActiveWorkout() {
  try {
    const saved = JSON.parse(localStorage.getItem('gymlog_active_workout'))
    return !!saved?.blocks?.length
  } catch { return false }
}
