import Stepper from './Stepper.jsx'

export default function SetRow({ set, index, onLog, onAdjust, onUndo }) {
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '26px 1fr 1fr 46px',
      alignItems: 'center', padding: '8px 12px',
      borderTop: '1px solid var(--border-s)',
      minHeight: 62,
      background: set.done ? 'rgba(34,197,94,.06)' : 'transparent',
    }}>
      <span style={{ fontSize: 13, color: 'var(--hint)', fontWeight: 700 }}>{index + 1}</span>

      {set.done ? (
        <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--text2)' }}>{set.weight}</span>
      ) : (
        <Stepper
          value={set.weight || 0}
          onDec={() => onAdjust('weight', -1)}
          onInc={() => onAdjust('weight', 1)}
          color="var(--text2)"
        />
      )}

      {set.done ? (
        <span style={{ fontSize: 18, fontWeight: 800, color: '#4ade80', textShadow: '0 0 10px rgba(74,222,128,.4)' }}>{set.reps}</span>
      ) : (
        <Stepper
          value={set.reps || 0}
          onDec={() => onAdjust('reps', -1)}
          onInc={() => onAdjust('reps', 1)}
          color="#22c55e"
        />
      )}

      {set.done ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifySelf: 'end' }}>
          {set.pr && (
            <span style={{ fontSize: 14, lineHeight: 1 }} title="Personal Record">🏆</span>
          )}
          <button onClick={onUndo} aria-label="Undo this set" title="Tap to undo" style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg,#22c55e,#4ade80)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 0 ${set.pr ? '18px' : '12px'} rgba(34,197,94,${set.pr ? '.7' : '.4'})`,
          }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2.5 8l4 4 7-7" stroke="#000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : (
        <button onClick={onLog} aria-label={`Log set ${index + 1}`} style={{
          width: 36, height: 36, borderRadius: 10,
          border: '1.5px solid rgba(34,197,94,.25)',
          background: 'rgba(34,197,94,.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', justifySelf: 'end',
        }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M2.5 8l4 4 7-7" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  )
}
