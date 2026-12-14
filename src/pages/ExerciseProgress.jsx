import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import { e1rm } from '../lib/strength.js'
import { useUnit } from '../hooks/useUnit.js'
import { toDisplay, fmtWeight, fmtVolume } from '../lib/units.js'

const METRICS = [
  { key: 'e1rm', label: 'Est. 1RM', hint: 'Estimated one-rep max. Counts extra reps, not just heavier weight.' },
  { key: 'maxWeight', label: 'Top weight', hint: 'Heaviest set in each session.' },
  { key: 'volume', label: 'Volume', hint: 'Weight × reps, added up over all sets in a session.' },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function Chart({ sessions, metric }) {
  const val = s => s[metric]
  if (sessions.length < 2) return null
  const W = 308, H = 130
  const padL = 34, padR = 12, padT = 14, padB = 22
  const cW = W - padL - padR, cH = H - padT - padB

  const weights = sessions.map(val)
  const rawMin = Math.min(...weights), rawMax = Math.max(...weights)
  const spread = rawMax - rawMin || 10
  const minW = Math.max(0, Math.floor((rawMin - spread * 0.3) / 5) * 5)
  const maxW = Math.ceil((rawMax + spread * 0.2) / 5) * 5

  const timestamps = sessions.map(s => new Date(s.date).getTime())
  const minT = Math.min(...timestamps), maxT = Math.max(...timestamps)
  const rangeT = maxT - minT || 1

  const px = s => padL + ((new Date(s.date).getTime() - minT) / rangeT) * cW
  const py = s => padT + (1 - (val(s) - minW) / (maxW - minW)) * cH

  const pts = sessions.map(s => `${px(s)},${py(s)}`)
  const last = sessions[sessions.length - 1]
  const areaD = `M ${pts.join(' L ')} L ${px(last)},${padT + cH} L ${px(sessions[0])},${padT + cH} Z`

  const prSession = sessions.reduce((a, b) => val(a) >= val(b) ? a : b)

  // Y grid: 3 levels
  const gridLevels = [0, 0.5, 1].map(t => ({
    y: padT + (1 - t) * cH,
    w: Math.round(minW + t * (maxW - minW))
  }))

  // X labels: first unique month per occurrence + "Today" for last
  const xLabels = []
  const seenMonths = new Set()
  sessions.forEach((s) => {
    const d = new Date(s.date)
    const key = `${d.getFullYear()}-${d.getMonth()}`
    if (!seenMonths.has(key)) {
      seenMonths.add(key)
      xLabels.push({ x: px(s), label: MONTHS[d.getMonth()] })
    }
  })
  // Replace last label with "Today"
  if (xLabels.length > 0) {
    xLabels[xLabels.length - 1] = { x: px(last), label: 'Today' }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      <defs>
        <linearGradient id="ag2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2edb72" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2edb72" stopOpacity="0" />
        </linearGradient>
        <filter id="glow2">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Grid */}
      {gridLevels.map((g, i) => (
        <g key={i}>
          <line x1={padL} y1={g.y} x2={W - padR} y2={g.y} stroke="#2a302d" strokeWidth="0.5" />
          <text x={padL - 5} y={g.y + 3.5} fill="#858f89" fontSize="10" textAnchor="end" fontFamily="Barlow Condensed, system-ui">{g.w}</text>
        </g>
      ))}

      {/* X labels */}
      {xLabels.map((l, i) => (
        <text key={i} x={Math.max(padL + 4, Math.min(l.x, W - padR - 12))} y={H - 5} fill="#858f89" fontSize="10" textAnchor="middle">{l.label}</text>
      ))}

      {/* Area fill */}
      <path d={areaD} fill="url(#ag2)" />

      {/* Line */}
      <polyline points={pts.join(' ')} fill="none" stroke="#2edb72" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Dots */}
      {sessions.map((s, i) => {
        const isPR = s === prSession
        return (
          <circle key={i} cx={px(s)} cy={py(s)}
            r={isPR ? 5.5 : 3.5} fill="#2edb72"
            stroke={isPR ? '#0d100f' : 'none'} strokeWidth={isPR ? 2.5 : 0}
            filter={isPR ? 'url(#glow2)' : undefined}
          />
        )
      })}
    </svg>
  )
}

function fmtSessionDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const diff = Math.round((today - d) / 86400000)
  if (diff === 0) return 'Today'
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

