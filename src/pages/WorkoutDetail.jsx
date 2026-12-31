import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { cached } from '../lib/offline.js'
import { listExercises, withPending, waitingWorkouts } from '../lib/history.js'
import { pendingRows, dropTagged, enqueue, flushWithTimeout } from '../lib/syncQueue.js'
import { forgetCompletion } from '../lib/completion.js'
import { useAuth } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Sheet from '../components/Sheet.jsx'
import { PencilIcon } from '../components/icons.jsx'
import { workoutTitle } from '../lib/workoutHelpers.js'
import ExercisePicker from '../components/ExercisePicker.jsx'
import { getMondayStr } from '../lib/streaks.js'
import { saveTemplate, hasActiveWorkout } from '../lib/templates.js'
import { planFromSets } from '../lib/progression.js'
import TemplateEditor from '../components/TemplateEditor.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtWeight, fmtVolume } from '../lib/units.js'

async function recomputeStreak(userId, weeklyGoal) {
  const { data: workouts } = await supabase
    .from('workouts').select('date').eq('user_id', userId)

  if (!workouts?.length) return { current_streak: 0, last_streak_week: null }

  // Count workouts per week (keyed by Monday date string)
  const weekCounts = {}
  for (const w of workouts) {
    const mon = getMondayStr(new Date(w.date + 'T00:00:00'))
    weekCounts[mon] = (weekCounts[mon] || 0) + 1
  }

  const thisWeekMon = getMondayStr()
  let streak = 0
  let lastStreakWeek = null

  // If current week already meets goal, start streak there
  let weekMon
  if ((weekCounts[thisWeekMon] || 0) >= weeklyGoal) {
    streak = 1
    lastStreakWeek = thisWeekMon
    const d = new Date(thisWeekMon + 'T00:00:00')
    d.setDate(d.getDate() - 7)
    weekMon = getMondayStr(d)
  } else {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    weekMon = getMondayStr(d)
  }

  // Walk backwards week by week until a week without enough workouts
  for (let i = 0; i < 104; i++) {
    if ((weekCounts[weekMon] || 0) >= weeklyGoal) {
      streak++
      if (!lastStreakWeek) lastStreakWeek = weekMon
      const d = new Date(weekMon + 'T00:00:00')
      d.setDate(d.getDate() - 7)
      weekMon = getMondayStr(d)
    } else {
      break
    }
  }

  return { current_streak: streak, last_streak_week: lastStreakWeek }
}

