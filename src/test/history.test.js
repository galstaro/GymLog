import { it, expect, vi } from 'vitest'
let queued = {}
vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../lib/syncQueue.js', () => ({ pendingRows: t => queued[t] || [] }))
const { waitingWorkouts } = await import('../lib/history.js')

it('shows a workout whose signal dropped halfway, without replacing server rows', () => {
  queued = { workouts: [{ id: 'new', date: '2026-12-31' }], sets: [
    { id: '1', workout_id: 'half', created_at: '2026-12-30T12:00:00Z' }, { id: '2', workout_id: 'half', created_at: '2026-12-30T12:05:00Z' },
    { id: '3', workout_id: 'new', created_at: '2026-12-31T12:00:00Z' }, { id: '4', workout_id: 'server', created_at: '2026-12-31T12:00:00Z' }] }
  expect(waitingWorkouts([{ id: 'server' }]).map(w => [w.id, w.date])).toEqual([['half', '2026-12-30'], ['new', '2026-12-31']])
})
