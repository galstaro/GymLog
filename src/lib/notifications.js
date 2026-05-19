import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const isNative = Capacitor.isNativePlatform()

export async function requestPermission() {
  if (isNative) {
    const { display } = await LocalNotifications.requestPermissions()
    return display === 'granted'
  }
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  const result = await Notification.requestPermission()
  return result === 'granted'
}

export function hasPermission() {
  if (isNative) return true
  return 'Notification' in window && Notification.permission === 'granted'
}

/**
 * Schedule a notification to fire `seconds` from now.
 * On web, falls back to a setTimeout + Notification — only fires if the tab is still open.
 * On native, fires reliably even if app is backgrounded or closed.
 * Returns an opaque handle that can be passed to cancel().
 */
export async function scheduleIn(seconds, { title, body, id }) {
  if (isNative) {
    await LocalNotifications.schedule({
      notifications: [{
        id,
        title,
        body,
        schedule: { at: new Date(Date.now() + seconds * 1000) },
      }],
    })
    return { native: true, id }
  }

  if (!hasPermission()) return null
  const handle = setTimeout(() => {
    new Notification(title, { body, icon: '/icons/icon-192.webp' })
  }, seconds * 1000)
  return { native: false, handle }
}

export async function cancel(handle) {
  if (!handle) return
  if (handle.native) {
    await LocalNotifications.cancel({ notifications: [{ id: handle.id }] })
  } else {
    clearTimeout(handle.handle)
  }
}

/** Fire a notification immediately (used by streak Saturday-evening prompt). */
export async function notifyNow({ title, body, id = 999 }) {
  if (isNative) {
    await LocalNotifications.schedule({
      notifications: [{ id, title, body, schedule: { at: new Date(Date.now() + 1000) } }],
    })
    return
  }
  if (!hasPermission()) return
  new Notification(title, { body, icon: '/icons/icon-192.webp' })
}
