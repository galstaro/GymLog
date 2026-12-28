import { describe, it, expect } from 'vitest'
import { groupSessions, suggestNext, usualReps, planFromSets, carryWeight } from '../lib/progression.js'

const NOW = Date.parse('2026-12-28T12:00:00Z')
// session('80x8 80x8', daysAgo)
let n = 0
const rows = (spec, daysAgo) => {
  const id = `w${++n}`, at = new Date(NOW - daysAgo * 86_400_000).toISOString()
  return spec.split(' ').map((s, i) => { const [w, r] = s.split('x').map(Number); return { workout_id: id, set_number: i + 1, weight_kg: w, reps: r, created_at: at } })
}
const next = (list, o = {}) => suggestNext({ sessions: groupSessions(list.flat()), unit: 'kg', now: NOW, ...o })
const txt = s => s.sets.map(x => `${x.weight}x${x.reps}`).join(' ')

describe('suggestNext', () => {
  it('adds weight when every set hit the target', () => {
    const s = next([rows('80x8 80x8 80x8', 4)])
    expect(s.kind).toBe('up'); expect(txt(s)).toBe('82.5x8 82.5x8 82.5x8')
  })
  it('holds and adds reps when some sets fell short', () => {
    const s = next([rows('80x8 80x7 80x6', 4)])
    expect(s.kind).toBe('hold'); expect(txt(s)).toBe('80x8 80x8 80x7')
  })
  it('never asks for fewer reps than last time', () => {
    expect(txt(next([rows('80x9 80x8 80x7', 4)], { targetReps: 8 }))).toBe('80x9 80x8 80x8')
  })
  it('does not chase weight down the rep range after a jump', () => {
    const s = next([rows('82.5x6 82.5x6 82.5x6', 3), rows('80x8 80x8 80x8', 7), rows('80x8 80x8 80x7', 10)])
    expect(s.kind).toBe('hold'); expect(txt(s)).toBe('82.5x7 82.5x7 82.5x7')
  })
  it('keeps ramp-up sets as they were', () => {
    expect(txt(next([rows('40x10 60x8 80x5 80x5', 4)]))).toBe('40x10 60x8 82.5x5 82.5x5')
  })
  it('starts lighter after a long break', () => {
    const s = next([rows('100x8 100x8', 60)])
    expect(s.kind).toBe('return'); expect(txt(s)).toBe('90x8 90x8'); expect(s.reason).toContain('8 weeks')
  })
  it('uses the template target and set count', () => {
    const s = next([rows('80x8 80x8', 4)], { targetReps: 10, setCount: 4 })
    expect(s.kind).toBe('hold'); expect(txt(s)).toBe('80x9 80x9 80x9 80x9')
    expect(txt(next([rows('40x10 80x8 80x8', 4)], { setCount: 2 }))).toBe('82.5x8 82.5x8')
  })
  it('uses small jumps for light weights and real plates in lb', () => {
    expect(txt(next([rows('10x12 10x12', 4)]))).toBe('11x12 11x12')
    expect(next([rows('102.06x5 102.06x5', 4)], { unit: 'lb' }).headline).toBe('Go up to 230 lb')
  })
  it('adds a rep for bodyweight, and says nothing without history', () => {
    expect(txt(next([rows('0x10 0x8', 4)]))).toBe('0x11 0x9')
    expect(next([])).toBe(null)
  })
})

it('orders sets the way they were done even when rows arrive newest first', () => {
  const [s] = groupSessions(rows('80x8 80x7 80x6', 1).reverse())
  expect(s.sets.map(x => x.reps)).toEqual([8, 7, 6])
})
it('carries a changed weight to the remaining sets planned the same', () => {
  const s = (weight, plannedWeight, o = {}) => ({ weight, plannedWeight, reps: 8, done: false, ...o })
  const out = carryWeight([s(40, 40), s(85, 80, { done: true }), s(80, 80), s(75, 80), s(60, 60)], 1)
  expect(out.map(x => x.weight)).toEqual([40, 85, 85, 75, 60])
  // first time doing an exercise: the first set fills in the rest
  expect(carryWeight([s(40, 0, { reps: 10 }), s(0, 0, { reps: 0 })], 0)[1]).toMatchObject({ weight: 40, reps: 10 })
})
it('derives template targets', () => {
  const sets = rows('60x10 80x8 80x8 80x7', 1)
  expect(planFromSets(sets)).toEqual({ sets: 4, reps: 8 })
  expect(usualReps([])).toBe(0)
})
