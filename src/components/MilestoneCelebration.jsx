import { useMemo } from 'react'
import { milestoneLabel } from '../lib/milestones.js'
import { getUnit } from '../lib/units.js'

const COLORS = ['#4ade80', '#ffffff', '#facc15', '#4ade80', '#facc15', '#ffffff']

function Confetti() {
  const particles = useMemo(() =>
    Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 1.4,
      duration: 1.8 + Math.random() * 1.6,
      size: 5 + Math.random() * 7,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * 360,
      isRect: Math.random() > 0.45,
    }))
  , [])

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 202, overflow: 'hidden' }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: 'absolute',
          left: `${p.left}%`,
          top: -16,
          width: p.isRect ? p.size * 1.6 : p.size,
          height: p.isRect ? p.size * 0.5 : p.size,
          borderRadius: p.isRect ? 2 : '50%',
          background: p.color,
          opacity: 0,
          animation: `confettiFall ${p.duration}s ${p.delay}s ease-in forwards`,
          transform: `rotate(${p.rotation}deg)`,
        }} />
      ))}
    </div>
  )
}

export default function MilestoneCelebration({ milestone, totalCount, onDismiss }) {
  return (
    <>
      <Confetti />
      <div data-theme="dark" style={{
        position: 'fixed', inset: 0, zIndex: 201,
        background: '#000',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        padding: '0 32px',
        animation: 'fadeUp .3s ease',
      }}>
        {/* Badge icon */}
        <div style={{
          fontSize: 100, lineHeight: 1, marginBottom: 28,
          animation: 'popIn .65s cubic-bezier(.34,1.56,.64,1) forwards',
          position: 'relative', zIndex: 1,
        }}>
          {milestone.icon}
        </div>

        {/* Label */}
        <div style={{
          fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'var(--green)', marginBottom: 6,
        }}>
          Milestone unlocked
        </div>

        {/* Title */}
        <div style={{
          fontSize: 34, lineHeight: '41px', fontWeight: 700, textAlign: 'center', marginBottom: 8,
        }}>
          {milestone.title}
        </div>

        {/* Stat */}
        <div style={{
          fontSize: 17, color: 'var(--text-2)', textAlign: 'center', marginBottom: 52,
        }}>
          {milestoneLabel(milestone, getUnit())}
        </div>

        {/* CTA */}
        <button
          onClick={onDismiss}
          className="btn btn-primary" style={{ width: '100%', maxWidth: 320 }}
        >
          {totalCount > 1 ? 'Next' : 'Done'}
        </button>

        {totalCount > 1 && (
          <div style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 16 }}>
            {totalCount - 1} more unlocked
          </div>
        )}
      </div>
    </>
  )
}
