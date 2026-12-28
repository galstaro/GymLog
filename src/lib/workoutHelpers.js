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

const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

/** Name a workout by what it trained: "Arms", "Chest & Back", "Full Body". */
export function workoutTitle(exercises) {
  const groups = [...new Set((exercises || []).map(e => e?.muscle_group).filter(Boolean))].map(cap)
  if (groups.length === 0) return 'Workout'
  if (groups.length > 3) return 'Full Body'
  if (groups.length === 1) return groups[0]
  return `${groups.slice(0, -1).join(', ')} & ${groups.at(-1)}`
}
