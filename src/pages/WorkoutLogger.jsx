import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { enqueue, dropTagged, flush, uuid } from '../lib/syncQueue.js'
import { bestOf, isPersonalRecord, withSet, getRest, setRestFor, nextRest } from '../lib/strength.js'
import SyncBadge from '../components/SyncBadge.jsx'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtTime, adjustValue, getLocalDateStr } from '../lib/workoutHelpers.js'
import { scheduleIn, cancel, requestPermission, hasPermission } from '../lib/notifications.js'
import ExercisePicker from '../components/ExercisePicker.jsx'
import BottomNav from '../components/BottomNav.jsx'
// import SmartSwap from '../components/SmartSwap.jsx'
import WorkoutShareModal from '../components/WorkoutShareModal.jsx'
import ExerciseBlock from '../components/workout/ExerciseBlock.jsx'

const REST_NOTIF_ID = 1001

const ACTIVE_KEY = 'gymlog_active_workout'
let lid = 0
const mkSet = (w = 0, r = 0) => ({ lid: ++lid, weight: w, reps: r, done: false, pr: false })

export default function WorkoutLogger() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [blocks, setBlocks] = useState([])
  const [rest, setRest] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [discardConfirm, setDiscardConfirm] = useState(false)
  // const [swapBlock, setSwapBlock] = useState(null)
  const [shareData, setShareData] = useState(null)
  const workoutIdRef = useRef(null)
  const startRef = useRef(null)
  const restNotifRef = useRef(null)
  const pendingTemplateRef = useRef(null)

  // Restore saved workout on mount, or start fresh
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_KEY)
      if (saved) {
        const { blocks: b, workoutId, startTime } = JSON.parse(saved)
        if (b?.length > 0) {
          const maxLid = b.flatMap(bl => bl.sets).reduce((m, s) => Math.max(m, s.lid || 0), 0)
          lid = maxLid
          startRef.current = startTime
          workoutIdRef.current = workoutId
          setBlocks(b)
          return
        }
      }
    } catch { /* ignore corrupt data */ }
    startRef.current = Date.now()
    // Starting from a template / "repeat": load once the signed-in user is known.
    if (location.state?.exerciseIds?.length) pendingTemplateRef.current = location.state.exerciseIds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!user || !pendingTemplateRef.current) return
    const ids = pendingTemplateRef.current
    pendingTemplateRef.current = null
    loadTemplate(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  async function loadTemplate(ids) {
    const { data } = await supabase.from('exercises').select('*').in('id', ids)
    if (!data) return
    const byId = Object.fromEntries(data.map(e => [e.id, e]))
    for (const id of ids) if (byId[id]) await addExercise(byId[id])
  }

  // Workout-duration timer
  useEffect(() => {
    const id = setInterval(() => {
      if (startRef.current !== null) setElapsed(Math.floor((Date.now() - startRef.current) / 1000))
    }, 1000)
    return () => clearInterval(id)
  }, [])

  // Persist workout state on every blocks change
  useEffect(() => {
    if (!startRef.current) return
    if (blocks.length === 0) {
      localStorage.removeItem(ACTIVE_KEY)
      return
    }
    localStorage.setItem(ACTIVE_KEY, JSON.stringify({
      blocks,
      workoutId: workoutIdRef.current,
      startTime: startRef.current,
    }))
  }, [blocks])

  // Rest countdown
  useEffect(() => {
    if (!rest) return
    if (rest.remaining <= 0) {
      if (navigator.vibrate) navigator.vibrate(200)
      // Rest finished in-app — cancel any pending background notification.
      cancel(restNotifRef.current)
      restNotifRef.current = null
      setRest(null)
      return
    }
    const id = setTimeout(() => setRest(r => r ? { ...r, remaining: r.remaining - 1 } : null), 1000)
    return () => clearTimeout(id)
  }, [rest])

  // Workout ids are generated on the device so logging never waits on the network.
  // The row itself goes through the sync queue ahead of its sets.
  function getOrCreateWorkout() {
    if (workoutIdRef.current) return workoutIdRef.current
    const id = uuid()
    workoutIdRef.current = id
    enqueue({ table: 'workouts', action: 'upsert', tag: id, values: { id, user_id: user.id, date: getLocalDateStr() } })
    return id
  }

  async function checkStuck(userId, exerciseId) {
    const { data } = await supabase.from('sets').select('weight_kg, workout_id')
      .eq('user_id', userId).eq('exercise_id', exerciseId)
      .order('created_at', { ascending: false }).limit(60)
    if (!data?.length) return null
    const byWorkout = {}
    for (const s of data) {
      if (!byWorkout[s.workout_id]) byWorkout[s.workout_id] = []
      byWorkout[s.workout_id].push(s.weight_kg)
    }
    const sessions = Object.values(byWorkout).map(arr => Math.max(...arr))
    if (sessions.length >= 3 && sessions[0] === sessions[1] && sessions[1] === sessions[2]) return { weight: sessions[0] }
    return null
  }

  async function addExercise(exercise) {
    setPickerOpen(false)
    setBlocks(prev => [...prev, { exercise, sets: [mkSet()], lastSets: [], prevVolume: 0, stuck: null, rest: getRest(exercise.id) }])

    const [lastRes, stuckInfo, histRes] = await Promise.all([
      supabase.from('sets').select('weight_kg, reps, workout_id')
        .eq('user_id', user.id).eq('exercise_id', exercise.id)
        .order('created_at', { ascending: false }).limit(30),
      checkStuck(user.id, exercise.id),
      supabase.from('sets').select('weight_kg, reps')
        .eq('user_id', user.id).eq('exercise_id', exercise.id)
        .order('weight_kg', { ascending: false }).limit(1000),
    ])

    const allSets = lastRes.data || []
    let lastSets = [], prefillW = 0, prefillR = 0, prevVolume = 0

    if (allSets.length) {
      const lastWid = allSets[0].workout_id
      lastSets = allSets.filter(s => s.workout_id === lastWid)
      const lastSet = lastSets[lastSets.length - 1]
      prefillW = lastSet.weight_kg
      prefillR = lastSet.reps
      prevVolume = lastSets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0)
    }

    // If history couldn't load (offline) leave best undefined so we don't fake PRs.
    const best = histRes.error ? undefined : bestOf(histRes.data)

    setBlocks(prev => prev.map(b => b.exercise.id === exercise.id
      ? { ...b, lastSets, prevVolume, stuck: stuckInfo, best, sets: [mkSet(prefillW, prefillR)] }
      : b
    ))
  }

  async function logSet(bi, si) {
    const block = blocks[bi]
    const set = block.sets[si]
    if (!set.reps || set.done) return
    const workoutId = getOrCreateWorkout()
    const weight = parseFloat(set.weight) || 0
    const isPR = isPersonalRecord(weight, set.reps, block.best)
    const setId = set.id || uuid()
    // Mark done immediately; the queue persists the write and retries until it lands.
    setBlocks(prev => prev.map((b, i) => i !== bi ? b : {
      ...b,
      best: b.best ? withSet(b.best, weight, set.reps) : b.best,
      sets: b.sets.map((s, j) => j !== si ? s : { ...s, id: setId, done: true, pr: isPR }),
    }))
    enqueue({
      table: 'sets', action: 'upsert', tag: workoutId,
      values: {
        id: setId, user_id: user.id, workout_id: workoutId,
        exercise_id: block.exercise.id,
        set_number: si + 1, weight_kg: weight, reps: set.reps,
      },
    })
    const restSecs = block.rest || getRest(block.exercise.id)
    setRest({ remaining: restSecs, total: restSecs })
    if (navigator.vibrate) navigator.vibrate(isPR ? [50, 30, 80] : 50)

    // Background notification so the user knows rest is up even if they switch apps.
    // Replaces any previous pending one (e.g. user logged two sets in quick succession).
    if (hasPermission()) {
      cancel(restNotifRef.current)
      restNotifRef.current = await scheduleIn(restSecs, {
        id: REST_NOTIF_ID,
        title: 'Rest complete 💪',
        body: `Time for set ${si + 2} — ${block.exercise.name}`,
      })
    } else {
      // First log of the session: ask once. If they say no, we won't re-prompt.
      requestPermission().then(granted => {
        if (granted) {
          scheduleIn(restSecs, {
            id: REST_NOTIF_ID,
            title: 'Rest complete 💪',
            body: `Time for set ${si + 2} — ${block.exercise.name}`,
          }).then(h => { restNotifRef.current = h })
        }
      })
    }
  }

  function addSet(bi) {
    setBlocks(prev => prev.map((b, i) => {
      if (i !== bi) return b
      const last = b.sets[b.sets.length - 1]
      return { ...b, sets: [...b.sets, mkSet(last.weight, last.reps)] }
    }))
  }

  function adjustSet(bi, si, field, delta) {
    setBlocks(prev => prev.map((b, i) => i !== bi ? b : {
      ...b, sets: b.sets.map((s, j) => {
        if (j !== si || s.done) return s
        if (field === 'weight') return { ...s, weight: adjustValue(s.weight, delta) }
        return { ...s, reps: Math.max(0, Math.round(s.reps + delta)) }
      })
    }))
  }

  // Tap a logged set to un-log it (fat-finger fix). Removes it from the server too.
  function undoSet(bi, si) {
    const set = blocks[bi]?.sets[si]
    if (!set?.done) return
    if (set.id) enqueue({ table: 'sets', action: 'delete', tag: workoutIdRef.current, match: { id: set.id } })
    setBlocks(prev => prev.map((b, i) => i !== bi ? b : {
      ...b, sets: b.sets.map((s, j) => j !== si ? s : { ...s, id: undefined, done: false, pr: false }),
    }))
  }

  function cycleRest(bi) {
    setBlocks(prev => prev.map((b, i) => {
      if (i !== bi) return b
      const r = nextRest(b.rest || getRest(b.exercise.id))
      setRestFor(b.exercise.id, r)
      return { ...b, rest: r }
    }))
  }

  function removeBlock(bi) {
    const block = blocks[bi]
    for (const s of block?.sets || []) {
      if (s.done && s.id) enqueue({ table: 'sets', action: 'delete', tag: workoutIdRef.current, match: { id: s.id } })
    }
    setBlocks(prev => prev.filter((_, i) => i !== bi))
  }

  // function swapExercise(bi, newName, suggestedWeight) {
  //   setSwapBlock(null)
  //   setBlocks(prev => prev.map((b, i) => {
  //     if (i !== bi) return b
  //     const newSets = b.sets.map(s =>
  //       s.done ? s : { ...s, weight: suggestedWeight ?? s.weight }
  //     )
  //     return {
  //       ...b,
  //       exercise: { ...b.exercise, name: newName },
  //       sets: newSets,
  //       lastSets: [],
  //       prevVolume: 0,
  //       stuck: null,
  //     }
  //   }))
  // }

  async function finish() {
    if (blocks.length === 0) { navigate('/'); return }
    cancel(restNotifRef.current)
    restNotifRef.current = null
    setFinishing(true)
    try {
      const duration = Math.floor((Date.now() - startRef.current) / 1000)
      const wid = getOrCreateWorkout()
      enqueue({ table: 'workouts', action: 'update', tag: wid, values: { duration_seconds: duration }, match: { id: wid } })

      const exerciseSummary = blocks.map(b => {
        const doneSets = b.sets.filter(s => s.done)
        return {
          name: b.exercise.name,
          muscleGroup: b.exercise.muscle_group,
          doneSets: doneSets.length,
          maxWeight: doneSets.length > 0 ? Math.max(...doneSets.map(s => parseFloat(s.weight) || 0)) : 0,
          volume: doneSets.reduce((sum, s) => sum + (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0), 0),
        }
      })

      const newPRs = blocks.flatMap(b => {
        const doneSets = b.sets.filter(s => s.pr)
        if (!doneSets.length) return []
        const top = doneSets.reduce((a, s) => (parseFloat(s.weight) || 0) >= (parseFloat(a.weight) || 0) ? s : a)
        return [{ exerciseId: b.exercise.id, exerciseName: b.exercise.name, weight: parseFloat(top.weight) || 0, reps: top.reps }]
      })

      if (newPRs.length > 0) {
        enqueue({
          table: 'personal_records', action: 'upsert', tag: wid,
          values: newPRs.map(pr => ({ id: uuid(), user_id: user.id, exercise_id: pr.exerciseId, weight_kg: pr.weight })),
        })
      }
      flush()

      const { data: settings } = await supabase.from('user_settings')
        .select('current_streak, total_workouts').eq('user_id', user.id).maybeSingle()
        .then(r => r, () => ({ data: null }))

      const totalVolume = Math.round(exerciseSummary.reduce((s, e) => s + e.volume, 0))
      const totalSets = exerciseSummary.reduce((s, e) => s + e.doneSets, 0)
      const musclesWorked = [...new Set(exerciseSummary.map(e => e.muscleGroup).filter(Boolean))]

      localStorage.removeItem(ACTIVE_KEY)
      setShareData({
        totalVolume,
        duration,
        totalSets,
        musclesWorked,
        currentStreak: settings?.current_streak || 0,
        workoutNumber: (settings?.total_workouts || 0) + 1,
        prExercise: newPRs[0] ? { name: newPRs[0].exerciseName, weight: newPRs[0].weight, reps: newPRs[0].reps } : null,
        workoutId: wid,
        exerciseSummary,
      })
    } catch (e) {
      console.error('finish failed:', e)
      setFinishing(false)
    }
  }

  function afterShare() {
    const { workoutId, duration, exerciseSummary } = shareData
    navigate('/workout/complete', { state: { workoutId, duration, exerciseSummary } })
  }

  async function discard() {
    cancel(restNotifRef.current)
    restNotifRef.current = null
    localStorage.removeItem(ACTIVE_KEY)
    const wid = workoutIdRef.current
    if (wid) {
      // Anything not yet uploaded can simply be forgotten; the deletes clean up whatever did land.
      dropTagged(wid)
      enqueue({ table: 'sets', action: 'delete', match: { workout_id: wid } })
      enqueue({ table: 'workouts', action: 'delete', match: { id: wid } })
    }
    navigate('/')
  }

  const existingIds = blocks.map(b => b.exercise.id)
  const canFinish = blocks.length > 0 && !finishing

  return (
    <div style={{ flex: 1, background: 'var(--bg)', paddingBottom: 'var(--page-pb)' }}>

      {/* Rest timer strip */}
      {rest && (
        <div style={{ position: 'sticky', top: 'var(--inset-top)', zIndex: 60 }}>
          <div style={{ height: 5, background: 'var(--border-s)' }}>
            <div style={{ height: '100%', background: 'linear-gradient(90deg, #22c55e, #4ade80)', width: `${(rest.remaining / rest.total) * 100}%`, transition: 'width 1s linear', boxShadow: '0 0 12px rgba(34,197,94,.7)' }} />
          </div>
          <div style={{ position: 'absolute', top: 8, right: 16, fontSize: 12, color: '#4ade80', fontWeight: 800, letterSpacing: '0.05em' }}>
            REST {rest.remaining}s
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 14px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#22c55e', letterSpacing: '0.12em', textTransform: 'uppercase' }}>● LIVE</div>
            <SyncBadge />
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#fff', letterSpacing: -0.8, lineHeight: 1 }}>Workout</div>
          <div style={{ fontSize: 20, color: '#4ade80', marginTop: 4, fontVariantNumeric: 'tabular-nums', fontWeight: 800, letterSpacing: -0.5, textShadow: '0 0 16px rgba(74,222,128,.5)' }}>
            {fmtTime(elapsed)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setDiscardConfirm(true)} style={{
            padding: '10px 16px', minHeight: 46, borderRadius: 14, fontSize: 14, fontWeight: 600,
            color: 'var(--hint)', border: '1px solid var(--border)', background: 'transparent',
          }}>
            Discard
          </button>
          <button onClick={finish} disabled={!canFinish} style={{
            padding: '10px 20px', minHeight: 46, borderRadius: 14, fontSize: 14, fontWeight: 800,
            background: canFinish ? 'linear-gradient(135deg, #22c55e, #4ade80)' : 'var(--surface)',
            color: canFinish ? '#000' : 'var(--disabled)',
            boxShadow: canFinish ? '0 0 20px rgba(34,197,94,.4)' : 'none',
            letterSpacing: -0.2,
          }}>
            {finishing ? '…' : 'Finish'}
          </button>
        </div>
      </div>

      {/* Exercise blocks */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px' }}>
        {blocks.map((block, bi) => (
          <ExerciseBlock
            key={block.exercise.id}
            block={block}
            blockIndex={bi}
            /* onSwap={() => setSwapBlock(bi)} */
            onRemove={() => removeBlock(bi)}
            onAddSet={() => addSet(bi)}
            onLogSet={(si) => logSet(bi, si)}
            onAdjustSet={(si, field, delta) => adjustSet(bi, si, field, delta)}
            onUndoSet={(si) => undoSet(bi, si)}
            onCycleRest={() => cycleRest(bi)}
          />
        ))}
      </div>

      {/* Add exercise button */}
      <div style={{ margin: blocks.length > 0 ? '12px 16px 0' : '4px 16px 0' }}>
        <button onClick={() => setPickerOpen(true)} style={{
          width: '100%', padding: 16, borderRadius: 18, minHeight: 58,
          border: '1.5px dashed rgba(34,197,94,.25)', fontSize: 15, color: '#22c55e', fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          background: 'rgba(34,197,94,.04)',
        }}>
          + Add exercise
        </button>
      </div>

      {/* Discard sheet */}
      {discardConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,.8)', display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: 430, margin: '0 auto', background: '#141414', borderRadius: '20px 20px 0 0', padding: '28px 20px 48px' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 8 }}>Discard workout?</div>
            <div style={{ fontSize: 14, color: '#888', marginBottom: 24 }}>All logged sets will be deleted.</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDiscardConfirm(false)} style={{ flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 600, background: '#1e1e1e', color: '#888', border: '1px solid #2a2a2a', minHeight: 52 }}>
                Cancel
              </button>
              <button onClick={discard} style={{ flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 700, background: 'rgba(255,68,68,.12)', color: '#ff4444', border: '1px solid rgba(255,68,68,.2)', minHeight: 52 }}>
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {pickerOpen && (
        <ExercisePicker user={user} existingIds={existingIds} onSelect={addExercise} onClose={() => setPickerOpen(false)} />
      )}

      {shareData && (
        <WorkoutShareModal shareData={shareData} onContinue={afterShare} />
      )}

      {/* {swapBlock !== null && (
        <SmartSwap
          block={blocks[swapBlock]}
          onSwap={(name, weight) => swapExercise(swapBlock, name, weight)}
          onClose={() => setSwapBlock(null)}
        />
      )} */}

      <BottomNav />
    </div>
  )
}
