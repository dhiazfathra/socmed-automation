import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Shell'
import { api } from '../lib/api'
import { useApp } from '../main'
import { useTheme } from '../lib/hooks'

export default function Auth({ mode }: { mode: 'login' | 'signup' }) {
  const { me, reloadMe } = useApp()
  useTheme()
  const nav = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (me) return <Navigate to="/app" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      await api(`/auth/${mode}`, { body: form })
      await reloadMe()
      nav(mode === 'signup' ? '/app/channels' : '/app')
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="aurora grid min-h-dvh place-items-center px-4 py-10">
      <div className="rise w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center"><Logo /></Link>
        <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
          <div>
            <h1 className="text-xl font-bold">{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h1>
            <p className="mt-1 text-sm text-zinc-500">{mode === 'login' ? 'Sign in to keep posting.' : 'Free, no card needed.'}</p>
          </div>
          {mode === 'signup' && (
            <div><label className="label" htmlFor="name">Name</label><input id="name" className="input" value={form.name} onChange={set('name')} autoComplete="name" /></div>
          )}
          <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></div>
          <div><label className="label" htmlFor="pw">Password</label><input id="pw" className="input" type="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></div>
          {err && <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <p className="text-center text-sm text-zinc-500">
            {mode === 'login' ? <>New here? <Link className="font-semibold text-brand-600 dark:text-brand-400" to="/signup">Create an account</Link></>
              : <>Have an account? <Link className="font-semibold text-brand-600 dark:text-brand-400" to="/login">Sign in</Link></>}
          </p>
        </form>
      </div>
    </div>
  )
}
