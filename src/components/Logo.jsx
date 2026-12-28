// GymLog brand: a dumbbell whose bar is a check mark — "lift logged".
// Master artwork lives in brand/ (SVG); keep this in sync if the mark changes.

export function LogoMark({ size = 40, radius = 0.22, style }) {
  return (
    <span aria-hidden="true" data-theme="dark" style={{
      width: size, height: size, borderRadius: size * radius, background: 'var(--green)',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...style,
    }}>
      <svg viewBox="129 234 779 502" width={size * 0.7} height={size * 0.7 * 502 / 779} color="var(--green-ink)" fill="currentColor">
        <g transform="translate(512 512) scale(1.04) translate(-512 -512) translate(442.0 695.0)"><polyline points="-150.0,-150.0 0,0 290.0,-290.0" fill="none" stroke="currentColor" strokeWidth="64.0" strokeLinejoin="round" strokeLinecap="butt"/><rect x="-39.0" y="-125.0" width="78.0" height="250.0" rx="21.8" fill="currentColor" transform="translate(-167.0 -167.0) rotate(45)"/><rect x="-28.0" y="-85.0" width="56.0" height="170.0" rx="15.7" fill="currentColor" transform="translate(-224.2 -224.2) rotate(45)"/><rect x="-39.0" y="-150.0" width="78.0" height="300.0" rx="21.8" fill="currentColor" transform="translate(307.0 -307.0) rotate(-45)"/><rect x="-28.0" y="-102.5" width="56.0" height="205.0" rx="15.7" fill="currentColor" transform="translate(364.2 -364.2) rotate(-45)"/></g>
      </svg>
    </span>
  )
}

export default function Logo({ size = 40, wordmark = true, color = 'var(--text)' }) {
  return (
    <span role="img" aria-label="GymLog" style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      {wordmark && (
        <span style={{
          fontFamily: 'var(--font-brand)', fontStyle: 'italic', fontWeight: 700,
          fontSize: size * 0.82, lineHeight: 1, letterSpacing: '0.01em', color,
        }}>GymLog</span>
      )}
    </span>
  )
}
