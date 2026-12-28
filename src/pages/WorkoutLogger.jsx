import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { enqueue, dropTagged, flush, uuid } from '../lib/syncQueue.js'
import { bestOf, isPersonalRecord, withSet, getRest, setRestFor } from '../lib/strength.js'
import { useUnit } from '../hooks/useUnit.js'
import SyncBadge from '../components/SyncBadge.jsx'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtTime, getLocalDateStr } from '../lib/workoutHelpers.js'
import { scheduleIn, cancel, requestPermission, hasPermission } from '../lib/notifications.js'
import ExercisePicker from '../components/ExercisePicker.jsx'
import BottomNav from '../components/BottomNav.jsx'
// import SmartSwap from '../components/SmartSwap.jsx'
import WorkoutShareModal from '../components/WorkoutShareModal.jsx'
import ExerciseBlock from '../components/workout/ExerciseBlock.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Sheet from '../components/Sheet.jsx'
import { ListIcon, PlusIcon } from '../components/icons.jsx'
import { listTemplates } from '../lib/templates.js'

const REST_NOTIF_ID = 1001

const ACTIVE_KEY = 'gymlog_active_workout'
let lid = 0
const mkSet = (w = 0, r = 0) => ({ lid: ++lid, weight: w, reps: r, done: false, pr: false })

