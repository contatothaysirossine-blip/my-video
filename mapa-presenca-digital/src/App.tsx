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
import Appearance, { useAppearance } from './pages/Appearance'
import Metrics from './pages/Metrics'
import Strategy from './pages/Strategy'
import Stories from './pages/Stories'
import Instagram from './pages/Instagram'
import Execution from './pages/Execution'
import Connect from './pages/Connect'
import Manual from './pages/Manual'
import { useCollection } from './lib/data'
import type { Idea, Post, Reminder, Script } from './lib/types'
import { todayISO } from './lib/utils'
import { PostModal, emptyPost } from './pages/Planner'
import type { Cover as CoverT } from './lib/types'
import { useSingleton } from './lib/data'

export type Tab =
  | 'painel'
  | 'linha-editorial'
  | 'planejamento'
  | 'lembretes'
  | 'roteiros'
  | 'copys'
  | 'ideias'
  | 'metricas'
  | 'estrategia'
  | 'stories'
  | 'instagram'
  | 'execucao'
  | 'personalizar'
  | 'conectar'
  | 'manual'

type NavDef = { id: Tab; label: string; icon: string }
const GROUPS: { title: string; items: NavDef[] }[] = [
  {
    title: 'Geral',
    items: [
      { id: 'painel', label: 'Painel', icon: 'home' },
      { id: 'lembretes', label: 'Lembretes', icon: 'bell' },
      { id: 'manual', label: 'Manual do mapa', icon: 'bulb' },
    ],
  },
  {
    title: 'Estratégia',
    items: [
      { id: 'estrategia', label: 'Estratégia de marca', icon: 'star' },
      { id: 'linha-editorial', label: 'Linha editorial', icon: 'compass' },
      { id: 'instagram', label: 'Instagram', icon: 'user' },
    ],
  },
  {
    title: 'Produção',
    items: [
      { id: 'planejamento', label: 'Planejamento', icon: 'calendar' },
      { id: 'copys', label: 'Copys', icon: 'pen' },
      { id: 'stories', label: 'Plano de stories', icon: 'chat' },
      { id: 'roteiros', label: 'Roteiros', icon: 'film' },
      { id: 'ideias', label: 'Banco de ideias', icon: 'bulb' },
    ],
  },
  {
    title: 'Acompanhamento',
    items: [
      { id: 'execucao', label: 'Plano de execução', icon: 'check' },
      { id: 'metricas', label: 'Números', icon: 'chart' },
    ],
  },
  {
    title: 'Ajustes',
    items: [
      { id: 'conectar', label: 'Conectar ao Claude', icon: 'plug' },
      { id: 'personalizar', label: 'Personalizar', icon: 'palette' },
    ],
  },
]
const ALL = GROUPS.flatMap((g) => g.items)

