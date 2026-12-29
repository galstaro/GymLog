// Offline-first write queue for Supabase.
//
// Every write made during a workout goes through here instead of hitting Supabase
// directly. Ops are persisted to localStorage first, then flushed in order. If the
// network is down (common in gyms) the op stays queued and is retried when the
// connection comes back, the app returns to the foreground, or every 30s.
//
// Rows get client-generated UUIDs and are written with upsert, so retrying an op
// that actually reached the server is harmless.

import { supabase } from './supabase'
import { captureException } from './sentry.js'

const KEY = 'gymlog_sync_queue'
const RETRY_MS = 30_000

let queue = load()
let flushing = null
const listeners = new Set()

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(queue)) } catch { /* storage full */ }
  listeners.forEach(fn => fn(queue.length))
}

export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/**
 * Queue a write.
 * @param {{ table: string, action: 'upsert'|'update'|'delete', values?: object|object[], match?: object, tag?: string }} op
 *   tag: free-form label (e.g. a workout id) so related ops can be dropped together.
 */
export function enqueue(op) {
  queue.push({ ...op, qid: uuid() })
  save()
  flush()
}

/** Drop queued ops with this tag that haven't reached the server yet. */
export function dropTagged(tag) {
  queue = queue.filter(op => op.tag !== tag)
  save()
}

export function pendingCount() {
  return queue.length
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Rows of one table as they will be once the queue has uploaded. */
export function pendingRows(table) {
  const rows = new Map()
  for (const op of queue) {
    if (op.table !== table) continue
    if (op.action === 'upsert') for (const v of [].concat(op.values)) rows.set(v.id, { ...rows.get(v.id), ...v })
    else for (const [id, row] of rows) {
      if (!Object.entries(op.match || {}).every(([k, v]) => row[k] === v)) continue
      if (op.action === 'delete') rows.delete(id)
      else rows.set(id, { ...row, ...op.values })
    }
  }
  return [...rows.values()]
}

// No error code = fetch never reached PostgREST (offline, DNS, timeout).
// 401 = expired sign-in, which supabase-js renews. The rest: server busy or restarting.
const TRY_LATER = new Set([401, 408, 429, 502, 503, 504])
function isTransient(error) {
  return !error.code || error.code === 'PGRST301' || TRY_LATER.has(error.status) || error.status >= 520
}

async function run(op) {
  const t = supabase.from(op.table)
  let q
  if (op.action === 'upsert') q = t.upsert(op.values, { onConflict: op.onConflict || 'id' })
  else if (op.action === 'update') q = t.update(op.values)
  else if (op.action === 'delete') q = t.delete()
  else return null
  if (op.match) for (const [k, v] of Object.entries(op.match)) q = q.eq(k, v)
  try {
    const { error, status } = await q
    return error && { ...error, message: error.message, status }
  } catch (e) {
    return { message: String(e) }
  }
}

async function drain() {
  while (queue.length) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    const op = queue[0]
    const error = await run(op)
    if (error && isTransient(error)) return
    if (error) {
      // Permanent failure (constraint, RLS…). Don't let one bad op block every later one.
      console.error('[sync] dropping op', op.table, op.action, error)
      captureException(new Error(`sync ${op.table} ${op.action}: ${error.message}`), { op, error })
    }
    queue = queue.filter(o => o.qid !== op.qid)
    save()
  }
}

/** Push queued ops to Supabase in order. Resolves once the queue is empty or a network error stops it. */
export function flush() {
  if (flushing) return flushing
  // Clear the lock in a separate step: with an empty queue drain() finishes synchronously,
  // and a `finally` inside it would run before `flushing` is even assigned — leaving it stuck.
  const p = drain()
  flushing = p
  p.finally(() => { if (flushing === p) flushing = null })
  return p
}

/** Flush, but give up waiting after `ms` (the queue keeps trying in the background). */
export function flushWithTimeout(ms = 4000) {
  return Promise.race([flush(), new Promise(r => setTimeout(r, ms))])
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => flush())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') flush()
  })
  setInterval(() => { if (queue.length) flush() }, RETRY_MS)
}
