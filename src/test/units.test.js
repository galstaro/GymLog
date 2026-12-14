import { describe, it, expect } from 'vitest'
import { toDisplay, fromDisplay, fmtWeight, fmtVolume } from '../lib/units.js'

describe('units', () => {
  it('round-trips common plate weights in lb', () => {
    for (const lb of [45, 135, 225, 315, 2.5, 47.5]) {
      expect(toDisplay(fromDisplay(lb, 'lb'), 'lb')).toBe(lb)
    }
  })
  it('keeps kg as typed', () => {
    expect(fromDisplay('102,5', 'kg')).toBe(102.5)
    expect(toDisplay(102.5, 'kg')).toBe(102.5)
  })
  it('formats', () => {
    expect(fmtWeight(100, 'kg')).toBe('100 kg')
    expect(fmtWeight(102.06, 'lb')).toBe('225 lb')
    expect(fmtWeight(20.41, 'lb', { withUnit: false })).toBe('45')
    expect(fmtVolume(1000, 'lb')).toBe('2,205 lb')
  })
})
