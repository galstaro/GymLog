import { createClient } from '@supabase/supabase-js'
import { createOfflineFetch, patientGetSession } from './offline.js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export const AUTH_KEY = 'gymlog-auth'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storageKey: AUTH_KEY,
  },
  global: { fetch: createOfflineFetch({ anonKey: supabaseAnonKey, storageKey: AUTH_KEY }) },
})

// Every request asks for the session first, so this has to answer without signal too
supabase.auth.getSession = patientGetSession(supabase.auth.getSession.bind(supabase.auth), AUTH_KEY)
