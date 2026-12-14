// `complete`: today has at least as many sets as last time. Until then only show gains,
// so a half-finished exercise doesn't flash a discouraging red number.
export default function VolBadge({ current, prev, complete = true }) {
  if (!prev || !current) return null
  const pct = ((current - prev) / prev * 100)
  if (pct < 0 && !complete) return null
  if (Math.abs(pct) < 0.5 && !complete) return null
  const tone = Math.abs(pct) < 0.5 ? 'same' : pct > 0 ? 'up' : 'down'
  const styles = {
    up: { color: 'var(--green)', background: 'var(--green-tint)' },
    down: { color: 'var(--red)', background: 'var(--red-tint)' },
    same: { color: 'var(--text-2)', background: 'var(--surface2)' },
  }[tone]
  return (
    <span className="num" title="Volume compared with last time" style={{ fontSize: 15, fontWeight: 700, padding: '2px 8px', borderRadius: 8, minHeight: 28, display: 'inline-flex', alignItems: 'center', ...styles }}>
      {tone === 'same' ? 'Same volume' : `${pct > 0 ? '+' : ''}${pct.toFixed(0)}% volume`}
    </span>
  )
}
