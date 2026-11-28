import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { providerById } from '../../shared/providers'

export function ProviderBadge({ provider, size = 28 }: { provider: string; size?: number }) {
  const p = providerById(provider)
  return (
    <span
      aria-label={p?.name ?? provider}
      className="inline-grid shrink-0 place-items-center rounded-lg font-bold text-white ring-1 ring-white/10"
      style={{ width: size, height: size, background: p?.color ?? '#555', fontSize: size * 0.42 }}
    >
      {(p?.name ?? provider).slice(0, 1)}
    </span>
  )
}

const STATUS: Record<string, string> = {
  draft: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300',
  scheduled: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  publishing: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  published: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  partial: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  failed: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  pending: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300',
}
export const statusDot: Record<string, string> = {
  draft: 'bg-zinc-400', scheduled: 'bg-sky-400', publishing: 'bg-amber-400',
  published: 'bg-emerald-400', partial: 'bg-orange-400', failed: 'bg-rose-400',
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS[status] ?? STATUS.draft}`}>{status}</span>
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  // portal: the page wrapper animates with a transform, which would trap position:fixed
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`rise card h-dvh w-full overflow-y-auto scroll-thin rounded-none bg-white sm:h-auto sm:max-h-[92vh] sm:rounded-2xl dark:bg-zinc-900 ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200/70 bg-inherit px-5 py-4 dark:border-white/10">
          <h2 className="text-base font-semibold">{title}</h2>
          <button className="btn-ghost !p-1.5" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500/20 to-aqua/20 text-brand-500">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Toast({ msg, kind = 'ok', onDone }: { msg: string | null; kind?: 'ok' | 'err'; onDone: () => void }) {
  useEffect(() => { if (msg) { const t = setTimeout(onDone, 3500); return () => clearTimeout(t) } }, [msg, onDone])
  if (!msg) return null
  return (
    <div role="status" className={`rise fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-xl lg:bottom-6 ${kind === 'ok' ? 'bg-zinc-900 dark:bg-zinc-700' : 'bg-rose-600'}`}>
      {msg}
    </div>
  )
}

export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