export default function ExerciseProgress() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [exercise, setExercise] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [metric, setMetric] = useState('e1rm')
  const unit = useUnit()

  useEffect(() => { if (user) load() }, [user, id])

  async function load() {
    const [exRes, setsRes] = await Promise.all([
      supabase.from('exercises').select('*').eq('id', id).single(),
      supabase.from('sets').select('weight_kg, reps, workout_id, created_at, workouts(date)')
        .eq('user_id', user.id).eq('exercise_id', id)
        .order('created_at', { ascending: true }),
    ])
    setExercise(exRes.data)

    const byWorkout = {}
    for (const s of (setsRes.data || [])) {
      const date = s.workouts?.date || s.created_at?.split('T')[0]
      if (!byWorkout[date]) byWorkout[date] = { date, sets: [], maxWeight: 0, volume: 0, e1rm: 0 }
      byWorkout[date].sets.push(s)
      if (!byWorkout[date].top || s.weight_kg > byWorkout[date].top.weight_kg || (s.weight_kg === byWorkout[date].top.weight_kg && s.reps > byWorkout[date].top.reps)) byWorkout[date].top = s
      byWorkout[date].maxWeight = Math.max(byWorkout[date].maxWeight, s.weight_kg)
      byWorkout[date].e1rm = Math.max(byWorkout[date].e1rm, e1rm(s.weight_kg, s.reps))
      byWorkout[date].volume += s.weight_kg * s.reps
    }
    setSessions(Object.values(byWorkout).sort((a, b) => a.date.localeCompare(b.date)))
    setLoading(false)
  }

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 24, height: 24, border: '2px solid var(--line)', borderTopColor: 'var(--green)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
    </div>
  )

  const pr = sessions.length ? Math.max(...sessions.map(s => s.maxWeight)) : 0
  const bestE1rm = sessions.length ? Math.max(...sessions.map(s => s.e1rm)) : 0
  const m = METRICS.find(x => x.key === metric)
  // Chart in the user's unit
  const chartSessions = sessions
    .map(s => ({ ...s, maxWeight: toDisplay(s.maxWeight, unit), e1rm: toDisplay(s.e1rm, unit), volume: Math.round(toDisplay(s.volume, unit)) }))
    .filter(s => s[metric] > 0)

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)', background: 'var(--bg)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px 18px' }}>
        <button onClick={() => navigate(-1)} className="icon-btn" aria-label="Back">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div style={{ minWidth: 0 }}>
          <h1 className="title" style={{ fontSize: 24 }}>{exercise?.name}</h1>
          <div className="meta" style={{ textTransform: 'capitalize' }}>{exercise?.muscle_group}</div>
        </div>
      </div>

      {sessions.length > 0 && (
        <div className="card" style={{ margin: '0 16px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '14px 0' }}>
          {[
            { label: 'Top weight', value: fmtWeight(pr, unit, { withUnit: false }), unit },
            { label: 'Est. 1RM', value: bestE1rm ? fmtWeight(bestE1rm, unit, { withUnit: false }) : '—', unit: bestE1rm ? unit : '' },
            { label: 'Sessions', value: sessions.length, unit: '' },
          ].map((x, i) => (
            <div key={x.label} style={{ padding: '0 16px', borderLeft: i ? '1px solid var(--line-soft)' : 'none' }}>
              <div className="num" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{x.value} <span style={{ fontSize: 15, color: 'var(--text-3)' }}>{x.unit}</span></div>
              <div className="meta">{x.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Metric toggle */}
      <div role="tablist" aria-label="Chart metric" style={{ display: 'flex', gap: 4, margin: '0 16px 8px', padding: 4, background: 'var(--surface)', border: '1px solid var(--line-soft)', borderRadius: 14 }}>
        {METRICS.map(x => (
          <button key={x.key} role="tab" aria-selected={metric === x.key} onClick={() => setMetric(x.key)} style={{
            flex: 1, minHeight: 40, borderRadius: 10, fontSize: 14, fontWeight: 650,
            background: metric === x.key ? 'var(--surface3)' : 'transparent',
            color: metric === x.key ? 'var(--text)' : 'var(--text-3)',
          }}>{x.label}</button>
        ))}
      </div>
      <div className="meta" style={{ margin: '0 20px 10px' }}>{m.hint}</div>

      <div className="card" style={{ margin: '0 16px 24px', padding: '14px 10px 10px' }}>
        {chartSessions.length >= 2 ? (
          <Chart sessions={chartSessions} metric={metric} />
        ) : (
          <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--text-2)', fontSize: 15 }}>
            Log this exercise in two sessions to see a trend.
          </div>
        )}
      </div>

      {sessions.length > 0 && (
        <div style={{ margin: '0 16px' }}>
          <div className="section-title" style={{ margin: '0 4px 10px' }}>History</div>
          <div className="list">
            {[...sessions].reverse().map((s, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', gap: 16, padding: '12px 16px', minHeight: 54 }}>
                <div style={{ fontSize: 15, color: 'var(--text-2)' }}>{fmtSessionDate(s.date)}</div>
                <div className="num" style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)', textAlign: 'right' }}>
                  {s.top ? `${fmtWeight(s.top.weight_kg, unit, { withUnit: false })} × ${s.top.reps}` : '—'}
                </div>
                <div className="num" style={{ fontSize: 17, color: 'var(--text-3)', minWidth: 86, textAlign: 'right' }}>{fmtVolume(s.volume, unit)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  )
}
