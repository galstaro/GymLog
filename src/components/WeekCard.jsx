import { useNavigate } from 'react-router-dom'
import { fmtVolume } from '../lib/units.js'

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
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-2)' }}>This week</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
            <span className="num" style={{ fontSize: 52, fontWeight: 700, lineHeight: .95, color: met ? 'var(--green)' : 'var(--text)' }}>{done}</span>
            <span className="num" style={{ fontSize: 26, fontWeight: 600, color: 'var(--text-3)' }}>/ {goal}</span>
            <span style={{ fontSize: 15, color: 'var(--text-2)', marginLeft: 2 }}>workouts</span>
          </div>
        </div>
        <button onClick={() => navigate('/milestones')} aria-label={`${currentStreak || 0} week streak. View milestones`} style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px 6px 8px', borderRadius: 999, minHeight: 38,
          background: currentStreak ? 'var(--amber-tint)' : 'var(--surface2)',
          color: currentStreak ? 'var(--amber)' : 'var(--text-2)',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2c1 3.5 5.5 6 5.5 11a5.5 5.5 0 11-11 0c0-2.2 1-3.8 2.3-5 .2 1.6 1 2.7 2.2 3.2C10.6 8.2 11 5 12 2z" />
          </svg>
          <span className="num" style={{ fontSize: 20, fontWeight: 700 }}>{currentStreak || 0}</span>
          <span style={{ fontSize: 13, fontWeight: 600 }}>wk streak</span>
        </button>
      </div>

      {/* Days */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, margin: '16px 0 14px' }}>
        {weekDays.map((d, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div
              aria-label={`${DAY_NAMES[i]}: ${d.trained ? 'trained' : d.isFuture ? 'upcoming' : 'rest'}`}
              style={{
                width: '100%', height: 36, borderRadius: 10,
                background: d.trained ? 'var(--green)' : 'var(--surface2)',
                border: d.isToday && !d.trained ? '1.5px solid var(--green-line)' : '1.5px solid transparent',
                opacity: d.isFuture ? .55 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
              {d.trained && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 8.5l3 3 7-7.5" stroke="var(--green-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <span style={{ fontSize: 12, fontWeight: d.isToday ? 700 : 500, color: d.isToday ? 'var(--text)' : 'var(--text-3)' }}>{DAYS[i]}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: met ? 'var(--green)' : atRisk ? 'var(--amber)' : 'var(--text-2)' }}>
          {status}
        </div>
        <button onClick={onEditGoal} style={{ fontSize: 14, color: 'var(--text-3)', fontWeight: 600, minHeight: 36, padding: '0 4px', flexShrink: 0 }}>
          Edit goal
        </button>
      </div>

      {(weekVolume > 0 || longestStreak > 0) && (
        <div style={{ display: 'flex', gap: 18, marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line-soft)' }}>
          <div>
            <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>{fmtVolume(weekVolume, unit, { withUnit: false })} <span style={{ fontSize: 15, color: 'var(--text-3)' }}>{unit}</span></div>
            <div className="meta">Lifted this week</div>
          </div>
          {longestStreak > 0 && (
            <div>
              <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>{longestStreak} <span style={{ fontSize: 15, color: 'var(--text-3)' }}>wk</span></div>
              <div className="meta">Best streak</div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
