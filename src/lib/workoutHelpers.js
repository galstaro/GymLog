export function fmtTime(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function adjustValue(val, delta, min = 0) {
  const n = parseFloat((parseFloat(val || 0) + delta).toFixed(2))
  return Math.max(min, n)
}

export function getLocalDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
