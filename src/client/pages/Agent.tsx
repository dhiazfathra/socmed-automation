import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, CalendarCheck, Sparkles } from 'lucide-react'
import { api, type Channel } from '../lib/api'
import { useApi } from '../lib/hooks'
import { useApp } from '../main'
import { PageHeader, ProviderBadge, fmtDate } from '../components/ui'

type Planned = { id: string; content: string; scheduled_at: string }
const IDEAS = ['Grow followers for my coffee shop', 'Launch our new running shoe line', 'Share weekly dev tips about Go', 'Promote a weekend 20% sale']

export default function Agent() {
  const { data: channels } = useApi<Channel[]>('/channels')
  const { toast } = useApp()
  const [goal, setGoal] = useState('')
  const [days, setDays] = useState(7)
  const [perDay, setPerDay] = useState(1)
  const [hour, setHour] = useState(10)
  const [sel, setSel] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ source: string; posts: Planned[] } | null>(null)

  const run = async () => {
    setBusy(true)
    try { setResult(await api('/agent/plan', { body: { goal, days, perDay, hour, channelIds: sel, tzOffset: new Date().getTimezoneOffset() } })); toast('Plan created as drafts') }
    catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="AI Agent" subtitle="Give it a goal. It writes a content plan from your Knowledge and drops it on the calendar as drafts you review." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run() }}>
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-aqua text-white"><Bot size={22} /></div>
            <div><div className="font-semibold">Content planner</div><div className="text-xs text-zinc-500">Uses Claude when ANTHROPIC_API_KEY is set</div></div>
          </div>
          <div>
            <label className="label" htmlFor="goal">Goal</label>
            <textarea id="goal" className="input min-h-24" required value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="What should this week of posts achieve?" />
            <div className="mt-2 flex flex-wrap gap-1.5">{IDEAS.map((i) => <button type="button" key={i} onClick={() => setGoal(i)} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 hover:bg-brand-500/10 hover:text-brand-600 dark:bg-white/5 dark:text-zinc-400">{i}</button>)}</div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label" htmlFor="days">Days</label><input id="days" className="input" type="number" min={1} max={14} value={days} onChange={(e) => setDays(+e.target.value)} /></div>
            <div><label className="label" htmlFor="pd">Per day</label><input id="pd" className="input" type="number" min={1} max={3} value={perDay} onChange={(e) => setPerDay(+e.target.value)} /></div>
            <div><label className="label" htmlFor="hr">First hour</label><input id="hr" className="input" type="number" min={0} max={23} value={hour} onChange={(e) => setHour(+e.target.value)} /></div>
          </div>
          {!!channels?.length && (
            <div><span className="label">Target channels</span>
              <div className="flex flex-wrap gap-2">{channels.map((c) => {
                const on = sel.includes(c.id)
                return <button type="button" key={c.id} aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== c.id) : [...sel, c.id])} className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-sm ${on ? 'border-brand-500 bg-brand-500/10' : 'border-zinc-200 opacity-60 dark:border-white/10'}`}><ProviderBadge provider={c.provider} size={18} />{c.name}</button>
              })}</div>
            </div>
          )}
          <button className="btn-primary w-full" disabled={busy || !goal.trim()}><Sparkles size={16} />{busy ? 'Planning…' : `Plan ${days * perDay} posts`}</button>
        </form>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Plan</h2>
            {result && <Link to="/app/posts" className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400"><CalendarCheck size={14} />Open calendar</Link>}
          </div>
          {!result ? <p className="py-16 text-center text-sm text-zinc-500">Your plan appears here, one card per post.</p> : (
            <ol className="relative space-y-3 border-l border-dashed border-brand-500/40 pl-5">
              {result.posts.map((p) => (
                <li key={p.id} className="rise relative">
                  <span className="absolute -left-[26px] top-3 size-2.5 rounded-full bg-gradient-to-br from-brand-500 to-aqua ring-4 ring-white dark:ring-ink" />
                  <div className="text-xs font-semibold text-zinc-500">{fmtDate(p.scheduled_at)}</div>
                  <p className="mt-1 whitespace-pre-wrap rounded-xl bg-zinc-100 p-3 text-sm dark:bg-white/5">{p.content}</p>
                </li>
              ))}
              <li className="text-[11px] text-zinc-500">{result.source === 'claude' ? 'Written by Claude' : 'Template plan'} · saved as drafts</li>
            </ol>
          )}
        </div>
      </div>
    </>
  )
}
