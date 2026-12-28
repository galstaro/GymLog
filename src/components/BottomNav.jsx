import { useNavigate, useLocation } from 'react-router-dom'
import { hasActiveWorkout } from '../lib/templates.js'
import { TabIcon } from './icons.jsx'

const TABS = [
  { id: 'home', label: 'Home', path: '/', match: p => p === '/' || p === '/milestones' || (p.startsWith('/workout/') && p !== '/workout/active') },
  { id: 'workout', label: 'Workout', path: '/workout/active', match: p => p === '/workout/active' },
  { id: 'progress', label: 'Progress', path: '/exercises', match: p => p.startsWith('/exercise') },
  { id: 'settings', label: 'Settings', path: '/settings', match: p => p === '/settings' },
]

export default function BottomNav() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const live = hasActiveWorkout()

  return (
    <>
    <div className="tab-scrim" aria-hidden="true" />
    <nav aria-label="Main" className="tabbar glass">
      {TABS.map(tab => {
        const active = tab.match(pathname)
        return (
          <button key={tab.id} className="tab" onClick={() => navigate(tab.path)} aria-current={active ? 'page' : undefined}>
            <TabIcon id={tab.id} />
            {tab.id === 'workout' && live && !active && (
              <span role="img" aria-label="Workout in progress" style={{ position: 'absolute', top: 8, left: 'calc(50% + 11px)', width: 9, height: 9, borderRadius: 5, background: 'var(--green)' }} />
            )}
            {tab.label}
          </button>
        )
      })}
    </nav>
    </>
  )
}
