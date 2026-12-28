import { useSyncExternalStore } from 'react'
import { getTheme, subscribeTheme } from '../lib/theme.js'

/** The appearance chosen in Settings ('auto' | 'light' | 'dark'). */
export function useTheme() {
  return useSyncExternalStore(subscribeTheme, getTheme, () => 'auto')
}
