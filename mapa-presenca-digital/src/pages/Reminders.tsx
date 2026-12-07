import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useCollection } from '../lib/data'
import type { Reminder } from '../lib/types'
import { addDays, fmtDate, googleCalendarLink, toISO, todayISO } from '../lib/utils'
import { Empty, Field, Icon, Modal, PageHead, confirmDelete, toast } from '../components/ui'

const when = (r: Reminder) => new Date(`${r.date}T${r.time || '09:00'}`)

/** Avisa no navegador (quando o app está aberto) na hora do lembrete. */
export function useReminderNotifications() {
  const { items } = useCollection<Reminder>('reminders')
  const fired = useRef(new Set<string>())
  useEffect(() => {
    const check = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      const now = Date.now()
      items.forEach((r) => {
        const t = when(r).getTime()
        if (!r.done && t <= now && now - t < 60 * 60000 && !fired.current.has(r.id)) {
          fired.current.add(r.id)
          new Notification('Mapa de Presença Digital', { body: r.title, icon: '/favicon.svg' })
        }
      })
    }
    check()
    const i = window.setInterval(check, 30000)
    return () => clearInterval(i)
  }, [items])
}

export const emptyReminder = (): Partial<Reminder> => ({ title: '', date: todayISO(), time: '09:00', done: false, notes: '' })

export default function Reminders() {
  const reminders = useCollection<Reminder>('reminders')
  const [quick, setQuick] = useState('')
  const [quickDate, setQuickDate] = useState(todayISO())
  const [quickTime, setQuickTime] = useState('09:00')
  const [editing, setEditing] = useState<Partial<Reminder> | null>(null)
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

  const addQuick = async (e: FormEvent) => {
    e.preventDefault()
    if (!quick.trim()) return
    await reminders.add({ title: quick.trim(), date: quickDate, time: quickTime, done: false, notes: '' })
    setQuick('')
    toast('Lembrete criado ✓')
  }

  const now = new Date()
  const today = todayISO()
  const weekEnd = toISO(addDays(now, 7))
  const open = reminders.items.filter((r) => !r.done).sort((a, b) => when(a).getTime() - when(b).getTime())
  const groups = [
    { title: 'Atrasados', items: open.filter((r) => when(r) < now), tone: 'danger' },
    { title: 'Hoje', items: open.filter((r) => r.date === today && when(r) >= now), tone: '' },
    { title: 'Próximos 7 dias', items: open.filter((r) => when(r) >= now && r.date > today && r.date <= weekEnd), tone: '' },
    { title: 'Mais pra frente', items: open.filter((r) => r.date > weekEnd), tone: '' },
  ]
  const done = reminders.items.filter((r) => r.done).sort((a, b) => when(b).getTime() - when(a).getTime())

  return (
    <div className="page">
      <PageHead
        kicker="Lembretes de postagem"
        title="Não esqueça de nada"
        text="Lembretes para postar, gravar, responder e revisar. Envie para o Google Agenda para receber o aviso no celular."
        actions={
          perm === 'default' && (
            <button className="btn btn-ghost" onClick={async () => setPerm(await Notification.requestPermission())}>
              <Icon name="bell" size={16} /> Ativar avisos no navegador
            </button>
          )
        }
      />

      <form className="card quick-add" onSubmit={addQuick}>
        <Icon name="bell" />
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Ex.: Gravar os Reels da semana" aria-label="Novo lembrete" />
        <input type="date" value={quickDate} onChange={(e) => setQuickDate(e.target.value)} aria-label="Data" />
        <input type="time" value={quickTime} onChange={(e) => setQuickTime(e.target.value)} aria-label="Horário" />
        <button className="btn btn-primary">Adicionar</button>
      </form>

      {!reminders.items.length && <Empty icon="bell" title="Nenhum lembrete ainda" text="Crie lembretes aqui ou marque “Criar lembrete” ao planejar um conteúdo." />}

      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="reminder-group">
              <h3 className={g.tone === 'danger' ? 'text-danger' : ''}>
                {g.title} <span className="count">{g.items.length}</span>
              </h3>
              <div className="card">
                {g.items.map((r) => (
                  <ReminderRow key={r.id} r={r} onEdit={() => setEditing(r)} late={g.tone === 'danger'} />
                ))}
              </div>
            </section>
          ),
      )}

      {done.length > 0 && (
        <details className="reminder-group">
          <summary>
            Concluídos <span className="count">{done.length}</span>
          </summary>
          <div className="card">
            {done.map((r) => (
              <ReminderRow key={r.id} r={r} onEdit={() => setEditing(r)} />
            ))}
          </div>
        </details>
      )}

      {editing && <ReminderModal reminder={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

export function ReminderRow({ r, onEdit, late }: { r: Reminder; onEdit?: () => void; late?: boolean }) {
  const { update } = useCollection<Reminder>('reminders')
  return (
    <div className={`reminder ${r.done ? 'done' : ''}`}>
      <button className={`checkbox ${r.done ? 'on' : ''}`} onClick={() => update(r.id, { done: !r.done })} aria-label={r.done ? 'Desmarcar' : 'Concluir'}>
        {r.done && <Icon name="check" size={14} />}
      </button>
      <button className="reminder-text" onClick={onEdit}>
        <strong>{r.title}</strong>
        <small className={late ? 'text-danger' : ''}>
          {fmtDate(r.date, { weekday: 'short', day: '2-digit', month: 'short' })} · {r.time}
          {r.notes && ` · ${r.notes}`}
        </small>
      </button>
      <a className="icon-btn" href={googleCalendarLink(r.title, r.date, r.time, r.notes)} target="_blank" rel="noreferrer" title="Adicionar ao Google Agenda">
        <Icon name="calendar" size={16} />
      </a>
    </div>
  )
}

function ReminderModal({ reminder, onClose }: { reminder: Partial<Reminder>; onClose: () => void }) {
  const reminders = useCollection<Reminder>('reminders')
  const [form, setForm] = useState(reminder)
  const set = (p: Partial<Reminder>) => setForm((f) => ({ ...f, ...p }))
  const save = async () => {
    if (reminder.id) await reminders.update(reminder.id, form)
    else await reminders.add(form)
    onClose()
  }
  return (
    <Modal
      title="Lembrete"
      onClose={onClose}
      footer={
        <>
          {reminder.id && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('este lembrete')) {
                  await reminders.remove(reminder.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <span className="spacer" />
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="O que lembrar" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Data">
          <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Horário">
          <input type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} />
        </Field>
        <Field label="Observações" full>
          <textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        {form.date && (
          <a className="btn btn-ghost field-full" href={googleCalendarLink(form.title || 'Lembrete', form.date, form.time || '09:00', form.notes)} target="_blank" rel="noreferrer">
            <Icon name="calendar" size={16} /> Adicionar ao Google Agenda
          </a>
        )}
      </div>
    </Modal>
  )
}
