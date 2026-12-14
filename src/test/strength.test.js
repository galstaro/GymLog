import { describe, it, expect } from 'vitest'
import { e1rm, bestOf, isPersonalRecord, withSet, nextRest, fmtRest } from '../lib/strength.js'

describe('e1rm', () => {
  it('is the weight itself for a single', () => expect(e1rm(100, 1)).toBe(100))
  it('uses Epley for multiple reps', () => expect(e1rm(100, 10)).toBeCloseTo(133.3, 1))
  it('is 0 for bodyweight or empty sets', () => {
    expect(e1rm(0, 10)).toBe(0)
    expect(e1rm(80, 0)).toBe(0)
  })
})

describe('isPersonalRecord', () => {
  const history = bestOf([{ weight_kg: 80, reps: 6 }, { weight_kg: 70, reps: 8 }])

  it('counts more reps at the same weight', () => {
    expect(isPersonalRecord(80, 10, history)).toBe(true)
  })
  it('does not count a weaker set', () => {
    expect(isPersonalRecord(80, 5, history)).toBe(false)
  })
  it('never flags the first-ever set', () => {
    expect(isPersonalRecord(100, 5, bestOf([]))).toBe(false)
  })
  it('handles bodyweight by reps', () => {
    const bw = bestOf([{ weight_kg: 0, reps: 12 }])
    expect(isPersonalRecord(0, 13, bw)).toBe(true)
    expect(isPersonalRecord(0, 12, bw)).toBe(false)
  })
  it('a logged PR raises the bar for the next set', () => {
    const after = withSet(history, 80, 10)
    expect(isPersonalRecord(80, 10, after)).toBe(false)
    expect(isPersonalRecord(80, 11, after)).toBe(true)
  })
})

describe('rest helpers', () => {
  it('cycles through options', () => {
    expect(nextRest(90)).toBe(120)
    expect(nextRest(240)).toBe(60)
  })
  it('formats', () => {
    expect(fmtRest(90)).toBe('1:30')
    expect(fmtRest(120)).toBe('2m')
    expect(fmtRest(60)).toBe('1m')
  })
})
