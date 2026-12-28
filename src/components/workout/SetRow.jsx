import NumField from './NumField.jsx'
import { CheckIcon } from '../icons.jsx'
import { toDisplay, fromDisplay } from '../../lib/units.js'

export const SET_GRID = '30px minmax(0,1fr) 76px 64px 44px'

export default function SetRow({ set, index, prev, unit, onLog, onUndo, onChange, onUsePrev }) {
  const done = set.done
  const prevText = !prev ? '—' : prev.weight_kg > 0 ? `${toDisplay(prev.weight_kg, unit)} × ${prev.reps}` : `${prev.reps} reps`
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: SET_GRID, columnGap: 8,
      alignItems: 'center', padding: '6px 12px', minHeight: 58,
      background: done ? (set.pr ? 'var(--amber-tint)' : 'var(--green-tint)') : 'transparent',
      transition: 'background-color .2s',
    }}>
      <span className="num" style={{ fontSize: 18, fontWeight: 700, color: done ? 'var(--text)' : 'var(--text-3)', textAlign: 'center' }}>
        {set.pr ? '★' : index + 1}
      </span>

      <button
        onClick={onUsePrev}
        disabled={!prev || done}
        aria-label={prev ? `Use previous: ${prevText}` : 'No previous set'}
        className="num"
        style={{ fontSize: 16, color: 'var(--text-3)', textAlign: 'left', minHeight: 44, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
      >
        {prevText}
      </button>

      <NumField
        decimal label={`Set ${index + 1} weight`} disabled={done}
        value={toDisplay(set.weight, unit)}
        onChange={v => onChange('weight', fromDisplay(v, unit))}
      />
      <NumField
        label={`Set ${index + 1} reps`} disabled={done}
        value={set.reps}
        onChange={v => onChange('reps', v)}
      />

      <button
        onClick={done ? onUndo : onLog}
        disabled={!done && !set.reps}
        aria-label={done ? `Undo set ${index + 1}` : `Log set ${index + 1}`}
        style={{
          width: 44, height: 44, borderRadius: 22, justifySelf: 'end',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: done ? (set.pr ? 'var(--amber)' : 'var(--green)') : 'var(--fill)',
          color: done ? 'var(--green-ink)' : 'var(--text-2)',
          opacity: !done && !set.reps ? 0.5 : 1,
          animation: done ? 'setDone .3s ease' : 'none',
        }}
      >
        <CheckIcon size={22} />
      </button>
    </div>
  )
}
