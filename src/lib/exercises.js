export const DEFAULT_EXERCISES = [
  { name: 'Bench Press',            muscle_group: 'chest' },
  { name: 'Incline Bench Press',    muscle_group: 'chest' },
  { name: 'Dumbbell Fly',           muscle_group: 'chest' },
  { name: 'Chest Dip',              muscle_group: 'chest' },
  { name: 'Incline Dumbbell Press', muscle_group: 'chest' },
  { name: 'Squat',                  muscle_group: 'legs' },
  { name: 'Leg Press',              muscle_group: 'legs' },
  { name: 'Romanian Deadlift',      muscle_group: 'legs' },
  { name: 'Leg Curl',               muscle_group: 'legs' },
  { name: 'Leg Extension',          muscle_group: 'legs' },
  { name: 'Calf Raise',             muscle_group: 'legs' },
  { name: 'Hip Thrust',             muscle_group: 'legs' },
  { name: 'Deadlift',               muscle_group: 'back' },
  { name: 'Pull-up',                muscle_group: 'back' },
  { name: 'Lat Pulldown',           muscle_group: 'back' },
  { name: 'Seated Cable Row',       muscle_group: 'back' },
  { name: 'Barbell Row',            muscle_group: 'back' },
  { name: 'Overhead Press',         muscle_group: 'shoulders' },
  { name: 'Lateral Raise',          muscle_group: 'shoulders' },
  { name: 'Face Pull',              muscle_group: 'shoulders' },
  { name: 'Front Raise',            muscle_group: 'shoulders' },
  { name: 'Shrugs',                 muscle_group: 'shoulders' },
  { name: 'Bicep Curl',             muscle_group: 'arms' },
  { name: 'Hammer Curl',            muscle_group: 'arms' },
  { name: 'Preacher Curl',          muscle_group: 'arms' },
  { name: 'Tricep Pushdown',        muscle_group: 'arms' },
  { name: 'Dips',                   muscle_group: 'arms' },
  { name: 'Skull Crushers',         muscle_group: 'arms' },
  { name: 'Plank',                  muscle_group: 'core' },
  // Additional exercises
  { name: 'Cable Fly',              muscle_group: 'chest' },
  { name: 'Push-up',                muscle_group: 'chest' },
  { name: 'Close-grip Bench Press', muscle_group: 'chest' },
  { name: 'Bulgarian Split Squat',  muscle_group: 'legs' },
  { name: 'Hack Squat',             muscle_group: 'legs' },
  { name: 'Sumo Deadlift',          muscle_group: 'legs' },
  { name: 'Nordic Curl',            muscle_group: 'legs' },
  { name: 'Glute Bridge',           muscle_group: 'legs' },
  { name: 'Seated Calf Raise',      muscle_group: 'legs' },
  { name: 'Step-up',                muscle_group: 'legs' },
  { name: 'Trap Bar Deadlift',      muscle_group: 'back' },
  { name: 'T-Bar Row',              muscle_group: 'back' },
  { name: 'Dumbbell Row',           muscle_group: 'back' },
  { name: 'Chest-Supported Row',    muscle_group: 'back' },
  { name: 'Cable Pullover',         muscle_group: 'back' },
  { name: 'Dumbbell Shoulder Press', muscle_group: 'shoulders' },
  { name: 'Arnold Press',           muscle_group: 'shoulders' },
  { name: 'Upright Row',            muscle_group: 'shoulders' },
  { name: 'Reverse Fly',            muscle_group: 'shoulders' },
  { name: 'Cable Lateral Raise',    muscle_group: 'shoulders' },
  { name: 'EZ Bar Curl',            muscle_group: 'arms' },
  { name: 'Cable Curl',             muscle_group: 'arms' },
  { name: 'Concentration Curl',     muscle_group: 'arms' },
  { name: 'Overhead Tricep Extension', muscle_group: 'arms' },
  { name: 'Cable Tricep Kickback',  muscle_group: 'arms' },
  { name: 'Close-grip Push-up',     muscle_group: 'arms' },
  { name: 'Ab Wheel Rollout',       muscle_group: 'core' },
  { name: 'Hanging Leg Raise',      muscle_group: 'core' },
  { name: 'Cable Crunch',           muscle_group: 'core' },
  { name: 'Russian Twist',          muscle_group: 'core' },
  { name: 'Incline Dumbbell Curl',  muscle_group: 'arms' },
  { name: 'Cable Overhead Extension', muscle_group: 'arms' },
  { name: 'Single-Arm Cable Curl',  muscle_group: 'arms' },
  { name: 'Single-Arm Cable Tricep Extension', muscle_group: 'arms' },
  { name: 'Dumbbell Calf Raise',   muscle_group: 'legs' },
  // Machines and staples people were adding by hand
  { name: 'Machine Chest Press', muscle_group: 'chest' },
  { name: 'Pec Deck', muscle_group: 'chest' },
  { name: 'Decline Bench Press', muscle_group: 'chest' },
  { name: 'Chin-up', muscle_group: 'back' },
  { name: 'Close-grip Lat Pulldown', muscle_group: 'back' },
  { name: 'Machine Row', muscle_group: 'back' },
  { name: 'Back Extension', muscle_group: 'back' },
  { name: 'Goblet Squat', muscle_group: 'legs' },
  { name: 'Walking Lunge', muscle_group: 'legs' },
  { name: 'Hip Abduction', muscle_group: 'legs' },
  { name: 'Hip Adduction', muscle_group: 'legs' },
  { name: 'Leg Press Calf Raise', muscle_group: 'legs' },
  { name: 'Machine Shoulder Press', muscle_group: 'shoulders' },
  { name: 'Reverse Pec Deck', muscle_group: 'shoulders' },
  { name: 'Crunch', muscle_group: 'core' },
  { name: 'Machine Crunch', muscle_group: 'core' },
  { name: 'Side Plank', muscle_group: 'core' },
]

