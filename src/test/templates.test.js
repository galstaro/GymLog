import { it, expect, vi } from 'vitest'
const calls = []
let results = []
vi.mock('../lib/supabase', () => ({ supabase: { from: () => ({ insert: row => { calls.push(row); return Promise.resolve(results.shift()) } }) } }))
const { saveTemplate, templatePlan } = await import('../lib/templates.js')

it('reads old templates that have no sets and reps', () => {
  expect(templatePlan({ exercise_ids: ['a'] })).toEqual([{ exercise_id: 'a', sets: null, reps: null }])
  expect(templatePlan({ exercise_ids: ['b', 'a'], plan: [{ exercise_id: 'a', sets: 3, reps: 8 }] })[1]).toEqual({ exercise_id: 'a', sets: 3, reps: 8 })
})
it('still saves the exercises when the plan column is missing', async () => {
  results = [{ error: { code: 'PGRST204' } }, { error: null }]
  expect(await saveTemplate('u', ' Push ', [{ exercise_id: 'a', name: 'Bench', sets: 3, reps: 8 }])).toBe(true)
  expect(calls[0].plan).toEqual([{ exercise_id: 'a', sets: 3, reps: 8 }])
  expect(calls[1]).toEqual({ user_id: 'u', name: 'Push', exercise_ids: ['a'] })
})
