import { Link } from 'react-router-dom'
import { ArrowRight, Bot, CalendarClock, Check, Inbox, Layers, Sparkles, Workflow } from 'lucide-react'
import { Logo } from '../components/Shell'
import { ProviderBadge } from '../components/ui'
import { PROVIDERS } from '../../shared/providers'
import { useApp } from '../main'
import { useTheme } from '../lib/hooks'

const FEATURES = [
  { icon: CalendarClock, title: 'Schedule everywhere', body: 'Write once, tailor per network, and drop it on a month, week or list calendar. Drag to reschedule.' },
  { icon: Inbox, title: 'One inbox', body: 'Mentions and replies from Bluesky and Mastodon land in one stream. Answer without switching tabs.' },
  { icon: Workflow, title: 'Reply automations', body: 'Keyword rules answer common questions for you, once per message, with the sender\'s handle filled in.' },
  { icon: Sparkles, title: 'AI captions', body: 'Describe the post and get three drafts sized to each network\'s character limit.' },
  { icon: Layers, title: 'Per-network checks', body: 'Live character counters for every target, so nothing gets cut off after you hit publish.' },
  { icon: Bot, title: 'Runs on its own', body: 'A cron tick publishes due posts and syncs the inbox, on Vercel or Cloudflare Workers.' },
]

export default function Landing() {
  const { me } = useApp()
  useTheme()
  const cta = me ? '/app' : '/signup'
  return (
    <div className="aurora min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          {!me && <Link to="/login" className="btn-ghost">Sign in</Link>}
          <Link to={cta} className="btn-primary">{me ? 'Open app' : 'Start free'}</Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 text-center sm:px-6 sm:pt-20">
        <div className="rise mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-600 dark:text-brand-400">
          <Sparkles size={14} /> Scheduling, inbox and automations in one place
        </div>
        <h1 className="rise mx-auto max-w-4xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
          Post everywhere.<br />
          <span className="font-serif font-normal italic grad-text">Reply</span> without the tab juggling.
        </h1>
        <p className="rise mx-auto mt-6 max-w-2xl text-base text-zinc-600 sm:text-lg dark:text-zinc-400">
          Orbit schedules posts across your networks, collects mentions into one inbox, and answers the repeat questions on its own. You handle the conversations that matter.
        </p>
        <div className="rise mt-8 flex flex-wrap justify-center gap-3">
          <Link to={cta} className="btn-primary !px-6 !py-3 text-base">Get started <ArrowRight size={18} /></Link>
          <a href="#features" className="btn-outline !px-6 !py-3 text-base">See features</a>
        </div>

        <div className="rise relative mx-auto mt-16 max-w-5xl">
          <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-r from-brand-500/30 via-fuchsia-500/20 to-aqua/30 blur-2xl" />
          <div className="card relative grid grid-cols-1 gap-4 p-4 text-left sm:grid-cols-[1.4fr_1fr] sm:p-6">
            <div>
              <div className="mb-3 flex min-w-0 items-center justify-between text-sm font-semibold"><span>This week</span><span className="text-xs text-zinc-500">Calendar</span></div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px]">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <div key={i} className="rounded-lg bg-zinc-100/80 p-1.5 dark:bg-white/5">
                    <div className="text-zinc-500">{d}</div>
                    <div className="font-semibold">{16 + i}</div>
                    {[0, 2, 4].includes(i) && <div className="mt-1 h-1.5 rounded-full bg-gradient-to-r from-brand-500 to-aqua" />}
                    {[1, 5].includes(i) && <div className="mt-1 h-1.5 rounded-full bg-emerald-400" />}
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2">
                {[['09:00', 'Weekend promo', 'bluesky'], ['12:30', 'How to care for leather shoes', 'mastodon'], ['19:00', 'New stock unboxing', 'telegram']].map(([t, s, p]) => (
                  <div key={t} className="flex items-center gap-3 rounded-xl bg-zinc-100/70 px-3 py-2 text-sm dark:bg-white/[0.04]">
                    <ProviderBadge provider={p} size={22} /><span className="text-xs text-zinc-500">{t}</span><span className="flex-1 truncate font-medium">{s}</span>
                    <span className="text-xs font-semibold text-emerald-500">✓ posted</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between text-sm font-semibold"><span>Inbox</span><span className="text-xs text-zinc-500">3 new</span></div>
              {[['@rina.bsky.social', 'Is size 42 still available?', 'bluesky'], ['@dev@fosstodon.org', 'Do you ship to Bandung?', 'mastodon']].map(([a, t, p]) => (
                <div key={a} className="mb-2 rounded-xl bg-zinc-100/70 p-3 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2 text-xs"><ProviderBadge provider={p} size={18} /><span className="font-semibold">{a}</span></div>
                  <p className="mt-1.5 text-sm">{t}</p>
                  <p className="mt-2 rounded-lg bg-brand-500/10 px-2 py-1 text-xs text-brand-600 dark:text-brand-400">⚡ Auto-replied by “stock question”</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Everything for the daily posting grind</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6 transition hover:-translate-y-0.5">
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-aqua text-white"><f.icon size={20} /></div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Networks</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-zinc-600 dark:text-zinc-400">Five connect in seconds with a token. The OAuth networks open up once you register a developer app for them.</p>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PROVIDERS.map((p) => (
            <div key={p.id} className="card flex items-center gap-3 p-3">
              <ProviderBadge provider={p.id} size={32} />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{p.name}</div>
                <div className={`text-[11px] font-medium ${p.mode === 'direct' ? 'text-emerald-500' : 'text-zinc-500'}`}>{p.mode === 'direct' ? <><Check size={11} className="inline" /> Ready</> : 'OAuth app'}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
        <div className="card relative overflow-hidden p-10 sm:p-14">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-600/20 via-fuchsia-500/10 to-aqua/20" />
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Your next post is two minutes away</h2>
          <p className="mx-auto mt-3 max-w-lg text-zinc-600 dark:text-zinc-400">Free to start. Connect a channel, write a post, pick a time.</p>
          <Link to={cta} className="btn-primary mt-8 !px-6 !py-3 text-base">Create your workspace <ArrowRight size={18} /></Link>
        </div>
      </section>

      <footer className="border-t border-zinc-200/70 py-8 text-center text-sm text-zinc-500 dark:border-white/[0.06]">
        Orbit · open-source social automation · Hono on Vercel & Cloudflare
      </footer>
    </div>
  )
}
