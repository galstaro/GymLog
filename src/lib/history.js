// What the person has lifted, including anything still waiting to upload.
// Everything here keeps working without signal once the app has been opened with it.

import { supabase } from './supabase'
import { cached, quick, hasTrouble } from './offline.js'
import { pendingRows } from './syncQueue.js'
import { bestOf } from './strength.js'
import { getLocalDateStr } from './workoutHelpers.js'

const PAGE = 1000
const MAX_PAGES = 5
const WARM_KEY = 'gymlog_history_saved'
const DAY = 86_400_000

/** Server rows plus rows still in the queue, which win when both have the same id. */
export function withPending(rows, pending) {
  if (!pending.length) return rows || []
  const ids = new Set(pending.map(r => r.id))
  return [...pending, ...(rows || []).filter(r => !ids.has(r.id))]
}

/**
 * Workouts with sets still waiting to upload, except those already in `known` (server rows).
 * When signal dropped halfway, the workout itself is on the server but this phone may never
 * have read it back, so it's rebuilt from its sets.
 */
export function waitingWorkouts(known = []) {
  const rows = new Map(pendingRows('workouts').map(w => [w.id, w]))
  const seen = new Set(known.map(w => w.id))
  const out = new Map()
  for (const s of pendingRows('sets')) {
    const id = s.workout_id
    if (out.has(id)) continue
    if (rows.has(id)) out.set(id, rows.get(id))
    else if (!seen.has(id)) out.set(id, { id, date: getLocalDateStr(new Date(s.created_at)), created_at: s.created_at })
  }
  return [...out.values()]
}

/** All exercises, A to Z. Null when they can't be loaded and none were saved. */
export async function listExercises(userId) {
  const { data, error } = await cached(supabase.from('exercises').select('*').eq('user_id', userId).order('name'))
  const pending = pendingRows('exercises')
  if (error && !pending.length) return null
  return withPending(data, pending).sort((a, b) => a.name.localeCompare(b.name))
}

const page = (userId, n) => cached(supabase.from('sets')
  .select('id, exercise_id, workout_id, set_number, weight_kg, reps, created_at')
  .eq('user_id', userId).order('created_at', { ascending: false }).range(n * PAGE, (n + 1) * PAGE - 1))

const newestFirst = rows => rows.sort((a, b) => b.created_at.localeCompare(a.created_at))

/** The latest 1,000 sets, newest first. */
export async function recentSets(userId) {
  const { data } = await page(userId, 0)
  return newestFirst(withPending(data, pendingRows('sets')))
}

/** Every set (up to 5,000), newest first. Null when nothing could be loaded. */
async function allSets(userId) {
  const rows = []
  for (let n = 0; n < MAX_PAGES; n++) {
    const { data, error } = await page(userId, n)
    if (error) { if (n === 0) return null; break }
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return newestFirst(withPending(rows, pendingRows('sets')))
}

/**
 * One exercise's past sets, newest first, and the best ever.
 * best is undefined when history couldn't be loaded, so nobody gets a false record.
 */
export async function exerciseHistory(userId, exerciseId) {
  const mine = () => supabase.from('sets').select('id, exercise_id, workout_id, set_number, weight_kg, reps, created_at')
    .eq('user_id', userId).eq('exercise_id', exerciseId)
  const [last, top] = await Promise.all([
    quick(mine().order('created_at', { ascending: false }).limit(80)),
    quick(mine().order('weight_kg', { ascending: false }).limit(1000)),
  ])
  if (!last.error && !top.error) {
    const pending = pendingRows('sets').filter(s => s.exercise_id === exerciseId)
    return { rows: newestFirst(withPending(last.data, pending)), best: bestOf(withPending(top.data, pending)) }
  }
  const all = await allSets(userId)
  if (!all) return { rows: [], best: undefined }
  const rows = all.filter(s => s.exercise_id === exerciseId)
  return { rows, best: bestOf(rows) }
}

/** Save the full history on the device for next time. Skipped if nothing changed since. */
export async function saveHistoryForOffline(userId, latestWorkout) {
  if (hasTrouble()) return
  const stamp = `${userId}:${latestWorkout?.id}:${latestWorkout?.duration_seconds}`
  try {
    const last = JSON.parse(localStorage.getItem(WARM_KEY))
    if (last?.stamp === stamp && Date.now() - last.at < DAY) return
  } catch { /* save it again */ }
  const [sets] = await Promise.all([allSets(userId), listExercises(userId)])
  if (!sets || hasTrouble()) return
  try { localStorage.setItem(WARM_KEY, JSON.stringify({ stamp, at: Date.now() })) } catch { /* storage full */ }
}
