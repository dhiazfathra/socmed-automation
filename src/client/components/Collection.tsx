import { useState, type ReactNode } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { Empty, Modal, PageHeader } from './ui'

type Item = { id: string; title: string; body: string; kind?: string; created_at: string }

/** Shared CRUD list used by Studio (snippets) and Knowledge. */
export default function Collection({ path, title, subtitle, icon, emptyBody, kinds, bodyLabel, copyable }: {
  path: string; title: string; subtitle: string; icon: ReactNode; emptyBody: string
  kinds?: string[]; bodyLabel: string; copyable?: boolean
}) {
  const { data, reload } = useApi<Item[]>(path)
  const { toast } = useApp()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState('all')
  const [f, setF] = useState({ title: '', body: '', kind: kinds?.[0] ?? '' })
  const items = (data ?? []).filter((i) => kind === 'all' || i.kind === kind)

  const create = async () => {
    try { await api(path, { body: f }); setOpen(false); setF({ title: '', body: '', kind: kinds?.[0] ?? '' }); toast('Saved'); reload() }
    catch (e) { toast((e as Error).message, 'err') }
  }
  const del = async (i: Item) => { if (confirm(`Delete "${i.title}"?`)) { await api(`${path}/${i.id}`, { method: 'DELETE' }); reload() } }
  const copy = async (i: Item) => { try { await navigator.clipboard.writeText(i.body); toast('Copied') } catch { toast('Copy failed', 'err') } }

  return (
    <>
      <PageHeader title={title} subtitle={subtitle} actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} />Add</button>} />
      {kinds && (
        <div className="mb-4 flex gap-1 rounded-xl bg-zinc-100 p-1 sm:w-fit dark:bg-white/5">
          {['all', ...kinds].map((k) => <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-lg px-4 py-1.5 text-sm font-medium capitalize ${kind === k ? 'bg-white shadow dark:bg-white/10' : 'text-zinc-500'}`}>{k}</button>)}
        </div>
      )}
      {data && items.length === 0 ? <Empty icon={icon} title="Nothing here yet" body={emptyBody} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} />Add</button>} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <div key={i.id} className="card flex flex-col p-5">
              <div className="flex items-start gap-2">
                <h3 className="flex-1 font-semibold">{i.title}</h3>
                {i.kind && <span className="rounded-md bg-brand-500/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-brand-600 dark:text-brand-400">{i.kind}</span>}
              </div>
              <p className="mt-2 line-clamp-6 flex-1 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">{i.body}</p>
              <div className="mt-3 flex justify-end gap-1">
                {copyable && <button className="btn-ghost !p-2" onClick={() => copy(i)} aria-label="Copy"><Copy size={15} /></button>}
                <button className="btn-ghost !p-2 text-rose-500" onClick={() => del(i)} aria-label="Delete"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`Add to ${title}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create() }}>
          {kinds && <div><label className="label" htmlFor="ck">Type</label><select id="ck" className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></div>}
          <div><label className="label" htmlFor="ct">Title</label><input id="ct" className="input" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div><label className="label" htmlFor="cb">{bodyLabel}</label><textarea id="cb" className="input min-h-36" required value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></div>
          <button className="btn-primary w-full">Save</button>
        </form>
      </Modal>
    </>
  )
}
