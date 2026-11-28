import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, BookOpen, Bot, CalendarDays, Heart, Home, Inbox, LayoutGrid, LogOut, Moon, Palette, Plug, Search, Settings, Sun, Workflow, X } from 'lucide-react'
import { useApp } from '../main'
import { useTheme } from '../lib/hooks'
import { api } from '../lib/api'

const GROUPS = [
  { title: '', items: [
    { to: '/app', label: 'Home', icon: Home, end: true },
    { to: '/app/posts', label: 'Posts', icon: CalendarDays },
    { to: '/app/inbox', label: 'Inbox', icon: Inbox },
  ] },
  { title: 'Grow', items: [
    { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/app/engagement', label: 'Engagement', icon: Heart },
    { to: '/app/research', label: 'Research', icon: Search },
  ] },
  { title: 'Create', items: [
    { to: '/app/agent', label: 'AI Agent', icon: Bot },
    { to: '/app/studio', label: 'Studio', icon: Palette },
    { to: '/app/knowledge', label: 'Knowledge', icon: BookOpen },
    { to: '/app/automations', label: 'Automations', icon: Workflow },
  ] },
  { title: 'Workspace', items: [
    { to: '/app/channels', label: 'Channels', icon: Plug },
    { to: '/app/settings', label: 'Settings', icon: Settings },
  ] },
]
const NAV = GROUPS.flatMap((g) => g.items)
const MOBILE = ['/app', '/app/posts', '/app/inbox', '/app/agent']

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className="text-lg">Orbit</span>
    </span>
  )
}

export default function Shell({ children }: { children: ReactNode }) {
  const { me, reloadMe } = useApp()
  const { dark, toggle } = useTheme()
  const nav = useNavigate()
  const loc = useLocation()
  const [more, setMore] = useState(false)
  useEffect(() => setMore(false), [loc.pathname])
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); await reloadMe(); nav('/') }
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive
      ? 'bg-gradient-to-r from-brand-500/15 to-transparent text-brand-600 dark:text-brand-400'
      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/5'}`

  return (
    <div className="aurora min-h-dvh">
      {/* desktop / tablet sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-zinc-200/70 bg-white/60 p-4 backdrop-blur-xl lg:flex dark:border-white/[0.06] dark:bg-black/20">
        <div className="px-2 py-2"><Logo /></div>
        <nav className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto scroll-thin">
          {GROUPS.map((g) => (
            <div key={g.title} className="mb-2">
              {g.title && <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">{g.title}</div>}
              {g.items.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={link}><n.icon size={18} />{n.label}</NavLink>)}
            </div>
          ))}
        </nav>
        <div className="card flex items-center gap-3 p-3">
          <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-aqua text-sm font-bold text-white">{me?.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{me?.name}</div>
            <div className="truncate text-xs text-zinc-500">{me?.email}</div>
          </div>
          <button className="btn-ghost !p-1.5" onClick={toggle} aria-label="Toggle theme">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button className="btn-ghost !p-1.5" onClick={logout} aria-label="Sign out"><LogOut size={16} /></button>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/70 bg-white/70 px-4 py-3 backdrop-blur-xl lg:hidden dark:border-white/[0.06] dark:bg-ink/70">
        <Logo />
        <div className="flex gap-1">
          <button className="btn-ghost !p-2" onClick={toggle} aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <NavLink to="/app/settings" className="btn-ghost !p-2" aria-label="Settings"><Settings size={18} /></NavLink>
          <button className="btn-ghost !p-2" onClick={logout} aria-label="Sign out"><LogOut size={18} /></button>
        </div>
      </header>

      <main className="px-4 pb-28 pt-6 sm:px-6 lg:ml-64 lg:px-10 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl rise">{children}</div>
      </main>

      {/* mobile + tablet bottom nav */}
      <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 rounded-2xl border border-zinc-200/70 bg-white/85 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-zinc-900/85">
        {NAV.filter((n) => MOBILE.includes(n.to)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium ${isActive ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400' : 'text-zinc-500'}`}>
            <n.icon size={19} />{n.label}
          </NavLink>
        ))}
        <button onClick={() => setMore(true)} aria-expanded={more} className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium ${more || !MOBILE.includes(loc.pathname) ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400' : 'text-zinc-500'}`}>
          <LayoutGrid size={19} />More
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" onClick={() => setMore(false)}>
          <div role="dialog" aria-label="All sections" onClick={(e) => e.stopPropagation()} className="rise absolute inset-x-3 bottom-3 rounded-3xl border border-zinc-200/70 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between"><span className="font-semibold">All sections</span><button className="btn-ghost !p-1.5" onClick={() => setMore(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end}
                  className={({ isActive }) => `flex flex-col items-center gap-1.5 rounded-2xl p-3 text-xs font-medium ${isActive ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400' : 'bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-300'}`}>
                  <n.icon size={20} />{n.label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
