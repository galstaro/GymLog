// Light or dark. "auto" follows the phone; a choice in Settings wins and stays on this device.
// index.html applies the same rules before first paint, so keep the two in step.

const KEY = 'gymlog_theme'
const BAR = { light: '#f2f2f7', dark: '#000000' }   // --bg, for the browser and status bar
const listeners = new Set()

// The iOS and Android builds are set up for dark only (status bar, launch screen)
export const canChooseTheme = () => !window.Capacitor?.isNativePlatform?.()

// Kept in a variable: Safari can drop the change listener of a query nobody holds on to
const systemLight = window.matchMedia?.('(prefers-color-scheme: light)')

/** 'auto' | 'light' | 'dark' */
export function getTheme() {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch { return 'auto' }
}

export function resolveTheme(choice, systemIsLight) {
  return choice === 'auto' ? (systemIsLight ? 'light' : 'dark') : choice
}

function paint() {
  const theme = canChooseTheme() ? resolveTheme(getTheme(), !!systemLight?.matches) : 'dark'
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR[theme])
}

export function setTheme(choice) {
  try { localStorage.setItem(KEY, choice) } catch { /* ignore */ }
  paint()
  listeners.forEach(fn => fn())
}

export function subscribeTheme(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Call once at startup: paints, and follows the phone when it switches at sunset. */
export function applyTheme() {
  paint()
  systemLight?.addEventListener?.('change', paint)
}
