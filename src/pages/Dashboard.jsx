import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import WeekCard from '../components/WeekCard.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtVolume } from '../lib/units.js'
import Onboarding from '../components/Onboarding.jsx'
import { computeStreakStatus, isStreakBroken, maybeNotifyStreak } from '../lib/streaks.js'
import { getLocalDateStr, workoutTitle } from '../lib/workoutHelpers.js'
import { flushWithTimeout, pendingCount, pendingRows } from '../lib/syncQueue.js'
import { processPendingCompletions } from '../lib/completion.js'
import { cached } from '../lib/offline.js'
import { listExercises, withPending, saveHistoryForOffline } from '../lib/history.js'
import { listTemplates, templatePlan, hasActiveWorkout, activeWorkoutId } from '../lib/templates.js'
import SyncBadge from '../components/SyncBadge.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Sheet from '../components/Sheet.jsx'
import { ChevronRight, RepeatIcon, ListIcon } from '../components/icons.jsx'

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
    <Sheet
      title={isFirstTime ? 'Set your weekly goal' : 'Weekly goal'}
      message="How many workouts do you want to do each week?"
      onClose={isFirstTime ? undefined : onClose}
      zIndex={90}
    >
      <div role="radiogroup" aria-label="Workouts per week" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[1, 2, 3, 4, 5, 6].map(n => (
          <button key={n} onClick={() => setSelected(n)} className="num" role="radio" aria-checked={selected === n} style={{
            flex: 1, height: 50, borderRadius: 14, fontSize: 20, fontWeight: 600,
            background: selected === n ? 'var(--green)' : 'var(--fill)',
            color: selected === n ? 'var(--green-ink)' : 'var(--text)',
          }}>{n}</button>
        ))}
      </div>
      <button onClick={save} disabled={saving} className="btn btn-primary" style={{ width: '100%' }}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </Sheet>
  )
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const unit = useUnit()
  const [data, setData] = useState(null)
  const [showGoalPicker, setShowGoalPicker] = useState(false)
  const [isFirstTimeGoal, setIsFirstTimeGoal] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [streakBroken, setStreakBroken] = useState(false)
  const [resettingStreak, setResettingStreak] = useState(false)

  useEffect(() => { if (user) load() }, [user, location.key])

  // Signal's back: swap what was saved on the phone for the latest
  useEffect(() => {
    if (!user) return
    window.addEventListener('online', load)
    return () => window.removeEventListener('online', load)
  }, [user])

  async function load() {
    // Upload anything logged offline first so the numbers below include it.
    await flushWithTimeout(2000)
    if (pendingCount() === 0) processPendingCompletions(user.id).catch(() => {})

    const today = new Date()
    const weekStartDate = new Date(today)
    const dayOfWeek = today.getDay()
    weekStartDate.setDate(today.getDate() + (dayOfWeek === 0 ? -6 : 1 - dayOfWeek))
    weekStartDate.setHours(0, 0, 0, 0)
    const weekStart = getMondayStr()

    const [wRes, sRes, settingsRes, templates, exercises] = await Promise.all([
      cached(supabase.from('workouts').select('*')
        .eq('user_id', user.id).order('date', { ascending: false }).limit(20)),
      cached(supabase.from('sets').select('id, weight_kg, reps, workout_id')
        .eq('user_id', user.id).gte('created_at', weekStartDate.toISOString())),
      cached(supabase.from('user_settings')
        .select('*').eq('user_id', user.id).maybeSingle()),
      listTemplates(user.id),
      listExercises(user.id),
    ])

    // Workouts finished without signal count right away, not once they upload
    const pendingSets = pendingRows('sets')
    const active = activeWorkoutId()
    const waiting = pendingRows('workouts').filter(w => w.id !== active && pendingSets.some(s => s.workout_id === w.id))
    const saved = wRes.data || []
    const workouts = withPending(saved, waiting).sort((a, b) => b.date.localeCompare(a.date))
    const sets = withPending(sRes.data, pendingSets.filter(s => s.created_at >= weekStartDate.toISOString()))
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
    // Asked by the server's own five, so the question (and the saved answer) stays the same offline
    const { data: savedSets } = saved.length
      ? await cached(supabase.from('sets')
        .select('id, workout_id, exercise_id, weight_kg, reps, exercises(name, muscle_group)')
        .in('workout_id', saved.slice(0, 5).map(w => w.id))
        .order('created_at'))
      : { data: [] }
    const byId = new Map((exercises || []).map(e => [e.id, e]))
    const recentSets = withPending(savedSets, pendingSets.map(s => ({ ...s, exercises: byId.get(s.exercise_id) })))
    const recentWorkouts = recent.map(w => {
      const wSets = recentSets.filter(s => s.workout_id === w.id)
      const exMap = new Map()
      for (const s of wSets) if (!exMap.has(s.exercise_id)) exMap.set(s.exercise_id, s.exercises)
      const plan = [...exMap.keys()].map(id => ({ exercise_id: id, sets: wSets.filter(s => s.exercise_id === id).length }))
      const exData = [...exMap.values()].filter(Boolean)
      const exerciseCount = plan.length
      const volume = wSets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
      const title = w.notes || workoutTitle(exData)
      return { ...w, exerciseCount, plan, volume, title }
    })

    const streakStatus = computeStreakStatus(settings, workoutsThisWeek)
    const longestStreak = settings.longest_streak || 0

    const lastWithExercises = recentWorkouts.find(w => w.plan.length > 0)

    setData({ goal: goal ?? 3, workoutsThisWeek, weekDays, weekVolume, recentWorkouts, streakStatus, longestStreak, settings, templates, lastWorkout: lastWithExercises, failed: !!wRes.error })
    if (!wRes.error) saveHistoryForOffline(user.id, saved[0]).catch(() => {})

    // Streak break detection
    if (isStreakBroken(settings)) setStreakBroken(true)

    // Saturday 18:00 notification
    maybeNotifyStreak(streakStatus.remaining)

    // Not loaded is not the same as not set
    if (goal === null && !settingsRes.error) {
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

  function startFrom(plan) {
    if (hasActiveWorkout()) { navigate('/workout/active'); return }
    navigate('/workout/active', { state: { plan } })
  }

  if (!data) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div className="spinner" />
      <BottomNav />
    </div>
  )

  const name = user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there'
  const live = hasActiveWorkout()
  const startOptions = live ? [] : [
    ...(data.lastWorkout ? [{ key: 'last', icon: <RepeatIcon />, title: data.lastWorkout.title, sub: 'Repeat last workout', plan: data.lastWorkout.plan }] : []),
    ...data.templates.map(t => ({ key: t.id, icon: <ListIcon />, title: t.name, sub: 'Template', plan: templatePlan(t) })),
  ]

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader
        title="Today"
        subtitle={new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
        trailing={
          <button onClick={() => navigate('/settings')} className="icon-btn glass headline" aria-label="Account and settings">
            {name.slice(0, 1).toUpperCase()}
          </button>
        }
      >
        <SyncBadge style={{ marginTop: 8 }} />
      </PageHeader>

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
      <div style={{ margin: '16px 16px 0' }}>
        <button onClick={() => navigate('/workout/active')} className="btn btn-primary" style={{ width: '100%' }}>
          {live ? 'Resume Workout' : 'Start Workout'}
        </button>
      </div>

      {startOptions.length > 0 && (
        <>
          <h2 className="group-header">Start from</h2>
          <div className="list">
            {startOptions.map(o => (
              <button key={o.key} className="row" onClick={() => startFrom(o.plan)}>
                <span style={{ color: 'var(--green)', display: 'flex' }}>{o.icon}</span>
                <span className="row-main">
                  <span className="ellipsis" style={{ display: 'block' }}>{o.title}</span>
                  <span className="row-sub">{o.sub}</span>
                </span>
                <span className="row-value" style={{ fontSize: 15 }}>{o.plan.length} exercise{o.plan.length === 1 ? '' : 's'}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Recent workouts */}
      {data.recentWorkouts.length > 0 ? (
        <>
          <h2 className="group-header">Recent workouts</h2>
          <div className="list">
            {data.recentWorkouts.map(w => (
              <button key={w.id} className="row" onClick={() => navigate(`/workout/${w.id}`)}>
                <span className="row-main">
                  <span className="ellipsis" style={{ display: 'block' }}>{w.title}</span>
                  <span className="row-sub">{fmtDate(w.date)}{w.duration_seconds ? `, ${fmtDur(w.duration_seconds)}` : ''}</span>
                </span>
                <span className="row-value num">{fmtVolume(w.volume, unit)}</span>
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 32px 0' }}>
          <div className="section-title" style={{ marginBottom: 6 }}>{data.failed ? 'Couldn’t Load Your Workouts' : 'No Workouts Yet'}</div>
          <div className="subhead">{data.failed ? 'They’ll be back when you have signal. You can still start a workout, and it will be saved.' : 'Finish your first one and it shows up here.'}</div>
        </div>
      )}

      <BottomNav />

      {/* Streak break modal */}
      {streakBroken && (
        <Sheet title="New week, new streak" message="Last week ended short of your goal, so your streak starts again. Your best streak is still on the board." onClose={handleResetStreak} zIndex={95}>
          <div className="sheet-actions">
            <button onClick={() => { handleResetStreak(); navigate('/workout/active') }} disabled={resettingStreak} className="btn btn-primary">Start Workout</button>
            <button onClick={handleResetStreak} disabled={resettingStreak} className="btn btn-secondary">Not Now</button>
          </div>
        </Sheet>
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
