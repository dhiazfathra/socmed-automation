import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, PenSquare, Plus, RotateCw, Trash2 } from 'lucide-react'
import { api, type Channel, type Post } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import Composer from '../components/Composer'
import { Empty, PageHeader, ProviderBadge, StatusPill, fmtDate, statusDot } from '../components/ui'

type View = 'month' | 'week' | 'list'
const DAY = 86400_000
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const mondayOf = (d: Date) => new Date(startOfDay(d).getTime() - ((d.getDay() + 6) % 7) * DAY)
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const postDate = (p: Post) => new Date(p.scheduled_at ?? p.published_at ?? p.created_at)

export default function Posts() {
  const { data: posts, reload } = useApi<Post[]>('/posts')
  const { data: channels } = useApi<Channel[]>('/channels')
  const { toast } = useApp()
  const [view, setView] = useState<View>(() => (window.innerWidth < 640 ? 'list' : 'month'))
  const [cursor, setCursor] = useState(new Date())
  const [status, setStatus] = useState('all')
  const [channel, setChannel] = useState('all')
  // ?compose=1 deep-links straight into the composer (used by Home and shareable links)
  const [editing, setEditing] = useState<{ post?: Post | null; date?: Date | null } | null>(() => (new URLSearchParams(location.search).has('compose') ? {} : null))

  const filtered = useMemo(() => (posts ?? []).filter((p) =>
    (status === 'all' || p.status === status) && (channel === 'all' || p.targets.some((t) => t.channel_id === channel))), [posts, status, channel])

  const days = useMemo(() => {
    if (view === 'week') return Array.from({ length: 7 }, (_, i) => new Date(mondayOf(cursor).getTime() + i * DAY))
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const start = mondayOf(first)
    return Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * DAY))
  }, [view, cursor])

  const shift = (dir: number) => {
    const d = new Date(cursor)
    if (view === 'week') d.setDate(d.getDate() + 7 * dir); else d.setMonth(d.getMonth() + dir)
    setCursor(d)
  }

  const onDrop = async (e: React.DragEvent, day: Date) => {
    e.preventDefault()
    const p = posts?.find((x) => x.id === e.dataTransfer.getData('text/plain'))
    if (!p) return
    const old = postDate(p)
    const next = new Date(day); next.setHours(old.getHours(), old.getMinutes())
    try { await api(`/posts/${p.id}/reschedule`, { method: 'PATCH', body: { scheduledAt: next.toISOString() } }); toast('Rescheduled'); reload() }
    catch (err) { toast((err as Error).message, 'err') }
  }

  const del = async (p: Post) => { if (!confirm('Delete this post?')) return; await api(`/posts/${p.id}`, { method: 'DELETE' }); toast('Deleted'); reload() }
  const retry = async (p: Post) => { const r = await api(`/posts/${p.id}/publish`, { method: 'POST' }); toast(`Result: ${r.status}`, r.status === 'failed' ? 'err' : 'ok'); reload() }

  const label = view === 'week'
    ? `${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
    : cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  return (
    <>
      <PageHeader title="Posts" subtitle="Plan, schedule and track everything you publish."
        actions={<button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} />Create post</button>} />

      <div className="card mb-4 flex flex-wrap items-center gap-2 p-2">
        <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-white/5" role="tablist">
          {(['month', 'week', 'list'] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition ${view === v ? 'bg-white shadow dark:bg-white/10' : 'text-zinc-500'}`}>{v}</button>
          ))}
        </div>
        {view !== 'list' && (
          <div className="flex items-center gap-1">
            <button className="btn-ghost !p-2" onClick={() => shift(-1)} aria-label="Previous"><ChevronLeft size={16} /></button>
            <button className="btn-ghost !px-2 !py-1.5 text-sm" onClick={() => setCursor(new Date())}>Today</button>
            <button className="btn-ghost !p-2" onClick={() => shift(1)} aria-label="Next"><ChevronRight size={16} /></button>
            <span className="ml-1 text-sm font-semibold">{label}</span>
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <select className="input !w-auto !py-1.5" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="all">All statuses</option>
            {['draft', 'scheduled', 'published', 'partial', 'failed'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="input !w-auto !py-1.5" value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Filter channel">
            <option value="all">All channels</option>
            {channels?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {view === 'list' ? (
        filtered.length === 0 ? <Empty icon={<PenSquare />} title="No posts here" body="Create a post and it shows up in this list and on the calendar." action={<button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} />Create post</button>} /> : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <div key={p.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <StatusPill status={p.status} /><span>{fmtDate(p.scheduled_at ?? p.published_at ?? p.created_at)}</span>
                  <div className="ml-auto flex gap-1">
                    {['failed', 'partial'].includes(p.status) && <button className="btn-ghost !p-1.5" onClick={() => retry(p)} aria-label="Retry"><RotateCw size={15} /></button>}
                    {!['published', 'publishing'].includes(p.status) && <button className="btn-ghost !p-1.5" onClick={() => setEditing({ post: p })} aria-label="Edit"><PenSquare size={15} /></button>}
                    <button className="btn-ghost !p-1.5 text-rose-500" onClick={() => del(p)} aria-label="Delete"><Trash2 size={15} /></button>
                  </div>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm">{p.content}</p>
                {p.targets.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.targets.map((t) => (
                      <span key={t.id} title={t.error ?? ''} className="flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2 py-1 text-xs dark:bg-white/5">
                        <ProviderBadge provider={t.provider} size={16} />{t.channel_name}
                        <span className={`size-1.5 rounded-full ${statusDot[t.status] ?? 'bg-zinc-400'}`} />
                        {t.external_url && <a href={t.external_url} target="_blank" rel="noreferrer" aria-label="Open post"><ExternalLink size={12} /></a>}
                      </span>
                    ))}
                  </div>
                )}
                {p.targets.some((t) => t.error) && <p className="mt-2 text-xs text-rose-500">{p.targets.find((t) => t.error)?.error}</p>}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="card overflow-x-auto scroll-thin p-2">
          <div className="grid min-w-[640px] grid-cols-7 gap-1">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">{d}</div>)}
            {days.map((d) => {
              const items = filtered.filter((p) => sameDay(postDate(p), d)).sort((a, b) => +postDate(a) - +postDate(b))
              const dim = view === 'month' && d.getMonth() !== cursor.getMonth()
              const today = sameDay(d, new Date())
              return (
                <div key={d.toISOString()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, d)}
                  onDoubleClick={() => { const at = new Date(d); at.setHours(10, 0); setEditing({ date: at }) }}
                  className={`group rounded-xl border border-transparent p-1.5 transition hover:border-brand-500/30 ${view === 'week' ? 'min-h-[22rem]' : 'min-h-28'} ${dim ? 'opacity-40' : ''} ${today ? 'bg-brand-500/5' : 'bg-zinc-50 dark:bg-white/[0.02]'}`}>
                  <div className="flex items-center justify-between px-1">
                    <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${today ? 'bg-brand-600 text-white' : ''}`}>{d.getDate()}</span>
                    <button className="opacity-0 transition group-hover:opacity-100" aria-label="Add post this day" onClick={() => { const at = new Date(d); at.setHours(10, 0); setEditing({ date: at }) }}><Plus size={14} /></button>
                  </div>
                  <div className="mt-1 space-y-1">
                    {items.slice(0, view === 'week' ? 12 : 3).map((p) => (
                      <button key={p.id} draggable={['draft', 'scheduled', 'failed'].includes(p.status)}
                        onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
                        onClick={() => setEditing({ post: p })}
                        className="flex w-full items-center gap-1.5 rounded-lg bg-white px-1.5 py-1 text-left text-[11px] shadow-sm ring-1 ring-zinc-200/70 transition hover:ring-brand-500 dark:bg-white/[0.06] dark:ring-white/5">
                        <span className={`size-1.5 shrink-0 rounded-full ${statusDot[p.status]}`} />
                        <span className="text-zinc-500">{postDate(p).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
                        <span className="truncate font-medium">{p.content}</span>
                      </button>
                    ))}
                    {items.length > (view === 'week' ? 12 : 3) && <div className="px-1 text-[11px] text-zinc-500">+{items.length - 3} more</div>}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="px-2 pt-2 text-[11px] text-zinc-500">Drag a card to reschedule · double-click a day to create</p>
        </div>
      )}

      <Composer open={!!editing} onClose={() => setEditing(null)} channels={channels ?? []} post={editing?.post} defaultDate={editing?.date} onSaved={reload} />
    </>
  )
}
