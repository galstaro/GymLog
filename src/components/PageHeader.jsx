import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackIcon } from './icons.jsx'

/**
 * iOS navigation bar with a large title that collapses into the bar on scroll.
 * `back` for pushed screens; tab roots leave it out and the title moves up.
 */
export default function PageHeader({ title, subtitle, back = false, trailing, children }) {
  const navigate = useNavigate()
  const titleRef = useRef(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const el = titleRef.current
      if (!el) return
      const bar = parseFloat(getComputedStyle(el.previousElementSibling).height) || 0
      setScrolled(window.scrollY > 4 && el.querySelector('h1').getBoundingClientRect().bottom < bar)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [title])

  return (
    <>
      <div className="navbar" data-scrolled={scrolled}>
        {back
          ? <button onClick={() => navigate(-1)} className="icon-btn glass" aria-label="Back"><BackIcon /></button>
          : <span />}
        <span className="navbar-title ellipsis" aria-hidden="true">{title}</span>
        <div className="navbar-end">{trailing}</div>
      </div>
      <div className="page-title" data-root={!back} ref={titleRef}>
        <h1 className="large-title">{title}</h1>
        {subtitle && <div className="subhead" style={{ marginTop: 2 }}>{subtitle}</div>}
        {children}
      </div>
    </>
  )
}
