import { useState, type FormEvent } from 'react'
import type { Tab } from '../App'
import { useCollection, useData, useProfile } from '../lib/data'
import type { Idea, Pillar, Post, Reminder, Script } from '../lib/types'
import { addDays, fmtLong, greeting, startOfWeek, toISO, todayISO, WEEKDAY_IDS } from '../lib/utils'
import { Chip, Icon, PillarTag, toast } from '../components/ui'
import { PostModal, emptyPost, statusOf } from './Planner'
import { ReminderRow } from './Reminders'
import { emptyIdea } from './Ideas'
import Cover from '../components/Cover'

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

  const onboarding = !profile?.about && !posts.length

  return (
    <div className="page dashboard">
      <Cover />
      <header className="hello">
        <div>
          <p className="kicker">{fmtLong(now)}</p>
          <h1>
            {greeting()}, <em>{user.name.split(' ')[0]}</em>
          </h1>
          <p className="lead">{todayPlan ? <>Hoje é dia de: <strong>{todayPlan}</strong></> : 'Seu mapa de conteúdo, tudo em um só lugar.'}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing(emptyPost())}>
          <Icon name="plus" size={16} /> Planejar conteúdo
        </button>
      </header>

      {onboarding && (
        <section className="card onboarding">
          <h2>Comece seu mapa em 3 passos</h2>
          <ol>
            <li>
              <button className="link" onClick={() => go('linha-editorial')}>
                Preencha sua linha editorial
              </button>{' '}
              — quem você é, para quem fala e seus pilares.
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

      <section className="stats">
        <button className="card stat" onClick={() => go('planejamento')}>
          <span className="stat-label">Conteúdos da semana</span>
          <strong>
            {published}
            <small>/{weekPosts.length} publicados</small>
          </strong>
          <span className="bar">
            <i style={{ width: `${progress}%` }} />
          </span>
        </button>
        <button className="card stat" onClick={() => go('lembretes')}>
          <span className="stat-label">Lembretes para hoje</span>
          <strong>{pendingReminders.length}</strong>
          <span className="muted small">{pendingReminders.length ? 'pendentes' : 'tudo em dia ✨'}</span>
        </button>
        <button className="card stat" onClick={() => go('roteiros')}>
          <span className="stat-label">Roteiros em andamento</span>
          <strong>{scriptsInProgress}</strong>
          <span className="muted small">para gravar</span>
        </button>
        <button className="card stat" onClick={() => go('ideias')}>
          <span className="stat-label">Ideias no banco</span>
          <strong>{freshIdeas}</strong>
          <span className="muted small">esperando virar conteúdo</span>
        </button>
      </section>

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
                      <button key={p.id} className={`post-chip ${p.status === 'publicado' ? 'done' : ''}`} style={{ borderLeftColor: color, background: `${color}14` }} onClick={() => setEditing(p)}>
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
      </section>

      <div className="dash-grid">
        <section className="card">
          <div className="section-head">
            <h2>Próximas postagens</h2>
            <span className="muted small">7 dias</span>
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
            <p className="muted">Nenhum lembrete pendente para hoje.</p>
          )}
        </section>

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
      </div>

      {editing && <PostModal post={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
