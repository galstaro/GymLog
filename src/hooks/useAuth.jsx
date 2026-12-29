import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { clearSavedReads } from '../lib/offline.js'
import { missingDefaults, copyCandidates, removableCopies } from '../lib/exercises'
import { setUser as setSentryUser } from '../lib/sentry.js'
import { adoptUnit } from '../lib/units.js'

const ensuredUsers = new Set()

export function useAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setSentryUser(session?.user ?? null)
      if (session?.user) ensureExercises(session.user.id)
      adoptUnit(session?.user?.user_metadata?.unit)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Without signal the first event can arrive with no session. Only a real sign-out counts.
      if (!session && event !== 'SIGNED_OUT') return
      if (event === 'SIGNED_OUT') clearSavedReads()
      setUser(session?.user ?? null)
      setSentryUser(session?.user ?? null)
      if (session?.user) ensureExercises(session.user.id)
    })

    return () => subscription.unsubscribe()
  }, [])

  return { user, loading }
}

async function ensureExercises(userId) {
  if (ensuredUsers.has(userId)) return
  ensuredUsers.add(userId)

  const { data: existing, error } = await supabase
    .from('exercises')
    .select('id, name, created_at')
    .eq('user_id', userId)
  // A failed load is not an empty list. Treating it as one would add a second copy of everything.
  if (error || !existing) { ensuredUsers.delete(userId); return }

  const missing = missingDefaults(existing)
  if (missing.length > 0) {
    await supabase.from('exercises').insert(missing.map(e => ({ ...e, user_id: userId })))
  }

  const candidates = copyCandidates(existing)
  if (!candidates.length) return
  const used = await findUsed(userId, candidates.map(e => e.id))
  const toDelete = used ? removableCopies(existing, used) : []
  if (toDelete.length > 0) {
    await supabase.from('exercises').delete().in('id', toDelete)
  }
}

/** Which of these exercises have sets, sit in a template, or appear in data still on this device. Null if unsure. */
async function findUsed(userId, ids) {
  const [templates, ...sets] = await Promise.all([
    supabase.from('workout_templates').select('exercise_ids').eq('user_id', userId),
    ...ids.map(id => supabase.from('sets').select('id').eq('exercise_id', id).limit(1)),
  ])
  if (templates.error || sets.some(r => r.error || !r.data)) return null
  const used = new Set((templates.data || []).flatMap(t => t.exercise_ids || []))
  let local = ''
  try { local = Object.values(localStorage).join() } catch { return null }
  ids.forEach((id, i) => { if (sets[i].data.length || local.includes(id)) used.add(id) })
  return used
}

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return data
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  })
  if (error) throw error
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
