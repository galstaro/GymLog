// Saved workout templates ("Push day", "Legs"…): an ordered list of exercises, each with
// how many sets and reps to aim for. Weights come from history when a workout starts.
//
// The sets and reps live in workout_templates.plan (supabase-migrations/2026-12-template-plan.sql).
// Until that migration has run, templates still work as a plain list of exercises.

import { supabase } from './supabase'
import { cached } from './offline.js'

export async function listTemplates(userId) {
  const { data, error } = await cached(supabase.from('workout_templates')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true }))
  if (error) return []
  return data || []
}

/** [{ exercise_id, sets, reps }] in order. sets and reps are null for templates saved without them. */
export function templatePlan(t) {
  const byId = new Map((Array.isArray(t.plan) ? t.plan : []).map(p => [p.exercise_id, p]))
  return (t.exercise_ids || []).map(id => ({ exercise_id: id, sets: byId.get(id)?.sets || null, reps: byId.get(id)?.reps || null }))
}

function toRow(name, plan) {
  return {
    name: name.trim().slice(0, 40),
    exercise_ids: plan.map(p => p.exercise_id),
    plan: plan.map(p => ({ exercise_id: p.exercise_id, sets: p.sets || null, reps: p.reps || null })),
  }
}

// PGRST204: the plan column doesn't exist yet. Save the exercises without it.
async function writeRow(row, write) {
  let { error } = await write(row)
  if (error?.code === 'PGRST204') {
    const { plan: _plan, ...rest } = row
    ;({ error } = await write(rest))
  }
  return !error
}

export function saveTemplate(userId, name, plan) {
  return writeRow(toRow(name, plan), row => supabase.from('workout_templates').insert({ user_id: userId, ...row }))
}

export function updateTemplate(id, name, plan) {
  return writeRow(toRow(name, plan), row => supabase.from('workout_templates').update(row).eq('id', id))
}

export async function deleteTemplate(id) {
  const { error } = await supabase.from('workout_templates').delete().eq('id', id)
  return !error
}

/** Id of the workout in progress, once it has a set. */
export function activeWorkoutId() {
  try { return JSON.parse(localStorage.getItem('gymlog_active_workout'))?.workoutId ?? null } catch { return null }
}

/** Is a workout already in progress? Starting another would be ignored by the logger. */
export function hasActiveWorkout() {
  try {
    const saved = JSON.parse(localStorage.getItem('gymlog_active_workout'))
    return !!saved?.blocks?.length
  } catch { return false }
}
