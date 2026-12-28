const W = 48, H = 22, P = 3

/** Small trend line for a list row. The row's text carries the numbers, so this is decorative. */
export default function Sparkline({ values }) {
  if (!values || values.length < 3) return null
  const min = Math.min(...values), span = Math.max(...values) - min
  const x = i => P + (i / (values.length - 1)) * (W - 2 * P)
  const y = v => span ? H - P - ((v - min) / span) * (H - 2 * P) : H / 2
  const last = values.length - 1
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <polyline points={values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none"
        stroke="var(--text-3)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(values[last])} r="2.75" fill="var(--green)" />
    </svg>
  )
}
