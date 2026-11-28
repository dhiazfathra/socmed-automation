import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useApp } from '../main'
import { PageHeader } from '../components/ui'

const ZONES = (Intl as any).supportedValuesOf?.('timeZone') as string[] | undefined

export default function Settings() {
  const { me, reloadMe, toast } = useApp()
  const nav = useNavigate()
  const [name, setName] = useState(me?.name ?? '')
  const [tz, setTz] = useState(me?.timezone === 'UTC' ? Intl.DateTimeFormat().resolvedOptions().timeZone : me?.timezone ?? 'UTC')

  const save = async () => { await api('/me', { method: 'PATCH', body: { name, timezone: tz } }); await reloadMe(); toast('Saved') }
  const destroy = async () => {
    if (prompt('Type DELETE to remove your workspace, channels and posts forever.') !== 'DELETE') return
    await api('/me', { method: 'DELETE' }); await reloadMe(); nav('/')
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); save() }}>
          <h2 className="font-semibold">Profile</h2>
          <div><label className="label" htmlFor="n">Name</label><input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="label" htmlFor="e">Email</label><input id="e" className="input" value={me?.email ?? ''} disabled /></div>
          <div><label className="label" htmlFor="tz">Timezone</label>
            <select id="tz" className="input" value={tz} onChange={(e) => setTz(e.target.value)}>
              {(ZONES ?? [tz]).map((z) => <option key={z}>{z}</option>)}
            </select>
            <p className="mt-1 text-xs text-zinc-500">The calendar uses your browser's local time; this is stored for reports.</p>
          </div>
          <button className="btn-primary">Save</button>
        </form>
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="font-semibold">Automation engine</h2>
            <p className="mt-1 text-sm text-zinc-500">Due posts publish and inboxes sync on every cron tick. You can also run it now.</p>
            <button className="btn-outline mt-4" onClick={async () => { const r = await api('/publish-due', { method: 'POST' }); toast(`${Object.keys(r).length} due post(s) processed`) }}>Run publisher now</button>
          </div>
          <div className="card border-rose-500/30 p-5">
            <h2 className="font-semibold text-rose-600">Danger zone</h2>
            <p className="mt-1 text-sm text-zinc-500">Deletes your account, channels, posts, inbox and automations.</p>
            <button className="btn mt-4 bg-rose-600 text-white hover:bg-rose-700" onClick={destroy}>Delete workspace</button>
          </div>
        </div>
      </div>
    </>
  )
}
