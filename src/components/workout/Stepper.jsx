export default function Stepper({ value, onDec, onInc, color = '#fff' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <button onPointerDown={e => { e.stopPropagation(); onDec() }} style={{
        width: 34, height: 34, borderRadius: 10,
        background: 'var(--surface2)', border: '1px solid var(--border-d)',
        fontSize: 18, color: 'var(--muted)', fontWeight: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>−</button>
      <span style={{ fontSize: 16, fontWeight: 800, color, minWidth: 36, textAlign: 'center' }}>{value}</span>
      <button onPointerDown={e => { e.stopPropagation(); onInc() }} style={{
        width: 34, height: 34, borderRadius: 10,
        background: 'linear-gradient(135deg, #22c55e, #4ade80)', border: 'none',
        fontSize: 18, color: '#000', fontWeight: 900,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        boxShadow: '0 0 10px rgba(34,197,94,.3)',
      }}>+</button>
    </div>
  )
}
