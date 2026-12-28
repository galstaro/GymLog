import { it, expect } from 'vitest'
import { resolveTheme, setTheme, getTheme } from '../lib/theme.js'

it('follows the phone unless a theme was chosen', () => {
  expect([resolveTheme('auto', true), resolveTheme('auto', false), resolveTheme('dark', true), resolveTheme('light', false)]).toEqual(['light', 'dark', 'dark', 'light'])
})
it('remembers and paints the choice', () => {
  setTheme('light')
  expect(getTheme()).toBe('light'); expect(document.documentElement.dataset.theme).toBe('light')
  setTheme('auto'); expect(getTheme()).toBe('auto')
})