/** Atalhos para as ferramentas que a cliente usa no dia a dia (abrem em nova aba). */
const ACCESS: { label: string; url: string; color: string; glyph: string }[] = [
  { label: 'Notion', url: 'https://www.notion.so', color: '#FFFFFF', glyph: 'N' },
  { label: 'Claude', url: 'https://claude.ai', color: '#D97757', glyph: '✳' },
  { label: 'WhatsApp', url: 'https://web.whatsapp.com', color: '#25D366', glyph: 'W' },
  { label: 'Instagram', url: 'https://www.instagram.com', color: 'linear-gradient(45deg,#F9CE34,#EE2A7B,#6228D7)', glyph: 'IG' },
  { label: 'ChatGPT', url: 'https://chatgpt.com', color: '#FFFFFF', glyph: 'AI' },
  { label: 'Canva', url: 'https://www.canva.com', color: 'linear-gradient(135deg,#00C4CC,#7D2AE8)', glyph: 'C' },
]
/** Barra do celular: 4 atalhos; o resto fica em "Menu". */
const MOBILE: (NavDef & { short: string })[] = [
  { id: 'painel', label: 'Painel', short: 'Início', icon: 'home' },
  { id: 'planejamento', label: 'Planejamento', short: 'Agenda', icon: 'calendar' },
  { id: 'lembretes', label: 'Lembretes', short: 'Lembretes', icon: 'bell' },
  { id: 'ideias', label: 'Banco de ideias', short: 'Ideias', icon: 'bulb' },
]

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

  const counts = useNavCounts()
  const [menu, setMenu] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('mpd_sidebar') === 'fechado')
  const [newPost, setNewPost] = useState(false)
  const cover = useSingleton<CoverT>('cover').item
  const igHandle = cover?.handle?.replace(/^@/, '')
  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 860px)').matches) return setMenu(true)
    setCollapsed((c) => {
      localStorage.setItem('mpd_sidebar', c ? 'aberto' : 'fechado')
      return !c
    })
  }
  const current = ALL.find((t) => t.id === tab)!

  const NavItem = ({ t }: { t: NavDef }) => (
    <li>
      <button className={tab === t.id ? 'active' : ''} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
        <Icon name={t.icon} />
        <span>{t.label}</span>
        {!!counts[t.id] && <span className={`nav-count ${t.id === 'lembretes' ? 'alert' : ''}`}>{counts[t.id]}</span>}
      </button>
    </li>
  )

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <nav className="sidebar" aria-label="Menu principal">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          <div>
            <strong>
              mapa de
              <br />
              presença digital
            </strong>
            <span>{BRAND.name}</span>
          </div>
        </div>
        <div className="nav-scroll">
          {GROUPS.filter((g) => g.items.some((t) => t.id !== 'personalizar')).map((g) => (
            <div key={g.title} className="nav-group">
              <p className="nav-title">{g.title}</p>
              <ul className="nav">
                {g.items
                  .filter((t) => t.id !== 'personalizar') // fica em "Cores", no rodapé
                  .map((t) => (
                    <NavItem key={t.id} t={t} />
                  ))}
              </ul>
            </div>
          ))}
          <div className="nav-group">
            <p className="nav-title">Acessos</p>
            <ul className="nav access">
              {ACCESS.map((a) => (
                <li key={a.label}>
                  <a href={a.label === 'Instagram' && igHandle ? `https://www.instagram.com/${igHandle}` : a.url} target="_blank" rel="noreferrer">
                    <i className="access-icon" style={{ background: a.color }}>
                      {a.glyph}
                    </i>
                    {a.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="sidebar-foot">
          <ul className="nav">
            <li>
              <button className={tab === 'personalizar' ? 'active' : ''} onClick={() => go('personalizar')}>
                <Icon name="palette" />
                <span>Cores</span>
              </button>
            </li>
            <li>
              <button onClick={() => auth.signOut()}>
                <Icon name="logout" />
                <span>Sair</span>
              </button>
            </li>
          </ul>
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
        <header className="topbar">
          <button className="topbar-menu" onClick={toggleSidebar} aria-label="Abrir ou fechar o menu">
            <Icon name="menu" />
          </button>
          <p className="crumbs">
            <span>Mapa de Presença Digital</span> / <strong>{current.label}</strong>
          </p>
          <button className="btn btn-primary btn-sm topbar-cta" onClick={() => setNewPost(true)}>
            <Icon name="plus" size={15} /> Novo conteúdo
          </button>
          <button className="mobile-account avatar" onClick={() => setAccount(true)} aria-label="Minha conta">
            {user.name.slice(0, 1).toUpperCase()}
          </button>
        </header>
        {loading ? (
          <div className="splash">Organizando seu mapa…</div>
        ) : error ? (
          <div className="splash">{error}</div>
        ) : (
          <div className="view" key={tab}>
            {tab === 'painel' && <Dashboard go={go} />}
            {tab === 'linha-editorial' && <Editorial go={go} />}
            {tab === 'planejamento' && <Planner />}
            {tab === 'lembretes' && <Reminders />}
            {tab === 'roteiros' && <Scripts />}
            {tab === 'copys' && <Copys />}
            {tab === 'ideias' && <Ideas />}
            {tab === 'metricas' && <Metrics />}
            {tab === 'estrategia' && <Strategy />}
            {tab === 'stories' && <Stories />}
            {tab === 'instagram' && <Instagram />}
            {tab === 'execucao' && <Execution />}
            {tab === 'personalizar' && <Appearance />}
            {tab === 'conectar' && <Connect user={user} />}
            {tab === 'manual' && <Manual go={go} />}
          </div>
        )}
      </main>

      <nav className="tabbar" aria-label="Menu do celular">
        {MOBILE.map((t) => (
          <TabButton key={t.id} t={t} active={tab === t.id} onClick={() => go(t.id)} />
        ))}
        <button className={`tab ${menu || !MOBILE.some((m) => m.id === tab) ? 'active' : ''}`} onClick={() => setMenu(true)}>
          <Icon name="menu" size={20} />
          Menu
        </button>
      </nav>

      {menu && (
        <div className="sheet-backdrop" onClick={() => setMenu(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menu">
            <span className="sheet-handle" />
            {GROUPS.map((g) => (
              <div key={g.title}>
                <p className="nav-title">{g.title}</p>
                <div className="sheet-grid">
                  {g.items.map((t) => (
                    <button
                      key={t.id}
                      className={tab === t.id ? 'active' : ''}
                      onClick={() => {
                        setMenu(false)
                        go(t.id)
                      }}
                    >
                      <span className="sheet-icon">
                        <Icon name={t.icon} size={20} />
                        {!!counts[t.id] && <b>{counts[t.id]}</b>}
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              className="btn btn-ghost btn-block mt"
              onClick={() => {
                setMenu(false)
                setAccount(true)
              }}
            >
              <Icon name="user" size={16} /> Minha conta
            </button>
          </div>
        </div>
      )}

      {newPost && <PostModal post={emptyPost()} onClose={() => setNewPost(false)} />}
      {account && <AccountModal user={user} onClose={() => setAccount(false)} />}
    </div>
  )
}

function TabButton({ t, active, onClick }: { t: (typeof MOBILE)[number]; active: boolean; onClick: () => void }) {
  return (
    <button className={`tab ${active ? 'active' : ''}`} onClick={onClick} aria-current={active ? 'page' : undefined}>
      <Icon name={t.icon} size={20} />
      {t.short}
    </button>
  )
}

/** Números ao lado dos itens do menu (o que está esperando a cliente). */
function useNavCounts(): Partial<Record<Tab, number>> {
  const reminders = useCollection<Reminder>('reminders').items
  const ideas = useCollection<Idea>('ideas').items
  const scripts = useCollection<Script>('scripts').items
  const posts = useCollection<Post>('posts').items
  const today = todayISO()
  return {
    lembretes: reminders.filter((r) => !r.done && r.date <= today).length,
    ideias: ideas.filter((i) => i.status === 'nova').length,
    roteiros: scripts.filter((s) => s.status !== 'gravado').length,
    planejamento: posts.filter((p) => p.date && p.date < today && p.status !== 'publicado').length,
  }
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
