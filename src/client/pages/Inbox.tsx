import { useMemo, useState } from 'react'
import { CheckCheck, ExternalLink, Inbox as InboxIcon, RefreshCw, Send } from 'lucide-react'
import { api, type InboxItem } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { Empty, PageHeader, ProviderBadge, fmtDate } from '../components/ui'

export default function Inbox() {
  const { data, reload } = useApi<InboxItem[]>('/inbox')
  const { toast } = useApp()
  const [tab, setTab] = useState<'all' | 'open' | 'replied'>('all')
  const [active, setActive] = useState<InboxItem | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const items = useMemo(() => (data ?? []).filter((i) => tab === 'all' || (tab === 'open' ? !i.replied : i.replied)), [data, tab])

  const sync = async () => {
    setBusy(true)
    try {
      const r = await api('/inbox/sync', { method: 'POST' })
      toast(r.errors.length ? r.errors[0] : `${r.added} new · ${r.replied} auto-replied`, r.errors.length ? 'err' : 'ok')
      reload()
    } finally { setBusy(false) }
  }
  const send = async () => {
    if (!active) return
    setBusy(true)
    try { await api(`/inbox/${active.id}/reply`, { body: { text: reply } }); toast('Reply sent'); setReply(''); setActive({ ...active, replied: 1 }); reload() }
    catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Inbox" subtitle="Mentions and replies from Bluesky and Mastodon."
        actions={<button className="btn-outline" onClick={sync} disabled={busy}><RefreshCw size={16} className={busy ? 'animate-spin' : ''} />Sync now</button>} />
      <div className="mb-4 flex gap-1 rounded-xl bg-zinc-100 p-1 sm:w-fit dark:bg-white/5">
        {(['all', 'open', 'replied'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-lg px-4 py-1.5 text-sm font-medium capitalize ${tab === t ? 'bg-white shadow dark:bg-white/10' : 'text-zinc-500'}`}>{t}</button>
        ))}
      </div>
      {items.length === 0 ? (
        <Empty icon={<InboxIcon />} title="Inbox zero" body="Connect Bluesky or Mastodon, then sync. New mentions also arrive on every cron tick." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className={`space-y-2 ${active ? 'hidden lg:block' : ''}`}>
            {items.map((i) => (
              <button key={i.id} onClick={() => { setActive(i); setReply('') }}
                className={`card block w-full p-4 text-left transition hover:border-brand-500/40 ${active?.id === i.id ? '!border-brand-500' : ''}`}>
                <div className="flex items-center gap-2 text-xs">
                  <ProviderBadge provider={i.provider} size={20} />
                  <span className="truncate font-semibold">{i.author}</span>
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 capitalize text-zinc-500 dark:bg-white/5">{i.kind}</span>
                  {i.replied ? <CheckCheck size={14} className="ml-auto text-emerald-500" aria-label="Replied" /> : <span className="ml-auto size-2 rounded-full bg-brand-500" aria-label="Open" />}
                </div>
                <p className="mt-2 line-clamp-2 text-sm">{i.text}</p>
                <p className="mt-1 text-[11px] text-zinc-500">{fmtDate(i.received_at)} · {i.channel_name}</p>
              </button>
            ))}
          </div>
          {active && (
            <div className="card rise h-fit p-5 lg:sticky lg:top-6">
              <button className="btn-ghost mb-2 !px-2 !py-1 text-xs lg:hidden" onClick={() => setActive(null)}>← Back</button>
              <div className="flex items-center gap-3">
                <ProviderBadge provider={active.provider} size={36} />
                <div className="min-w-0"><div className="truncate font-semibold">{active.author}</div><div className="text-xs text-zinc-500">{fmtDate(active.received_at)} · {active.channel_name}</div></div>
                {active.url && <a className="btn-ghost ml-auto !p-2" href={active.url} target="_blank" rel="noreferrer" aria-label="Open original"><ExternalLink size={16} /></a>}
              </div>
              <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-zinc-100 p-4 text-sm dark:bg-white/5">{active.text}</p>
              <label className="label mt-5" htmlFor="reply">Your reply</label>
              <textarea id="reply" className="input min-h-28" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={`Reply to ${active.author}`} />
              <div className="mt-3 flex justify-end"><button className="btn-primary" onClick={send} disabled={busy || !reply.trim()}><Send size={15} />Send reply</button></div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
