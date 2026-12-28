import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, signOut } from '../hooks/useAuth.jsx'
import BottomNav from '../components/BottomNav.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Sheet from '../components/Sheet.jsx'
import TemplateEditor from '../components/TemplateEditor.jsx'
import { ChevronRight, PlusIcon } from '../components/icons.jsx'
import { listTemplates, templatePlan, saveTemplate, updateTemplate, deleteTemplate } from '../lib/templates.js'
import { exportWorkoutsCsv } from '../lib/exportCsv.js'
import { flushWithTimeout, pendingCount } from '../lib/syncQueue.js'
import { setUnit } from '../lib/units.js'
import { useTheme } from '../hooks/useTheme.js'
import { setTheme, canChooseTheme } from '../lib/theme.js'
import { useUnit } from '../hooks/useUnit.js'
import { requestPermission, hasPermission } from '../lib/notifications.js'

export default function SettingsPage() {
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleteInput, setDeleteInput] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [templates, setTemplates] = useState([])
  const [editing, setEditing] = useState(null) // { id?, name, rows }
  const [exporting, setExporting] = useState(false)
  const [exportMsg, setExportMsg] = useState('')
  const [signOutWarn, setSignOutWarn] = useState(false)
  const unit = useUnit()
  const theme = useTheme()
  const [remindersOn, setRemindersOn] = useState(() => { try { return hasPermission() } catch { return false } })

  useEffect(() => {
    if (user) listTemplates(user.id).then(setTemplates)
  }, [user])

  useEffect(() => {
    if (user) setName(user.user_metadata?.full_name || user.email?.split('@')[0] || '')
  }, [user])

  // Saves when the field loses focus, like the Settings app
  async function saveName() {
    const current = user?.user_metadata?.full_name || user?.email?.split('@')[0] || ''
    if (!name.trim()) { setName(current); return }
    if (name.trim() === current) return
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

  async function openTemplate(t) {
    const plan = templatePlan(t)
    const { data } = await supabase.from('exercises').select('id, name').in('id', plan.map(p => p.exercise_id))
    if (!data) return
    const names = Object.fromEntries(data.map(e => [e.id, e.name]))
    setEditing({ id: t.id, name: t.name, rows: plan.filter(p => names[p.exercise_id]).map(p => ({ ...p, name: names[p.exercise_id] })) })
  }

  async function submitTemplate(templateName, rows) {
    const ok = editing.id ? await updateTemplate(editing.id, templateName, rows) : await saveTemplate(user.id, templateName, rows)
    if (!ok) return false
    setTemplates(await listTemplates(user.id))
    setEditing(null)
    return true
  }

  async function removeTemplate() {
    if (!await deleteTemplate(editing.id)) return false
    setTemplates(t => t.filter(x => x.id !== editing.id))
    setEditing(null)
    return true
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
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader title="Settings" />

      <h2 className="group-header" style={{ marginTop: 0 }}>Profile</h2>
      <div className="list">
        <label className="row">
          <span>Name</span>
          <input
            value={name} onChange={e => setName(e.target.value)}
            onBlur={saveName} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            enterKeyHint="done" autoComplete="given-name" placeholder="Your name"
            style={{ flex: 1, minWidth: 0, minHeight: 30, border: 0, background: 'transparent', color: 'var(--text-2)', fontSize: 17, textAlign: 'right', outline: 'none' }}
          />
        </label>
        <div className="row">
          <span>Email</span>
          <span className="row-main ellipsis" style={{ color: 'var(--text-3)', textAlign: 'right' }}>{user?.email}</span>
        </div>
      </div>
      <div className="group-footer" role="status">{saving ? 'Saving…' : saved ? 'Name saved' : ''}</div>

      <h2 className="group-header">Preferences</h2>
      <div className="list">
        <div className="row">
          <span className="row-main">Weight unit</span>
          <div role="radiogroup" aria-label="Weight unit" className="segmented" style={{ width: 124, margin: '-3px 0' }}>
            {['kg', 'lb'].map(u => (
              <button key={u} role="radio" aria-checked={unit === u} onClick={() => chooseUnit(u)}>{u}</button>
            ))}
          </div>
        </div>
        {canChooseTheme() && (
          <div className="row">
            <span className="row-main">Appearance</span>
            <div role="radiogroup" aria-label="Appearance" className="segmented" style={{ width: 216, margin: '-3px 0' }}>
              {[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([id, label]) => (
                <button key={id} role="radio" aria-checked={theme === id} style={{ padding: 0 }} onClick={() => setTheme(id)}>{label}</button>
              ))}
            </div>
          </div>
        )}
        {remindersOn
          ? <div className="row"><span className="row-main">Reminders</span><span className="row-value">On</span></div>
          : <button className="row" onClick={enableReminders}><span className="row-main">Reminders</span><span style={{ color: 'var(--green)' }}>Turn On</span></button>}
      </div>
      <div className="group-footer">Reminders tell you when your rest is over, and on Saturday if your streak is at risk.</div>

      <h2 className="group-header">Workout templates</h2>
      <div className="list">
        {templates.map(t => {
          const plan = templatePlan(t)
          const sets = plan.reduce((n, p) => n + (p.sets || 0), 0)
          return (
            <button key={t.id} className="row" onClick={() => openTemplate(t)}>
              <span className="row-main">
                <span className="ellipsis" style={{ display: 'block' }}>{t.name}</span>
                <span className="row-sub">{plan.length} exercise{plan.length === 1 ? '' : 's'}{sets ? `, ${sets} sets` : ''}</span>
              </span>
              <ChevronRight />
            </button>
          )
        })}
        <button className="row" style={{ color: 'var(--green)' }} onClick={() => setEditing({ name: '', rows: [] })}><PlusIcon size={18} /> New Template</button>
      </div>
      <div className="group-footer">You can also open a past workout and choose Save as Template.</div>
      {editing && (
        <TemplateEditor user={user} title={editing.id ? 'Edit Template' : 'New Template'} initialName={editing.name} initialRows={editing.rows}
          onSave={submitTemplate} onDelete={editing.id ? removeTemplate : undefined} onClose={() => setEditing(null)} />
      )}

      <h2 className="group-header">Your data</h2>
      <div className="list">
        <button className="row" onClick={doExport} disabled={exporting} style={{ color: 'var(--green)' }}>
          {exporting ? 'Preparing Export…' : 'Export All Workouts'}
        </button>
      </div>
      <div className="group-footer" role="status">{exportMsg || 'A CSV file with every set you’ve logged.'}</div>

      <h2 className="group-header">About</h2>
      <div className="list">
        {[['Privacy Policy', '/privacy.html'], ['Terms of Service', '/terms.html']].map(([label, href]) => (
          <a key={href} className="row" href={href} target="_blank" rel="noopener"><span className="row-main">{label}</span><ChevronRight /></a>
        ))}
      </div>

      <div className="list" style={{ marginTop: 28 }}>
        <button className="row" onClick={handleSignOut} style={{ color: 'var(--red)' }}>
          {signOutWarn ? `Sign Out and Lose ${pendingCount()} Unsynced Change(s)` : 'Sign Out'}
        </button>
        <button className="row" onClick={() => setDeleteConfirm(true)} style={{ color: 'var(--red)' }}>Delete Account</button>
      </div>

      {deleteConfirm && (
        <Sheet
          title="Delete your account?"
          message="All your workouts, sets and history will be permanently deleted. This can’t be undone. Type DELETE to confirm."
          onClose={() => { setDeleteConfirm(false); setDeleteInput('') }}
        >
          <input className="field" value={deleteInput} onChange={e => setDeleteInput(e.target.value)} placeholder="DELETE" aria-label="Type DELETE to confirm" autoCapitalize="characters" autoCorrect="off" style={{ marginBottom: 16 }} />
          <div className="sheet-actions">
            <button className="btn btn-danger" onClick={deleteAccount} disabled={deleteInput !== 'DELETE' || deleting}>{deleting ? 'Deleting…' : 'Delete Account'}</button>
            <button className="btn btn-secondary" onClick={() => { setDeleteConfirm(false); setDeleteInput('') }}>Cancel</button>
          </div>
        </Sheet>
      )}

      <BottomNav />
    </div>
  )
}
