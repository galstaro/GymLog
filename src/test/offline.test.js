import { describe, it, expect, beforeEach, vi } from 'vitest'
const URL_ = 'https://x.supabase.co/rest/v1/sets?select=*'
const session = (extra = {}) => localStorage.setItem('auth', JSON.stringify({ access_token: 'tok', refresh_token: 'r', expires_at: Date.now() / 1000 + 3600, user: { id: 'u1' }, ...extra }))
const headers = (mode, token = 'tok') => ({ headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(mode && { 'x-gymlog-read': mode }) } })
const hang = () => new Promise(() => {})

let mod, store, send
beforeEach(async () => {
  vi.resetModules(); vi.useRealTimers(); localStorage.clear(); session()
  mod = await import('../lib/offline.js')
  const m = new Map()
  store = { get: async k => m.get(k), put: async (k, v) => { m.set(k, v) } }
  send = vi.fn(async () => new Response('[1]', { status: 200 }))
})
const make = () => mod.createOfflineFetch({ anonKey: 'anon', storageKey: 'auth', store, fetch: send })

describe('reads', () => {
  it('answers from the device when the network fails, times out or errors', async () => {
    const f = make()
    expect(await (await f(URL_, headers('cache'))).json()).toEqual([1])
    expect(new Headers(send.mock.calls[0][1].headers).has('x-gymlog-read')).toBe(false)
    for (const bad of [async () => { throw new TypeError('x') }, async () => new Response('', { status: 503 }), hang]) {
      send = vi.fn(bad)
      expect(await (await make()(URL_, headers('cache'))).json()).toEqual([1])
    }
  })
  it('never answers an unmarked read from the device', async () => {
    await make()(URL_, headers('cache'))
    send = vi.fn(async () => { throw new TypeError('offline') })
    await expect(make()(URL_, headers())).rejects.toThrow()
  })
  it("keeps one person's answers from another", async () => {
    await make()(URL_, headers('cache'))
    session({ user: { id: 'u2' } })
    send = vi.fn(async () => { throw new TypeError('offline') })
    await expect(make()(URL_, headers('cache'))).rejects.toThrow()
  })
  it('gives up quickly when asked to', async () => {
    send = vi.fn(hang)
    await expect(make()(URL_, headers('quick'))).rejects.toThrow()
  })
})

describe('sign-in', () => {
  it('never sends a request as a stranger while someone is signed in', async () => {
    await expect(make()(URL_, { method: 'POST', ...headers(null, 'anon') })).rejects.toThrow()
    session({ expires_at: 1 })
    await expect(make()(URL_, { method: 'POST', ...headers() })).rejects.toThrow()
    expect(send).not.toHaveBeenCalled()
  })
  it('stays signed in when the session cannot be renewed', async () => {
    session({ expires_at: 1 })
    for (const real of [hang, async () => ({ data: { session: null }, error: {} })]) {
      const res = await mod.patientGetSession(real, 'auth')()
      expect(res.data.session.user.id).toBe('u1')
    }
  })
  it('accepts a real sign-out', async () => {
    const real = async () => { localStorage.removeItem('auth'); return { data: { session: null }, error: null } }
    expect((await mod.patientGetSession(real, 'auth')()).data.session).toBe(null)
  })
})
