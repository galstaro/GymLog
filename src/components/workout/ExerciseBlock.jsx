import { useState } from 'react'
import VolBadge from './VolBadge.jsx'
import StuckBanner from './StuckBanner.jsx'
import SetRow, { SET_GRID } from './SetRow.jsx'
import { fmtRest, DEFAULT_REST, REST_OPTIONS } from '../../lib/strength.js'

export default function ExerciseBlock({
  block, unit,
  onRemove, onAddSet, onLogSet, onChangeSet, onUndoSet, onSetRest, onOpenProgress,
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
          <button onClick={onOpenProgress} style={{ fontSize: 18, fontWeight: 750, color: 'var(--text)', letterSpacing: '-0.01em', textAlign: 'left', lineHeight: 1.25 }}>
            {block.exercise.name}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <button onClick={() => setMenu(true)} className="num" aria-label={`Rest time ${fmtRest(rest)}, change`} style={{
              fontSize: 15, fontWeight: 600, color: 'var(--text-2)', display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '2px 8px', borderRadius: 8, background: 'var(--surface2)', minHeight: 28,
            }}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" /><path d="M8 6.5V9l1.8 1.2M6.5 2h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              {fmtRest(rest)}
            </button>
            <VolBadge current={currentVol || null} prev={block.prevVolume || null} complete={doneSets.length >= block.lastSets.length} />
          </div>
        </div>
        <button onClick={() => setMenu(true)} className="icon-btn" aria-label={`Options for ${block.exercise.name}`} style={{ background: 'transparent', border: 'none' }}>
          <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" /><circle cx="13" cy="8" r="1.5" /></svg>
        </button>
      </div>

      {block.stuck && <div style={{ padding: '0 12px 10px' }}><StuckBanner name={block.exercise.name} weight={block.stuck.weight} unit={unit} /></div>}

      {/* Column headers */}
      <div style={{ display: 'grid', gridTemplateColumns: SET_GRID, columnGap: 8, padding: '6px 12px', borderTop: '1px solid var(--line-soft)' }}>
        {['Set', 'Previous', unit, 'Reps', ''].map((h, i) => (
          <span key={i} style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 600, textAlign: i === 1 ? 'left' : 'center' }}>{h}</span>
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

      <button onClick={onAddSet} style={{
        width: '100%', minHeight: 48, borderTop: '1px solid var(--line-soft)',
        fontSize: 15, color: 'var(--text-2)', fontWeight: 600,
      }}>
        + Add set
      </button>

      {menu && (
        <div className="sheet-backdrop" onClick={() => setMenu(false)}>
          <div className="sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label={`${block.exercise.name} options`}>
            <div className="sheet-handle" />
            <div className="section-title" style={{ marginBottom: 14 }}>{block.exercise.name}</div>
            <div className="meta" style={{ marginBottom: 8 }}>Rest between sets</div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${REST_OPTIONS.length}, 1fr)`, gap: 6, marginBottom: 20 }}>
              {REST_OPTIONS.map(r => (
                <button key={r} onClick={() => { onSetRest(r); setMenu(false) }} className="num" aria-pressed={r === rest} style={{
                  minHeight: 46, borderRadius: 10, fontSize: 18, fontWeight: 700,
                  background: r === rest ? 'var(--green)' : 'var(--surface2)',
                  color: r === rest ? 'var(--green-ink)' : 'var(--text)',
                }}>{fmtRest(r)}</button>
              ))}
            </div>
            <button className="btn btn-danger" style={{ width: '100%' }} onClick={() => { setMenu(false); onRemove() }}>
              Remove exercise{doneSets.length ? ` and ${doneSets.length} logged set${doneSets.length > 1 ? 's' : ''}` : ''}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
