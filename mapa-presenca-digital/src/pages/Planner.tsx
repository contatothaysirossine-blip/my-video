import { useMemo, useState, type DragEvent } from 'react'
import { useCollection } from '../lib/data'
import { FORMATS, PLATFORMS, POST_STATUS, type Copy, type Pillar, type Post, type PostStatus, type Reminder, type Script } from '../lib/types'
import { addDays, fmtDate, fromISO, MONTHS, startOfWeek, toISO, todayISO } from '../lib/utils'
import { Chip, Empty, Field, Icon, Modal, PageHead, PillarSelect, PillarTag, Segmented, Select, confirmDelete, toast } from '../components/ui'

export const emptyPost = (patch: Partial<Post> = {}): Partial<Post> => ({
  title: '',
  date: todayISO(),
  time: '18:00',
  platform: 'Instagram',
  format: 'Reels',
  pillarId: '',
  status: 'ideia',
  scriptId: '',
  copyId: '',
  notes: '',
  ...patch,
})

export const statusOf = (s: PostStatus) => POST_STATUS.find((x) => x.id === s) ?? POST_STATUS[0]

export default function Planner() {
  const posts = useCollection<Post>('posts')
  const pillars = useCollection<Pillar>('pillars').items
  const [view, setView] = useState<'calendario' | 'quadro' | 'lista'>('calendario')
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [editing, setEditing] = useState<Partial<Post> | null>(null)
  const [pillarFilter, setPillarFilter] = useState('')

  const filtered = posts.items.filter((p) => !pillarFilter || p.pillarId === pillarFilter)

  return (
    <div className="page">
      <PageHead
        kicker="Planejamento de conteúdo"
        title="Seu calendário"
        text="Distribua seus conteúdos no mês e acompanhe cada um da ideia até a publicação."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(emptyPost())}>
            <Icon name="plus" size={16} /> Novo conteúdo
          </button>
        }
      />

      <div className="toolbar">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'calendario', label: 'Calendário', icon: 'calendar' },
            { value: 'quadro', label: 'Etapas', icon: 'columns' },
            { value: 'lista', label: 'Lista', icon: 'grid' },
          ]}
        />
        <Select value={pillarFilter} onChange={setPillarFilter} placeholder="Todos os pilares" options={pillars.map((p) => ({ value: p.id, label: p.name }))} />
      </div>

      {view === 'calendario' && <Calendar month={month} setMonth={setMonth} posts={filtered} onOpen={setEditing} onNew={(date) => setEditing(emptyPost({ date }))} onMove={(id, date) => posts.update(id, { date })} />}
      {view === 'quadro' && <Board posts={filtered} onOpen={setEditing} onMove={(id, status) => posts.update(id, { status })} />}
      {view === 'lista' && <List posts={filtered} onOpen={setEditing} />}

      {editing && <PostModal post={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

/* ---------------- Calendário ---------------- */
function Calendar({
  month,
  setMonth,
  posts,
  onOpen,
  onNew,
  onMove,
}: {
  month: Date
  setMonth: (d: Date) => void
  posts: Post[]
  onOpen: (p: Post) => void
  onNew: (date: string) => void
  onMove: (id: string, date: string) => void
}) {
  const [over, setOver] = useState('')
  const days = useMemo(() => {
    const start = startOfWeek(month)
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
    const total = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7) * 7
    return Array.from({ length: total }, (_, i) => addDays(start, i))
  }, [month])
  const byDate = useMemo(() => {
    const m: Record<string, Post[]> = {}
    posts.forEach((p) => p.date && (m[p.date] ||= []).push(p))
    Object.values(m).forEach((l) => l.sort((a, b) => (a.time || '').localeCompare(b.time || '')))
    return m
  }, [posts])
  const today = todayISO()
  const monthCount = posts.filter((p) => p.date?.startsWith(toISO(month).slice(0, 7))).length

  const drop = (e: DragEvent, date: string) => {
    e.preventDefault()
    setOver('')
    const id = e.dataTransfer.getData('text/plain')
    if (id) onMove(id, date)
  }

  return (
    <section className="card calendar">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Mês anterior">
          <Icon name="chevronL" />
        </button>
        <h2>
          {MONTHS[month.getMonth()]} <span>{month.getFullYear()}</span>
        </h2>
        <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Próximo mês">
          <Icon name="chevronR" />
        </button>
        <span className="muted small cal-count">{monthCount} conteúdo(s) no mês</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
          Hoje
        </button>
      </div>
      <div className="cal-grid cal-weekdays">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="cal-grid">
        {days.map((d) => {
          const iso = toISO(d)
          const out = d.getMonth() !== month.getMonth()
          return (
            <div
              key={iso}
              className={`cal-day ${out ? 'out' : ''} ${iso === today ? 'today' : ''} ${over === iso ? 'over' : ''}`}
              onClick={() => onNew(iso)}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(iso)
              }}
              onDragLeave={() => setOver('')}
              onDrop={(e) => drop(e, iso)}
            >
              <span className="cal-num">{d.getDate()}</span>
              <div className="cal-items">
                {(byDate[iso] || []).map((p) => (
                  <PostChip key={p.id} post={p} onOpen={onOpen} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="muted small cal-tip">Dica: clique em um dia para criar um conteúdo e arraste os cartões para mudar a data.</p>
    </section>
  )
}

function PostChip({ post, onOpen }: { post: Post; onOpen: (p: Post) => void }) {
  const pillars = useCollection<Pillar>('pillars').items
  const color = pillars.find((x) => x.id === post.pillarId)?.color ?? '#8A7F78'
  return (
    <button
      className={`post-chip ${post.status === 'publicado' ? 'done' : ''}`}
      style={{ borderLeftColor: color, background: `${color}14` }}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', post.id)}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(post)
      }}
      title={`${post.title} · ${post.format} · ${statusOf(post.status).label}`}
    >
      {post.status === 'publicado' && <Icon name="check" size={12} />}
      <span>{post.title || 'Sem título'}</span>
    </button>
  )
}

/* ---------------- Quadro por etapas ---------------- */
function Board({ posts, onOpen, onMove }: { posts: Post[]; onOpen: (p: Post) => void; onMove: (id: string, s: PostStatus) => void }) {
  const [over, setOver] = useState('')
  return (
    <div className="board">
      {POST_STATUS.map((s) => {
        const col = posts.filter((p) => (p.status || 'ideia') === s.id).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'))
        return (
          <section
            key={s.id}
            className={`board-col ${over === s.id ? 'over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(s.id)
            }}
            onDragLeave={() => setOver('')}
            onDrop={(e) => {
              e.preventDefault()
              setOver('')
              const id = e.dataTransfer.getData('text/plain')
              if (id) onMove(id, s.id)
            }}
          >
            <header>
              <i className="dot" style={{ background: s.color }} />
              {s.label}
              <span className="count">{col.length}</span>
            </header>
            {col.map((p) => (
              <article key={p.id} className="board-card" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)} onClick={() => onOpen(p)}>
                <strong>{p.title || 'Sem título'}</strong>
                <div className="meta">
                  <span>{fmtDate(p.date)}</span>
                  <span>·</span>
                  <span>{p.format}</span>
                </div>
                <PillarTag id={p.pillarId} />
              </article>
            ))}
            {!col.length && <p className="board-empty">Arraste para cá</p>}
          </section>
        )
      })}
    </div>
  )
}

/* ---------------- Lista ---------------- */
function List({ posts, onOpen }: { posts: Post[]; onOpen: (p: Post) => void }) {
  const sorted = [...posts].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
  if (!sorted.length)
    return <Empty icon="calendar" title="Nenhum conteúdo planejado" text="Crie seu primeiro conteúdo e ele aparece aqui, no calendário e nas etapas." />
  return (
    <div className="card table">
      {sorted.map((p) => {
        const st = statusOf(p.status)
        return (
          <button key={p.id} className="table-row" onClick={() => onOpen(p)}>
            <span className="t-date">{fmtDate(p.date, { day: '2-digit', month: 'short', weekday: 'short' })}</span>
            <span className="t-title">{p.title || 'Sem título'}</span>
            <span className="t-meta">
              {p.platform} · {p.format}
            </span>
            <PillarTag id={p.pillarId} />
            <Chip color={st.color}>{st.label}</Chip>
          </button>
        )
      })}
    </div>
  )
}

/* ---------------- Editor de conteúdo ---------------- */
export function PostModal({ post, onClose }: { post: Partial<Post>; onClose: () => void }) {
  const posts = useCollection<Post>('posts')
  const scripts = useCollection<Script>('scripts')
  const copies = useCollection<Copy>('copies')
  const reminders = useCollection<Reminder>('reminders')
  const [form, setForm] = useState<Partial<Post>>(post)
  const [remind, setRemind] = useState(false)
  const set = (patch: Partial<Post>) => setForm((f) => ({ ...f, ...patch }))
  const isNew = !post.id

  const save = async () => {
    const data = { ...form, title: form.title?.trim() || 'Conteúdo sem título' }
    if (isNew) await posts.add(data)
    else await posts.update(post.id!, data)
    if (remind && data.date) {
      await reminders.add({ title: `Postar: ${data.title}`, date: data.date, time: data.time || '09:00', done: false, notes: `${data.platform} · ${data.format}` })
    }
    toast(isNew ? 'Conteúdo criado ✓' : 'Alterações salvas ✓')
    onClose()
  }

  const createLinked = async (kind: 'script' | 'copy') => {
    const title = form.title?.trim() || 'Conteúdo sem título'
    if (kind === 'script') {
      const id = await scripts.add({ title, format: form.format, pillarId: form.pillarId, status: 'rascunho', hook: '', body: '', cta: '', notes: '' })
      set({ scriptId: id })
      toast('Roteiro criado. Escreva-o na aba Roteiros.')
    } else {
      const id = await copies.add({ title, pillarId: form.pillarId, formula: '', text: '', cta: '', hashtags: '', status: 'rascunho' })
      set({ copyId: id })
      toast('Copy criada. Escreva-a na aba Copys.')
    }
  }

  const linkedCopy = copies.items.find((c) => c.id === form.copyId)
  const linkedScript = scripts.items.find((s) => s.id === form.scriptId)

  return (
    <Modal
      title={isNew ? 'Novo conteúdo' : 'Editar conteúdo'}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('este conteúdo')) {
                  await posts.remove(post.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <span className="spacer" />
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Título / tema do conteúdo" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: 3 erros que fazem sua cliente desistir da compra" />
        </Field>
        <Field label="Data">
          <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Horário">
          <input type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} />
        </Field>
        <Field label="Rede">
          <Select value={form.platform || ''} onChange={(v) => set({ platform: v })} options={PLATFORMS.map((p) => ({ value: p, label: p }))} />
        </Field>
        <Field label="Formato">
          <Select value={form.format || ''} onChange={(v) => set({ format: v })} options={FORMATS.map((p) => ({ value: p, label: p }))} />
        </Field>
        <Field label="Pilar de conteúdo">
          <PillarSelect value={form.pillarId || ''} onChange={(v) => set({ pillarId: v })} />
        </Field>
        <Field label="Etapa">
          <Select value={form.status || 'ideia'} onChange={(v) => set({ status: v as PostStatus })} options={POST_STATUS.map((s) => ({ value: s.id, label: s.label }))} />
        </Field>

        <Field label="Roteiro">
          <div className="inline">
            <Select value={form.scriptId || ''} onChange={(v) => set({ scriptId: v })} placeholder="Nenhum" options={scripts.items.map((s) => ({ value: s.id, label: s.title }))} />
            {!form.scriptId && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => createLinked('script')}>
                + Criar
              </button>
            )}
          </div>
        </Field>
        <Field label="Copy / legenda">
          <div className="inline">
            <Select value={form.copyId || ''} onChange={(v) => set({ copyId: v })} placeholder="Nenhuma" options={copies.items.map((c) => ({ value: c.id, label: c.title }))} />
            {!form.copyId && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => createLinked('copy')}>
                + Criar
              </button>
            )}
          </div>
        </Field>

        {(linkedScript?.hook || linkedCopy?.text) && (
          <div className="field-full linked-preview">
            {linkedScript?.hook && (
              <p>
                <strong>Gancho:</strong> {linkedScript.hook}
              </p>
            )}
            {linkedCopy?.text && (
              <p>
                <strong>Legenda:</strong> {linkedCopy.text.slice(0, 220)}
                {linkedCopy.text.length > 220 ? '…' : ''}
              </p>
            )}
          </div>
        )}

        <Field label="Anotações" full>
          <textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Referências, materiais necessários, observações…" />
        </Field>

        <label className="check field-full">
          <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
          <span>Criar lembrete para postar neste dia e horário</span>
        </label>
        {form.date && !isNew && <p className="muted small field-full">Planejado para {fromISO(form.date).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>}
      </div>
    </Modal>
  )
}
