import { describe, it, expect, vi, beforeEach } from 'vitest'

// Fake supabase: each call to the query resolves with whatever `nextResult` returns.
let calls = []
let nextResult = () => ({ error: null })
vi.mock('../lib/supabase', () => {
  const builder = (table, action, values) => {
    const q = { table, action, values, match: {} }
    const p = {
      eq(k, v) { q.match[k] = v; return p },
      then(res, rej) { calls.push(q); return Promise.resolve(nextResult(q)).then(res, rej) },
    }
    return p
  }
  return {
    supabase: {
      from: table => ({
        upsert: v => builder(table, 'upsert', v),
        update: v => builder(table, 'update', v),
        delete: () => builder(table, 'delete'),
      }),
    },
  }
})
vi.mock('../lib/sentry.js', () => ({ captureException: () => {} }))

async function fresh() {
  vi.resetModules()
  return import('../lib/syncQueue.js')
}

beforeEach(() => {
  localStorage.clear()
  calls = []
  nextResult = () => ({ error: null })
})

describe('syncQueue', () => {
  it('sends ops in order and empties the queue', async () => {
    const q = await fresh()
    q.enqueue({ table: 'workouts', action: 'upsert', values: { id: 'w1' } })
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 's1' } })
    await q.flush()
    expect(calls.map(c => c.table)).toEqual(['workouts', 'sets'])
    expect(q.pendingCount()).toBe(0)
  })

  it('still syncs after a flush on an empty queue (app start)', async () => {
    const q = await fresh()
    await q.flush()            // dashboard opens, nothing queued
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 's1' } })
    await q.flush()
    expect(calls.map(c => c.values?.id)).toEqual(['s1'])
    expect(q.pendingCount()).toBe(0)
  })

  it('keeps ops when offline and survives an app restart', async () => {
    nextResult = () => ({ error: { message: 'TypeError: Failed to fetch', code: '' } })
    let q = await fresh()
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 's1' } })
    await q.flush()
    expect(q.pendingCount()).toBe(1)

    // "Restart": reload the module from localStorage, network is back
    nextResult = () => ({ error: null })
    q = await fresh()
    expect(q.pendingCount()).toBe(1)
    await q.flush()
    expect(q.pendingCount()).toBe(0)
  })

  it('drops a permanently failing op instead of blocking the rest', async () => {
    nextResult = c => c.values?.id === 'bad' ? { error: { message: 'violates', code: '23514' } } : { error: null }
    const q = await fresh()
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 'bad' } })
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 'good' } })
    await q.flush()
    expect(q.pendingCount()).toBe(0)
    expect(calls.at(-1).values.id).toBe('good')
  })

  it('dropTagged forgets unsent ops for a discarded workout', async () => {
    nextResult = () => ({ error: { message: 'offline' } })
    const q = await fresh()
    q.enqueue({ table: 'sets', action: 'upsert', tag: 'w1', values: { id: 's1' } })
    q.enqueue({ table: 'sets', action: 'upsert', tag: 'w2', values: { id: 's2' } })
    await q.flush()
    q.dropTagged('w1')
    expect(q.pendingCount()).toBe(1)
  })
})

describe('pendingRows', () => {
  it('folds queued writes into the rows they will become', async () => {
    nextResult = () => ({ error: { message: 'offline' } })
    const q = await fresh()
    q.enqueue({ table: 'workouts', action: 'upsert', values: { id: 'w' } })
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 'a', workout_id: 'w', reps: 5 } })
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 'b', workout_id: 'w', reps: 6 } })
    q.enqueue({ table: 'sets', action: 'delete', match: { id: 'a' } })
    q.enqueue({ table: 'workouts', action: 'update', values: { duration_seconds: 9 }, match: { id: 'w' } })
    expect(q.pendingRows('sets').map(r => r.id)).toEqual(['b'])
    expect(q.pendingRows('workouts')).toEqual([{ id: 'w', duration_seconds: 9 }])
  })
  it('keeps a write when the server is busy or the sign-in expired', async () => {
    nextResult = () => ({ error: { code: 'PGRST303', message: 'JWT expired' }, status: 401 })
    const q = await fresh()
    q.enqueue({ table: 'sets', action: 'upsert', values: { id: 'keep' } })
    await q.flush()
    expect(q.pendingRows('sets').map(r => r.id)).toContain('keep')
  })
})
