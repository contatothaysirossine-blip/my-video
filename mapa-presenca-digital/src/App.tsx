import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { auth, isDemo, type User } from './lib/store'
import { DataProvider, useData } from './lib/data'
import { applyTheme, BRAND } from './lib/theme'
import { Icon, Logo, Modal, Field, Toaster, toast } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Editorial from './pages/Editorial'
import Planner from './pages/Planner'
import Reminders, { useReminderNotifications } from './pages/Reminders'
import Scripts from './pages/Scripts'
import Copys from './pages/Copys'
import Ideas from './pages/Ideas'
import Assistant from './pages/Assistant'
import Connectors from './pages/Connectors'
import Appearance, { useAppearance } from './pages/Appearance'

export type Tab =
  | 'painel'
  | 'linha-editorial'
  | 'planejamento'
  | 'lembretes'
  | 'roteiros'
  | 'copys'
  | 'ideias'
  | 'assistente'
  | 'conectores'
  | 'personalizar'

const MAIN: { id: Tab; label: string; short?: string; icon: string }[] = [
  { id: 'painel', label: 'Painel', icon: 'home' },
  { id: 'linha-editorial', label: 'Linha editorial', short: 'Linha', icon: 'compass' },
  { id: 'planejamento', label: 'Planejamento', short: 'Agenda', icon: 'calendar' },
  { id: 'lembretes', label: 'Lembretes', icon: 'bell' },
  { id: 'roteiros', label: 'Roteiros', icon: 'film' },
  { id: 'copys', label: 'Copys', icon: 'pen' },
  { id: 'ideias', label: 'Banco de ideias', short: 'Ideias', icon: 'bulb' },
  { id: 'assistente', label: 'Assistente IA', short: 'IA', icon: 'sparkle' },
]
const SETTINGS: { id: Tab; label: string; short?: string; icon: string }[] = [
  { id: 'conectores', label: 'Conectores', icon: 'plug' },
  { id: 'personalizar', label: 'Personalizar', short: 'Estilo', icon: 'palette' },
]
const ALL = [...MAIN, ...SETTINGS]

const readTab = (): Tab => {
  const h = window.location.hash.replace('#/', '').replace('#', '') as Tab
  return ALL.some((t) => t.id === h) ? h : 'painel'
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(
    () =>
      auth.onChange((u) => {
        setUser(u)
        setReady(true)
      }),
    [],
  )

  if (!ready)
    return (
      <div className="splash">
        <Logo />
      </div>
    )
  if (!user) return <Login />
  return (
    <DataProvider user={user} key={user.id}>
      <Shell user={user} />
      <Toaster />
    </DataProvider>
  )
}

/** Troca de aba com transição suave (View Transitions, quando o navegador suporta). */
const smooth = (fn: () => void) => {
  const d = document as Document & { startViewTransition?: (cb: () => void) => void }
  if (d.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(() => flushSync(fn))
  else fn()
}

function Shell({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>(readTab)
  const [account, setAccount] = useState(false)
  const { loading, error } = useData()
  const { theme } = useAppearance()
  useReminderNotifications()

  // A aparência salva na conta segue a cliente em qualquer aparelho.
  const themeKey = JSON.stringify(theme)
  useEffect(() => {
    if (!loading) applyTheme(theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeKey, loading])

  useEffect(() => {
    const onPop = () => smooth(() => setTab(readTab()))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = (t: Tab) => {
    if (t === tab) return
    smooth(() => setTab(t))
    history.pushState(null, '', `#/${t}`)
    window.scrollTo({ top: 0 })
  }

  const NavItem = ({ t }: { t: (typeof ALL)[number] }) => (
    <li>
      <button className={tab === t.id ? 'active' : ''} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
        <Icon name={t.icon} />
        <span className="nav-long">{t.label}</span>
        <span className="nav-short">{t.short ?? t.label}</span>
      </button>
    </li>
  )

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
          {MAIN.map((t) => (
            <NavItem key={t.id} t={t} />
          ))}
          <li className="nav-sep" aria-hidden="true" />
          {SETTINGS.map((t) => (
            <NavItem key={t.id} t={t} />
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
          <p className="gift">um presente {BRAND.name} ♡</p>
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
          <div className="view" key={tab}>
            {tab === 'painel' && <Dashboard go={go} />}
            {tab === 'linha-editorial' && <Editorial />}
            {tab === 'planejamento' && <Planner />}
            {tab === 'lembretes' && <Reminders />}
            {tab === 'roteiros' && <Scripts />}
            {tab === 'copys' && <Copys />}
            {tab === 'ideias' && <Ideas />}
            {tab === 'assistente' && <Assistant go={go} />}
            {tab === 'conectores' && <Connectors />}
            {tab === 'personalizar' && <Appearance />}
          </div>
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
