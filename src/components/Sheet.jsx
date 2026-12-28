/** iOS-style sheet floating just off the screen edges. */
export default function Sheet({ title, message, onClose, children, zIndex }) {
  return (
    <div className="sheet-backdrop" style={{ zIndex }} onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-handle" />
        <div className="section-title">{title}</div>
        {message && <div className="subhead" style={{ marginTop: 6 }}>{message}</div>}
        <div style={{ marginTop: 20 }}>{children}</div>
      </div>
    </div>
  )
}
