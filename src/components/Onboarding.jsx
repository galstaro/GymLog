import { useState } from 'react'

const SLIDES = [
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <circle cx="36" cy="36" r="34" stroke="var(--green)" strokeWidth="2" opacity="0.25" />
        <path d="M22 36l10 10 18-20" stroke="var(--green)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: 'Welcome to GymLog',
    body: 'A workout tracker built for lifters who actually care about progress. No fluff, no ads — just you and the bar.',
  },
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <rect x="10" y="22" width="52" height="28" rx="4" stroke="var(--green)" strokeWidth="2" opacity="0.4" />
        <rect x="14" y="28" width="44" height="6" rx="1" fill="var(--green)" opacity="0.5" />
        <rect x="14" y="38" width="28" height="6" rx="1" fill="var(--green)" />
        <circle cx="60" cy="22" r="6" fill="var(--green)" />
      </svg>
    ),
    title: 'Beat your last session',
    body: 'Every set shows what you lifted last time, so you always know the number to chase. Hit it, beat it, log it.',
  },
  {
    icon: (
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
        <path d="M10 56 L24 40 L36 46 L48 28 L62 18" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="10" cy="56" r="3" fill="var(--green)" />
        <circle cx="24" cy="40" r="3" fill="var(--green)" />
        <circle cx="36" cy="46" r="3" fill="var(--green)" />
        <circle cx="48" cy="28" r="3" fill="var(--green)" />
        <circle cx="62" cy="18" r="3" fill="var(--green)" />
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
      background: 'var(--bg)',
      display: 'flex', flexDirection: 'column',
      animation: 'fadeIn .25s ease',
    }}>
      {/* Skip */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: 'calc(var(--inset-top) + 8px) 16px 0' }}>
        <button
          onClick={onDone}
          className="bar-btn"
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
        <div style={{ fontSize: 28, lineHeight: '34px', fontWeight: 700, marginBottom: 12, maxWidth: 320 }}>
          {slide.title}
        </div>
        <div style={{ fontSize: 17, color: 'var(--text-2)', lineHeight: '22px', maxWidth: 320 }}>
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
              background: idx === i ? 'var(--green)' : 'var(--surface3)',
              transition: 'all .25s',
            }}
          />
        ))}
      </div>

      {/* CTA */}
      <div style={{ padding: '0 16px calc(var(--inset-bottom) + 16px)' }}>
        <button
          onClick={() => last ? onDone() : setI(i + 1)}
          className="btn btn-primary" style={{ width: '100%' }}
        >
          {last ? 'Get started' : 'Next'}
        </button>
      </div>
    </div>
  )
}