export default function WorkoutLogger() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const unit = useUnit()
  const [blocks, setBlocks] = useState([])
  const [rest, setRest] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [starting, setStarting] = useState(false)
  const [templates, setTemplates] = useState([])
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
    // Starting from a template / "repeat": load once the signed-in user is known.
    // Otherwise just show the start screen; the clock starts with the first exercise.
    if (location.state?.exerciseIds?.length) {
      pendingTemplateRef.current = location.state.exerciseIds
      setStarting(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!user || !pendingTemplateRef.current) return
    const ids = pendingTemplateRef.current
    pendingTemplateRef.current = null
    loadTemplate(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  useEffect(() => {
    if (user) listTemplates(user.id).then(setTemplates)
  }, [user])

  async function loadTemplate(ids) {
    setStarting(true)
    const { data } = await supabase.from('exercises').select('*').in('id', ids)
    setStarting(false)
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
    if (startRef.current === null) startRef.current = Date.now()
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
        title: 'Rest complete',
        body: `Time for set ${si + 2} — ${block.exercise.name}`,
      })
    } else {
      // First log of the session: ask once. If they say no, we won't re-prompt.
      requestPermission().then(granted => {
        if (granted) {
          scheduleIn(restSecs, {
            id: REST_NOTIF_ID,
            title: 'Rest complete',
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

  function changeSet(bi, si, field, value) {
    setBlocks(prev => prev.map((b, i) => i !== bi ? b : {
      ...b, sets: b.sets.map((s, j) => {
        if (j !== si || s.done) return s
        if (field === 'weight') return { ...s, weight: Math.max(0, Number(value) || 0) }
        return { ...s, reps: Math.max(0, Math.round(Number(value) || 0)) }
      }),
    }))
  }

  // Rest timer controls. The background notification follows the new end time.
  function adjustRest(delta) {
    setRest(r => {
      if (!r) return r
      const remaining = Math.max(1, r.remaining + delta)
      if (hasPermission()) {
        cancel(restNotifRef.current)
        scheduleIn(remaining, { id: REST_NOTIF_ID, title: 'Rest complete', body: 'Time for your next set' })
          .then(h => { restNotifRef.current = h })
      }
      return { remaining, total: Math.max(r.total, remaining) }
    })
  }

  function skipRest() {
    cancel(restNotifRef.current)
    restNotifRef.current = null
    setRest(null)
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

  function setBlockRest(bi, seconds) {
    setBlocks(prev => prev.map((b, i) => {
      if (i !== bi) return b
      setRestFor(b.exercise.id, seconds)
      return { ...b, rest: seconds }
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
  const doneCount = blocks.reduce((n, b) => n + b.sets.filter(x => x.done).length, 0)

  const picker = pickerOpen && (
    <ExercisePicker user={user} existingIds={existingIds} onSelect={addExercise} onClose={() => setPickerOpen(false)} />
  )

  // Nothing added yet: a calm start screen, no clock running
  if (blocks.length === 0) return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader title="Workout" />
      {starting ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 64 }}><div className="spinner" /></div>
      ) : (
        <>
          <div className="card" style={{ margin: '0 16px', padding: '20px 16px 16px' }}>
            <div className="headline">Ready when you are</div>
            <div className="subhead" style={{ margin: '4px 0 18px' }}>The timer starts when you add your first exercise.</div>
            <button onClick={() => setPickerOpen(true)} className="btn btn-primary" style={{ width: '100%' }}><PlusIcon /> Add Exercise</button>
          </div>
          {templates.length > 0 && (
            <>
              <h2 className="group-header">Templates</h2>
              <div className="list">
                {templates.map(t => (
                  <button key={t.id} className="row" onClick={() => loadTemplate(t.exercise_ids)}>
                    <span style={{ color: 'var(--green)', display: 'flex' }}><ListIcon /></span>
                    <span className="row-main ellipsis">{t.name}</span>
                    <span className="row-value" style={{ fontSize: 15 }}>{t.exercise_ids.length} exercise{t.exercise_ids.length === 1 ? '' : 's'}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {picker}
      <BottomNav />
    </div>
  )

  return (
    <div style={{ flex: 1, paddingBottom: rest ? 'calc(var(--page-pb) + 84px)' : 'var(--page-pb)' }}>

      {/* Elapsed time + finish, always in reach */}
      <header className="navbar" data-scrolled="true" style={{ height: 'calc(var(--inset-top) + 64px)', gridTemplateColumns: '1fr auto' }}>
        <div style={{ minWidth: 0 }}>
          <div className="num" role="timer" aria-label="Elapsed time" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 700 }}>{fmtTime(elapsed)}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="meta">{doneCount} set{doneCount === 1 ? '' : 's'} logged</span>
            <SyncBadge />
          </div>
        </div>
        <button onClick={finish} disabled={!canFinish} className="btn btn-primary" style={{ minHeight: 44 }}>{finishing ? 'Saving…' : 'Finish'}</button>
      </header>

      {/* Exercises */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '14px 16px 0' }}>
        {blocks.map((block, bi) => (
          <ExerciseBlock
            key={block.exercise.id}
            block={block}
            unit={unit}
            onRemove={() => removeBlock(bi)}
            onAddSet={() => addSet(bi)}
            onLogSet={(si) => logSet(bi, si)}
            onChangeSet={(si, field, v) => changeSet(bi, si, field, v)}
            onUndoSet={(si) => undoSet(bi, si)}
            onSetRest={(r) => setBlockRest(bi, r)}
          />
        ))}
      </div>

      <div className="sheet-actions" style={{ padding: '16px 16px 0' }}>
        <button onClick={() => setPickerOpen(true)} className="btn btn-tinted"><PlusIcon /> Add Exercise</button>
        <button onClick={() => setDiscardConfirm(true)} className="btn" style={{ color: 'var(--red)', fontWeight: 400 }}>Discard Workout</button>
      </div>

      {/* Floating rest timer */}
      {rest && (
        <div role="timer" aria-live="off" style={{
          position: 'fixed', left: 0, right: 0, zIndex: 45,
          bottom: 'calc(var(--nav-h) + var(--nav-gap) + 8px)',
          display: 'flex', justifyContent: 'center', padding: '0 16px', animation: 'fadeUp .2s ease',
        }}>
          <div className="glass" style={{
            width: '100%', maxWidth: 448, borderRadius: 999, padding: '8px 8px 8px 24px', position: 'relative', overflow: 'hidden',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <div aria-hidden="true" style={{
              position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: -1, background: 'var(--green-tint)',
              width: `${(rest.remaining / rest.total) * 100}%`, transition: 'width 1s linear',
            }} />
            <div style={{ flex: 1 }}>
              <div className="meta" style={{ lineHeight: '15px' }}>Rest</div>
              <div className="num" style={{ fontSize: 24, fontWeight: 700, lineHeight: '28px' }}>{fmtTime(rest.remaining)}</div>
            </div>
            <button onClick={() => adjustRest(-15)} className="icon-btn num" style={{ background: 'var(--fill)', fontSize: 15, fontWeight: 600, width: 50 }} aria-label="15 seconds less">−15</button>
            <button onClick={() => adjustRest(15)} className="icon-btn num" style={{ background: 'var(--fill)', fontSize: 15, fontWeight: 600, width: 50 }} aria-label="15 seconds more">+15</button>
            <button onClick={skipRest} className="btn btn-primary" style={{ minHeight: 44, padding: '0 18px' }}>Skip</button>
          </div>
        </div>
      )}

      {discardConfirm && (
        <Sheet
          title="Discard this workout?"
          message={doneCount ? `The ${doneCount} set${doneCount > 1 ? 's' : ''} you logged will be deleted.` : 'Nothing has been logged yet.'}
          onClose={() => setDiscardConfirm(false)}
        >
          <div className="sheet-actions">
            <button onClick={discard} className="btn btn-danger">Discard Workout</button>
            <button onClick={() => setDiscardConfirm(false)} className="btn btn-secondary">Keep Going</button>
          </div>
        </Sheet>
      )}

      {picker}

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