// Other names people use for the same exercise. Search finds them, and someone who already
// has one under their own name doesn't get a second copy.
export const ALIASES = {
  'Bench Press': ['Flat Bench', 'Barbell Bench Press', 'Chest Press Barbell'],
  'Incline Bench Press': ['Incline Bench', 'Incline Barbell Press'],
  'Decline Bench Press': ['Decline Bench'],
  'Incline Dumbbell Press': ['Incline DB Press'],
  'Machine Chest Press': ['Chest Press', 'Chest Press Machine', 'Seated Chest Press', 'Hammer Strength Press'],
  'Pec Deck': ['Pec Deck Fly', 'Pectoral Fly', 'Butterfly', 'Machine Fly', 'Chest Fly Machine'],
  'Cable Fly': ['Cable Crossover', 'Cable Chest Fly'],
  'Dumbbell Fly': ['DB Fly', 'Chest Fly'],
  'Push-up': ['Press-up'],
  'Squat': ['Back Squat', 'Barbell Squat'],
  'Leg Press': ['Seated Leg Press', 'Leg Press Machine'],
  'Leg Curl': ['Hamstring Curl', 'Lying Leg Curl', 'Seated Leg Curl'],
  'Leg Extension': ['Quad Extension', 'Knee Extension'],
  'Romanian Deadlift': ['RDL', 'Stiff Leg Deadlift'],
  'Hip Thrust': ['Barbell Hip Thrust', 'Glute Thrust'],
  'Bulgarian Split Squat': ['Rear Foot Elevated Split Squat'],
  'Walking Lunge': ['Lunge', 'Dumbbell Lunge'],
  'Hip Abduction': ['Abductor Machine', 'Outer Thigh Machine'],
  'Hip Adduction': ['Adductor Machine', 'Inner Thigh Machine'],
  'Calf Raise': ['Standing Calf Raise'],
  'Leg Press Calf Raise': ['Calf Press'],
  'Pull-up': ['Wide Grip Pull-up'],
  'Lat Pulldown': ['Pulldown', 'Pull Down', 'Wide Grip Pulldown'],
  'Close-grip Lat Pulldown': ['V-Bar Pulldown', 'Neutral Grip Pulldown'],
  'Seated Cable Row': ['Cable Row', 'Seated Row', 'Low Row'],
  'Machine Row': ['Upper Back Machine', 'Hammer Strength Row'],
  'Barbell Row': ['Bent Over Row'],
  'Dumbbell Row': ['One Arm Row', 'Single-Arm Row'],
  'Cable Pullover': ['Straight Arm Pulldown'],
  'Back Extension': ['Hyperextension', 'Roman Chair', 'Roman Chair Back Extension', 'Lower Back Machine'],
  'Trap Bar Deadlift': ['Hex Bar Deadlift'],
  'Overhead Press': ['OHP', 'Military Press', 'Barbell Shoulder Press'],
  'Machine Shoulder Press': ['Shoulder Press', 'Shoulder Press Machine'],
  'Lateral Raise': ['Side Raise', 'Dumbbell Lateral Raise'],
  'Front Raise': ['Dumbbell Front Raise'],
  'Reverse Fly': ['Rear Delt Fly', 'Rear Delt Raise'],
  'Reverse Pec Deck': ['Rear Delt Machine', 'Reverse Butterfly'],
  'Shrugs': ['Trap Shrug', 'Dumbbell Shrug'],
  'Bicep Curl': ['Dumbbell Curl', 'Barbell Curl'],
  'Preacher Curl': ['Scott Curl'],
  'EZ Bar Curl': ['EZ Curl', 'E-Z Bar Curl'],
  'Tricep Pushdown': ['Rope Pushdown', 'Cable Pushdown', 'Triceps Pressdown', 'V-Bar Triceps Pushdown'],
  'Skull Crushers': ['Lying Tricep Extension', 'French Press'],
  'Dips': ['Tricep Dip'],
  'Ab Wheel Rollout': ['Ab Roller'],
  'Crunch': ['Sit-up'],
  'Machine Crunch': ['Ab Machine', 'Ab Crunch Machine'],
  'Hanging Leg Raise': ['Leg Raise', 'Knee Raise'],
}

// Dropped from the list above because another entry is the same exercise.
const RETIRED = { 'Cable Row': 'Seated Cable Row' }

const key = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '')

/** Defaults this person doesn't have yet, under the default name or any other name for it. */
export function missingDefaults(existing) {
  const have = new Set(existing.map(e => key(e.name)))
  return DEFAULT_EXERCISES.filter(d => ![d.name, ...(ALIASES[d.name] || [])].some(n => have.has(key(n))))
}

/**
 * Exercises that look like accidental copies: every same-name copy, and retired defaults.
 * Deleting an exercise deletes its sets, so the caller must find out which are in use first.
 */
export function copyCandidates(existing) {
  const names = new Map()
  for (const e of existing) names.set(e.name, (names.get(e.name) || 0) + 1)
  return existing.filter(e => names.get(e.name) > 1 || names.has(RETIRED[e.name]))
}

/** Ids that are safe to delete: unused, and another exercise remains to stand in for each. */
export function removableCopies(existing, usedIds) {
  const kept = new Map()
  const oldestFirst = [...copyCandidates(existing)].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
  for (const e of oldestFirst) {
    const cur = kept.get(e.name)
    if (!cur || (!usedIds.has(cur) && usedIds.has(e.id))) kept.set(e.name, e.id)
  }
  return oldestFirst.filter(e => !usedIds.has(e.id) && (kept.get(e.name) !== e.id || RETIRED[e.name])).map(e => e.id)
}
