import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { cached } from '../lib/offline.js'
import { useAuth } from '../hooks/useAuth.jsx'
import { MILESTONES, milestoneLabel } from '../lib/milestones.js'
import BottomNav from '../components/BottomNav.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { LockIcon } from '../components/icons.jsx'
import { useUnit } from '../hooks/useUnit.js'
import { fmtVolume as fmtVol } from '../lib/units.js'

const GROUPS = [
  { label: 'Workouts', type: 'workout_count' },
  { label: 'Streak',   type: 'streak_weeks'  },
  { label: 'Volume',   type: 'volume_kg'     },
]

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}


export default function MilestonesPage() {
  const { user } = useAuth()
  const unit = useUnit()
  const [unlocked, setUnlocked] = useState(null) // Map<milestone_id, unlocked_at>
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    if (!user) return
    async function load() {
      const [mRes, sRes] = await Promise.all([
        cached(supabase.from('user_milestones').select('milestone_id, unlocked_at').eq('user_id', user.id)),
        cached(supabase.from('user_settings').select('current_streak, longest_streak, total_workouts, total_volume_kg')
          .eq('user_id', user.id).maybeSingle()),
      ])
      const map = new Map()
      for (const m of (mRes.data || [])) map.set(m.milestone_id, m.unlocked_at)
      setUnlocked(map)
      setSettings(sRes.data || {})
    }
    load()
  }, [user])

  const unlockedCount = unlocked?.size || 0

  return (
    <div style={{ flex: 1, paddingBottom: 'var(--page-pb)' }}>
      <PageHeader back title="Milestones" subtitle={unlocked === null ? ' ' : `${unlockedCount} of ${MILESTONES.length} unlocked`} />

      {settings && (
        <div className="list">
          {[
            ['Workouts', (settings.total_workouts ?? 0).toLocaleString()],
            ['Best streak', `${settings.longest_streak ?? 0} week${settings.longest_streak === 1 ? '' : 's'}`],
            ['Total lifted', fmtVol(settings.total_volume_kg ?? 0, unit)],
          ].map(([label, value]) => (
            <div key={label} className="row"><span className="row-main">{label}</span><span className="row-value num">{value}</span></div>
          ))}
        </div>
      )}

      {GROUPS.map(group => (
        <section key={group.type}>
          <h2 className="group-header">{group.label}</h2>
          <div className="list">
            {MILESTONES.filter(m => m.type === group.type).map(m => {
              const at = unlocked?.get(m.id)
              return (
                <div key={m.id} className="row">
                  <span style={{ width: 40, height: 40, borderRadius: 20, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, background: at ? 'var(--green-tint)' : 'var(--fill)', color: 'var(--text-3)' }} aria-hidden="true">
                    {at ? m.icon : <LockIcon size={18} />}
                  </span>
                  <span className="row-main">
                    <span style={{ display: 'block', color: at ? 'var(--text)' : 'var(--text-2)' }}>{m.title}</span>
                    <span className="row-sub">{at ? fmtDate(at) : milestoneLabel(m, unit)}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <BottomNav />
    </div>
  )
}
