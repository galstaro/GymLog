import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtWeight } from '../lib/units.js'
import BottomNav from '../components/BottomNav.jsx'
import { searchExercises } from '../lib/exerciseSearch.js'
import Sparkline from '../components/Sparkline.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { ChevronRight, SearchIcon } from '../components/icons.jsx'

const GROUPS = ['all', 'chest', 'back', 'legs', 'shoulders', 'arms', 'core']

function fmtDay(iso) {
  const d = new Date(iso)
  const start = new Date(); start.setHours(0, 0, 0, 0)
  if (d >= start) return 'Today'
  const sameYear = d.getFullYear() === start.getFullYear()
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Best set of each session per exercise, oldest first: weight, or reps for bodyweight moves. */
function trends(sets) {
  const byExercise = new Map()
  for (const s of sets) {
    if (!byExercise.has(s.exercise_id)) byExercise.set(s.exercise_id, new Map())
    const sessions = byExercise.get(s.exercise_id)
    const cur = sessions.get(s.workout_id) || { weight: 0, reps: 0 }
    sessions.set(s.workout_id, { weight: Math.max(cur.weight, s.weight_kg), reps: Math.max(cur.reps, s.reps) })
  }
  return new Map([...byExercise].map(([id, m]) => {
    const list = [...m.values()].slice(0, 8).reverse()
    const loaded = list.some(x => x.weight > 0)
    return [id, list.map(x => loaded ? x.weight : x.reps)]
  }))
}

/** Latest session per exercise from newest-first sets: when, and its heaviest set. */
function latestSessions(sets) {
  const latest = new Map()
  for (const s of sets) {
    const cur = latest.get(s.exercise_id)
    if (!cur) latest.set(s.exercise_id, { workout: s.workout_id, at: s.created_at, top: s })
    else if (cur.workout === s.workout_id && (s.weight_kg > cur.top.weight_kg || (s.weight_kg === cur.top.weight_kg && s.reps > cur.top.reps))) cur.top = s
  }
  return latest
}

export default function ExerciseList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const unit = useUnit()
  const [exercises, setExercises] = useState([])
  const [latest, setLatest] = useState(new Map())
  const [trend, setTrend] = useState(new Map())
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    Promise.all([
      supabase.from('exercises').select('*').eq('user_id', user.id).order('name'),
      supabase.from('sets').select('exercise_id, workout_id, weight_kg, reps, created_at')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(1000),
    ]).then(([ex, sets]) => {
      setExercises(ex.data || [])
      setLatest(latestSessions(sets.data || []))
      setTrend(trends(sets.data || []))
      setLoading(false)
    })
  }, [user])

  const visible = searchExercises(exercises.filter(e => filter === 'all' || e.muscle_group === filter), query)
  const recent = visible.filter(e => latest.has(e.id))
    .sort((a, b) => latest.get(b.id).at.localeCompare(latest.get(a.id).at))
  const rest = visible.filter(e => !latest.has(e.id))

  const row = ex => {
    const l = latest.get(ex.id)
    return (
      <button key={ex.id} className="row" onClick={() => navigate(`/exercise/${ex.id}`)}>
        <span className="row-main">
          <span style={{ display: 'block' }}>{ex.name}</span>
          {l && <span className="row-sub">{fmtDay(l.at)}</span>}
        </span>
        {l && <Sparkline values={trend.get(ex.id)} />}
        <span className={`row-value ${l ? 'num' : ''}`} style={l ? { minWidth: 92 } : { fontSize: 15, textTransform: 'capitalize' }}>
          {l ? (l.top.weight_kg > 0 ? `${fmtWeight(l.top.weight_kg, unit)} × ${l.top.reps}` : `${l.top.reps} reps`) : ex.muscle_group}
        </span>
        <ChevronRight />
      </button>
    )
  }

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader title="Progress" />

      <label className="search" style={{ margin: '0 16px 12px' }}>
        <SearchIcon />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search exercises" aria-label="Search exercises" />
      </label>

      <div style={{ display: 'flex', gap: 8, padding: '0 16px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {GROUPS.map(g => (
          <button key={g} className="chip" aria-pressed={filter === g} onClick={() => setFilter(g)}>{g}</button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}><div className="spinner" /></div>
      ) : visible.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '56px 32px 0' }}>
          <div className="section-title">No Results</div>
          <div className="subhead" style={{ marginTop: 6 }}>Check the spelling or pick another muscle group.</div>
        </div>
      ) : (
        <>
          {recent.length > 0 && <>
            <h2 className="group-header">Last session</h2>
            <div className="list">{recent.map(row)}</div>
          </>}
          {rest.length > 0 && <>
            <h2 className="group-header">{recent.length ? 'More exercises' : 'All exercises'}</h2>
            <div className="list">{rest.map(row)}</div>
          </>}
        </>
      )}

      <BottomNav />
    </div>
  )
}
