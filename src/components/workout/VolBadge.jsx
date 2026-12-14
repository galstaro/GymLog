// `complete`: today has at least as many sets as last time. Until then only show gains,
// so a half-finished exercise doesn't flash a discouraging red number.
export default function VolBadge({ current, prev, complete = true }) {
  if (!prev || !current) return null
  const pct = ((current - prev) / prev * 100)
  if (pct < 0 && !complete) return null
  if (Math.abs(pct) < 0.5) return !complete ? null : (
    <span style={{ fontSize: 11, padding: '3px 9px', borderRadius: 20, background: '#1e1e1e', border: '1px solid #2a2a2a', color: '#555', fontWeight: 600 }}>Same</span>
  )
  const up = pct > 0
  return (
    <span style={{
      fontSize: 11, padding: '3px 9px', borderRadius: 20,
      background: up ? 'rgba(34,197,94,.12)' : 'rgba(255,68,68,.08)',
      border: `1px solid ${up ? 'rgba(34,197,94,.3)' : 'rgba(255,68,68,.2)'}`,
      color: up ? '#22c55e' : '#ff6666', fontWeight: 600,
    }}>
      {up ? '+' : ''}{pct.toFixed(1)}% volume
    </span>
  )
}