function fmtDuration(secs) {
  if (!secs) return null
  const m = Math.floor(secs / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`
}

export default function WorkoutDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const unit = useUnit()
  const navigate = useNavigate()
  const [workout, setWorkout] = useState(null)
  const [blocks, setBlocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [editingBlock, setEditingBlock] = useState(null) // index | null
  const [saving, setSaving] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [templateMsg, setTemplateMsg] = useState('')

  useEffect(() => { if (user) load() }, [user, id])

  async function load() {
    const [wRes, sRes] = await Promise.all([
      cached(supabase.from('workouts').select('*').eq('id', id).maybeSingle()),
      cached(supabase.from('sets').select('*, exercises(name, muscle_group)')
        .eq('workout_id', id).order('created_at')),
    ])
    // Finished without signal and still waiting to upload? Show it from the queue.
    const waiting = pendingRows('sets').filter(s => s.workout_id === id)
    const names = waiting.length ? new Map((await listExercises(user.id) || []).map(e => [e.id, e])) : new Map()
    const sets = withPending(sRes.data, waiting.map(s => ({ ...s, exercises: names.get(s.exercise_id) })))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
    setWorkout(waitingWorkouts(wRes.data ? [wRes.data] : []).find(w => w.id === id) || wRes.data)

    // Group sets by exercise
    const map = {}
    for (const s of sets) {
      const eid = s.exercise_id
      if (!map[eid]) map[eid] = { exercise: s.exercises, sets: [] }
      map[eid].sets.push(s)
    }
    setBlocks(Object.values(map))
    setLoading(false)
  }

  const plan = blocks.filter(b => b.sets[0]?.exercise_id)
    .map(b => ({ exercise_id: b.sets[0].exercise_id, name: b.exercise?.name, ...planFromSets(b.sets) }))

  function repeatWorkout() {
    if (hasActiveWorkout()) { navigate('/workout/active'); return }
    // Same exercises and set counts; the reps to aim for come from your history
    navigate('/workout/active', { state: { plan: plan.map(p => ({ exercise_id: p.exercise_id, sets: p.sets })) } })
  }

  async function submitTemplate(name, rows) {
    const ok = await saveTemplate(user.id, name, rows)
    if (!ok) return false
    setTemplateMsg('Template saved. Find it under Start from on Today.')
    setTemplateOpen(false)
    return true
  }

  async function deleteWorkout() {
    setDeleting(true)
    setDeleteError('')

    // Not uploaded yet: forget it here, and clean up whatever part did land
    if (pendingRows('workouts').some(w => w.id === id)) {
      dropTagged(id)
      forgetCompletion(id)
      enqueue({ table: 'sets', action: 'delete', match: { workout_id: id } })
      enqueue({ table: 'workouts', action: 'delete', match: { id } })
      navigate('/')
      return
    }

    // Delete sets and workout
    for (const [table, column] of [['sets', 'workout_id'], ['workouts', 'id']]) {
      const { error } = await supabase.from(table).delete().eq(column, id)
      if (error) { setDeleteError('Couldn’t delete the workout. Check your connection and try again.'); setDeleting(false); return }
    }

    // Recompute all stats from actual DB so nothing goes stale
    const { data: settings } = await supabase.from('user_settings')
      .select('weekly_workout_goal, longest_streak').eq('user_id', user.id).single()

    const [{ count }, { data: allSets }, streakData] = await Promise.all([
      supabase.from('workouts').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('sets').select('weight_kg, reps').eq('user_id', user.id),
      recomputeStreak(user.id, settings?.weekly_workout_goal || 3),
    ])
    // Without real numbers, leave the totals as they are rather than writing zeros
    if (!settings || count === null || !allSets) { navigate('/'); return }
    const totalVolume = allSets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0)

    await supabase.from('user_settings').update({
      total_workouts: count || 0,
      total_volume_kg: totalVolume,
      current_streak: streakData.current_streak,
      last_streak_week: streakData.last_streak_week,
      // longest_streak only decreases if current recomputed streak is lower — keep all-time best
      longest_streak: Math.max(settings?.longest_streak || 0, streakData.current_streak),
    }).eq('user_id', user.id)

    navigate('/')
  }

  async function changeExercise(bi, newExercise) {
    setEditingBlock(null)
    const oldExerciseId = blocks[bi].sets[0].exercise_id
    if (oldExerciseId === newExercise.id) return
    setSaving(true)
    await flushWithTimeout(4000)   // the new exercise may still be on its way up
    const { error } = await supabase.from('sets')
      .update({ exercise_id: newExercise.id })
      .eq('workout_id', id)
      .eq('exercise_id', oldExerciseId)
    if (!error) {
      setBlocks(prev => prev.map((b, i) => i !== bi ? b : {
        ...b,
        exercise: { name: newExercise.name, muscle_group: newExercise.muscle_group },
        sets: b.sets.map(s => ({ ...s, exercise_id: newExercise.id })),
      }))
    }
    setSaving(false)
  }

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ width: 24, height: 24, border: '2px solid var(--line)', borderTopColor: 'var(--green)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
    </div>
  )

  if (!workout) return (
    <div style={{ flex: 1 }}>
      <PageHeader back title="Workout" />
      <div className="subhead" style={{ padding: '24px 32px', textAlign: 'center' }}>This workout isn’t saved on your phone. Open it again when you have signal.</div>
      <BottomNav />
    </div>
  )

  const dateStr = workout?.date
    ? new Date(workout.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })
    : ''

  const totalVolume = blocks.flatMap(b => b.sets).reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
  const title = workout?.notes || workoutTitle(blocks.map(b => b.exercise))

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader
        back title={title} subtitle={dateStr}
        trailing={
          <button onClick={() => { setEditMode(!editMode); setEditingBlock(null) }} className="bar-btn glass" style={editMode ? { color: 'var(--green)', fontWeight: 600 } : undefined}>
            {editMode ? (saving ? 'Saving…' : 'Done') : 'Edit'}
          </button>
        }
      />

      {/* Summary */}
      <div className="card" style={{ margin: '0 16px 16px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '14px 0' }}>
        {[
          { label: 'Exercises', value: blocks.length },
          { label: 'Duration', value: workout?.duration_seconds ? fmtDuration(workout.duration_seconds) : '—' },
          { label: 'Volume', value: fmtVolume(totalVolume, unit) },
        ].map((x, i) => (
          <div key={x.label} style={{ padding: '0 16px', borderLeft: i ? '.5px solid var(--line)' : 'none' }}>
            <div className="meta">{x.label}</div>
            <div className="num" style={{ fontSize: 20, lineHeight: '25px', fontWeight: 600, whiteSpace: 'nowrap' }}>{x.value}</div>
          </div>
        ))}
      </div>

      {!editMode && plan.length > 0 && (
        <div style={{ margin: '0 16px 20px' }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={repeatWorkout} className="btn btn-primary" style={{ flex: 1, padding: 0 }}>Repeat</button>
            <button onClick={() => { setTemplateMsg(''); setTemplateOpen(true) }} className="btn btn-secondary" style={{ flex: 1.5, padding: 0 }}>Save as Template</button>
          </div>
          {templateMsg && <div className="meta" role="status" style={{ margin: '10px 16px 0' }}>{templateMsg}</div>}
        </div>
      )}

      {/* Exercises */}
      {blocks.map((block, bi) => (
        <section key={bi} className="list" style={{ marginBottom: 16 }}>
          <button className="row" onClick={() => editMode ? setEditingBlock(bi) : navigate(`/exercise/${block.sets[0].exercise_id}`)}>
            <span className="row-main headline ellipsis">{block.exercise?.name}</span>
            {editMode
              ? <span style={{ color: 'var(--green)', display: 'flex' }}><PencilIcon /></span>
              : <span className="row-value" style={{ fontSize: 15, textTransform: 'capitalize' }}>{block.exercise?.muscle_group}</span>}
          </button>
          {block.sets.map((s, si) => (
            <div key={si} className="row num" style={{ minHeight: 44, padding: '8px 16px' }}>
              <span style={{ width: 20, color: 'var(--text-3)' }}>{si + 1}</span>
              <span className="row-main">{s.weight_kg > 0 ? `${fmtWeight(s.weight_kg, unit)} × ${s.reps}` : `${s.reps} reps`}</span>
              {s.weight_kg > 0 && <span className="row-value" style={{ fontSize: 15 }}>{fmtVolume(s.weight_kg * s.reps, unit)}</span>}
            </div>
          ))}
        </section>
      ))}

      {editMode && (
        <div className="list" style={{ marginTop: 28 }}>
          <button className="row" onClick={() => setDeleteConfirm(true)} style={{ color: 'var(--red)' }}>Delete Workout</button>
        </div>
      )}

      {templateOpen && (
        <TemplateEditor user={user} title="New Template" initialRows={plan} onSave={submitTemplate} onClose={() => setTemplateOpen(false)} />
      )}

      {deleteConfirm && (
        <Sheet title="Delete this workout?" message="The workout and all its sets will be permanently deleted." onClose={() => !deleting && setDeleteConfirm(false)}>
          <div className="sheet-actions">
            {deleteError && <div role="alert" style={{ color: 'var(--red)', fontSize: 15 }}>{deleteError}</div>}
            <button onClick={deleteWorkout} disabled={deleting} className="btn btn-danger">{deleting ? 'Deleting…' : 'Delete Workout'}</button>
            <button onClick={() => setDeleteConfirm(false)} disabled={deleting} className="btn btn-secondary">Cancel</button>
          </div>
        </Sheet>
      )}

      {editingBlock !== null && (
        <ExercisePicker
          user={user}
          existingIds={[]}
          onSelect={ex => changeExercise(editingBlock, ex)}
          onClose={() => setEditingBlock(null)}
        />
      )}

      <BottomNav />
    </div>
  )
}
