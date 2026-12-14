// Strength math shared by the logger, progress charts and summaries.

/** Estimated one-rep max (Epley). Returns 0 for empty/bodyweight sets. */
export function e1rm(weight, reps) {
  const w = Number(weight) || 0
  const r = Number(reps) || 0
  if (w <= 0 || r <= 0) return 0
  if (r === 1) return w
  return Math.round(w * (1 + r / 30) * 10) / 10
}

/**
 * Summarise an exercise's history so new sets can be compared against it.
 * @param {{weight_kg:number, reps:number}[]} sets
 */
export function bestOf(sets) {
  let bestE1rm = 0, bestWeight = 0, bestBwReps = 0
  for (const s of sets || []) {
    const w = Number(s.weight_kg) || 0
    const r = Number(s.reps) || 0
    bestE1rm = Math.max(bestE1rm, e1rm(w, r))
    bestWeight = Math.max(bestWeight, w)
    if (w === 0) bestBwReps = Math.max(bestBwReps, r)
  }
  return { bestE1rm, bestWeight, bestBwReps, hasHistory: (sets || []).length > 0 }
}

/**
 * Is this set a personal record?
 * Weighted sets: beats the best estimated 1RM (so 80×10 after 80×6 counts).
 * Bodyweight sets: beats the most reps ever done at bodyweight.
 * The very first time an exercise is logged nothing counts as a PR — there's nothing to beat yet.
 */
export function isPersonalRecord(weight, reps, best) {
  if (!best?.hasHistory) return false
  const w = Number(weight) || 0
  const r = Number(reps) || 0
  if (r <= 0) return false
  if (w > 0) return e1rm(w, r) > best.bestE1rm
  return r > best.bestBwReps
}

/** Fold a just-logged set into the running best. */
export function withSet(best, weight, reps) {
  const w = Number(weight) || 0
  const r = Number(reps) || 0
  return {
    bestE1rm: Math.max(best?.bestE1rm || 0, e1rm(w, r)),
    bestWeight: Math.max(best?.bestWeight || 0, w),
    bestBwReps: w === 0 ? Math.max(best?.bestBwReps || 0, r) : (best?.bestBwReps || 0),
    hasHistory: true,
  }
}

// ── Rest time per exercise (remembered on this device) ──
export const REST_OPTIONS = [60, 90, 120, 180, 240]
export const DEFAULT_REST = 90
const REST_KEY = 'gymlog_rest_times'

function readRest() {
  try { return JSON.parse(localStorage.getItem(REST_KEY)) || {} } catch { return {} }
}

export function getRest(exerciseId) {
  return readRest()[exerciseId] || DEFAULT_REST
}

export function setRestFor(exerciseId, seconds) {
  const all = readRest()
  all[exerciseId] = seconds
  try { localStorage.setItem(REST_KEY, JSON.stringify(all)) } catch { /* ignore */ }
}

export function nextRest(current) {
  const i = REST_OPTIONS.indexOf(current)
  return REST_OPTIONS[(i + 1) % REST_OPTIONS.length]
}

export function fmtRest(s) {
  return s % 60 === 0 ? `${s / 60}m` : s > 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`
}
