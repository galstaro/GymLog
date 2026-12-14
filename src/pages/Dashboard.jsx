import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, signOut } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import WeekCard from '../components/WeekCard.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtVolume } from '../lib/units.js'
import Onboarding from '../components/Onboarding.jsx'
import { computeStreakStatus, isStreakBroken, maybeNotifyStreak } from '../lib/streaks.js'
import { getLocalDateStr } from '../lib/workoutHelpers.js'
import { flushWithTimeout, pendingCount } from '../lib/syncQueue.js'
import { processPendingCompletions } from '../lib/completion.js'
import { listTemplates, hasActiveWorkout } from '../lib/templates.js'
import SyncBadge from '../components/SyncBadge.jsx'

const ONBOARDED_KEY = 'gymlog-onboarded'

function getMondayStr() {
  const today = new Date()
  const day = today.getDay() // 0=Sun
  const diff = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + diff)
  return getLocalDateStr(monday)
}

function fmtDur(secs) {
  if (!secs) return null
  const m = Math.floor(secs / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`
}

function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const diff = Math.round((today - d) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return `${diff} days ago`
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

// ─── Goal Picker sheet ───────────────────────────────────────────────────────
function GoalPicker({ current, isFirstTime, onSave, onClose }) {
  const [selected, setSelected] = useState(current || 3)
  const [saving, setSaving] = useState(false)
  const { user } = useAuth()

  async function save() {
    setSaving(true)
    await supabase.from('user_settings').upsert({ user_id: user.id, weekly_workout_goal: selected })
    onSave(selected)
    setSaving(false)
  }

  return (
    <div
      onClick={!isFirstTime ? onClose : undefined}
      className="sheet-backdrop" style={{ zIndex: 90 }}
    >
      <div onClick={e => e.stopPropagation()} className="sheet" role="dialog" aria-label="Weekly goal">
        {/* Handle */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <div style={{ width: 36, height: 4, background: 'var(--surface3)', borderRadius: 2 }} />
        </div>
        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>
          {isFirstTime ? 'Set your weekly goal' : 'Weekly workout goal'}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 24 }}>
          How many times do you want to train this week?
        </div>
        {/* 1–6 buttons */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button key={n} onClick={() => setSelected(n)} className="num" aria-pressed={selected === n} style={{
              flex: 1, height: 52, borderRadius: 12, fontSize: 24, fontWeight: 700,
              background: selected === n ? 'var(--green)' : 'var(--surface2)',
              color: selected === n ? 'var(--green-ink)' : 'var(--text)',
            }}>{n}</button>
          ))}
        </div>
        <button onClick={save} disabled={saving} style={{
          width: '100%', padding: 14, borderRadius: 12, fontSize: 15, fontWeight: 700,
          background: 'var(--green)', color: 'var(--green-ink)', minHeight: 50, opacity: saving ? .7 : 1,
        }}>
          {saving ? 'Saving…' : 'Save goal'}
        </button>
      </div>
    </div>
  )
}

const startCard = {
  flexShrink: 0, width: 168, minHeight: 92, padding: '12px 14px', borderRadius: 16, textAlign: 'left',
  display: 'flex', flexDirection: 'column', gap: 2,
  background: 'var(--surface)', border: '1px solid var(--line-soft)',
}
const startCardTitle = {
  fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.25,
  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const unit = useUnit()
  const [data, setData] = useState(null)
  const [showProfile, setShowProfile] = useState(false)
  const [showGoalPicker, setShowGoalPicker] = useState(false)
  const [isFirstTimeGoal, setIsFirstTimeGoal] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [streakBroken, setStreakBroken] = useState(false)
  const [resettingStreak, setResettingStreak] = useState(false)

  useEffect(() => { if (user) load() }, [user, location.key])

  async function load() {
    // Upload anything logged offline first so the numbers below include it.
    await flushWithTimeout(3000)
    if (pendingCount() === 0) processPendingCompletions(user.id).catch(() => {})

    const today = new Date()
    const weekStartDate = new Date(today)
    const dayOfWeek = today.getDay()
    weekStartDate.setDate(today.getDate() + (dayOfWeek === 0 ? -6 : 1 - dayOfWeek))
    weekStartDate.setHours(0, 0, 0, 0)
    const weekStart = getMondayStr()

    const [wRes, sRes] = await Promise.all([
      supabase.from('workouts').select('*')
        .eq('user_id', user.id).order('date', { ascending: false }).limit(20),
      supabase.from('sets').select('weight_kg, reps, workout_id')
        .eq('user_id', user.id).gte('created_at', weekStartDate.toISOString()),
    ])

    const settingsRes = await supabase.from('user_settings')
      .select('*').eq('user_id', user.id).maybeSingle()

    const workouts = wRes.data || []
    const sets = sRes.data || []
    const settings = settingsRes.data || {}
    const goal = settings.weekly_workout_goal ?? null

    const workoutDates = new Set(workouts.map(w => w.date))
    const todayStr = getLocalDateStr()

    // This week's workouts
    const workoutsThisWeek = workouts.filter(w => w.date >= weekStart).length

    // Weekly volume
    const weekVolume = Math.round(sets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0))

    // 7-day dots (Mon–Sun)
    const monday = new Date(today)
    const day = today.getDay()
    monday.setDate(today.getDate() + (day === 0 ? -6 : 1 - day))
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday); d.setDate(monday.getDate() + i)
      const dateStr = getLocalDateStr(d)
      return { trained: workoutDates.has(dateStr), isToday: dateStr === todayStr, isFuture: dateStr > todayStr }
    })

    // Recent workouts enriched — one query for all their sets instead of 2 per workout
    const recent = workouts.slice(0, 5)
    const { data: recentSets } = recent.length
      ? await supabase.from('sets')
        .select('workout_id, exercise_id, weight_kg, reps, exercises(name, muscle_group)')
        .in('workout_id', recent.map(w => w.id))
        .order('created_at')
      : { data: [] }
    const recentWorkouts = recent.map(w => {
      const wSets = (recentSets || []).filter(s => s.workout_id === w.id)
      const exMap = new Map()
      for (const s of wSets) if (!exMap.has(s.exercise_id)) exMap.set(s.exercise_id, s.exercises)
      const exerciseIds = [...exMap.keys()]
      const exData = [...exMap.values()].filter(Boolean)
      const exerciseCount = exerciseIds.length
      const volume = wSets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
      let title = w.notes
      if (!title && exerciseCount > 0) {
        const muscleGroups = new Set(exData.map(e => e.muscle_group))
        title = muscleGroups.size > 3 ? 'Full Body' : (exData.slice(0, 2).map(e => e.name).join(' + ') || `${exerciseCount} exercises`)
      } else if (!title) {
        title = 'Workout'
      }
      return { ...w, exerciseCount, exerciseIds, volume, title }
    })

    const enriched = recentWorkouts.map((w, i) => {
      const prev = recentWorkouts[i + 1]
      let badge = null
      if (prev && prev.volume > 0 && w.volume > 0) {
        const pct = ((w.volume - prev.volume) / prev.volume * 100)
        badge = Math.abs(pct) < 0.5 ? { type: 'same' } : { type: pct > 0 ? 'up' : 'down', pct: Math.abs(pct).toFixed(1) }
      }
      return { ...w, badge }
    })

    const streakStatus = computeStreakStatus(settings, workoutsThisWeek)
    const longestStreak = settings.longest_streak || 0

    const templates = await listTemplates(user.id)
    const lastWithExercises = enriched.find(w => w.exerciseIds.length > 0)

    setData({ goal: goal ?? 3, workoutsThisWeek, weekDays, weekVolume, recentWorkouts: enriched, streakStatus, longestStreak, settings, templates, lastWorkout: lastWithExercises })

    // Streak break detection
    if (isStreakBroken(settings)) setStreakBroken(true)

    // Saturday 18:00 notification
    maybeNotifyStreak(streakStatus.remaining)

    if (goal === null) {
      setIsFirstTimeGoal(true)
      if (localStorage.getItem(ONBOARDED_KEY) === '1') {
        setShowGoalPicker(true)
      } else {
        setShowOnboarding(true)
      }
    }
  }

  function finishOnboarding() {
    localStorage.setItem(ONBOARDED_KEY, '1')
    setShowOnboarding(false)
    setShowGoalPicker(true)
  }

  function handleGoalSave(newGoal) {
    setShowGoalPicker(false)
    setIsFirstTimeGoal(false)
    setData(d => d ? { ...d, goal: newGoal } : d)
  }

  async function handleResetStreak() {
    setResettingStreak(true)
    await supabase.from('user_settings').update({ current_streak: 0, last_streak_week: null }).eq('user_id', user.id)
    setStreakBroken(false)
    setResettingStreak(false)
    setData(d => d ? { ...d, streakStatus: { ...d.streakStatus, state: 'normal', currentStreak: 0 } } : d)
  }

  function startFrom(exerciseIds) {
    if (hasActiveWorkout()) { navigate('/workout/active'); return }
    navigate('/workout/active', { state: { exerciseIds } })
  }



  if (!data) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
      <div style={{ width: 26, height: 26, border: '2px solid var(--line)', borderTopColor: 'var(--green)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
    </div>
  )

  const name = user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there'
  const live = hasActiveWorkout()
  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Late session' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)', background: 'var(--bg)' }}>

      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px 18px' }}>
        <div>
          <div style={{ fontFamily: 'Pacifico, cursive', fontSize: 26, color: 'var(--green)', lineHeight: 1.5 }}>GymLog</div>
          <div style={{ fontSize: 15, color: 'var(--text-2)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{greeting}, {name}</span>
            <SyncBadge />
          </div>
        </div>
        <div style={{ position: 'relative' }}>
          <button onClick={() => setShowProfile(p => !p)} className="icon-btn" aria-label="Account menu" aria-expanded={showProfile} style={{ width: 44, height: 44, fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>
            {name.slice(0, 1).toUpperCase()}
          </button>
          {showProfile && (
            <>
              <div onClick={() => setShowProfile(false)} style={{ position: 'fixed', inset: 0, zIndex: 98 }} />
              <div role="menu" style={{ position: 'absolute', top: 52, right: 0, zIndex: 99, background: 'var(--surface2)', border: '1px solid var(--line)', borderRadius: 14, padding: 6, minWidth: 170, boxShadow: '0 12px 32px rgba(0,0,0,.5)' }}>
                <button role="menuitem" onClick={() => { setShowProfile(false); navigate('/settings') }} style={{ width: '100%', padding: '12px 12px', borderRadius: 10, textAlign: 'left', fontSize: 15, color: 'var(--text)', fontWeight: 500 }}>Settings</button>
                <button role="menuitem" onClick={() => { setShowProfile(false); navigate('/milestones') }} style={{ width: '100%', padding: '12px 12px', borderRadius: 10, textAlign: 'left', fontSize: 15, color: 'var(--text)', fontWeight: 500 }}>Milestones</button>
                <button role="menuitem" onClick={async () => { setShowProfile(false); await signOut() }} style={{ width: '100%', padding: '12px 12px', borderRadius: 10, textAlign: 'left', fontSize: 15, color: 'var(--red)', fontWeight: 500 }}>Sign out</button>
              </div>
            </>
          )}
        </div>
      </div>

      <WeekCard
        done={data.workoutsThisWeek}
        goal={data.goal}
        weekDays={data.weekDays}
        weekVolume={data.weekVolume}
        unit={unit}
        streakStatus={data.streakStatus}
        longestStreak={data.longestStreak}
        onEditGoal={() => { setIsFirstTimeGoal(false); setShowGoalPicker(true) }}
      />

      {/* Start */}
      <div style={{ margin: '14px 16px 0' }}>
        <button onClick={() => navigate('/workout/active')} className="btn btn-primary btn-lg" style={{ width: '100%', fontSize: 18 }}>
          {live ? 'Resume workout' : 'Start empty workout'}
        </button>
      </div>

      {/* Quick start: repeat last + templates */}
      {!live && (data.lastWorkout || data.templates.length > 0) && (
        <div style={{ margin: '20px 0 0' }}>
          <div className="section-title" style={{ margin: '0 20px 10px' }}>Start from</div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '0 16px 2px', scrollbarWidth: 'none' }}>
            {data.lastWorkout && (
              <button onClick={() => startFrom(data.lastWorkout.exerciseIds)} style={startCard}>
                <span style={{ fontSize: 13, color: 'var(--text-3)', fontWeight: 600 }}>Repeat last</span>
                <span style={startCardTitle}>{data.lastWorkout.title}</span>
                <span className="meta">{data.lastWorkout.exerciseCount} exercises</span>
              </button>
            )}
            {data.templates.map(t => (
              <button key={t.id} onClick={() => startFrom(t.exercise_ids)} style={startCard}>
                <span style={{ fontSize: 13, color: 'var(--text-3)', fontWeight: 600 }}>Template</span>
                <span style={startCardTitle}>{t.name}</span>
                <span className="meta">{t.exercise_ids.length} exercises</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recent workouts */}
      {data.recentWorkouts.length > 0 && (
        <div style={{ margin: '24px 16px 0' }}>
          <div className="section-title" style={{ margin: '0 4px 10px' }}>Recent</div>
          <div className="list">
            {data.recentWorkouts.map(w => (
              <button key={w.id} onClick={() => navigate(`/workout/${w.id}`)} style={{
                display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left',
                padding: '12px 14px 12px 16px', minHeight: 68,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 650, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.title}</div>
                  <div className="meta" style={{ marginTop: 2 }}>
                    {fmtDate(w.date)}{w.duration_seconds ? `, ${fmtDur(w.duration_seconds)}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="num" style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)' }}>{fmtVolume(w.volume, unit)}</div>
                  {w.badge && w.badge.type !== 'same' && (
                    <div className="num" style={{ fontSize: 15, fontWeight: 600, color: w.badge.type === 'up' ? 'var(--green)' : 'var(--text-3)' }}>
                      {w.badge.type === 'up' ? '▲' : '▼'} {Math.round(w.badge.pct)}%
                    </div>
                  )}
                </div>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
                  <path d="M6 3l5 5-5 5" stroke="var(--text-3)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}

      {data.recentWorkouts.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 28px 0' }}>
          <div className="section-title" style={{ marginBottom: 6 }}>No workouts yet</div>
          <div className="meta" style={{ fontSize: 15 }}>Start one above. Your history and progress will show up here.</div>
        </div>
      )}

      <BottomNav />

      {/* Streak break modal */}
      {streakBroken && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 28px' }}>
          <div style={{ fontSize: 72, marginBottom: 20 }}>💔</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text)', letterSpacing: -0.8, textAlign: 'center', marginBottom: 10 }}>
            Streak broken
          </div>
          <div style={{ fontSize: 14, color: 'var(--hint)', textAlign: 'center', marginBottom: 36, lineHeight: 1.6 }}>
            You missed your goal last week.<br />No worries — every champion has setbacks.
          </div>
          <button
            onClick={() => { handleResetStreak(); navigate('/workout/active') }}
            disabled={resettingStreak}
            style={{
              width: '100%', maxWidth: 320, padding: '16px 0', borderRadius: 16,
              fontSize: 16, fontWeight: 900, color: 'var(--green-ink)',
              background: 'var(--green)',
              boxShadow: 'none', marginBottom: 12,
            }}
          >
            Start a new streak
          </button>
          <button
            onClick={handleResetStreak}
            disabled={resettingStreak}
            style={{ fontSize: 14, color: 'var(--hint)', background: 'none', padding: '10px 0' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Goal picker sheet */}
      {showGoalPicker && (
        <GoalPicker
          current={data.goal}
          isFirstTime={isFirstTimeGoal}
          onSave={handleGoalSave}
          onClose={() => !isFirstTimeGoal && setShowGoalPicker(false)}
        />
      )}

      {/* First-run onboarding */}
      {showOnboarding && <Onboarding onDone={finishOnboarding} />}
    </div>
  )
}
