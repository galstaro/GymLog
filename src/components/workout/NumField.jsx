import { useState, useEffect, useRef } from 'react'

/**
 * Big numeric input for gym use. Keeps its own text while focused so typing
 * "22." isn't reformatted mid-keystroke; reports parsed numbers upward.
 */
export default function NumField({ value, onChange, decimal = false, disabled, label, placeholder = '0' }) {
  const [text, setText] = useState(value ? String(value) : '')
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setText(value ? String(value) : '')
  }, [value])

  return (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      disabled={disabled}
      onFocus={e => { focused.current = true; e.target.select() }}
      onBlur={() => { focused.current = false; setText(value ? String(value) : '') }}
      onChange={e => {
        const raw = e.target.value.replace(',', '.')
        if (raw !== '' && !(decimal ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,3}$/).test(raw)) return
        setText(raw)
        onChange(raw === '' || raw === '.' ? 0 : Number(raw))
      }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
      className="num"
      style={{
        width: '100%', height: 44, borderRadius: 10, textAlign: 'center',
        fontSize: 22, fontWeight: 700, color: disabled ? 'var(--text)' : 'var(--text)',
        background: disabled ? 'transparent' : 'var(--surface2)',
        border: `1px solid ${disabled ? 'transparent' : 'var(--line)'}`,
        outline: 'none', padding: 0,
      }}
    />
  )
}
