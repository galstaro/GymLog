import VolBadge from './VolBadge.jsx'
import StuckBanner from './StuckBanner.jsx'
import SetRow from './SetRow.jsx'
import { fmtRest, DEFAULT_REST } from '../../lib/strength.js'

export default function ExerciseBlock({
  block,
  blockIndex,
  // onSwap,
  onRemove,
  onAddSet,
  onLogSet,
  onAdjustSet,
  onUndoSet,
  onCycleRest,
}) {
  const doneSets = block.sets.filter(s => s.done)
  const currentVol = doneSets.reduce((sum, s) => sum + (s.weight || 0) * s.reps, 0)
  const lastTimeStr = block.lastSets.length
    ? block.lastSets.map(s => `${s.weight_kg}×${s.reps}`).join(', ')
    : null

  return (
    <div>
      {block.stuck && blockIndex > 0 && (
        <StuckBanner name={block.exercise.name} weight={block.stuck.weight} />
      )}

      <div style={{ background: 'var(--surface)', borderRadius: 20, border: '1px solid var(--border)', overflow: 'hidden' }}>
        {/* Block header */}
        <div style={{ padding: '14px 16px 10px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: '#fff', letterSpacing: -0.3 }}>{block.exercise.name}</div>
              {/* <button
                onClick={onSwap}
                style={{
                  fontSize: 11, fontWeight: 700, color: '#4ade80',
                  background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.25)',
                  borderRadius: 8, padding: '3px 8px', letterSpacing: '0.03em',
                  lineHeight: 1.4,
                }}
              >
                ⇄ Swap
              </button> */}
            </div>
            {lastTimeStr && (
              <div style={{ fontSize: 11, color: 'var(--hint)', marginTop: 3, fontWeight: 500 }}>Last: {lastTimeStr}</div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <VolBadge current={currentVol || null} prev={block.prevVolume || null} complete={doneSets.length >= block.lastSets.length} />
            <button onClick={onCycleRest} aria-label="Change rest time" title="Rest time — tap to change" style={{
              fontSize: 11, fontWeight: 700, color: 'var(--muted)', fontVariantNumeric: 'tabular-nums',
              border: '1px solid var(--border)', borderRadius: 8, padding: '4px 7px', minHeight: 28,
            }}>
              ⏱ {fmtRest(block.rest || DEFAULT_REST)}
            </button>
            <button onClick={onRemove} aria-label={`Remove ${block.exercise.name}`} style={{ color: '#555', fontSize: 22, lineHeight: 1, width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
          </div>
        </div>

        {/* Column headers */}
        <div style={{ display: 'grid', gridTemplateColumns: '26px 1fr 1fr 46px', padding: '0 12px 4px', borderTop: '1px solid var(--border-s)' }}>
          {['SET', 'KG', 'REPS', ''].map((h, i) => (
            <span key={i} style={{ fontSize: 10, color: 'var(--disabled)', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 700, paddingTop: 8, paddingBottom: 2 }}>{h}</span>
          ))}
        </div>

        {/* Set rows */}
        {block.sets.map((set, si) => (
          <SetRow
            key={set.lid}
            set={set}
            index={si}
            onLog={() => onLogSet(si)}
            onUndo={() => onUndoSet?.(si)}
            onAdjust={(field, delta) => onAdjustSet(si, field, delta)}
          />
        ))}

        {/* Add set */}
        <button onClick={onAddSet} style={{
          width: '100%', padding: '12px 16px', borderTop: '1px solid var(--border-s)',
          fontSize: 13, color: 'var(--hint)', textAlign: 'center',
          background: 'transparent', fontWeight: 600, minHeight: 46,
          letterSpacing: '0.02em',
        }}>
          + Add set
        </button>
      </div>

      {block.stuck && blockIndex === 0 && (
        <div style={{ marginTop: 12 }}>
          <StuckBanner name={block.exercise.name} weight={block.stuck.weight} />
        </div>
      )}
    </div>
  )
}
