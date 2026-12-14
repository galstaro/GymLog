import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { completeWorkout } from '../lib/completion.js'
import MilestoneCelebration from '../components/MilestoneCelebration.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtWeight, fmtVolume } from '../lib/units.js'

function fmt(s) {
  if (!s) return '0:00'
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const MSGS = [
  'Logged and saved. Nice work.', 'Another one in the books.', 'Consistency wins. See you next time.',
  'Done. Recover well.', 'That counts toward your week.',
]

export default function WorkoutSummary() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [newMilestones, setNewMilestones] = useState([])
  const [celebrationIdx, setCelebrationIdx] = useState(0)

  const [msg] = useState(() => MSGS[Math.floor(Math.random() * MSGS.length)])
  const [offline, setOffline] = useState(false)

  const unit = useUnit()
  const { workoutId, duration, exerciseSummary = [] } = state || {}
  const done = exerciseSummary.filter(e => e.doneSets > 0)
  const totalSets = done.reduce((s, e) => s + e.doneSets, 0)
  const totalVolume = Math.round(done.reduce((s, e) => s + e.volume, 0))

  useEffect(() => {
    if (!state) { navigate('/', { replace: true }); return }
    if (!user) return
    let cancelled = false
    completeWorkout(user.id, workoutId, totalVolume).then(res => {
      if (cancelled) return
      if (res.deferred) { setOffline(true); return }
      if (res.earned?.length) {
        // Delay so the summary screen is visible first
        setTimeout(() => { if (!cancelled) { setNewMilestones(res.earned); setCelebrationIdx(0) } }, 1200)
      }
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, workoutId])

  if (!state) return null

  function dismissCelebration() {
    if (celebrationIdx < newMilestones.length - 1) {
      setCelebrationIdx(i => i + 1)
    } else {
      setNewMilestones([])
    }
  }

  return (
    <div style={{ flex: 1, background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 20px 52px', overflowY: 'auto' }}>

      {/* Trophy */}
      <div style={{ fontSize: 92, marginTop: 60, marginBottom: 18, animation: 'popIn .65s cubic-bezier(.34,1.56,.64,1) forwards', position: 'relative', zIndex: 1 }}>
        🏆
      </div>

      {/* Title */}
      <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text)', letterSpacing: -1, textAlign: 'center', marginBottom: 8, animation: 'fadeUp .5s ease .15s both', position: 'relative', zIndex: 1 }}>
        Workout complete
      </div>
      <div style={{ fontSize: 15, color: 'var(--text-3)', marginBottom: 36, fontWeight: 500, animation: 'fadeUp .5s ease .25s both' }}>
        {msg}
      </div>

      {offline && (
        <div style={{ width: '100%', maxWidth: 360, marginTop: -20, marginBottom: 20, padding: '10px 14px', borderRadius: 12, background: 'var(--warn-bg)', border: '1px solid rgba(245,158,11,.25)', color: 'var(--warn-tx)', fontSize: 13, textAlign: 'center', position: 'relative', zIndex: 1 }}>
          Saved on your phone. Streaks and milestones will update once you're back online.
        </div>
      )}

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%', maxWidth: 360, marginBottom: 18, animation: 'fadeUp .5s ease .35s both' }}>
        {[
          { label: 'Duration',   value: fmt(duration) },
          { label: 'Exercises',  value: done.length },
          { label: 'Sets',  value: totalSets },
          { label: 'Volume',     value: fmtVolume(totalVolume, unit) },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--surface)', borderRadius: 16, border: '1px solid var(--line)', padding: '18px 16px', textAlign: 'center' }}>
            <div className="num" style={{ fontSize: 34, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 6, fontWeight: 500 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Exercise breakdown */}
      {done.length > 0 && (
        <div style={{ width: '100%', maxWidth: 360, marginBottom: 30, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--line)', animation: 'fadeUp .5s ease .45s both' }}>
          {done.map((e, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '13px 16px', background: 'var(--surface)',
              borderTop: i > 0 ? '1px solid var(--line)' : 'none',
            }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{e.name}</span>
              <div>
                <span style={{ fontSize: 13, color: 'var(--text-3)', fontWeight: 500 }}>{e.doneSets} set{e.doneSets !== 1 ? 's' : ''}</span>
                {e.maxWeight > 0 && (
                  <span style={{ fontSize: 13, color: 'var(--green)', fontWeight: 600, marginLeft: 8 }}>{fmtWeight(e.maxWeight, unit)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CTA buttons */}
      <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 10, animation: 'fadeUp .5s ease .55s both' }}>
        <button onClick={() => navigate('/')} style={{
          width: '100%', padding: 17, borderRadius: 16, fontSize: 16, fontWeight: 800,
          background: 'var(--green)', color: 'var(--green-ink)', minHeight: 58,
          boxShadow: 'none',
        }}>
          Back to Home
        </button>
        {workoutId && (
          <button onClick={() => navigate(`/workout/${workoutId}`)} style={{
            width: '100%', padding: 14, borderRadius: 16, fontSize: 14, fontWeight: 600,
            background: 'transparent', color: 'var(--text-3)', border: '1px solid var(--line)', minHeight: 50,
          }}>
            View Details
          </button>
        )}
      </div>

      {/* Milestone celebration */}
      {newMilestones.length > 0 && (
        <MilestoneCelebration
          milestone={newMilestones[celebrationIdx]}
          totalCount={newMilestones.length}
          onDismiss={dismissCelebration}
        />
      )}
    </div>
  )
}
