import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Tab } from '../App'
import { useCollection, useData, useProfile, useSingleton } from '../lib/data'
import { HOME_SECTIONS, type Copy, type HomeLayout, type HomeSectionId, type Idea, type Pillar, type Post, type Reminder, type Script } from '../lib/types'
import { addDays, fmtLong, greeting, MONTHS, startOfWeek, toISO, todayISO, WEEKDAY_IDS } from '../lib/utils'
import { Chip, Icon, Modal, PillarTag, toast } from '../components/ui'
import { Delta, fmtNum, monthKey as toMonthKey, useMetrics } from './Metrics'
import { PostModal, emptyPost, statusOf } from './Planner'
import { ReminderRow } from './Reminders'
import { emptyIdea } from './Ideas'
import Cover from '../components/Cover'
import { useDoc } from '../components/Blocks'
import { brandCollection } from '../lib/brand'
import { STORIES_DOC, todayWeekday, type Ritual } from './Stories'
import { useNextTasks } from './Execution'
import { useStrategyProgress } from './Strategy'

export default function Dashboard({ go }: { go: (t: Tab) => void }) {
  const { user } = useData()
  const { profile } = useProfile()
  const posts = useCollection<Post>('posts').items
  const pillars = useCollection<Pillar>('pillars').items
  const reminders = useCollection<Reminder>('reminders').items
  const scripts = useCollection<Script>('scripts').items
  const ideas = useCollection<Idea>('ideas')
  const [editing, setEditing] = useState<Partial<Post> | null>(null)
  const [quickIdea, setQuickIdea] = useState('')

  const now = new Date()
  const today = todayISO()
  const weekStart = startOfWeek(now)
  const week = Array.from({ length: 7 }, (_, i) => toISO(addDays(weekStart, i)))
  const weekPosts = posts.filter((p) => week.includes(p.date))
  const published = weekPosts.filter((p) => p.status === 'publicado').length
  const progress = weekPosts.length ? Math.round((published / weekPosts.length) * 100) : 0

  const next7 = toISO(addDays(now, 7))
  const upcoming = posts
    .filter((p) => p.date >= today && p.date <= next7 && p.status !== 'publicado')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 6)

  const pendingReminders = reminders
    .filter((r) => !r.done && r.date <= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  const monthKey = today.slice(0, 7)
  const monthPosts = posts.filter((p) => p.date?.startsWith(monthKey))
  const scriptsInProgress = scripts.filter((s) => s.status !== 'gravado').length
  const freshIdeas = ideas.items.filter((i) => i.status !== 'usada').length
  const todayPlan = profile?.weekly?.[WEEKDAY_IDS[now.getDay()]]

  const saveIdea = async (e: FormEvent) => {
    e.preventDefault()
    if (!quickIdea.trim()) return
    await ideas.add(emptyIdea({ title: quickIdea.trim() }))
    setQuickIdea('')
    toast('Ideia guardada no banco ✓')
  }

  const weekSection = (
    <section className="card week">
      <div className="section-head">
        <h2>Sua semana</h2>
        <button className="link" onClick={() => go('planejamento')}>
          Ver calendário <Icon name="arrow" size={14} />
        </button>
      </div>
      <div className="week-strip">
        {week.map((iso, i) => {
          const dayPosts = posts.filter((p) => p.date === iso)
          const d = addDays(weekStart, i)
          return (
            <div key={iso} className={`week-day ${iso === today ? 'today' : ''} ${iso < today ? 'past' : ''}`}>
              <span className="wd">{d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>
              <span className="dn">{d.getDate()}</span>
              <div className="week-posts">
                {dayPosts.map((p) => {
                  const color = pillars.find((x) => x.id === p.pillarId)?.color ?? '#8A7F78'
                  return (
                    <button key={p.id} className={`post-chip ${p.status === 'publicado' ? 'done' : ''}`} style={{ borderLeftColor: color, background: `color-mix(in srgb, ${color} 10%, transparent)` }} onClick={() => setEditing(p)}>
                      {p.status === 'publicado' && <Icon name="check" size={12} />}
                      <span>{p.title}</span>
                    </button>
                  )
                })}
                <button className="add-mini" onClick={() => setEditing(emptyPost({ date: iso }))} aria-label="Adicionar conteúdo">
                  <Icon name="plus" size={14} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="week-progress">
        <span className="muted small">
          {published}/{weekPosts.length} publicados
        </span>
        <span className="bar">
          <i style={{ width: `${progress}%` }} />
        </span>
      </div>
    </section>
  )

  const upcomingSection = (
    <section className="card">
      <div className="section-head">
        <div>
          <h2>Próximas postagens</h2>
          <p className="muted small">{upcoming.length ? 'Próximos 7 dias' : 'Tudo em dia'}</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => go('planejamento')}>
          Ver todas <Icon name="arrow" size={14} />
        </button>
      </div>
      {upcoming.length ? (
        <ul className="upcoming">
          {upcoming.map((p) => {
            const st = statusOf(p.status)
            return (
              <li key={p.id}>
                <button onClick={() => setEditing(p)}>
                  <span className="up-date">
                    <strong>{Number(p.date.slice(8))}</strong>
                    <small>{new Date(p.date + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</small>
                  </span>
                  <span className="up-body">
                    <strong>{p.title}</strong>
                    <small>
                      {p.time} · {p.platform} · {p.format}
                    </small>
                  </span>
                  <Chip color={st.color}>{st.label}</Chip>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted">Nada planejado para os próximos dias. Que tal puxar algo do banco de ideias?</p>
      )}
    </section>
  )

  const remindersSection = (
    <section className="card">
      <div className="section-head">
        <h2>Lembretes</h2>
        <button className="link" onClick={() => go('lembretes')}>
          Todos <Icon name="arrow" size={14} />
        </button>
      </div>
      {pendingReminders.length ? (
        pendingReminders.slice(0, 5).map((r) => <ReminderRow key={r.id} r={r} late={r.date < today} />)
      ) : (
        <p className="muted">Nenhum lembrete pendente para hoje. Tudo em dia ✨</p>
      )}
    </section>
  )

  const pillarsSection = (
    <section className="card">
      <div className="section-head">
        <h2>Equilíbrio dos pilares</h2>
        <span className="muted small">este mês</span>
      </div>
      {pillars.length ? (
        <ul className="balance">
          {pillars.map((p) => {
            const count = monthPosts.filter((x) => x.pillarId === p.id).length
            const pct = monthPosts.length ? Math.round((count / monthPosts.length) * 100) : 0
            return (
              <li key={p.id}>
                <div className="balance-head">
                  <PillarTag id={p.id} />
                  <span className="muted small">
                    {pct}% <span className="target">· ideal {p.target || 0}%</span>
                  </span>
                </div>
                <span className="bar">
                  <i style={{ width: `${pct}%`, background: p.color }} />
                  <b style={{ left: `${Math.min(p.target || 0, 100)}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted">Crie seus pilares na linha editorial.</p>
      )}
    </section>
  )

  const ideaSection = (
    <section className="card idea-capture">
      <div className="section-head">
        <h2>Teve uma ideia?</h2>
      </div>
      <p className="muted small">Anote antes que ela fuja. Ela vai direto para o seu banco de ideias.</p>
      <form onSubmit={saveIdea}>
        <textarea rows={3} value={quickIdea} onChange={(e) => setQuickIdea(e.target.value)} placeholder="Ex.: Reels mostrando 3 mitos sobre…" />
        <button className="btn btn-primary btn-block">Guardar ideia</button>
      </form>
    </section>
  )

  const strategyStarted = useStrategyProgress().some((s) => s.pct > 0)
  const onboarding = !strategyStarted && !posts.length
  const layout = useSingleton<HomeLayout>('home')
  const [customizing, setCustomizing] = useState(false)
  const order = normalizeOrder(layout.item?.order)
  const hidden = layout.item?.hidden ?? DEFAULT_HIDDEN
  const copies = useCollection<Copy>('copies').items

  /* ---- Resumo da semana em frases (como um assistente contando as novidades) ---- */
  const late = posts.filter((p) => p.date && p.date < today && p.status !== 'publicado')
  const remaining = weekPosts.filter((p) => p.date >= today && p.status !== 'publicado')
  const readyScripts = scripts.filter((s) => s.status === 'pronto').length
  const lagging = pillars
    .map((p) => ({ p, pct: monthPosts.length ? Math.round((monthPosts.filter((x) => x.pillarId === p.id).length / monthPosts.length) * 100) : 0 }))
    .filter((x) => monthPosts.length >= 4 && (x.p.target || 0) - x.pct >= 10)
    .sort((a, b) => b.p.target - b.pct - (a.p.target - a.pct))[0]
  const { byMonth } = useMetrics()
  const metricMonths = Object.keys(byMonth).sort()
  const lastM = metricMonths.length ? byMonth[metricMonths[metricMonths.length - 1]] : undefined
  const beforeM = metricMonths.length > 1 ? byMonth[metricMonths[metricMonths.length - 2]] : undefined
  const reachChange = lastM?.reach && beforeM?.reach ? Math.round(((lastM.reach - beforeM.reach) / beforeM.reach) * 100) : null

  const insight: ReactNode[] = []
  if (!weekPosts.length)
    insight.push(
      <>
        Nada planejado para esta semana ainda.{' '}
        <button className="link-inline" onClick={() => go('planejamento')}>
          Abrir o planejamento
        </button>
        .
      </>,
    )
  else
    insight.push(
      <>
        Nesta semana, {published ? `${published} conteúdo(s) já publicado(s)` : 'nenhum conteúdo publicado ainda'} e{' '}
        <button className="link-inline" onClick={() => go('planejamento')}>
          {remaining.length} programado(s) até domingo
        </button>
        .
      </>,
    )
  if (late.length)
    insight.push(
      <>
        <button className="link-inline" onClick={() => go('planejamento')}>
          {late.length} conteúdo(s) passaram da data
        </button>{' '}
        sem ser publicados.
      </>,
    )
  if (readyScripts)
    insight.push(
      <>
        <button className="link-inline" onClick={() => go('roteiros')}>
          {readyScripts} roteiro(s) pronto(s)
        </button>{' '}
        esperando gravação.
      </>,
    )
  if (lagging)
    insight.push(
      <>
        O pilar <strong>{lagging.p.name}</strong> está abaixo do ideal este mês ({lagging.pct}% de {lagging.p.target}%).
      </>,
    )
  if (reachChange !== null && lastM)
    insight.push(
      <>
        Em {MONTHS[Number(lastM.month.slice(5)) - 1].toLowerCase()}, o alcance {reachChange >= 0 ? 'subiu' : 'caiu'} <strong>{Math.abs(reachChange)}%</strong>.
      </>,
    )
  if (freshIdeas)
    insight.push(
      <>
        Você tem{' '}
        <button className="link-inline" onClick={() => go('ideias')}>
          {freshIdeas} ideia(s) no banco
        </button>{' '}
        esperando virar conteúdo.
      </>,
    )

  const thisMonth = byMonth[toMonthKey(now)] ?? lastM
  const prevOfThis = thisMonth ? byMonth[toMonthKey(new Date(Number(thisMonth.month.slice(0, 4)), Number(thisMonth.month.slice(5)) - 2, 1))] : undefined

  const openFeed = () => {
    sessionStorage.setItem('mpd_view', 'feed')
    go('planejamento')
  }

  const sections: Record<HomeSectionId, { full?: boolean; node: ReactNode }> = {
    capa: { full: true, node: <Cover /> },
    hoje: {
      full: true,
      node: (
        <section className="today">
          <Clock />
          <div className="today-cards">
            <TodayCard icon="calendar" title="Planejamento" text={`${remaining.length} na semana`} onClick={() => go('planejamento')} />
            <TodayCard icon="bell" title="Lembretes" text={pendingReminders.length ? `${pendingReminders.length} para hoje` : 'tudo em dia'} onClick={() => go('lembretes')} />
            <TodayCard icon="film" title="Roteiros" text={`${scriptsInProgress} em andamento`} onClick={() => go('roteiros')} />
            <TodayCard icon="bulb" title="Ideias" text={`${freshIdeas} no banco`} onClick={() => go('ideias')} wide />
            <TodayCard icon="pen" title="Copys" text={`${copies.length} ${copies.length === 1 ? 'copy' : 'copys'}`} onClick={() => go('copys')} wide />
          </div>
        </section>
      ),
    },
    resumo: {
      full: true,
      node: (
        <section className="insight">
          <Icon name="bulb" size={18} />
          <p>
            {insight.map((n, i) => (
              <span key={i}>{n} </span>
            ))}
          </p>
        </section>
      ),
    },
    atalhos: {
      full: true,
      node: (
        <section className="shortcuts">
          <Shortcut icon="plus" label="Novo conteúdo" onClick={() => setEditing(emptyPost())} />
          <Shortcut icon="film" label="Roteiro" onClick={() => go('roteiros')} />
          <Shortcut icon="pen" label="Legenda" onClick={() => go('copys')} />
          <Shortcut icon="bulb" label="Ideias" onClick={() => go('ideias')} />
          <Shortcut icon="grid" label="Prévia do feed" onClick={openFeed} />
          <Shortcut icon="chart" label="Números" onClick={() => go('metricas')} />
          <Shortcut icon="compass" label="Linha editorial" onClick={() => go('linha-editorial')} />
        </section>
      ),
    },
    foco: { full: true, node: <Focus go={go} /> },
    semana: { full: true, node: weekSection },
    metricas: {
      full: true,
      node: (
        <section className="card">
          <div className="section-head">
            <h2>Números {thisMonth ? `de ${MONTHS[Number(thisMonth.month.slice(5)) - 1].toLowerCase()}` : 'do mês'}</h2>
            <button className="link" onClick={() => go('metricas')}>
              {thisMonth ? 'Ver análise' : 'Preencher'} <Icon name="arrow" size={14} />
            </button>
          </div>
          {thisMonth ? (
            <div className="mini-kpis">
              <div>
                <span>Seguidores</span>
                <strong>{fmtNum(thisMonth.followers || 0)}</strong>
                <Delta now={thisMonth.followers} before={prevOfThis?.followers} />
              </div>
              <div>
                <span>Novos</span>
                <strong>+{fmtNum(thisMonth.newFollowers || 0)}</strong>
                <Delta now={thisMonth.newFollowers} before={prevOfThis?.newFollowers} />
              </div>
              <div>
                <span>Alcance</span>
                <strong>{fmtNum(thisMonth.reach || 0)}</strong>
                <Delta now={thisMonth.reach} before={prevOfThis?.reach} />
              </div>
              <div>
                <span>Visualizações</span>
                <strong>{fmtNum(thisMonth.views || 0)}</strong>
                <Delta now={thisMonth.views} before={prevOfThis?.views} />
              </div>
            </div>
          ) : (
            <p className="muted">Anote seus números do Instagram uma vez por mês e acompanhe a evolução aqui.</p>
          )}
        </section>
      ),
    },
    proximas: { node: upcomingSection },
    lembretes: { node: remindersSection },
    pilares: { node: pillarsSection },
    ideia: { node: ideaSection },
  }

  return (
    <div className="page dashboard">
      {!hidden.includes('capa') && <div className="dash-cover">{sections.capa.node}</div>}
      <header className="hello">
        <div>
          <p className="kicker">Seu espaço de conteúdo</p>
          <h1 className="hello-title">
            {greeting()}, <em>{user.name.split(' ')[0]}</em>.
          </h1>
          <p className="lead hello-date">
            {fmtLong(now).replace(/^./, (c) => c.toUpperCase())}
            {todayPlan && (
              <>
                {' '}· Hoje é dia de: <strong>{todayPlan}</strong>
              </>
            )}
          </p>
        </div>
        <div className="hello-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setCustomizing(true)}>
            <Icon name="settings" size={15} /> Personalizar home
          </button>
          <button className="btn btn-primary" onClick={() => setEditing(emptyPost())}>
            <Icon name="plus" size={16} /> Planejar conteúdo
          </button>
        </div>
      </header>

      {onboarding && (
        <section className="card onboarding">
          <h2>Comece seu mapa em 3 passos</h2>
          <ol>
            <li>
              <button className="link" onClick={() => go('estrategia')}>
                Preencha a sua estratégia de marca
              </button>{' '}
              — posicionamento, persona, identidade e tom de voz — e as{' '}
              <button className="link" onClick={() => go('linha-editorial')}>
                linhas editoriais
              </button>
              .
            </li>
            <li>
              <button className="link" onClick={() => go('ideias')}>
                Despeje suas ideias
              </button>{' '}
              no banco de ideias, com links de inspiração.
            </li>
            <li>
              <button className="link" onClick={() => go('planejamento')}>
                Distribua os conteúdos no calendário
              </button>{' '}
              e crie lembretes para postar.
            </li>
          </ol>
        </section>
      )}

      <div className="dash-flow">
        {order
          .filter((id) => id !== 'capa' && !hidden.includes(id))
          .map((id) => (
            <div key={id} className={sections[id].full ? 'span-all' : ''}>
              {sections[id].node}
            </div>
          ))}
      </div>

      {customizing && (
        <HomeCustomizer
          order={order}
          hidden={hidden}
          onClose={() => setCustomizing(false)}
          onSave={(o, h) => layout.save({ order: o, hidden: h })}
        />
      )}
      {editing && <PostModal post={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

const DEFAULT_ORDER = HOME_SECTIONS.map((s) => s.id) as HomeSectionId[]
/** Os atalhos repetem os cartões do dia: começam desligados (a cliente pode ligar). */
const DEFAULT_HIDDEN: HomeSectionId[] = ['atalhos']

/** Relógio grande no horário de Brasília. */
function Clock() {
  const fmt = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
  const [time, setTime] = useState(fmt)
  useEffect(() => {
    const t = setInterval(() => setTime(fmt()), 10_000)
    return () => clearInterval(t)
  }, [])
  const [h, m] = time.split(':')
  return (
    <div className="card clock" aria-label={`Agora são ${time} no horário de Brasília`}>
      <strong>
        {h}
        <i>:</i>
        {m}
      </strong>
      <span>Horário de Brasília</span>
    </div>
  )
}

function TodayCard({ icon, title, text, onClick, wide }: { icon: string; title: string; text: string; onClick: () => void; wide?: boolean }) {
  return (
    <button className={`card today-card ${wide ? 'wide' : ''}`} onClick={onClick}>
      <span className="today-icon">
        <Icon name={icon} size={19} />
      </span>
      <span className="today-text">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <Icon name="arrow" size={18} />
    </button>
  )
}
/** Mantém a ordem salva e acrescenta seções novas que surgirem em versões futuras. */
const normalizeOrder = (saved?: HomeSectionId[]) => {
  const known = (saved ?? []).filter((id) => DEFAULT_ORDER.includes(id))
  return [...known, ...DEFAULT_ORDER.filter((id) => !known.includes(id))]
}

function Shortcut({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button className="card shortcut" onClick={onClick}>
      <span className="shortcut-icon">
        <Icon name={icon} size={20} />
      </span>
      <span>{label}</span>
    </button>
  )
}

function HomeCustomizer({
  order: initialOrder,
  hidden: initialHidden,
  onClose,
  onSave,
}: {
  order: HomeSectionId[]
  hidden: HomeSectionId[]
  onClose: () => void
  onSave: (order: HomeSectionId[], hidden: HomeSectionId[]) => void
}) {
  const [order, setOrder] = useState(initialOrder)
  const [hidden, setHidden] = useState(initialHidden)
  const move = (i: number, dir: -1 | 1) => {
    const next = [...order]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setOrder(next)
  }
  const label = (id: HomeSectionId) => HOME_SECTIONS.find((s) => s.id === id)!.label
  return (
    <Modal
      title="Personalizar minha home"
      onClose={onClose}
      footer={
        <>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setOrder(DEFAULT_ORDER)
              setHidden(DEFAULT_HIDDEN)
            }}
          >
            Voltar ao padrão
          </button>
          <span className="spacer" />
          <button
            className="btn btn-primary"
            onClick={() => {
              onSave(order, hidden)
              toast('Home atualizada ✓')
              onClose()
            }}
          >
            Salvar
          </button>
        </>
      }
    >
      <p className="muted small">Ligue, desligue e reordene. A home fica com a sua cara.</p>
      <ul className="customizer">
        {order.map((id, i) => {
          const on = !hidden.includes(id)
          return (
            <li key={id} className={on ? '' : 'off'}>
              <label className="switch">
                <input type="checkbox" checked={on} onChange={() => setHidden(on ? [...hidden, id] : hidden.filter((h) => h !== id))} />
                <i />
              </label>
              <span>{label(id)}</span>
              <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${label(id)}`}>
                <Icon name="up" size={16} />
              </button>
              <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Descer ${label(id)}`}>
                <Icon name="down" size={16} />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

/** Foco de hoje: a bandeira da marca, o ritual de stories do dia e as próximas tarefas do plano. */
function Focus({ go }: { go: (t: Tab) => void }) {
  const flag = useDoc(brandCollection('posicionamento')).doc?.flag as string | undefined
  const plan = useDoc(STORIES_DOC)
  const rituals = (plan.doc?.rituals as Record<string, Ritual>) || {}
  const doneMap = (plan.doc?.done as Record<string, boolean>) || {}
  const ritual = rituals[todayWeekday()]
  const today = todayISO()
  const { next, total, done } = useNextTasks(3)
  return (
    <section className="focus">
      <button className="card focus-card focus-flag" onClick={() => go('estrategia')}>
        <span className="focus-label">Sua bandeira</span>
        <strong className="focus-quote">{flag || 'Defina a bandeira da sua marca'}</strong>
      </button>
      <div className="card focus-card">
        <span className="focus-label">Ritual de stories de hoje</span>
        {ritual?.ritual ? (
          <>
            <strong>{ritual.ritual}</strong>
            {ritual.perception && <span className="muted small">Percepção: {ritual.perception}</span>}
            <button className={`btn btn-sm ${doneMap[today] ? 'btn-primary' : 'btn-ghost'}`} onClick={() => plan.set('done', { ...doneMap, [today]: !doneMap[today] })}>
              <Icon name="check" size={14} /> {doneMap[today] ? 'Feito hoje' : 'Marcar como feito'}
            </button>
          </>
        ) : (
          <button className="link-inline" onClick={() => go('stories')}>
            Defina os rituais da semana
          </button>
        )}
      </div>
      <button className="card focus-card" onClick={() => go('execucao')}>
        <span className="focus-label">
          Plano de execução {total > 0 && `· ${done}/${total}`}
        </span>
        {next.length ? (
          <ul className="focus-tasks">
            {next.map((t) => (
              <li key={t.id}>
                <i /> {t.text}
              </li>
            ))}
          </ul>
        ) : (
          <span className="muted small">{total ? 'Tudo concluído ✓' : 'Crie as fases e tarefas do seu plano'}</span>
        )}
      </button>
    </section>
  )
}
