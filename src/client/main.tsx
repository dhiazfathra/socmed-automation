import { StrictMode, createContext, useContext, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './styles.css'
import { useApi } from './lib/hooks'
import { Toast } from './components/ui'
import Shell from './components/Shell'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Channels from './pages/Channels'
import Posts from './pages/Posts'
import Inbox from './pages/Inbox'
import Automations from './pages/Automations'
import Analytics from './pages/Analytics'
import Settings from './pages/Settings'

type Me = { id: string; email: string; name: string; timezone: string }
type Ctx = { me: Me | null; reloadMe: () => Promise<void>; toast: (m: string, kind?: 'ok' | 'err') => void }
const AppCtx = createContext<Ctx>(null!)
export const useApp = () => useContext(AppCtx)

function Provider({ children }: { children: ReactNode }) {
  const { data: me, loading, reload } = useApi<Me>('/me')
  const [t, setT] = useState<{ m: string; k: 'ok' | 'err' } | null>(null)
  if (loading && !me) return <div className="grid min-h-dvh place-items-center"><div className="size-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
  return (
    <AppCtx.Provider value={{ me, reloadMe: reload, toast: (m, k = 'ok') => setT({ m, k }) }}>
      {children}
      <Toast msg={t?.m ?? null} kind={t?.k} onDone={() => setT(null)} />
    </AppCtx.Provider>
  )
}

function Private({ children }: { children: ReactNode }) {
  const { me } = useApp()
  return me ? <Shell>{children}</Shell> : <Navigate to="/login" replace />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Provider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/signup" element={<Auth mode="signup" />} />
          <Route path="/app" element={<Private><Home /></Private>} />
          <Route path="/app/channels" element={<Private><Channels /></Private>} />
          <Route path="/app/posts" element={<Private><Posts /></Private>} />
          <Route path="/app/inbox" element={<Private><Inbox /></Private>} />
          <Route path="/app/automations" element={<Private><Automations /></Private>} />
          <Route path="/app/analytics" element={<Private><Analytics /></Private>} />
          <Route path="/app/settings" element={<Private><Settings /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Provider>
    </BrowserRouter>
  </StrictMode>,
)
