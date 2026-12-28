import { useState } from 'react'
import Sheet from '../Sheet.jsx'
import { MoreIcon, TimerIcon, PlusIcon } from '../icons.jsx'
import VolBadge from './VolBadge.jsx'
import Suggestion from './Suggestion.jsx'
import SetRow, { SET_GRID } from './SetRow.jsx'
import { fmtRest, DEFAULT_REST, REST_OPTIONS } from '../../lib/strength.js'

export default function ExerciseBlock({
  block, unit,
  onRemove, onAddSet, onLogSet, onChangeSet, onUndoSet, onSetRest,
}) {
  const [menu, setMenu] = useState(false)
  const doneSets = block.sets.filter(s => s.done)
  const currentVol = doneSets.reduce((sum, s) => sum + (s.weight || 0) * s.reps, 0)
  const rest = block.rest || DEFAULT_REST

  return (
    <section className="card" style={{ overflow: 'hidden' }} aria-label={block.exercise.name}>
      {/* Header */}
      <div style={{ padding: '14px 12px 10px 16px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: 20, lineHeight: '25px', fontWeight: 600 }}>{block.exercise.name}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <button onClick={() => setMenu(true)} className="num" aria-label={`Rest time ${fmtRest(rest)}, change`} style={{
              fontSize: 15, fontWeight: 500, color: 'var(--text-2)', display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '0 12px', borderRadius: 999, background: 'var(--fill)', minHeight: 32,
            }}>
              <TimerIcon />
              {fmtRest(rest)}
            </button>
            <VolBadge current={currentVol || null} prev={block.prevVolume || null} complete={doneSets.length >= block.lastSets.length} />
          </div>
        </div>
        <button onClick={() => setMenu(true)} className="icon-btn" aria-label={`Options for ${block.exercise.name}`} style={{ margin: '-6px -4px 0 0', color: 'var(--green)' }}>
          <MoreIcon />
        </button>
      </div>

      {/* Worded in the unit it was worked out in, so hide it if the unit changed since */}
      {block.suggestion?.unit === unit && <Suggestion {...block.suggestion} />}

      {/* Column headers */}
      <div style={{ display: 'grid', gridTemplateColumns: SET_GRID, columnGap: 8, padding: '6px 12px', borderTop: '.5px solid var(--line)' }}>
        {['Set', 'Previous', unit, 'Reps', ''].map((h, i) => (
          <span key={i} style={{ fontSize: 13, color: 'var(--text-3)', textAlign: i === 1 ? 'left' : 'center' }}>{h}</span>
        ))}
      </div>

      {block.sets.map((set, si) => (
        <SetRow
          key={set.lid}
          set={set}
          index={si}
          unit={unit}
          prev={block.lastSets[si]}
          onLog={() => onLogSet(si)}
          onUndo={() => onUndoSet(si)}
          onChange={(field, v) => onChangeSet(si, field, v)}
          onUsePrev={() => {
            const p = block.lastSets[si]
            if (!p) return
            onChangeSet(si, 'weight', p.weight_kg)
            onChangeSet(si, 'reps', p.reps)
          }}
        />
      ))}

      <button onClick={onAddSet} className="row" style={{ justifyContent: 'center', color: 'var(--green)', borderTop: '.5px solid var(--line)', gap: 6 }}>
        <PlusIcon size={16} /> Add Set
      </button>

      {menu && (
        <Sheet title={block.exercise.name} message="Rest between sets" onClose={() => setMenu(false)}>
          <div role="radiogroup" aria-label="Rest between sets" className="segmented" style={{ marginBottom: 20 }}>
            {REST_OPTIONS.map(r => (
              <button key={r} role="radio" aria-checked={r === rest} className="num" style={{ minHeight: 44, padding: 0 }} onClick={() => { onSetRest(r); setMenu(false) }}>{fmtRest(r)}</button>
            ))}
          </div>
          <button className="btn btn-danger" style={{ width: '100%' }} onClick={() => { setMenu(false); onRemove() }}>
            Remove Exercise{doneSets.length ? ` and ${doneSets.length} Set${doneSets.length > 1 ? 's' : ''}` : ''}
          </button>
        </Sheet>
      )}
    </section>
  )
}
