import { useSyncExternalStore } from 'react'
import { getUnit, subscribeUnit } from '../lib/units.js'

/** Current weight unit ('kg' | 'lb'); re-renders when the user changes it. */
export function useUnit() {
  return useSyncExternalStore(subscribeUnit, getUnit, () => 'kg')
}
