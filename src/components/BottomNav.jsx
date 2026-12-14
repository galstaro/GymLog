import { useNavigate, useLocation } from 'react-router-dom'
import { hasActiveWorkout } from '../lib/templates.js'

const Icon = {
  home: <path d="M3.5 11L12 4l8.5 7v8.5a1 1 0 01-1 1h-4.5v-6h-6v6H4.5a1 1 0 01-1-1V11z" />,
  workout: <g><rect x="2" y="9" width="3" height="6" rx="1" /><rect x="5" y="7" width="3" height="10" rx="1" /><rect x="16" y="7" width="3" height="10" rx="1" /><rect x="19" y="9" width="3" height="6" rx="1" /><path d="M8 12h8" /></g>,
  progress: <path d="M4 18l5-6 4 3 7-9M15 6h5v5" />,
  settings: <g><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h0a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v0a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" /></g>,
}

const TABS = [
  { id: 'home', label: 'Home', path: '/', match: p => p === '/' || p === '/milestones' },
  { id: 'workout', label: 'Workout', path: '/workout/active', match: p => p === '/workout/active' },
  { id: 'progress', label: 'Progress', path: '/exercises', match: p => p.startsWith('/exercise') },
  { id: 'settings', label: 'Settings', path: '/settings', match: p => p === '/settings' },
]

export default function BottomNav() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const live = hasActiveWorkout()

  return (
    <nav aria-label="Main" style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
      background: 'rgba(13,16,15,.92)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      borderTop: '1px solid var(--line-soft)', paddingBottom: 'var(--inset-bottom)',
    }}>
      <div style={{ display: 'flex', maxWidth: 480, margin: '0 auto' }}>
        {TABS.map(tab => {
          const active = tab.match(pathname)
          const color = active ? 'var(--text)' : 'var(--text-3)'
          return (
            <button key={tab.id} onClick={() => navigate(tab.path)} aria-current={active ? 'page' : undefined} style={{
              flex: 1, minHeight: 'var(--nav-h)', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 3, color, position: 'relative',
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? 'var(--green)' : 'currentColor'}
                strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {Icon[tab.id]}
              </svg>
              {tab.id === 'workout' && live && !active && (
                <span aria-label="Workout in progress" style={{ position: 'absolute', top: 9, left: 'calc(50% + 9px)', width: 8, height: 8, borderRadius: 4, background: 'var(--green)', border: '2px solid var(--bg)' }} />
              )}
              <span style={{ fontSize: 11, fontWeight: active ? 700 : 500 }}>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
