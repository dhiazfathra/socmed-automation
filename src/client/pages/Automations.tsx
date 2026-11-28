import { useState } from 'react'
import { Plus, Trash2, Workflow, Zap } from 'lucide-react'
import { api, type Automation, type Channel } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { Empty, Modal, PageHeader } from '../components/ui'
import { providerById } from '../../shared/providers'

const PRESETS = [
  { name: 'Price question', keyword: 'price, how much, harga', reply: 'Hi {author}! Prices are on our site, and we just sent the link in our bio 🙏' },
  { name: 'Shipping question', keyword: 'ship, shipping, ongkir, deliver', reply: 'Hi {author}, we ship nationwide in 2–4 days. DM us your city for an exact quote!' },
  { name: 'Thank-you', keyword: 'thanks, thank you, love', reply: 'Thank you {author}! 💜' },
]

export default function Automations() {
  const { data, reload } = useApi<Automation[]>('/automations')
  const { data: channels } = useApi<Channel[]>('/channels')
  const { toast } = useApp()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', keyword: '', reply: '', channelId: '' })
  const inboxChannels = (channels ?? []).filter((c) => providerById(c.provider)?.inbox)

  const create = async () => {
    try { await api('/automations', { body: f }); toast('Automation created'); setOpen(false); setF({ name: '', keyword: '', reply: '', channelId: '' }); reload() }
    catch (e) { toast((e as Error).message, 'err') }
  }
  const toggle = async (a: Automation) => { await api(`/automations/${a.id}`, { method: 'PATCH', body: { enabled: !a.enabled } }); reload() }
  const del = async (a: Automation) => { if (confirm(`Delete "${a.name}"?`)) { await api(`/automations/${a.id}`, { method: 'DELETE' }); reload() } }

  return (
    <>
      <PageHeader title="Automations" subtitle="Auto-reply to mentions that contain a keyword. Each message gets at most one automatic reply."
        actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} />New rule</button>} />
      {data && data.length === 0 ? (
        <Empty icon={<Workflow />} title="No rules yet" body="Start from a preset below or write your own." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.map((a) => (
            <div key={a.id} className="card p-5">
              <div className="flex items-start gap-3">
                <div className={`grid size-10 place-items-center rounded-xl ${a.enabled ? 'bg-gradient-to-br from-brand-500 to-aqua text-white' : 'bg-zinc-200 text-zinc-500 dark:bg-white/10'}`}><Zap size={18} /></div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{a.name}</div>
                  <div className="mt-0.5 text-xs text-zinc-500">{a.runs} replies sent · {a.channel_id ? (channels?.find((c) => c.id === a.channel_id)?.name ?? 'channel') : 'all channels'}</div>
                </div>
                <button role="switch" aria-checked={!!a.enabled} aria-label="Enabled" onClick={() => toggle(a)}
                  className={`relative h-6 w-11 rounded-full transition ${a.enabled ? 'bg-brand-600' : 'bg-zinc-300 dark:bg-white/15'}`}>
                  <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${a.enabled ? 'left-[22px]' : 'left-0.5'}`} />
                </button>
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div><span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">When text contains</span>
                  <div className="mt-1 flex flex-wrap gap-1">{a.keyword.split(',').map((k) => <span key={k} className="rounded-md bg-brand-500/10 px-2 py-0.5 text-xs font-medium text-brand-600 dark:text-brand-400">{k.trim()}</span>)}</div></div>
                <div><span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Reply</span><p className="mt-1 rounded-xl bg-zinc-100 p-3 dark:bg-white/5">{a.reply}</p></div>
              </div>
              <div className="mt-3 flex justify-end"><button className="btn-ghost !p-2 text-rose-500" onClick={() => del(a)} aria-label="Delete rule"><Trash2 size={15} /></button></div>
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-wider text-zinc-500">Presets</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button key={p.name} className="card p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-500/40" onClick={() => { setF({ ...p, channelId: '' }); setOpen(true) }}>
            <div className="font-semibold">{p.name}</div><p className="mt-1 line-clamp-2 text-xs text-zinc-500">{p.keyword}</p>
          </button>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New automation">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create() }}>
          <div><label className="label" htmlFor="an">Name</label><input id="an" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="ak">Keywords (comma separated, * for any)</label><input id="ak" className="input" required value={f.keyword} onChange={(e) => setF({ ...f, keyword: e.target.value })} /></div>
          <div><label className="label" htmlFor="ar">Reply · use {'{author}'} for the handle</label><textarea id="ar" className="input min-h-24" required value={f.reply} onChange={(e) => setF({ ...f, reply: e.target.value })} /></div>
          <div><label className="label" htmlFor="ac">Channel</label>
            <select id="ac" className="input" value={f.channelId} onChange={(e) => setF({ ...f, channelId: e.target.value })}>
              <option value="">All inbox channels</option>
              {inboxChannels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <button className="btn-primary w-full">Create rule</button>
        </form>
      </Modal>
    </>
  )
}
