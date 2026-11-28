import { useEffect, useState } from 'react'
import { CalendarClock, Image as ImageIcon, Send, Sparkles, Wand2 } from 'lucide-react'
import { providerById } from '../../shared/providers'
import { api, type Channel, type Post } from '../lib/api'
import { useApp } from '../main'
import { Modal, ProviderBadge } from './ui'
import { useApi } from '../lib/hooks'

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export default function Composer({ open, onClose, channels, post, defaultDate, onSaved }: {
  open: boolean; onClose: () => void; channels: Channel[]; post?: Post | null; defaultDate?: Date | null; onSaved: () => void
}) {
  const { toast } = useApp()
  const { data: snippets } = useApi<{ id: string; title: string; body: string; kind: string }[]>(open ? '/snippets' : null)
  const [content, setContent] = useState('')
  const [title, setTitle] = useState('')
  const [mediaUrl, setMediaUrl] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [ai, setAi] = useState({ open: false, prompt: '', tone: 'friendly', options: [] as string[], source: '' })

  useEffect(() => {
    if (!open) return
    setContent(post?.content ?? '')
    setTitle(post?.title ?? '')
    setMediaUrl(post?.media_url ?? '')
    setSelected(post ? post.targets.map((t) => t.channel_id) : channels.map((c) => c.id).slice(0, 1))
    const d = post?.scheduled_at ? new Date(post.scheduled_at) : defaultDate ?? new Date(Date.now() + 3600_000)
    setWhen(toLocalInput(d))
    setAi((a) => ({ ...a, open: false, options: [] }))
  }, [open, post, defaultDate, channels])

  const targets = channels.filter((c) => selected.includes(c.id))
  const over = targets.filter((c) => content.length > (providerById(c.provider)?.limit ?? 1e9))
  const needsTitle = targets.some((c) => c.provider === 'devto')

  const save = async (action: 'draft' | 'schedule' | 'now') => {
    setBusy(action)
    try {
      const body = { content, title: title || null, mediaUrl: mediaUrl || null, channelIds: selected, scheduledAt: when ? new Date(when).toISOString() : null, action }
      const r = await api(post ? `/posts/${post.id}` : '/posts', { method: post ? 'PUT' : 'POST', body })
      toast(action === 'now' ? `Publish result: ${r.status}` : action === 'schedule' ? 'Scheduled' : 'Draft saved', r.status === 'failed' ? 'err' : 'ok')
      onSaved(); onClose()
    } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(null) }
  }

  const generate = async () => {
    setBusy('ai')
    try {
      const r = await api('/ai/caption', { body: { prompt: ai.prompt || content, tone: ai.tone, provider: targets[0]?.provider } })
      setAi((a) => ({ ...a, options: r.options, source: r.source }))
    } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(null) }
  }

  return (
    <Modal open={open} onClose={onClose} title={post ? 'Edit post' : 'Create post'} wide>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div>
            <span className="label">Channels</span>
            {channels.length === 0 ? <p className="text-sm text-zinc-500">Connect a channel first to publish. You can still save drafts.</p> : (
              <div className="flex flex-wrap gap-2">
                {channels.map((c) => {
                  const on = selected.includes(c.id)
                  return (
                    <button key={c.id} type="button" aria-pressed={on}
                      onClick={() => setSelected(on ? selected.filter((x) => x !== c.id) : [...selected, c.id])}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-sm transition ${on ? 'border-brand-500 bg-brand-500/10' : 'border-zinc-200 opacity-60 hover:opacity-100 dark:border-white/10'}`}>
                      <ProviderBadge provider={c.provider} size={20} /><span className="max-w-[140px] truncate">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          {needsTitle && <div><label className="label" htmlFor="title">Title (DEV article)</label><input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="label !mb-0" htmlFor="content">Post</label>
              <div className="flex items-center gap-3">
                {!!snippets?.length && (
                  <select aria-label="Insert from Studio" className="rounded-lg bg-transparent text-xs font-semibold text-zinc-500 outline-none" value=""
                    onChange={(e) => { const sn = snippets.find((x) => x.id === e.target.value); if (sn) setContent((c) => (c ? c + '\n\n' + sn.body : sn.body)) }}>
                    <option value="">+ Studio</option>
                    {snippets.map((sn) => <option key={sn.id} value={sn.id}>{sn.kind}: {sn.title}</option>)}
                  </select>
                )}
                <button type="button" className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400" onClick={() => setAi((a) => ({ ...a, open: !a.open }))}>
                  <Sparkles size={14} /> AI assist
                </button>
              </div>
            </div>
            <textarea id="content" className="input min-h-44 resize-y leading-relaxed" placeholder="What's happening?" value={content} onChange={(e) => setContent(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-2">
              {targets.map((c) => {
                const lim = providerById(c.provider)?.limit ?? 0
                const pct = Math.min(1, content.length / lim)
                return (
                  <span key={c.id} className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium ${content.length > lim ? 'bg-rose-500/15 text-rose-600' : 'bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-400'}`}>
                    <ProviderBadge provider={c.provider} size={14} />
                    <svg viewBox="0 0 20 20" className="size-3.5 -rotate-90"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" /><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${pct * 50.3} 50.3`} /></svg>
                    {content.length}/{lim.toLocaleString()}
                  </span>
                )
              })}
            </div>
          </div>

          {ai.open && (
            <div className="rise rounded-2xl border border-brand-500/30 bg-brand-500/5 p-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className="input flex-1" placeholder="Describe the post, e.g. weekend 20% off on running shoes" value={ai.prompt} onChange={(e) => setAi({ ...ai, prompt: e.target.value })} />
                <select className="input sm:w-36" value={ai.tone} onChange={(e) => setAi({ ...ai, tone: e.target.value })} aria-label="Tone">
                  {['friendly', 'professional', 'playful', 'bold'].map((t) => <option key={t}>{t}</option>)}
                </select>
                <button type="button" className="btn-primary" onClick={generate} disabled={busy === 'ai' || !(ai.prompt || content)}><Wand2 size={16} />{busy === 'ai' ? '…' : 'Write'}</button>
              </div>
              {ai.options.length > 0 && (
                <div className="mt-3 space-y-2">
                  {ai.options.map((o, i) => (
                    <button key={i} type="button" onClick={() => setContent(o)} className="block w-full whitespace-pre-wrap rounded-xl bg-white p-3 text-left text-sm transition hover:ring-2 hover:ring-brand-500 dark:bg-white/5">{o}</button>
                  ))}
                  <p className="text-[11px] text-zinc-500">{ai.source === 'claude' ? 'Written by Claude' : 'Template suggestions (set ANTHROPIC_API_KEY for Claude)'} · tap one to use it</p>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="label" htmlFor="media"><ImageIcon size={12} className="mr-1 inline" />Image URL (optional)</label>
            <input id="media" className="input" type="url" placeholder="https://…" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="when"><CalendarClock size={12} className="mr-1 inline" />Publish at</label>
            <input id="when" className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          {over.length > 0 && <p className="text-sm text-rose-600">Too long for {over.map((c) => providerById(c.provider)?.name).join(', ')}.</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200/70 pt-4 dark:border-white/10">
            <button className="btn-ghost" onClick={() => save('draft')} disabled={!!busy || !content.trim()}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
            <button className="btn-outline" onClick={() => save('now')} disabled={!!busy || !content.trim() || !selected.length || over.length > 0}><Send size={15} />{busy === 'now' ? 'Publishing…' : 'Publish now'}</button>
            <button className="btn-primary" onClick={() => save('schedule')} disabled={!!busy || !content.trim() || !selected.length || over.length > 0 || !when}><CalendarClock size={15} />{busy === 'schedule' ? 'Scheduling…' : 'Schedule'}</button>
          </div>
        </div>

        <div>
          <span className="label">Preview</span>
          <div className="space-y-3">
            {(targets.length ? targets : [{ id: 'x', provider: 'bluesky', name: 'Your account', handle: '@you' } as Channel]).slice(0, 3).map((c) => (
              <div key={c.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-center gap-2">
                  <ProviderBadge provider={c.provider} size={32} />
                  <div className="min-w-0"><div className="truncate text-sm font-semibold">{c.name}</div><div className="truncate text-xs text-zinc-500">{c.handle}</div></div>
                </div>
                {title && c.provider === 'devto' && <p className="mt-3 font-bold">{title}</p>}
                <p className="mt-3 whitespace-pre-wrap break-words text-sm">{content || <span className="text-zinc-400">Your post appears here…</span>}</p>
                {mediaUrl && <img src={mediaUrl} alt="" className="mt-3 max-h-48 w-full rounded-xl object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
