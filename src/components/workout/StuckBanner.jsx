import { fmtWeight, toDisplay } from '../../lib/units.js'

// Same top weight three sessions in a row → nudge a small jump.
export default function StuckBanner({ weight, unit }) {
  const step = unit === 'lb' ? 5 : 2.5
  const next = toDisplay(weight, unit) + step
  return (
    <div role="note" style={{ background: 'var(--amber-tint)', borderRadius: 16, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
        <path d="M2 12l4-4 3 3 5-6" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 5h4v4" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div style={{ fontSize: 15, lineHeight: '20px' }}>
        <div style={{ color: 'var(--amber)', fontWeight: 600 }}>Same top weight 3 sessions running</div>
        <div style={{ color: 'var(--text-2)' }}>Try {next} {unit} for 5 reps today — {fmtWeight(weight, unit)} is ready to move.</div>
      </div>
    </div>
  )
}
