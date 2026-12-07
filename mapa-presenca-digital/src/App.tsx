import { useEffect, useState } from 'react'
import { auth, isDemo, type User } from './lib/store'
import { DataProvider, useData } from './lib/data'
import { Icon, Logo, Modal, Field, Toaster, toast } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Editorial from './pages/Editorial'
import Planner from './pages/Planner'
import Reminders from './pages/Reminders'
import Scripts from './pages/Scripts'
import Copys from './pages/Copys'
import Ideas from './pages/Ideas'
import { useReminderNotifications } from './pages/Reminders'

export type Tab = 'painel' | 'linha-editorial' | 'planejamento' | 'lembretes' | 'roteiros' | 'copys' | 'ideias'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'painel', label: 'Painel', icon: 'home' },
  { id: 'linha-editorial', label: 'Linha editorial', icon: 'compass' },
  { id: 'planejamento', label: 'Planejamento', icon: 'calendar' },
  { id: 'lembretes', label: 'Lembretes', icon: 'bell' },
  { id: 'roteiros', label: 'Roteiros', icon: 'film' },
  { id: 'copys', label: 'Copys', icon: 'pen' },
  { id: 'ideias', label: 'Banco de ideias', icon: 'bulb' },
]

const readTab = (): Tab => {
  const h = window.location.hash.replace('#/', '').replace('#', '') as Tab
  return TABS.some((t) => t.id === h) ? h : 'painel'
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    auth.current().then((u) => {
      setUser(u)
      setReady(true)
    })
    return auth.onChange((u, e) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true)
      setUser(u)
    })
  }, [])

  if (!ready) return <div className="splash">Carregando…</div>
  if (recovery) return <Login recovery onDone={() => setRecovery(false)} />
  if (!user) return <Login />
  return (
    <DataProvider user={user} key={user.id}>
      <Shell user={user} />
      <Toaster />
    </DataProvider>
  )
}

function Shell({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>(readTab)
  const [account, setAccount] = useState(false)
  const { loading, error } = useData()
  useReminderNotifications()

  useEffect(() => {
    const onHash = () => setTab(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (t: Tab) => {
    window.location.hash = `/${t}`
    setTab(t)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Menu principal">
        <div className="brand">
          <Logo />
          <div>
            <strong>Mapa de</strong>
            <span>Presença Digital</span>
          </div>
        </div>
        <ul className="nav">
          {TABS.map((t) => (
            <li key={t.id}>
              <button className={tab === t.id ? 'active' : ''} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
                <Icon name={t.icon} />
                <span>{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="sidebar-foot">
          <button className="me" onClick={() => setAccount(true)}>
            <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="me-text">
              <strong>{user.name}</strong>
              <small>{isDemo ? 'Modo demonstração' : 'Minha conta'}</small>
            </span>
          </button>
        </div>
      </nav>

      <main className="content">
        <button className="mobile-account avatar" onClick={() => setAccount(true)} aria-label="Minha conta">
          {user.name.slice(0, 1).toUpperCase()}
        </button>
        {loading ? (
          <div className="splash">Organizando seu mapa…</div>
        ) : error ? (
          <div className="splash">{error}</div>
        ) : (
          <>
            {tab === 'painel' && <Dashboard go={go} />}
            {tab === 'linha-editorial' && <Editorial />}
            {tab === 'planejamento' && <Planner />}
            {tab === 'lembretes' && <Reminders />}
            {tab === 'roteiros' && <Scripts />}
            {tab === 'copys' && <Copys />}
            {tab === 'ideias' && <Ideas />}
          </>
        )}
      </main>

      {account && <AccountModal user={user} onClose={() => setAccount(false)} />}
    </div>
  )
}

function AccountModal({ user, onClose }: { user: User; onClose: () => void }) {
  const [name, setName] = useState(user.name)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      if (name.trim() && name !== user.name) await auth.updateName(name.trim())
      if (password) {
        if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
        await auth.updatePassword(password)
      }
      toast('Dados atualizados ✓')
      onClose()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title="Minha conta"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => auth.signOut()}>
            <Icon name="logout" size={16} /> Sair
          </button>
          <span className="spacer" />
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Seu nome" full>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="E-mail de acesso" full>
          <input value={user.email} disabled />
        </Field>
        <Field label="Nova senha" hint="Deixe em branco para manter a atual." full>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete="new-password" />
        </Field>
      </div>
    </Modal>
  )
}
