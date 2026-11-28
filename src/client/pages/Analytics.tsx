import { BarChart3 } from 'lucide-react'
import { useApi } from '../lib/hooks'
import { Empty, PageHeader, ProviderBadge } from '../components/ui'

type A = {
  byStatus: { status: string; n: number }[]
  byChannel: { provider: string; name: string; n: number; ok: number; failed: number }[]
  byDay: { d: string; n: number }[]
  inbox: { n: number; replied: number }
  automationRuns: number
}

export default function Analytics() {
  const { data } = useApi<A>('/analytics')
  if (!data) return <PageHeader title="Analytics" />
  const count = (s: string) => Number(data.byStatus.find((x) => x.status === s)?.n ?? 0)
  const total = data.byStatus.reduce((a, b) => a + Number(b.n), 0)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 86400_000).toISOString().slice(0, 10)
    return { d, n: Number(data.byDay.find((x) => x.d === d)?.n ?? 0) }
  })
  const max = Math.max(1, ...days.map((d) => d.n))
  const tiles = [
    ['Posts', total], ['Published', count('published')], ['Scheduled', count('scheduled')],
    ['Inbox items', Number(data.inbox?.n ?? 0)], ['Replied', Number(data.inbox?.replied ?? 0)], ['Auto-replies', Number(data.automationRuns)],
  ] as const
  const deliveries = data.byChannel.reduce((a, c) => a + Number(c.n), 0)
  const delivered = data.byChannel.reduce((a, c) => a + Number(c.ok ?? 0), 0)

  return (
    <>
      <PageHeader title="Analytics" subtitle="Publishing and engagement activity across your workspace." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([k, v]) => (
          <div key={k} className="card p-4"><div className="text-xs font-medium text-zinc-500">{k}</div><div className="mt-1 text-2xl font-bold tabular-nums">{v}</div></div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-baseline justify-between"><h2 className="font-semibold">Posts per day</h2><span className="text-xs text-zinc-500">Last 30 days</span></div>
          <div className="flex h-44 items-end gap-[3px]" role="img" aria-label="Posts per day, last 30 days">
            {days.map((d) => (
              <div key={d.d} className="group relative flex-1">
                <div className="w-full rounded-t-[3px] bg-gradient-to-t from-brand-600 to-aqua transition group-hover:brightness-125" style={{ height: `${Math.max(d.n ? 6 : 2, (d.n / max) * 168)}px`, opacity: d.n ? 1 : 0.2 }} />
                <div className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] text-white group-hover:block">{d.d.slice(5)} · {d.n}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-zinc-500"><span>{days[0].d.slice(5)}</span><span>today</span></div>
        </div>

        <div className="card p-5">
          <h2 className="mb-1 font-semibold">Delivery success</h2>
          <p className="mb-4 text-xs text-zinc-500">{delivered} of {deliveries} channel deliveries succeeded</p>
          {data.byChannel.length === 0 ? <Empty icon={<BarChart3 />} title="No channels" body="Connect one to see per-channel stats." /> : (
            <div className="space-y-3">
              {data.byChannel.map((c) => {
                const pct = Number(c.n) ? Math.round((Number(c.ok ?? 0) / Number(c.n)) * 100) : 0
                return (
                  <div key={c.name + c.provider}>
                    <div className="mb-1 flex items-center gap-2 text-sm"><ProviderBadge provider={c.provider} size={18} /><span className="flex-1 truncate">{c.name}</span><span className="tabular-nums text-zinc-500">{c.ok ?? 0}/{c.n}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-aqua" style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
