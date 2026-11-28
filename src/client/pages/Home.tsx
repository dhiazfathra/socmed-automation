import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, CheckCircle2, Circle, Inbox, Plug, Workflow } from 'lucide-react'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import type { Automation, Channel, InboxItem, Post } from '../lib/api'
import { ProviderBadge, StatusPill, fmtDate } from '../components/ui'

export default function Home() {
  const { me } = useApp()
  const { data: channels } = useApi<Channel[]>('/channels')
  const { data: posts } = useApi<Post[]>('/posts')
  const { data: inbox } = useApi<InboxItem[]>('/inbox')
  const { data: autos } = useApi<Automation[]>('/automations')
  const upcoming = (posts ?? []).filter((p) => p.status === 'scheduled').sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!)).slice(0, 5)
  const open = (inbox ?? []).filter((i) => !i.replied)
  const steps = [
    { done: !!channels?.length, label: 'Connect a channel', to: '/app/channels' },
    { done: !!posts?.length, label: 'Create your first post', to: '/app/posts' },
    { done: !!autos?.length, label: 'Add a reply automation', to: '/app/automations' },
  ]
  const hour = new Date().getHours()

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, <span className="font-serif font-normal italic grad-text">{me?.name}</span>
      </h1>
      <p className="mt-1 text-sm text-zinc-500">Here's what's lined up.</p>

      {steps.some((s) => !s.done) && (
        <div className="card mt-6 p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Get set up</h2><span className="text-xs text-zinc-500">{steps.filter((s) => s.done).length}/3</span></div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"><div className="h-full bg-gradient-to-r from-brand-500 to-aqua transition-all" style={{ width: `${(steps.filter((s) => s.done).length / 3) * 100}%` }} /></div>
          <div className="grid gap-2 sm:grid-cols-3">
            {steps.map((s) => (
              <Link key={s.label} to={s.to} className="flex items-center gap-2 rounded-xl bg-zinc-100/70 px-3 py-2.5 text-sm font-medium transition hover:bg-zinc-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]">
                {s.done ? <CheckCircle2 size={18} className="text-emerald-500" /> : <Circle size={18} className="text-zinc-400" />}
                <span className={s.done ? 'text-zinc-500 line-through' : ''}>{s.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Plug, label: 'Channels', v: channels?.length ?? 0, to: '/app/channels' },
          { icon: CalendarClock, label: 'Scheduled', v: (posts ?? []).filter((p) => p.status === 'scheduled').length, to: '/app/posts' },
          { icon: Inbox, label: 'Open messages', v: open.length, to: '/app/inbox' },
          { icon: Workflow, label: 'Active rules', v: (autos ?? []).filter((a) => a.enabled).length, to: '/app/automations' },
        ].map((t) => (
          <Link key={t.label} to={t.to} className="card group p-4 transition hover:-translate-y-0.5">
            <t.icon size={18} className="text-brand-500" />
            <div className="mt-3 text-3xl font-bold tabular-nums">{t.v}</div>
            <div className="text-xs text-zinc-500">{t.label}</div>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Up next</h2><Link to="/app/posts" className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400">Calendar <ArrowRight size={12} /></Link></div>
          {upcoming.length === 0 ? <p className="py-6 text-center text-sm text-zinc-500">Nothing scheduled. <Link to="/app/posts?compose=1" className="font-semibold text-brand-600 dark:text-brand-400">Plan a post</Link></p> : (
            <ul className="space-y-2">
              {upcoming.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl bg-zinc-100/70 px-3 py-2.5 dark:bg-white/[0.04]">
                  <div className="flex -space-x-1.5">{p.targets.slice(0, 3).map((t) => <ProviderBadge key={t.id} provider={t.provider} size={22} />)}</div>
                  <span className="flex-1 truncate text-sm font-medium">{p.content}</span>
                  <span className="whitespace-nowrap text-xs text-zinc-500">{fmtDate(p.scheduled_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Recent activity</h2><Link to="/app/inbox" className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400">Inbox <ArrowRight size={12} /></Link></div>
          {(posts ?? []).length === 0 ? <p className="py-6 text-center text-sm text-zinc-500">Your published posts show up here.</p> : (
            <ul className="space-y-2">
              {(posts ?? []).slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl bg-zinc-100/70 px-3 py-2.5 dark:bg-white/[0.04]">
                  <StatusPill status={p.status} /><span className="flex-1 truncate text-sm">{p.content}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
