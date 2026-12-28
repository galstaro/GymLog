import { useState } from 'react'
import ExercisePicker from './ExercisePicker.jsx'
import NumField from './workout/NumField.jsx'
import { PlusIcon } from './icons.jsx'

const GRID = 'minmax(0,1fr) 52px 12px 52px 44px'

/**
 * Create or edit a template: its name, and sets and reps for each exercise.
 * onSave(name, rows) and onDelete() resolve to false when they fail, and the editor stays open.
 */
export default function TemplateEditor({ user, title, initialName = '', initialRows, onSave, onDelete, onClose }) {
  const [name, setName] = useState(initialName)
  const [rows, setRows] = useState(initialRows)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const ready = name.trim() && rows.length > 0 && !busy

  async function run(action, message) {
    setBusy(true)
    setError('')
    if (await action() === false) { setError(message); setBusy(false) }
  }

  const save = () => ready && run(() => onSave(name, rows), "Couldn't save the template. Check your connection and try again.")
  const change = (i, field, v) => setRows(rs => rs.map((r, j) => j === i ? { ...r, [field]: v || null } : r))

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', animation: 'fade .18s ease' }}>
      <div onClick={onClose} style={{ flex: 'none', height: 'calc(var(--inset-top) + 10px)' }} />
      <div role="dialog" aria-modal="true" aria-label={title} style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', background: 'var(--elevated)', borderRadius: '34px 34px 0 0', overflow: 'hidden', animation: 'slideUp .32s cubic-bezier(.32,.72,0,1)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', padding: '14px 16px 12px' }}>
          <button onClick={onClose} className="bar-btn" style={{ background: 'var(--fill)', justifySelf: 'start' }}>Cancel</button>
          <span className="headline">{title}</span>
          <button onClick={save} disabled={!ready} className="bar-btn btn-primary" style={{ justifySelf: 'end', fontWeight: 600, color: 'var(--green-ink)', opacity: ready ? 1 : .4 }}>{busy ? 'Saving…' : 'Save'}</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', paddingBottom: 'calc(var(--inset-bottom) + 24px)' }}>
          {error && <div role="alert" style={{ color: 'var(--red)', fontSize: 15, padding: '0 20px 12px' }}>{error}</div>}
          <div className="list">
            <input className="field" value={name} maxLength={40} onChange={e => setName(e.target.value)}
              placeholder="Name, like Push day" aria-label="Template name" style={{ background: 'transparent' }} />
          </div>

          <div className="group-header" style={{ display: 'grid', gridTemplateColumns: GRID, columnGap: 6, alignItems: 'baseline', paddingRight: 8 }}>
            <h2 style={{ font: 'inherit' }}>Exercises</h2>
            {rows.length > 0 && <>
              <span className="meta" style={{ textAlign: 'center' }}>Sets</span><span />
              <span className="meta" style={{ textAlign: 'center' }}>Reps</span><span />
            </>}
          </div>
          <div className="list">
            {rows.map((r, i) => (
              <div key={r.exercise_id} className="row" style={{ display: 'grid', gridTemplateColumns: GRID, columnGap: 6, padding: '8px 8px 8px 16px' }}>
                <span style={{ overflowWrap: 'anywhere' }}>{r.name}</span>
                <NumField label={`${r.name} sets`} value={r.sets} placeholder="–" onChange={v => change(i, 'sets', Math.min(v, 12))} />
                <span aria-hidden="true" style={{ color: 'var(--text-3)', textAlign: 'center' }}>×</span>
                <NumField label={`${r.name} reps`} value={r.reps} placeholder="–" onChange={v => change(i, 'reps', Math.min(v, 100))} />
                <button onClick={() => setRows(rs => rs.filter((_, j) => j !== i))} aria-label={`Remove ${r.name}`} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)' }}>
                  <PlusIcon size={18} style={{ transform: 'rotate(45deg)' }} />
                </button>
              </div>
            ))}
            <button className="row" style={{ color: 'var(--green)' }} onClick={() => setPicking(true)}><PlusIcon size={18} /> Add Exercise</button>
          </div>
          <div className="group-footer">Weights aren't saved here. GymLog works them out from your last sessions each time you start.</div>

          {onDelete && (
            <div className="list" style={{ marginTop: 28 }}>
              <button className="row" disabled={busy} style={{ color: 'var(--red)' }}
                onClick={() => confirmDelete ? run(onDelete, "Couldn't delete the template. Check your connection and try again.") : setConfirmDelete(true)}>
                {confirmDelete ? 'Tap again to delete' : 'Delete Template'}
              </button>
            </div>
          )}
        </div>
      </div>
      {picking && (
        <ExercisePicker user={user} zIndex={80} existingIds={rows.map(r => r.exercise_id)} onClose={() => setPicking(false)}
          onSelect={ex => { setRows(rs => [...rs, { exercise_id: ex.id, name: ex.name, sets: 3, reps: 10 }]); setPicking(false) }} />
      )}
    </div>
  )
}
