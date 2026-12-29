// Post-workout bookkeeping: totals, weekly streak, milestones.
//
// Runs once per workout. If the workout hasn't finished uploading yet (offline),
// it's parked in a "pending" list and retried from the dashboard later.

import { supabase } from './supabase'
import { flushWithTimeout, pendingCount } from './syncQueue.js'
import { getMondayStr, getLastMondayStr } from './streaks.js'
import { checkNewMilestones } from './milestones.js'

const DONE_KEY = 'gymlog_completed_workouts'
const PENDING_KEY = 'gymlog_pending_completions'
const inFlight = new Map()

function readList(key) {
  try { return JSON.parse(localStorage.getItem(key)) || [] } catch { return [] }
}
function writeList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list.slice(-200))) } catch { /* ignore */ }
}

/**
 * @returns {Promise<{ earned?: object[], deferred?: boolean, skipped?: boolean }>}
 */
export function completeWorkout(userId, workoutId, totalVolume) {
  if (!workoutId) return Promise.resolve({ skipped: true })
  // Home can load twice in a row when signal returns. Both must share one count.
  if (!inFlight.has(workoutId)) {
    inFlight.set(workoutId, complete(userId, workoutId, totalVolume).finally(() => inFlight.delete(workoutId)))
  }
  return inFlight.get(workoutId)
}

async function complete(userId, workoutId, totalVolume) {
  // Refreshing the summary page used to count the same workout twice.
  if (readList(DONE_KEY).includes(workoutId)) return { skipped: true }

  await flushWithTimeout(5000)
  if (pendingCount() > 0) {
    const pending = readList(PENDING_KEY).filter(p => p.workoutId !== workoutId)
    writeList(PENDING_KEY, [...pending, { userId, workoutId, totalVolume }])
    return { deferred: true }
  }

  try {
    const earned = await process(userId, totalVolume)
    writeList(DONE_KEY, [...readList(DONE_KEY), workoutId])
    writeList(PENDING_KEY, readList(PENDING_KEY).filter(p => p.workoutId !== workoutId))
    return { earned }
  } catch (e) {
    console.error('completion failed', e)
    const pending = readList(PENDING_KEY).filter(p => p.workoutId !== workoutId)
    writeList(PENDING_KEY, [...pending, { userId, workoutId, totalVolume }])
    return { deferred: true }
  }
}

/** The workout was deleted before it was counted. */
export function forgetCompletion(workoutId) {
  writeList(PENDING_KEY, readList(PENDING_KEY).filter(p => p.workoutId !== workoutId))
}

/** Process anything that was finished offline. Call after the sync queue is empty. */
export async function processPendingCompletions(userId) {
  const pending = readList(PENDING_KEY).filter(p => p.userId === userId)
  const earned = []
  for (const p of pending) {
    const res = await completeWorkout(p.userId, p.workoutId, p.totalVolume)
    if (res.deferred) break
    if (res.earned) earned.push(...res.earned)
  }
  return earned
}

async function must(q) {
  const res = await q
  if (res.error) throw res.error
  return res
}

async function process(userId, totalVolume) {
  await must(supabase.from('user_settings').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true }))
  const { data: settings } = await must(supabase.from('user_settings').select('*').eq('user_id', userId).single())

  const goal = settings.weekly_workout_goal || 3
  const thisWeekMon = getMondayStr()
  const lastWeekMon = getLastMondayStr()

  const { count: weekCount } = await must(supabase.from('workouts')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('date', thisWeekMon))

  const newTotalWorkouts = (settings.total_workouts || 0) + 1
  const newTotalVolume = (settings.total_volume_kg || 0) + totalVolume

  let currentStreak = settings.current_streak || 0
  let longestStreak = settings.longest_streak || 0
  let lastStreakWeek = settings.last_streak_week || null

  const goalNowMet = (weekCount || 1) >= goal
  const alreadyCounted = lastStreakWeek === thisWeekMon

  if (goalNowMet && !alreadyCounted) {
    currentStreak = (!lastStreakWeek || lastStreakWeek === lastWeekMon) ? currentStreak + 1 : 1
    lastStreakWeek = thisWeekMon
    longestStreak = Math.max(longestStreak, currentStreak)
  }

  await must(supabase.from('user_settings').update({
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_streak_week: lastStreakWeek,
    total_workouts: newTotalWorkouts,
    total_volume_kg: newTotalVolume,
  }).eq('user_id', userId))

  const { data: existing } = await must(supabase.from('user_milestones').select('milestone_id').eq('user_id', userId))
  const unlockedIds = new Set((existing || []).map(m => m.milestone_id))
  const earned = checkNewMilestones({ totalWorkouts: newTotalWorkouts, currentStreak, totalVolume: newTotalVolume }, unlockedIds)

  if (earned.length > 0) {
    await supabase.from('user_milestones').insert(earned.map(m => ({ user_id: userId, milestone_id: m.id })))
  }
  return earned
}
