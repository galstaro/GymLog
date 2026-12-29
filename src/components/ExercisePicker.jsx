import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { cached } from '../lib/offline.js'
import { listExercises } from '../lib/history.js'
import { enqueue, uuid } from '../lib/syncQueue.js'
import { searchExercises, sameName } from '../lib/exerciseSearch.js'
import { SearchIcon, PlusIcon } from './icons.jsx'

const MUSCLE_GROUPS = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core']

export default function ExercisePicker({ user, onSelect, onClose, existingIds = [], zIndex = 70 }) {
  const [exercises, setExercises] = useState([])
  const [recentIds, setRecentIds] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newGroup, setNewGroup] = useState('chest')
  const [failed, setFailed] = useState(false)
  const newNameRef = useRef(null)

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (creating) setTimeout(() => newNameRef.current?.focus(), 100)
  }, [creating])

  async function load() {
    const [exRes, recentRes] = await Promise.all([
      listExercises(user.id),
      cached(supabase.from('sets').select('exercise_id, created_at').eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(50)),
    ])
    setExercises(exRes || [])
    setFailed(!exRes)
    const seen = new Set(); const recents = []
    for (const s of (recentRes.data || [])) {
      if (!seen.has(s.exercise_id)) { seen.add(s.exercise_id); recents.push(s.exercise_id) }
    }
    setRecentIds(recents.slice(0, 6))
    setLoading(false)
  }

  function saveNew() {
    if (!newName.trim()) return
    // Already have it: use that one, so its history stays in one place
    const same = exercises.find(e => sameName(e.name, newName))
    if (same) { if (existingIds.includes(same.id)) onClose(); else onSelect(same); return }
    // Through the queue, ahead of any sets logged for it, so it works without signal
    const created = { id: uuid(), user_id: user.id, name: newName.trim(), muscle_group: newGroup }
    enqueue({ table: 'exercises', action: 'upsert', values: created })
    onSelect(created)
  }

  const searching = !!query.trim()
  const available = exercises.filter(e => !existingIds.includes(e.id))
  const recents = searching ? [] : recentIds.map(id => available.find(e => e.id === id)).filter(Boolean)
  // Searching: one list, best match first. Browsing: recent ones, then everything A to Z.
  const others = searching ? searchExercises(available, query) : available.filter(e => !recents.includes(e))

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex, background: 'rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', animation: 'fade .18s ease' }}>
      <div onClick={onClose} style={{ flex: 'none', height: 'calc(var(--inset-top) + 10px)' }} />
      <div role="dialog" aria-modal="true" aria-label="Add exercise" style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', background: 'var(--elevated)', borderRadius: '34px 34px 0 0', overflow: 'hidden', animation: 'slideUp .32s cubic-bezier(.32,.72,0,1)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', padding: '14px 16px 12px' }}>
          <button onClick={() => creating ? setCreating(false) : onClose()} className="bar-btn" style={{ background: 'var(--fill)', justifySelf: 'start' }}>{creating ? 'Back' : 'Cancel'}</button>
          <span className="headline">{creating ? 'New Exercise' : 'Add Exercise'}</span>
          {creating
            ? <button onClick={saveNew} disabled={!newName.trim()} className="bar-btn btn-primary" style={{ justifySelf: 'end', fontWeight: 600, color: 'var(--green-ink)', opacity: newName.trim() ? 1 : .4 }}>Add</button>
            : <button onClick={() => { setCreating(true); setNewName(query) }} className="icon-btn" aria-label="New exercise" style={{ background: 'var(--fill)', justifySelf: 'end' }}><PlusIcon /></button>}
        </div>

        {creating ? (
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <div className="list">
              <input ref={newNameRef} value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveNew()}
                className="field" placeholder="Name" aria-label="Exercise name" style={{ background: 'transparent' }} />
            </div>
            <h2 className="group-header">Muscle group</h2>
            <div role="radiogroup" aria-label="Muscle group" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, margin: '0 16px' }}>
              {MUSCLE_GROUPS.map(g => (
                <button key={g} className="chip" role="radio" aria-checked={newGroup === g} aria-pressed={newGroup === g} onClick={() => setNewGroup(g)} style={{ minHeight: 44, justifyContent: 'center' }}>{g}</button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <label className="search" style={{ margin: '0 16px 4px', flexShrink: 0 }}>
              <SearchIcon />
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search exercises" aria-label="Search exercises" />
            </label>
            <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', paddingBottom: 'calc(var(--inset-bottom) + 24px)' }}>
              {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}><div className="spinner" /></div>
              ) : (
                <>
                  {recents.length > 0 && <Section title="Recent" items={recents} onSelect={onSelect} />}
                  {others.length > 0 && <Section title={searching ? 'Results' : recents.length > 0 ? 'All exercises' : 'Exercises'} items={others} onSelect={onSelect} />}
                  {recents.length + others.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '48px 32px 0' }}>
                      <div className="section-title">{failed ? 'Couldn’t Load Exercises' : query.trim() ? 'No Results' : 'No Exercises Yet'}</div>
                      <button className="btn btn-tinted" style={{ marginTop: 16 }} onClick={() => { setCreating(true); setNewName(query) }}>{query.trim() ? `Create “${query.trim()}”` : 'Create Exercise'}</button>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Section({ title, items, onSelect }) {
  return (
    <>
      <h2 className="group-header" style={{ marginTop: 20 }}>{title}</h2>
      <div className="list">
        {items.map(ex => (
          <button key={ex.id} className="row" onClick={() => onSelect(ex)}>
            <span className="row-main">
              <span style={{ display: 'block' }}>{ex.name}</span>
              {ex.via && <span className="row-sub">Also called {ex.via}</span>}
            </span>
            <span className="row-value" style={{ fontSize: 15, textTransform: 'capitalize' }}>{ex.muscle_group}</span>
          </button>
        ))}
      </div>
    </>
  )
}
