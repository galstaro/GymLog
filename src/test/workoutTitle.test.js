import { it, expect } from 'vitest'
import { workoutTitle } from '../lib/workoutHelpers.js'

const g = (...m) => m.map(muscle_group => ({ muscle_group }))
it('names workouts by muscle group', () => {
  expect(workoutTitle(g('arms', 'arms'))).toBe('Arms')
  expect(workoutTitle(g('chest', 'back'))).toBe('Chest & Back')
  expect(workoutTitle(g('chest', 'shoulders', 'arms'))).toBe('Chest, Shoulders & Arms')
  expect(workoutTitle(g('chest', 'back', 'legs', 'arms'))).toBe('Full Body')
  expect(workoutTitle([])).toBe('Workout')
})
