import * as Sentry from '@sentry/react'

const dsn = import.meta.env.VITE_SENTRY_DSN

export const sentryEnabled = !!dsn

if (sentryEnabled) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1.0,
  })
}

export function captureException(error, context) {
  if (!sentryEnabled) return
  Sentry.captureException(error, context ? { extra: context } : undefined)
}

export function setUser(user) {
  if (!sentryEnabled) return
  Sentry.setUser(user ? { id: user.id, email: user.email } : null)
}
