import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, signOut } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import { listTemplates, deleteTemplate } from '../lib/templates.js'
import { exportWorkoutsCsv } from '../lib/exportCsv.js'
import { flushWithTimeout, pendingCount } from '../lib/syncQueue.js'
import { setUnit } from '../lib/units.js'
import { useUnit } from '../hooks/useUnit.js'
import { requestPermission, hasPermission } from '../lib/notifications.js'

const sectionLabel = { margin: '0 20px 0', fontSize: 15, fontWeight: 700, color: 'var(--text-2)' }

export default function SettingsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleteInput, setDeleteInput] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [templates, setTemplates] = useState([])
  const [exporting, setExporting] = useState(false)
  const [exportMsg, setExportMsg] = useState('')
  const [signOutWarn, setSignOutWarn] = useState(false)
  const unit = useUnit()
  const [remindersOn, setRemindersOn] = useState(() => { try { return hasPermission() } catch { return false } })

  useEffect(() => {
    if (user) listTemplates(user.id).then(setTemplates)
  }, [user])

  useEffect(() => {
    if (user) setName(user.user_metadata?.full_name || user.email?.split('@')[0] || '')
  }, [user])

  async function saveName() {
    if (!name.trim()) return
    setSaving(true)
    await supabase.auth.updateUser({ data: { full_name: name.trim() } })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function chooseUnit(u) {
    setUnit(u)
    supabase.auth.updateUser({ data: { unit: u } }).catch(() => {})
  }

  async function enableReminders() {
    const ok = await requestPermission()
    setRemindersOn(!!ok)
  }

  async function removeTemplate(id) {
    if (await deleteTemplate(id)) setTemplates(t => t.filter(x => x.id !== id))
  }

  async function doExport() {
    setExporting(true)
    setExportMsg('')
    try {
      const n = await exportWorkoutsCsv(user.id)
      setExportMsg(`Exported ${n.toLocaleString()} sets`)
    } catch {
      setExportMsg('Export failed — check your connection and try again')
    } finally {
      setExporting(false)
    }
  }

  // Signing out with sets still waiting to upload would lose them.
  async function handleSignOut() {
    await flushWithTimeout(4000)
    if (pendingCount() > 0 && !signOutWarn) { setSignOutWarn(true); return }
    localStorage.removeItem('gymlog_sync_queue')
    signOut()
  }

  async function deleteAccount() {
    setDeleting(true)
    try {
      // RPC removes auth.users row; all data cascades via FK.
      await supabase.rpc('delete_account')
    } finally {
      await signOut()
    }
  }

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)', background: 'var(--bg)' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '20px 20px 16px' }}>
        <button onClick={() => navigate(-1)} style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--surface2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
            <path d="M10 3L5 8l5 5" stroke="#666" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text)', letterSpacing: -0.5 }}>Settings</div>
      </div>

      {/* Profile section */}
      <div style={sectionLabel}>Profile</div>
      <div style={{ margin: '8px 16px 20px', background: 'var(--surface)', borderRadius: 18, border: '1px solid var(--line)', padding: '16px' }}>
        <div style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 600, marginBottom: 10 }}>Display name</div>
        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && saveName()}
            placeholder="Your name"
            style={{ flex: 1, minWidth: 0, padding: '12px 14px', borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--text)', fontSize: 16, outline: 'none', minHeight: 48 }}
          />
          <button onClick={saveName} disabled={saving || !name.trim()} style={{
            padding: '12px 18px', borderRadius: 12, fontSize: 14, fontWeight: 700, minHeight: 48,
            background: saved ? 'rgba(34,197,94,.15)' : 'var(--green)',
            color: saved ? 'var(--green)' : 'var(--green-ink)',
            border: saved ? '1px solid rgba(34,197,94,.3)' : 'none',
            opacity: saving ? 0.6 : 1,
          }}>
            {saving ? '…' : saved ? '✓ Saved' : 'Save'}
          </button>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 500 }}>{user?.email}</div>
      </div>

      {/* Preferences */}
      <div style={sectionLabel}>Preferences</div>
      <div className="list" style={{ margin: '8px 16px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 12px 10px 16px', minHeight: 60 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Weight unit</div>
            <div className="meta">Used for logging and all stats</div>
          </div>
          <div role="radiogroup" aria-label="Weight unit" style={{ display: 'flex', padding: 3, background: 'var(--surface2)', borderRadius: 11 }}>
            {['kg', 'lb'].map(u => (
              <button key={u} role="radio" aria-checked={unit === u} onClick={() => chooseUnit(u)} className="num" style={{
                minWidth: 56, minHeight: 38, borderRadius: 9, fontSize: 18, fontWeight: 700,
                background: unit === u ? 'var(--green)' : 'transparent',
                color: unit === u ? 'var(--green-ink)' : 'var(--text-2)',
              }}>{u}</button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 12px 10px 16px', minHeight: 60 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Reminders</div>
            <div className="meta">Rest timer alerts and a Saturday streak nudge</div>
          </div>
          {remindersOn
            ? <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--green)', padding: '0 8px' }}>On</span>
            : <button onClick={enableReminders} className="btn btn-secondary" style={{ minHeight: 40, padding: '0 14px', fontSize: 14, whiteSpace: 'nowrap', flexShrink: 0 }}>Turn on</button>}
        </div>
      </div>

      {/* Templates */}
      <div style={sectionLabel}>Workout templates</div>
      <div style={{ margin: '8px 16px 20px', background: 'var(--surface)', borderRadius: 18, border: '1px solid var(--line)', overflow: 'hidden' }}>
        {templates.length === 0 ? (
          <div style={{ padding: 16, fontSize: 13, color: 'var(--text-2)', lineHeight: 1.5 }}>
            No templates yet. Open any past workout and tap “Save as template”.
          </div>
        ) : templates.map((t, i) => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', minHeight: 56, borderTop: i ? '1px solid var(--line)' : 'none' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{t.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 2 }}>{t.exercise_ids.length} exercises</div>
            </div>
            <button onClick={() => removeTemplate(t.id)} aria-label={`Delete template ${t.name}`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--red)', padding: '8px 10px', minHeight: 40 }}>
              Delete
            </button>
          </div>
        ))}
      </div>

      {/* Data */}
      <div style={sectionLabel}>Your data</div>
      <div style={{ margin: '8px 16px 20px', background: 'var(--surface)', borderRadius: 18, border: '1px solid var(--line)', overflow: 'hidden' }}>
        <button onClick={doExport} disabled={exporting} style={{
          width: '100%', padding: '16px', minHeight: 56, textAlign: 'left',
          fontSize: 15, fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M10 3v10M6 9l4 4 4-4M4 16h12" stroke="#4ade80" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {exporting ? 'Preparing export…' : 'Export all workouts (CSV)'}
        </button>
        {exportMsg && <div style={{ padding: '0 16px 14px 46px', fontSize: 12, color: 'var(--text-2)' }}>{exportMsg}</div>}
      </div>

      {/* Account section */}
      <div style={sectionLabel}>Account</div>
      <div style={{ margin: '8px 16px 20px', background: 'var(--surface)', borderRadius: 18, border: '1px solid var(--line)', overflow: 'hidden' }}>
        <button onClick={handleSignOut} style={{
          width: '100%', padding: '16px', minHeight: 56, textAlign: 'left',
          fontSize: 15, fontWeight: 600, color: 'var(--text-2)',
          borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M7 3H4a1 1 0 00-1 1v12a1 1 0 001 1h3" stroke="#666" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M13 14l4-4-4-4M17 10H8" stroke="#666" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {signOutWarn ? `Sign out anyway? ${pendingCount()} unsynced change(s) will be lost` : 'Sign Out'}
        </button>
        <button onClick={() => setDeleteConfirm(true)} style={{
          width: '100%', padding: '16px', minHeight: 56, textAlign: 'left',
          fontSize: 15, fontWeight: 600, color: 'var(--red)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M3 5h14M8 5V3h4v2M6 5l1 12h6l1-12" stroke="#ff4444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Delete Account
        </button>
      </div>

      {/* Legal section */}
      <div style={sectionLabel}>Legal</div>
      <div style={{ margin: '8px 16px 20px', background: 'var(--surface)', borderRadius: 18, border: '1px solid var(--line)', overflow: 'hidden' }}>
        <a href="/privacy.html" target="_blank" rel="noopener" style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '16px', minHeight: 56, textDecoration: 'none',
          fontSize: 15, fontWeight: 600, color: 'var(--text-2)',
          borderBottom: '1px solid var(--line)',
        }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M10 2a4 4 0 014 4v3h1a1 1 0 011 1v8a1 1 0 01-1 1H5a1 1 0 01-1-1v-8a1 1 0 011-1h1V6a4 4 0 014-4zm0 2a2 2 0 00-2 2v3h4V6a2 2 0 00-2-2z" stroke="#666" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
          </svg>
          Privacy Policy
        </a>
        <a href="/terms.html" target="_blank" rel="noopener" style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '16px', minHeight: 56, textDecoration: 'none',
          fontSize: 15, fontWeight: 600, color: 'var(--text-2)',
        }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M5 3h7l3 3v11a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z" stroke="#666" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
            <path d="M7 9h6M7 12h6M7 15h4" stroke="#666" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          Terms of Service
        </a>
      </div>

      {/* App info */}
      <div style={{ margin: '0 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12, paddingTop: 8 }}>
        GymLog · Track every rep. Beat every session.
      </div>

      {/* Delete confirmation sheet */}
      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,.85)', display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: 430, margin: '0 auto', background: 'var(--surface)', borderRadius: '20px 20px 0 0', padding: '28px 20px 52px' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Delete Account?</div>
            <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 6, lineHeight: 1.6 }}>
              This will permanently delete all your workouts, sets, and exercise history. This cannot be undone.
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 16 }}>
              Type <span style={{ color: 'var(--red)', fontWeight: 700 }}>DELETE</span> to confirm:
            </div>
            <input
              value={deleteInput}
              onChange={e => setDeleteInput(e.target.value)}
              placeholder="Type DELETE"
              style={{ width: '100%', padding: '13px 14px', marginBottom: 16, borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--text)', fontSize: 15, outline: 'none', minHeight: 48 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => { setDeleteConfirm(false); setDeleteInput('') }} style={{ flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 600, background: 'var(--surface2)', color: 'var(--text-2)', border: '1px solid var(--line)', minHeight: 52 }}>
                Cancel
              </button>
              <button
                onClick={deleteAccount}
                disabled={deleteInput !== 'DELETE' || deleting}
                style={{
                  flex: 1, padding: 15, borderRadius: 14, fontSize: 15, fontWeight: 700, minHeight: 52,
                  background: deleteInput === 'DELETE' ? 'rgba(255,68,68,.15)' : 'var(--surface2)',
                  color: deleteInput === 'DELETE' ? 'var(--red)' : 'var(--text-3)',
                  border: deleteInput === 'DELETE' ? '1px solid rgba(255,68,68,.3)' : '1px solid var(--line)',
                  opacity: deleting ? 0.6 : 1,
                }}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  )
}
