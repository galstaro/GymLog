import { flush } from '../lib/syncQueue.js'
import { usePendingSync } from '../hooks/usePendingSync.js'

/** Small "saved on device, syncing…" pill. Renders nothing when everything is uploaded. */
export default function SyncBadge({ style }) {
  const pending = usePendingSync()
  if (!pending) return null
  return (
    <button
      onClick={() => flush()}
      title="Saved on this device. Will upload when you're back online — tap to retry now."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        fontSize: 12, lineHeight: '16px', fontWeight: 600,
        color: 'var(--warn-tx)', background: 'var(--warn-bg)', border: '1px solid rgba(245,158,11,.25)',
        borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap', ...style,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--warn-tx)' }} />
      {pending} to sync
    </button>
  )
}
