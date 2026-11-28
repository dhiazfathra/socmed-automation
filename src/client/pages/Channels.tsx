import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Lock, Plug, Plus, Trash2 } from 'lucide-react'
import { PROVIDERS, type ProviderInfo } from '../../shared/providers'
import { api, type Channel } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { Empty, Modal, PageHeader, ProviderBadge } from '../components/ui'

export default function Channels() {
  const { data: channels, reload } = useApi<Channel[]>('/channels')
  const { toast } = useApp()
  const [picking, setPicking] = useState<ProviderInfo | null>(null)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const { data: prov } = useApi<{ oauth: Record<string, boolean> }>('/providers')
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const ok = params.get('connected'), bad = params.get('error')
    if (ok) toast(`Connected ${ok}`)
    if (bad) toast(bad, 'err')
    if (ok || bad) setParams({}, { replace: true })
  }, [params, setParams, toast])
  const ready = (p: ProviderInfo) => p.mode === 'direct' || !!prov?.oauth[p.id]
  const pick = (p: ProviderInfo) => {
    if (p.mode === 'oauth') { window.location.href = `/api/oauth/${p.id}/start`; return }
    setPicking(p); setVals({}); setErr(null)
  }

  const connect = async () => {
    if (!picking) return
    setBusy(true); setErr(null)
    try {
      const r = await api('/channels', { body: { provider: picking.id, credentials: vals } })
      toast(`Connected ${r.name}`); setPicking(null); setVals({}); reload()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const remove = async (c: Channel) => {
    if (!confirm(`Disconnect ${c.name}? Scheduled posts to it will fail.`)) return
    await api(`/channels/${c.id}`, { method: 'DELETE' }); toast('Disconnected'); reload()
  }

  return (
    <>
      <PageHeader title="Channels" subtitle="Connect the accounts Orbit can publish to. Credentials are encrypted at rest." />
      {channels && channels.length > 0 ? (
        <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {channels.map((c) => (
            <div key={c.id} className="card flex items-center gap-3 p-4">
              <ProviderBadge provider={c.provider} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{c.name}</div>
                <div className="truncate text-xs text-zinc-500">{c.handle}</div>
              </div>
              <button className="btn-ghost !p-2 text-rose-500" onClick={() => remove(c)} aria-label={`Disconnect ${c.name}`}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      ) : channels && (
        <div className="mb-10"><Empty icon={<Plug />} title="No channels yet" body="Pick a network below. Bluesky takes about 30 seconds with an app password." /></div>
      )}

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500">Add a channel</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROVIDERS.map((p) => (
          <button key={p.id} disabled={!ready(p)} onClick={() => pick(p)}
            className="card group flex items-center gap-3 p-4 text-left transition enabled:hover:-translate-y-0.5 enabled:hover:border-brand-500/40 disabled:opacity-60">
            <ProviderBadge provider={p.id} size={36} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{p.name}</div>
              <div className="truncate text-xs text-zinc-500">{ready(p) ? p.blurb : `Set ${p.id.toUpperCase()}_CLIENT_ID to enable`}</div>
            </div>
            {!ready(p) ? <Lock size={16} className="text-zinc-400" /> : <Plus size={18} className="text-brand-500 transition group-hover:rotate-90" />}
          </button>
        ))}
      </div>

      <Modal open={!!picking} onClose={() => setPicking(null)} title={`Connect ${picking?.name ?? ''}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); connect() }}>
          {picking?.fields.map((f) => (
            <div key={f.key}>
              <label className="label" htmlFor={f.key}>{f.label}</label>
              <input id={f.key} className="input" type={f.type ?? 'text'} placeholder={f.placeholder} value={vals[f.key] ?? ''}
                onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} autoComplete="off" />
              {f.help && <p className="mt-1 text-xs text-zinc-500">{f.help}</p>}
            </div>
          ))}
          {err && <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Verifying…' : 'Verify and connect'}</button>
        </form>
      </Modal>
    </>
  )
}
