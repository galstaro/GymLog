import { useSyncExternalStore } from 'react'
import { pendingCount, subscribe } from '../lib/syncQueue.js'

/** Number of writes saved on this device that haven't reached the server yet. */
export function usePendingSync() {
  return useSyncExternalStore(subscribe, pendingCount, () => 0)
}
