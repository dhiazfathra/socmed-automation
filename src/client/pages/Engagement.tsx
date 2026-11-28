import { ExternalLink, Heart, MessageCircle, Repeat2, Sparkle } from 'lucide-react'
import { useApi } from '../lib/hooks'
import { Empty, PageHeader, ProviderBadge, fmtDate } from '../components/ui'

type Row = { provider: string; channel: string; content: string; url?: string; at: string; metrics: { likes: number; reposts: number; replies: number } | null }

export default function Engagement() {
  const { data, loading } = useApi<Row[]>('/engagement')
  const rows = data ?? []
  const sum = (k: 'likes' | 'reposts' | 'replies') => rows.reduce((a, r) => a + (r.metrics?.[k] ?? 0), 0)
  const ranked = [...rows].sort((a, b) => score(b) - score(a))

  return (
    <>
      <PageHeader title="Engagement" subtitle="Live likes, reposts and replies on what you've published (Bluesky and Mastodon)." />
      <div className="mb-4 grid grid-cols-3 gap-3">
        {([['Likes', 'likes', Heart], ['Reposts', 'reposts', Repeat2], ['Replies', 'replies', MessageCircle]] as const).map(([l, k, I]) => (
          <div key={k} className="card p-4"><I size={18} className="text-brand-500" /><div className="mt-2 text-2xl font-bold tabular-nums">{sum(k)}</div><div className="text-xs text-zinc-500">{l}</div></div>
        ))}
      </div>
      {loading && !data ? <p className="text-sm text-zinc-500">Fetching live metrics…</p> : rows.length === 0 ? (
        <Empty icon={<Sparkle />} title="No published posts yet" body="Publish to Bluesky or Mastodon and engagement shows here, refreshed on every visit." />
      ) : (
        <div className="space-y-2">
          {ranked.map((r, i) => (
            <div key={i} className="card flex items-center gap-3 p-4">
              <span className="w-6 text-center text-sm font-bold text-zinc-400">{i + 1}</span>
              <ProviderBadge provider={r.provider} size={28} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.content}</p><p className="text-xs text-zinc-500">{r.channel} · {fmtDate(r.at)}</p></div>
              {r.metrics ? (
                <div className="hidden gap-4 text-sm tabular-nums sm:flex">
                  <span className="flex items-center gap-1"><Heart size={14} className="text-rose-500" />{r.metrics.likes}</span>
                  <span className="flex items-center gap-1"><Repeat2 size={14} className="text-emerald-500" />{r.metrics.reposts}</span>
                  <span className="flex items-center gap-1"><MessageCircle size={14} className="text-sky-500" />{r.metrics.replies}</span>
                </div>
              ) : <span className="text-xs text-zinc-500">no metrics</span>}
              {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="btn-ghost !p-2" aria-label="Open post"><ExternalLink size={15} /></a>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

const score = (r: Row) => (r.metrics ? r.metrics.likes + 2 * r.metrics.reposts + 3 * r.metrics.replies : -1)
