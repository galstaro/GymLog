// Weight units. Everything is stored in kg; this converts for display and input.
// Default follows the device locale (lb in the US, Liberia, Myanmar; kg elsewhere).

export const LB_PER_KG = 2.20462262
const KEY = 'gymlog_unit'
const listeners = new Set()

function localeDefault() {
  const lang = (typeof navigator !== 'undefined' && (navigator.language || '')) || ''
  return /-(US|LR|MM)$/i.test(lang) ? 'lb' : 'kg'
}

export function getUnit() {
  try { return localStorage.getItem(KEY) || localeDefault() } catch { return 'kg' }
}

export function setUnit(u) {
  try { localStorage.setItem(KEY, u) } catch { /* ignore */ }
  listeners.forEach(fn => fn())
}

export function subscribeUnit(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const trim = n => Math.round(n * 100) / 100

/** kg → number in the user's unit (lb rounded to 0.1, kg to 0.01). */
export function toDisplay(kg, unit = getUnit()) {
  const v = Number(kg) || 0
  return unit === 'lb' ? Math.round(v * LB_PER_KG * 10) / 10 : trim(v)
}

/** number typed in the user's unit → kg (2 decimals, matches the DB column). */
export function fromDisplay(value, unit = getUnit()) {
  const v = Number(String(value).replace(',', '.')) || 0
  return unit === 'lb' ? trim(v / LB_PER_KG) : trim(v)
}

/** "102.5 kg" / "225 lb" */
export function fmtWeight(kg, unit = getUnit(), { withUnit = true } = {}) {
  const n = toDisplay(kg, unit)
  const s = Number.isInteger(n) ? String(n) : n.toFixed(unit === 'lb' ? 1 : 2).replace(/0+$/, '').replace(/\.$/, '')
  return withUnit ? `${s} ${unit}` : s
}

/** Large totals (volume): no decimals, grouped. */
export function fmtVolume(kg, unit = getUnit(), { withUnit = true } = {}) {
  const n = Math.round(toDisplay(kg, unit))
  return withUnit ? `${n.toLocaleString()} ${unit}` : n.toLocaleString()
}

/** Adopt the unit saved on the account (another device) unless this device already chose one. */
export function adoptUnit(u) {
  if (u !== 'kg' && u !== 'lb') return
  try { if (localStorage.getItem(KEY)) return } catch { return }
  setUnit(u)
}
