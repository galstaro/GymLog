const TONE = { up: 'var(--green)', hold: 'var(--text)', return: 'var(--amber)' }
const PATH = { up: 'M12 19V5M6 11l6-6 6 6', hold: 'M5 9h14M5 15h14', return: 'M12 5v14M6 13l6 6 6-6' }

/** What to aim for today, and why. The set rows below are already filled in with it. */
export default function Suggestion({ kind, headline, reason }) {
  return (
    <div role="note" style={{ display: 'flex', gap: 10, padding: '0 16px 12px' }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={TONE[kind]} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
        <path d={PATH[kind]} />
      </svg>
      <div style={{ fontSize: 15, lineHeight: '20px' }}>
        <div className="num" style={{ color: TONE[kind], fontWeight: 600 }}>{headline}</div>
        <div style={{ color: 'var(--text-2)' }}>{reason}</div>
      </div>
    </div>
  )
}
