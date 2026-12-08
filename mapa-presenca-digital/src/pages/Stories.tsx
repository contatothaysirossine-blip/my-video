import { useState } from 'react'
import { useCollection } from '../lib/data'
import { useDoc } from '../components/Blocks'
import { Empty, Field, Icon, Modal, PageHead, confirmDelete, toast } from '../components/ui'
import { WEEKDAYS, type Base } from '../lib/types'
import { addDays, startOfWeek, toISO, todayISO, WEEKDAY_IDS } from '../lib/utils'

export type StoryAction = Base & { title: string; text: string; later: boolean; order: number }
export type Ritual = { ritual: string; perception: string }

export const STORIES_DOC = 'stories_plan'

const SUGGESTED: Omit<StoryAction, 'id'>[] = [
  { title: 'Compartilhar processos de estudo', text: 'Mostre o que está estudando e compartilhe a sua interpretação, não só o livro ou o artigo.', later: false, order: 1 },
  { title: 'Demonstrar o seu raciocínio', text: 'Explique como você pensa antes de tomar uma decisão no seu trabalho.', later: false, order: 2 },
  { title: 'Bastidores com a equipe ou clientes', text: 'Registre trocas reais e momentos em que a sua experiência faz diferença.', later: false, order: 3 },
  { title: 'Contar uma história da trajetória', text: 'Uma vez por semana, um aprendizado ou situação marcante — e o que ela te ensinou.', later: false, order: 4 },
  { title: 'Mostrar a sua visão de negócio', text: 'Planejamento, decisões e melhorias — e o porquê de cada uma.', later: false, order: 5 },
  { title: 'A sua filosofia na prática', text: 'Hábitos e momentos reais que mostram coerência entre o que você fala e vive.', later: false, order: 6 },
]

/** Dia da semana de hoje no formato do app (seg, ter…). */
export const todayWeekday = () => WEEKDAY_IDS[new Date().getDay()]

export default function Stories() {
  const actions = useCollection<StoryAction>('story_actions')
  const { doc, set } = useDoc(STORIES_DOC)
  const rituals = (doc?.rituals as Record<string, Ritual>) || {}
  const done = (doc?.done as Record<string, boolean>) || {}
  const [editing, setEditing] = useState<Partial<StoryAction> | null>(null)
  const today = todayWeekday()
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(new Date()), i))
  const doneCount = week.filter((d) => done[toISO(d)]).length
  const sorted = [...actions.items].sort((a, b) => (a.later === b.later ? (a.order || 0) - (b.order || 0) : a.later ? 1 : -1))

  const setRitual = (day: string, p: Partial<Ritual>) => set('rituals', { ...rituals, [day]: { ...({ ritual: '', perception: '' } as Ritual), ...rituals[day], ...p } })

  return (
    <div className="page">
      <PageHead
        kicker="Plano de stories"
        title="Autoridade construída no dia a dia"
        text="As ações que mostram quem você é na prática e o ritual de cada dia da semana."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing({ title: '', text: '', later: false, order: actions.items.length + 1 })}>
            <Icon name="plus" size={16} /> Nova ação
          </button>
        }
      />

      <section className="section">
        <div className="section-head">
          <h2>Rituais semanais</h2>
          <span className="muted small">
            Esta semana: <strong>{doneCount} de 7</strong> rituais feitos
          </span>
        </div>
        <div className="rituals">
          <div className="ritual ritual-head">
            <span>Dia</span>
            <span>Ritual</span>
            <span>Percepção que gera</span>
            <span>Feito</span>
          </div>
          {WEEKDAYS.map((d) => {
            const date = week[WEEKDAYS.indexOf(d)]
            const iso = toISO(date)
            return (
              <div key={d.id} className={`ritual ${d.id === today ? 'is-today' : ''}`}>
                <span className="ritual-day">
                  {d.label}
                  {d.id === today && <em>hoje</em>}
                </span>
                <RitualInput value={rituals[d.id]?.ritual || ''} placeholder="Ex.: Estudo e interpretação" onSave={(v) => setRitual(d.id, { ritual: v })} />
                <RitualInput value={rituals[d.id]?.perception || ''} placeholder="Ex.: Inteligência" onSave={(v) => setRitual(d.id, { perception: v })} />
                <button
                  className={`check ${done[iso] ? 'on' : ''}`}
                  disabled={iso > todayISO()}
                  title={iso > todayISO() ? 'Ainda não chegou' : 'Marcar como feito'}
                  onClick={() => set('done', { ...done, [iso]: !done[iso] })}
                >
                  <Icon name="check" size={14} />
                </button>
              </div>
            )
          })}
        </div>
        <p className="muted small">O ritual de hoje aparece no seu painel.</p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Ações</h2>
        </div>
        {!actions.items.length ? (
          <Empty
            icon="chat"
            title="Nenhuma ação ainda"
            text="As ações dizem o que mostrar nos stories para construir a percepção que você quer."
            action={
              <button
                className="btn btn-primary"
                onClick={async () => {
                  for (const a of SUGGESTED) await actions.add(a)
                  toast('Ações sugeridas adicionadas ✓ Ajuste do seu jeito.')
                }}
              >
                Começar com as ações sugeridas
              </button>
            }
          />
        ) : (
          <div className="cards">
            {sorted.map((a, i) => (
              <article key={a.id} className={`card item-card action-card ${a.later ? 'is-later' : ''}`} onClick={() => setEditing(a)}>
                <div className="item-top">
                  <span className="action-n">Ação {String(i + 1).padStart(2, '0')}</span>
                  {a.later && <span className="tag">mais para frente</span>}
                </div>
                <h3>{a.title}</h3>
                <p className="excerpt">{a.text}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {editing && <ActionModal action={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function RitualInput({ value, placeholder, onSave }: { value: string; placeholder: string; onSave: (v: string) => void }) {
  return <BlockInline value={value} placeholder={placeholder} onSave={onSave} />
}

/** Campo de uma linha que salva ao sair. */
export function BlockInline({ value, placeholder, onSave }: { value: string; placeholder?: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value)
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    setV(value)
  }
  return <input value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
}

function ActionModal({ action, onClose }: { action: Partial<StoryAction>; onClose: () => void }) {
  const actions = useCollection<StoryAction>('story_actions')
  const [form, setForm] = useState(action)
  const isNew = !action.id
  const save = async () => {
    const data = { ...form, title: form.title?.trim() || 'Nova ação' }
    if (isNew) await actions.add(data)
    else await actions.update(action.id!, data)
    onClose()
  }
  return (
    <Modal
      title={isNew ? 'Nova ação' : 'Ação de stories'}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button className="btn btn-danger-ghost" onClick={() => confirmDelete('esta ação') && actions.remove(action.id!).then(onClose)}>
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
        <Field label="Ação" full>
          <input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Compartilhar processos de estudo" />
        </Field>
        <Field label="Como fazer" full>
          <textarea rows={5} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
        </Field>
        <label className="check-line field-full">
          <input type="checkbox" checked={!!form.later} onChange={(e) => setForm({ ...form, later: e.target.checked })} /> Deixar para mais para frente
        </label>
      </div>
    </Modal>
  )
}

