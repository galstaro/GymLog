// Reading without signal. Writes have their own queue (syncQueue.js); this is the other half.
//
// Screens mark a query with cached(query). Its last good answer is kept on the device and
// used when the network fails or is too slow to wait for.
//
// It is opt-in on purpose. Anything that reads a value in order to change it (streaks,
// totals, removing copies of exercises) must see the server's answer or fail.

const MODE = 'x-gymlog-read'         // never leaves the device
const PATIENCE = 2500                // how long a person should stare at a spinner
const PATIENCE_AFTER_TROUBLE = 400
const TROUBLE_LASTS = 15_000

let troubleAt = 0
const online = () => globalThis.navigator?.onLine !== false

/** Did the network just let us down? */
export const hasTrouble = () => !online() || Date.now() - troubleAt < TROUBLE_LASTS

const patience = () => !online() ? 0 : hasTrouble() ? PATIENCE_AFTER_TROUBLE : PATIENCE
const wait = ms => new Promise(r => setTimeout(r, ms, 'late'))

/** Fall back to the last answer saved on this device. */
export const cached = query => query.setHeader(MODE, 'cache').retry(false)

/** Give up quickly when the network is bad, for callers with their own fallback. */
export const quick = query => query.setHeader(MODE, 'quick').retry(false)

// ── Saved answers (IndexedDB) ───────────────────────────────
const STORE = 'reads'
let dbPromise
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('gymlog-offline', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

async function withStore(mode, action) {
  try {
    const work = openDb().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = action(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req?.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    }))
    // IndexedDB can stall in Safari; saved answers are never worth hanging for
    const res = await Promise.race([work, wait(1500)])
    return res === 'late' ? undefined : res
  } catch { return undefined }
}

export const idbStore = {
  get: key => withStore('readonly', s => s.get(key)),
  put: (key, value) => withStore('readwrite', s => s.put(value, key)),
  clear: () => withStore('readwrite', s => s.clear()),
}

/** Forget everything saved for reading. Call on sign-out. */
export const clearSavedReads = () => idbStore.clear()

// ── Session ─────────────────────────────────────────────────
export function readSession(storageKey) {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey))
    return s?.access_token && s?.user ? s : null
  } catch { return null }
}

const expired = s => !!s.expires_at && s.expires_at * 1000 <= Date.now()

/**
 * supabase-js tries for up to 30 seconds to renew an expired sign-in, then answers "signed
 * out". In a gym basement the person is still signed in: say so, and soon.
 */
export function patientGetSession(getSession, storageKey) {
  let pending = null
  return async () => {
    const stored = readSession(storageKey)
    if (!stored) return getSession()
    pending ??= Promise.resolve(getSession()).catch(() => null).finally(() => { pending = null })
    const res = await Promise.race([pending, wait(patience())])
    if (res !== 'late') {
      if (res?.data?.session) return res
      if (!readSession(storageKey)) return res ?? { data: { session: null }, error: null }   // really signed out
    }
    if (expired(stored)) troubleAt = Date.now()
    return { data: { session: readSession(storageKey) ?? stored }, error: null }
  }
}

// ── Fetch ───────────────────────────────────────────────────
/** The fetch supabase-js uses for everything. */
export function createOfflineFetch({ anonKey, storageKey, store = idbStore, fetch: send = (...a) => fetch(...a) }) {
  return async function offlineFetch(input, init = {}) {
    const url = String(input?.url ?? input)
    if (!url.includes('/rest/v1/')) return send(input, init)

    const headers = new Headers(init.headers)
    const mode = headers.get(MODE)
    headers.delete(MODE)

    // Signed in, but the sign-in couldn't be renewed. Sending this now would run it as a
    // stranger: writes get refused for good and reads come back empty. Treat it as offline.
    const session = readSession(storageKey)
    const auth = headers.get('Authorization')
    const stranger = session && (auth === `Bearer ${anonKey}` || (auth === `Bearer ${session.access_token}` && expired(session)))

    const live = (stranger ? Promise.reject(new TypeError('Offline: sign-in not renewed yet')) : send(input, { ...init, headers }))
      .then(res => { troubleAt = 0; return res }, e => { troubleAt = Date.now(); throw e })
    if (!mode) return live

    const key = `${session?.user.id} ${url} ${headers.get('Accept')}`
    const answer = live.then(async res => {
      if (res.status === 401 || res.status >= 500) throw new TypeError(`Server unavailable (${res.status})`)
      if (res.ok && mode === 'cache') {
        const body = await res.clone().text()
        store.put(key, { body, status: res.status, type: res.headers.get('Content-Type') })
      }
      return res
    })
    answer.catch(() => {})   // may fail after we've already answered from the device

    const first = await Promise.race([answer.then(res => ({ res }), error => ({ error })), wait(patience())])
    if (first.res) return first.res
    const late = first === 'late'
    if (late) troubleAt = Date.now()

    if (mode === 'cache') {
      const hit = await store.get(key)
      if (hit) return new Response(hit.body, { status: hit.status, headers: { 'Content-Type': hit.type || 'application/json' } })
      if (late) return answer   // nothing saved: the slow answer is all there is
    }
    throw first.error ?? new TypeError('Network too slow')
  }
}
