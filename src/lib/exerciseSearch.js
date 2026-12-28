// Exercise search that forgives how people actually type: any word order, "pullup" for
// "Pull-up", "triceps" for "tricep", and other names for the same exercise ("butterfly").

import { ALIASES } from './exercises.js'

const clean = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const joined = s => clean(s).replace(/ /g, '')

// Every known name → all names of that exercise, default name first
const SYNONYMS = new Map()
for (const [name, others] of Object.entries(ALIASES)) {
  const all = [name, ...others]
  for (const n of all) if (!SYNONYMS.has(joined(n)) || n === name) SYNONYMS.set(joined(n), all)
}

export const sameName = (a, b) => joined(a) === joined(b)

function matches(name, words, whole) {
  const text = clean(name)
  return joined(name).includes(whole) || words.every(w => text.includes(w))
}

/** Best matches first. `via` is set when a result was found by another name for it. */
export function searchExercises(list, query) {
  const text = clean(query)
  if (!text) return list
  const whole = joined(query)
  const words = text.split(' ').map(w => w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)
  const found = []
  for (const ex of list) {
    let rank = null, via
    if (joined(ex.name).startsWith(whole)) rank = 0
    else if (matches(ex.name, words, whole)) rank = 1
    else {
      via = (SYNONYMS.get(joined(ex.name)) || []).find(n => matches(n, words, whole))
      if (via) rank = 2
      else if (ex.muscle_group?.startsWith(text)) rank = 3
    }
    if (rank !== null) found.push({ rank, ex: via ? { ...ex, via } : ex })
  }
  return found.sort((a, b) => a.rank - b.rank).map(f => f.ex)
}
