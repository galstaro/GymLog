import { useNavigate } from 'react-router-dom'
import { fmtVolume } from '../lib/units.js'
import { CheckIcon, FlameIcon } from './icons.jsx'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Weekly goal + streak in one card: the one thing to check before training. */
export default function WeekCard({ done, goal, weekDays, weekVolume, unit, streakStatus, longestStreak, onEditGoal }) {
  const navigate = useNavigate()
  const { state, remaining, currentStreak } = streakStatus || {}
  const atRisk = state === 'at_risk'
  const met = done >= goal

  const status = met
    ? (done > goal ? `${done - goal} over your goal this week` : 'Goal met — streak is safe')
    : atRisk
      ? `${remaining} more by Sunday to keep your streak`
      : `${goal - done} more to hit your goal`

  return (
    <section className="card" style={{ margin: '0 16px', padding: 16 }} aria-label="This week">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div className="headline">This week</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
            <span className="num" style={{ fontSize: 44, fontWeight: 700, lineHeight: '48px', color: met ? 'var(--green)' : 'var(--text)' }}>{done}</span>
            <span className="num" style={{ fontSize: 22, fontWeight: 600, color: 'var(--text-3)' }}>of {goal} workouts</span>
          </div>
        </div>
        <button onClick={() => navigate('/milestones')} aria-label={`${currentStreak || 0} week streak. View milestones`} style={{
          display: 'flex', alignItems: 'center', gap: 5, padding: '0 14px 0 10px', borderRadius: 999, minHeight: 44, margin: '-4px -4px 0 0',
          background: currentStreak ? 'var(--amber-tint)' : 'var(--fill)',
          color: currentStreak ? 'var(--amber)' : 'var(--text-2)', fontSize: 15, fontWeight: 600,
        }}>
          <FlameIcon />
          <span className="num">{currentStreak || 0} {currentStreak === 1 ? 'week' : 'weeks'}</span>
        </button>
      </div>

      {/* Days */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', margin: '16px 0 14px' }}>
        {weekDays.map((d, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 600, color: d.isToday ? 'var(--text)' : 'var(--text-3)' }}>{DAYS[i]}</span>
            <div
              role="img" aria-label={`${DAY_NAMES[i]}: ${d.trained ? 'trained' : d.isFuture ? 'upcoming' : d.isToday ? 'today' : 'rest'}`}
              style={{
                width: 34, height: 34, borderRadius: 17, color: 'var(--green-ink)',
                background: d.trained ? 'var(--green)' : 'var(--fill)',
                boxShadow: d.isToday && !d.trained ? 'inset 0 0 0 2px var(--green)' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
              {d.trained && <CheckIcon size={18} />}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 15, lineHeight: '20px', color: met ? 'var(--green)' : atRisk ? 'var(--amber)' : 'var(--text-2)' }}>
          {status}
        </div>
        <button onClick={onEditGoal} style={{ fontSize: 15, color: 'var(--green)', minHeight: 44, padding: '0 4px', margin: '-10px 0', flexShrink: 0 }}>
          Edit Goal
        </button>
      </div>

      {(weekVolume > 0 || longestStreak > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', marginTop: 14, paddingTop: 14, borderTop: '.5px solid var(--line)' }}>
          {[
            { label: 'Lifted this week', value: fmtVolume(weekVolume, unit, { withUnit: false }), u: unit },
            ...(longestStreak > 0 ? [{ label: 'Best streak', value: longestStreak, u: longestStreak === 1 ? 'week' : 'weeks' }] : []),
          ].map(x => (
            <div key={x.label}>
              <div className="meta">{x.label}</div>
              <div className="num" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>{x.value} <span style={{ fontSize: 15, color: 'var(--text-3)' }}>{x.u}</span></div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
