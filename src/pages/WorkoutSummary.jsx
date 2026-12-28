import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { completeWorkout } from '../lib/completion.js'
import MilestoneCelebration from '../components/MilestoneCelebration.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { CheckIcon } from '../components/icons.jsx'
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
    <div style={{ flex: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column', paddingBottom: 'calc(var(--inset-bottom) + 24px)' }}>
      <div style={{ textAlign: 'center', padding: '56px 24px 28px' }}>
        <div style={{ width: 84, height: 84, borderRadius: 42, margin: '0 auto 20px', background: 'var(--green)', color: 'var(--green-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'popIn .5s cubic-bezier(.34,1.56,.64,1)' }}>
          <CheckIcon size={46} />
        </div>
        <h1 className="large-title">Workout Complete</h1>
        <div className="subhead" style={{ marginTop: 6 }}>{msg}</div>
      </div>

      {offline && (
        <div role="status" style={{ margin: '0 16px 16px', padding: '12px 16px', borderRadius: 18, background: 'var(--amber-tint)', color: 'var(--amber)', fontSize: 15, lineHeight: '20px' }}>
          Saved on your phone. Streaks and milestones will update once you're back online.
        </div>
      )}

      <div className="card" style={{ margin: '0 16px', padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 12px' }}>
        {[
          { label: 'Duration', value: fmt(duration) },
          { label: 'Volume', value: fmtVolume(totalVolume, unit) },
          { label: 'Exercises', value: done.length },
          { label: 'Sets', value: totalSets },
        ].map(x => (
          <div key={x.label}>
            <div className="subhead">{x.label}</div>
            <div className="num" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600 }}>{x.value}</div>
          </div>
        ))}
      </div>

      {done.length > 0 && (
        <>
          <h2 className="group-header">Exercises</h2>
          <div className="list">
            {done.map((e, i) => (
              <div key={i} className="row">
                <span className="row-main">
                  <span className="ellipsis" style={{ display: 'block' }}>{e.name}</span>
                  <span className="row-sub">{e.doneSets} set{e.doneSets === 1 ? '' : 's'}</span>
                </span>
                {e.maxWeight > 0 && <span className="row-value num">{fmtWeight(e.maxWeight, unit)}</span>}
              </div>
            ))}
          </div>
        </>
      )}

      <div className="sheet-actions" style={{ margin: 'auto 16px 0', paddingTop: 28 }}>
        <button onClick={() => navigate('/')} className="btn btn-primary">Done</button>
        {workoutId && <button onClick={() => navigate(`/workout/${workoutId}`)} className="btn btn-secondary">View Details</button>}
      </div>

      {/* Milestone celebration */}
      {newMilestones.length > 0 && (
        <MilestoneCelebration
          milestone={newMilestones[celebrationIdx]}
          totalCount={newMilestones.length - celebrationIdx}
          onDismiss={dismissCelebration}
        />
      )}
    </div>
  )
}
