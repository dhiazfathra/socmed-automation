import { useState } from 'react'
import { ExternalLink, Heart, Repeat2, Search, TrendingUp } from 'lucide-react'
import { api } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { PageHeader, ProviderBadge, fmtDate } from '../components/ui'

type Trends = { bluesky: { topic: string; link: string }[]; mastodon: { tag: string; url: string; uses: number }[] }
type Hit = { author: string; text: string; url: string; likes: number; reposts: number; replies: number; at: string }

export default function Research() {
  const { data } = useApi<Trends>('/research/trends')
  const { toast } = useApp()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [busy, setBusy] = useState(false)

  const search = async (term = q) => {
    if (!term.trim()) return
    setQ(term); setBusy(true)
    try { setHits(await api(`/research/search?q=${encodeURIComponent(term)}`)) } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) }
  }
  const max = Math.max(1, ...(data?.mastodon ?? []).map((t) => t.uses))

  return (
    <>
      <PageHeader title="Research" subtitle="What people are talking about right now, from public Bluesky and Mastodon data." />
      <form className="card mb-6 flex gap-2 p-2" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input className="input !border-0 !bg-transparent pl-9 !ring-0" placeholder="Search a hashtag, e.g. coffee" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Hashtag" />
        </div>
        <button className="btn-primary" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </form>

      {hits && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500">Top posts for #{q.replace(/^#/, '')}</h2>
          {hits.length === 0 ? <p className="text-sm text-zinc-500">No recent public posts with that tag.</p> : (
            <div className="grid gap-3 md:grid-cols-2">
              {hits.slice(0, 12).map((h) => (
                <a key={h.url} href={h.url} target="_blank" rel="noreferrer" className="card block p-4 transition hover:border-brand-500/40">
                  <div className="flex items-center gap-2 text-xs"><ProviderBadge provider="mastodon" size={18} /><span className="truncate font-semibold">{h.author}</span><span className="ml-auto text-zinc-500">{fmtDate(h.at)}</span></div>
                  <p className="mt-2 line-clamp-4 text-sm">{h.text}</p>
                  <div className="mt-3 flex gap-4 text-xs text-zinc-500"><span className="flex items-center gap-1"><Heart size={13} />{h.likes}</span><span className="flex items-center gap-1"><Repeat2 size={13} />{h.reposts}</span></div>
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><ProviderBadge provider="bluesky" size={22} />Trending on Bluesky</h2>
          {!data ? <p className="text-sm text-zinc-500">Loading…</p> : data.bluesky.length === 0 ? <p className="text-sm text-zinc-500">Trends unavailable right now.</p> : (
            <div className="flex flex-wrap gap-2">
              {data.bluesky.map((t) => (
                <a key={t.topic} href={t.link} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-full bg-sky-500/10 px-3 py-1.5 text-sm font-medium text-sky-700 transition hover:bg-sky-500/20 dark:text-sky-300">
                  {t.topic}<ExternalLink size={12} />
                </a>
              ))}
            </div>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><ProviderBadge provider="mastodon" size={22} />Trending hashtags on Mastodon</h2>
          {!data ? <p className="text-sm text-zinc-500">Loading…</p> : (
            <ul className="space-y-2">
              {data.mastodon.slice(0, 12).map((t) => (
                <li key={t.tag}>
                  <button className="group w-full text-left" onClick={() => search(t.tag)}>
                    <div className="flex items-center justify-between text-sm"><span className="font-medium group-hover:text-brand-500">#{t.tag}</span><span className="flex items-center gap-1 text-xs tabular-nums text-zinc-500"><TrendingUp size={12} />{t.uses.toLocaleString()} uses / 7d</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-aqua" style={{ width: `${(t.uses / max) * 100}%` }} /></div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
