import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import ExercisePicker from '../components/ExercisePicker.jsx'
import { getMondayStr } from '../lib/streaks.js'
import { saveTemplate, hasActiveWorkout } from '../lib/templates.js'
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
  const [editMode, setEditMode] = useState(false)
  const [editingBlock, setEditingBlock] = useState(null) // index | null
  const [saving, setSaving] = useState(false)
  const [templateName, setTemplateName] = useState(null) // null = closed
  const [templateMsg, setTemplateMsg] = useState('')

  useEffect(() => { if (user) load() }, [user, id])

  async function load() {
    const [wRes, sRes] = await Promise.all([
      supabase.from('workouts').select('*').eq('id', id).single(),
      supabase.from('sets').select('*, exercises(name, muscle_group)')
        .eq('workout_id', id).order('created_at'),
    ])
    setWorkout(wRes.data)

    // Group sets by exercise
    const map = {}
    for (const s of (sRes.data || [])) {
      const eid = s.exercise_id
      if (!map[eid]) map[eid] = { exercise: s.exercises, sets: [] }
      map[eid].sets.push(s)
    }
    setBlocks(Object.values(map))
    setLoading(false)
  }

  const exerciseIds = blocks.map(b => b.sets[0]?.exercise_id).filter(Boolean)

  function repeatWorkout() {
    if (hasActiveWorkout()) { navigate('/workout/active'); return }
    navigate('/workout/active', { state: { exerciseIds } })
  }

  async function submitTemplate() {
    if (!templateName?.trim()) return
    const ok = await saveTemplate(user.id, templateName, exerciseIds)
    setTemplateMsg(ok ? 'Saved — find it under Start Workout' : "Couldn't save template. Has the database update been run?")
    if (ok) setTemplateName(null)
  }

  async function deleteWorkout() {
    setDeleting(true)

    // Delete sets and workout
    await supabase.from('sets').delete().eq('workout_id', id)
    await supabase.from('workouts').delete().eq('id', id)

    // Recompute all stats from actual DB so nothing goes stale
    const { data: settings } = await supabase.from('user_settings')
      .select('weekly_workout_goal, longest_streak').eq('user_id', user.id).single()

    const [{ count }, { data: allSets }, streakData] = await Promise.all([
      supabase.from('workouts').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('sets').select('weight_kg, reps').eq('user_id', user.id),
      recomputeStreak(user.id, settings?.weekly_workout_goal || 3),
    ])
    const totalVolume = (allSets || []).reduce((sum, s) => sum + s.weight_kg * s.reps, 0)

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

  const dateStr = workout?.date
    ? new Date(workout.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })
    : ''

  const totalVolume = blocks.flatMap(b => b.sets).reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
  const muscleGroupCount = new Set(blocks.map(b => b.exercise?.muscle_group).filter(Boolean)).size
  const isFullBody = muscleGroupCount > 3

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 16px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => navigate(-1)} style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--surface2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8l5 5" stroke="#999" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ fontSize: 17, fontWeight: 500, color: 'var(--text)' }}>Workout</div>
              {isFullBody && (
                <span style={{
                  fontSize: 10, fontWeight: 700, color: 'var(--green)',
                  background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.25)',
                  borderRadius: 6, padding: '2px 7px',
                }}>Full Body</span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 1 }}>{dateStr}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {editMode ? (
            <button
              onClick={() => { setEditMode(false); setEditingBlock(null) }}
              style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, color: 'var(--green-ink)', background: 'var(--green)', minHeight: 36, boxShadow: 'none' }}
            >
              {saving ? 'Saving…' : 'Done'}
            </button>
          ) : (
            <>
              <button
                onClick={() => setEditMode(true)}
                style={{ padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: 'var(--green)', border: '1px solid rgba(74,222,128,.2)', background: 'rgba(74,222,128,.08)', minHeight: 36 }}
              >
                Edit
              </button>
              <button onClick={() => setDeleteConfirm(true)} style={{ padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: 'var(--red)', border: '1px solid rgba(255,68,68,.2)', background: 'rgba(255,68,68,.08)', minHeight: 36 }}>
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, margin: '0 16px 20px' }}>
        {[
          { label: 'Exercises', value: blocks.length },
          { label: 'Duration', value: workout?.duration_seconds ? fmtDuration(workout.duration_seconds) : '—' },
          { label: 'Volume', value: fmtVolume(totalVolume, unit) },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--line)', padding: '10px 12px' }}>
            <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)' }}>{s.value}</div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Repeat / save as template */}
      {!editMode && exerciseIds.length > 0 && (
        <div style={{ margin: '0 16px 20px' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={repeatWorkout} style={{ flex: 1, minHeight: 46, borderRadius: 12, fontSize: 14, fontWeight: 800, color: 'var(--green-ink)', background: 'var(--green)' }}>
              ↻ Repeat workout
            </button>
            <button onClick={() => { setTemplateMsg(''); setTemplateName(templateName === null ? '' : null) }} style={{ flex: 1, minHeight: 46, borderRadius: 12, fontSize: 14, fontWeight: 700, color: 'var(--green)', border: '1px solid rgba(74,222,128,.25)', background: 'rgba(74,222,128,.06)' }}>
              ☆ Save as template
            </button>
          </div>
          {templateName !== null && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <input
                autoFocus value={templateName} maxLength={40}
                onChange={e => setTemplateName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submitTemplate()}
                placeholder="Template name, e.g. Push day"
                style={{ flex: 1, minHeight: 44, borderRadius: 12, padding: '0 14px', background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--text)', fontSize: 16 }}
              />
              <button onClick={submitTemplate} disabled={!templateName.trim()} style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, fontSize: 14, fontWeight: 800, background: 'var(--green)', color: 'var(--green-ink)', opacity: templateName.trim() ? 1 : 0.4 }}>
                Save
              </button>
            </div>
          )}
          {templateMsg && <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 8 }}>{templateMsg}</div>}
        </div>
      )}

      {/* Exercise blocks */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '0 16px' }}>
        {blocks.map((block, bi) => (
          <div key={bi} style={{ background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--line)', overflow: 'hidden' }}>
            <div style={{ padding: '11px 14px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                {editMode ? (
                  <button
                    onClick={() => setEditingBlock(bi)}
                    style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1, minWidth: 0, textAlign: 'left' }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {block.exercise?.name}
                    </span>
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" style={{ flexShrink: 0 }}>
                      <path d="M9 2l2 2-7 7H2V9l7-7z" stroke="#4ade80" strokeWidth="1.4" strokeLinejoin="round" />
                    </svg>
                  </button>
                ) : (
                  <button onClick={() => navigate(`/exercise/${block.sets[0].exercise_id}`)} style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', textAlign: 'left' }}>
                    {block.exercise?.name}
                  </button>
                )}
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '.06em', background: 'var(--surface2)', padding: '2px 7px', borderRadius: 6, flexShrink: 0 }}>
                {block.exercise?.muscle_group}
              </span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Set', unit, 'Reps', 'Volume'].map((h, i) => (
                    <th key={i} style={{ padding: '4px 14px', fontSize: 10, color: 'var(--text-3)', letterSpacing: '.06em', fontWeight: 500, textAlign: 'left' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.sets.map((s, si) => (
                  <tr key={si} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={{ padding: '8px 14px', fontSize: 13, color: 'var(--text-3)' }}>{si + 1}</td>
                    <td style={{ padding: '8px 14px', fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{fmtWeight(s.weight_kg, unit, { withUnit: false })}</td>
                    <td style={{ padding: '8px 14px', fontSize: 13, color: 'var(--green)' }}>{s.reps}</td>
                    <td style={{ padding: '8px 14px', fontSize: 13, color: 'var(--text-3)' }}>{fmtVolume(s.weight_kg * s.reps, unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Delete confirmation sheet */}
      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,.8)', display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: 430, margin: '0 auto', background: 'var(--surface)', borderRadius: '20px 20px 0 0', padding: '28px 20px 48px' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Delete workout?</div>
            <div style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24 }}>This will permanently delete the workout and all its sets.</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDeleteConfirm(false)} disabled={deleting} style={{ flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 600, background: 'var(--surface2)', color: 'var(--text-2)', border: '1px solid var(--line)', minHeight: 52 }}>
                Cancel
              </button>
              <button onClick={deleteWorkout} disabled={deleting} style={{ flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 700, background: 'rgba(255,68,68,.12)', color: 'var(--red)', border: '1px solid rgba(255,68,68,.2)', minHeight: 52, opacity: deleting ? 0.6 : 1 }}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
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
