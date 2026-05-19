import { useState } from 'react'

const SLIDES = [
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <circle cx="36" cy="36" r="34" stroke="#22c55e" strokeWidth="2" opacity="0.25" />
        <path d="M22 36l10 10 18-20" stroke="#22c55e" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Welcome to GymLog',
    body: 'A workout tracker built for lifters who actually care about progress. No fluff, no ads — just you and the bar.',
  },
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <rect x="10" y="22" width="52" height="28" rx="4" stroke="#22c55e" strokeWidth="2" opacity="0.4" />
        <rect x="14" y="28" width="44" height="6" rx="1" fill="#22c55e" opacity="0.5" />
        <rect x="14" y="38" width="28" height="6" rx="1" fill="#22c55e" />
        <circle cx="60" cy="22" r="6" fill="#22c55e" />
      </svg>
    ),
    title: 'Beat your last session',
    body: 'Every set shows what you lifted last time, so you always know the number to chase. Hit it, beat it, log it.',
  },
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <path d="M10 56 L24 40 L36 46 L48 28 L62 18" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="10" cy="56" r="3" fill="#22c55e" />
        <circle cx="24" cy="40" r="3" fill="#22c55e" />
        <circle cx="36" cy="46" r="3" fill="#22c55e" />
        <circle cx="48" cy="28" r="3" fill="#22c55e" />
        <circle cx="62" cy="18" r="3" fill="#22c55e" />
      </svg>
    ),
    title: 'Watch yourself get stronger',
    body: 'Streaks, weekly goals, milestones, and a chart per exercise. The proof is in the line going up.',
  },
]

export default function Onboarding({ onDone }) {
  const [i, setI] = useState(0)
  const last = i === SLIDES.length - 1
  const slide = SLIDES[i]

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: '#0a0a0a',
      display: 'flex', flexDirection: 'column',
      animation: 'fadeIn .25s ease',
    }}>
      {/* Skip */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '18px 20px 0' }}>
        <button
          onClick={onDone}
          style={{ fontSize: 13, color: '#555', fontWeight: 600, background: 'none', padding: '6px 10px' }}
        >
          Skip
        </button>
      </div>

      {/* Slide content */}
      <div key={i} style={{
        flex: 1,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        textAlign: 'center', padding: '0 28px',
        animation: 'fadeUp .35s ease',
      }}>
        <div style={{ marginBottom: 36 }}>{slide.icon}</div>
        <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', marginBottom: 14, letterSpacing: -0.5, maxWidth: 320 }}>
          {slide.title}
        </div>
        <div style={{ fontSize: 15, color: '#888', lineHeight: 1.55, maxWidth: 320 }}>
          {slide.body}
        </div>
      </div>

      {/* Dots */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 24 }}>
        {SLIDES.map((_, idx) => (
          <div
            key={idx}
            style={{
              width: idx === i ? 22 : 6, height: 6, borderRadius: 3,
              background: idx === i ? '#22c55e' : '#2a2a2a',
              transition: 'all .25s',
            }}
          />
        ))}
      </div>

      {/* CTA */}
      <div style={{ padding: '0 20px 36px' }}>
        <button
          onClick={() => last ? onDone() : setI(i + 1)}
          style={{
            width: '100%', padding: '18px 0', borderRadius: 16,
            fontSize: 16, fontWeight: 800, letterSpacing: -0.2,
            background: 'linear-gradient(135deg, #22c55e 0%, #4ade80 100%)',
            color: '#000', border: 'none',
            boxShadow: '0 0 28px rgba(34,197,94,.35), 0 4px 16px rgba(0,0,0,.4)',
          }}
        >
          {last ? 'Get started' : 'Next'}
        </button>
      </div>
    </div>
  )
}
