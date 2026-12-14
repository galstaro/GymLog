// Export every logged set as a CSV the user can open in Excel / Google Sheets.

import { supabase } from './supabase'
import { e1rm } from './strength.js'

function cell(v) {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows) {
  const header = ['date', 'exercise', 'muscle_group', 'set', 'weight_kg', 'reps', 'est_1rm_kg', 'workout_duration_min', 'workout_id']
  const lines = rows.map(r => [
    r.workouts?.date, r.exercises?.name, r.exercises?.muscle_group, r.set_number,
    r.weight_kg, r.reps, e1rm(r.weight_kg, r.reps) || '',
    r.workouts?.duration_seconds ? Math.round(r.workouts.duration_seconds / 60) : '',
    r.workout_id,
  ].map(cell).join(','))
  // BOM so Excel opens UTF-8 (Hebrew exercise names) correctly
  return '﻿' + [header.join(','), ...lines].join('\n')
}

async function fetchAllSets(userId) {
  const page = 1000
  const all = []
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from('sets')
      .select('workout_id, set_number, weight_kg, reps, created_at, exercises(name, muscle_group), workouts(date, duration_seconds)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .range(from, from + page - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < page) return all
  }
}

/** Builds the CSV and hands it to the share sheet (phones) or downloads it (desktop). */
export async function exportWorkoutsCsv(userId) {
  const rows = await fetchAllSets(userId)
  const csv = toCsv(rows)
  const filename = `gymlog-export-${new Date().toISOString().slice(0, 10)}.csv`
  const file = new File([csv], filename, { type: 'text/csv' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'GymLog export' })
      return rows.length
    } catch (e) {
      if (e?.name === 'AbortError') return rows.length
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return rows.length
}
