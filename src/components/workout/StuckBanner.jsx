export default function StuckBanner({ name, weight }) {
  return (
    <div style={{ background: '#1f1800', border: '1px solid #ba7517', borderRadius: 14, padding: '12px 16px', marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ fontSize: 16 }}>⚡</span>
        <span style={{ fontSize: 14, color: '#EF9F27', fontWeight: 700 }}>
          {name} stuck at {weight} kg for 3 weeks
        </span>
      </div>
      <div style={{ fontSize: 12, color: '#ba7517', paddingLeft: 24, fontWeight: 500 }}>
        Try {(weight + 2.5).toFixed(1)} kg × 5 reps this session →
      </div>
    </div>
  )
}
