// What to lift next. Double progression, the same rule most lifters use on paper:
// hit your target reps in every working set, then add a little weight; otherwise
// stay at the weight and add reps. After a long break, start lighter.

import { toDisplay, fromDisplay } from './units.js'

const DAY = 86_400_000
const BREAK_DAYS = 28

const w = s => Number(s.weight_kg) || 0
const r = s => Number(s.reps) || 0

/** Group raw set rows into sessions: newest session first, sets in the order they were done. */
export function groupSessions(rows) {
  const byWorkout = new Map()
  for (const row of rows || []) {
    if (!byWorkout.has(row.workout_id)) byWorkout.set(row.workout_id, { at: row.created_at, sets: [] })
    const s = byWorkout.get(row.workout_id)
    if (row.created_at > s.at) s.at = row.created_at
    s.sets.push(row)
  }
  const sessions = [...byWorkout.values()].sort((a, b) => b.at.localeCompare(a.at))
  for (const s of sessions) s.sets.sort((a, b) => (a.set_number - b.set_number) || a.created_at.localeCompare(b.created_at))
  return sessions
}

/** Sets at the session's heaviest weight. Lighter ones are warm-ups or ramp-up sets. */
function workingSets(sets) {
  const top = Math.max(...sets.map(w))
  return sets.filter(s => w(s) === top)
}

/** The reps this person usually does: the most common count across recent working sets (ties go higher). */
export function usualReps(sessions) {
  const counts = new Map()
  for (const s of sessions.slice(0, 8)) for (const x of workingSets(s.sets)) counts.set(r(x), (counts.get(r(x)) || 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] || 0
}

/** Smallest sensible jump, in the user's unit. Light weights get smaller jumps. */
export function weightStep(display, unit) {
  if (unit === 'lb') return display < 45 ? 2.5 : 5
  return display < 20 ? 1 : 2.5
}

function breakLabel(days) {
  const weeks = Math.floor(days / 7)
  if (weeks < 9) return `${weeks} weeks`
  return `${Math.round(days / 30)} months`
}

/**
 * @param {{ sessions: ReturnType<typeof groupSessions>, unit: 'kg'|'lb', targetReps?: number, setCount?: number, now?: number }} o
 *   targetReps / setCount come from a template; without them we follow the person's own history.
 * @returns {null | { kind: 'up'|'hold'|'return', headline: string, reason: string, sets: {weight:number, reps:number}[] }}
 */
export function suggestNext({ sessions, unit, targetReps, setCount, now = Date.now() }) {
  const last = sessions[0]
  if (!last?.sets.length) return null

  const working = workingSets(last.sets)
  const topKg = w(working[0])
  const top = toDisplay(topKg, unit)
  const target = targetReps || usualReps(sessions)
  const minReps = Math.min(...working.map(r))
  const days = Math.floor((now - Date.parse(last.at)) / DAY)
  const step = weightStep(top, unit)

  // Weights typed in the other unit (e.g. 102.06 kg) snap back to real plates when they go up
  const up = Number.isInteger(top * 2) ? top + step : Math.round((top + step) / step) * step

  let kind, nextTop = top, headline, reason
  if (days >= BREAK_DAYS && top > 0) {
    kind = 'return'
    nextTop = Math.max(step, Math.round((top * 0.9) / step) * step)
    headline = `Ease back in at ${nextTop} ${unit}`
    reason = `It's been ${breakLabel(days)}. Start about 10% lighter.`
  } else if (top === 0) {
    kind = 'hold'
    headline = 'Beat last time by a rep'
    reason = `Your best set was ${Math.max(...working.map(r))} reps.`
  } else if (minReps >= target) {
    kind = 'up'
    nextTop = up
    headline = `Go up to ${nextTop} ${unit}`
    reason = working.length > 1 ? `You got ${target} reps in every set last time.` : `You got ${r(working[0])} reps last time.`
  } else {
    kind = 'hold'
    headline = `Stay at ${top} ${unit}`
    reason = `Get ${target} reps in every set, then add weight.`
  }

  const nextKg = kind === 'up' || kind === 'return' ? fromDisplay(nextTop, unit) : topKg
  const plan = last.sets.map(s => {
    if (w(s) !== topKg) {
      // Ramp-up set: repeat it, a bit lighter after a break
      const d = toDisplay(w(s), unit), st = weightStep(d, unit)
      return { weight: kind === 'return' ? fromDisplay(Math.round((d * 0.9) / st) * st, unit) : w(s), reps: r(s) }
    }
    if (top === 0) return { weight: 0, reps: r(s) + 1 }
    return { weight: nextKg, reps: kind === 'hold' ? Math.max(r(s), Math.min(target, r(s) + 1)) : target }
  })

  const count = setCount || plan.length
  while (plan.length < count) plan.push({ ...plan[plan.length - 1] })
  // Fewer sets than last time: drop ramp-up sets first, keep the working ones
  return { kind, headline, reason, sets: plan.slice(plan.length - count) }
}

/**
 * The lifter changed the weight on a set: carry it to the sets still to come that were
 * planned at the same weight. Sets with a different planned weight are left alone.
 */
export function carryWeight(sets, index) {
  const { weight, reps, plannedWeight } = sets[index]
  if (plannedWeight === undefined) return sets
  return sets.map((s, i) => {
    if (i <= index || s.done || s.plannedWeight !== plannedWeight || s.weight !== plannedWeight) return s
    return { ...s, weight, plannedWeight: weight, reps: s.reps || reps }
  })
}

/** Turn a finished workout's sets into template targets: how many sets, and the reps to aim for. */
export function planFromSets(sets) {
  return { sets: sets.length, reps: usualReps([{ sets }]) || null }
}
