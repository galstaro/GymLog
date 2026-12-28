import { describe, it, expect } from 'vitest'
import { DEFAULT_EXERCISES, ALIASES, missingDefaults, removableCopies } from '../lib/exercises.js'
import { searchExercises, sameName } from '../lib/exerciseSearch.js'

const find = q => searchExercises(DEFAULT_EXERCISES, q).map(e => e.name)
const ex = (id, name, created_at = '2026-01-01') => ({ id, name, created_at })

describe('search', () => {
  it.each([
    ['pec deck', 'Pec Deck'], ['butterfly', 'Pec Deck'], ['pushdown rope', 'Tricep Pushdown'], ['pullup', 'Pull-up'],
    ['triceps pushdown', 'Tricep Pushdown'], ['rdl', 'Romanian Deadlift'], ['squats', 'Squat'], ['Cable Row', 'Seated Cable Row'],
    ['chest press machine', 'Machine Chest Press'], ['bench', 'Bench Press'],
  ])('%s finds %s first', (q, name) => expect(find(q)[0]).toBe(name))
  it("finds the user's own name for an exercise, and says why", () => {
    expect(searchExercises([ex('1', 'Pectoral fly')], 'butterfly')[0].via).toBe('Butterfly')
  })
  it('returns nothing for nonsense and everything for no query', () => {
    expect(find('zzz')).toEqual([]); expect(find(' ').length).toBe(DEFAULT_EXERCISES.length)
  })
  it('compares names loosely', () => expect(sameName('Push Up', 'push-up')).toBe(true))
})

describe('default list', () => {
  it('only has aliases for real exercises', () => {
    const names = DEFAULT_EXERCISES.map(e => e.name)
    expect(Object.keys(ALIASES).filter(n => !names.includes(n))).toEqual([])
  })
  it("doesn't add an exercise the person already has under another name", () => {
    const m = missingDefaults([ex('1', 'Chest Press'), ex('2', 'Pectoral fly')]).map(e => e.name)
    expect(m).not.toContain('Machine Chest Press'); expect(m).not.toContain('Pec Deck'); expect(m).toContain('Bench Press')
  })
})

describe('removing copies', () => {
  it('never removes an exercise with history, even when a copy sorts first', () => {
    expect(removableCopies([ex('a', 'Squat', '2025-01-01'), ex('b', 'Squat')], new Set(['b']))).toEqual(['a'])
    expect(removableCopies([ex('a', 'Squat'), ex('b', 'Squat')], new Set(['a', 'b']))).toEqual([])
  })
  it('keeps one when none is used', () => {
    expect(removableCopies([ex('b', 'Squat', '2026-02-01'), ex('a', 'Squat')], new Set())).toEqual(['b'])
  })
  it('drops an unused Cable Row only when Seated Cable Row is there', () => {
    const both = [ex('1', 'Cable Row'), ex('2', 'Seated Cable Row')]
    expect(removableCopies(both, new Set())).toEqual(['1'])
    expect(removableCopies(both, new Set(['1']))).toEqual([])
    expect(removableCopies([both[0]], new Set())).toEqual([])
  })
})
