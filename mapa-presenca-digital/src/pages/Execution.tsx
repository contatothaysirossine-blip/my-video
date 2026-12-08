import { useState } from 'react'
import { useCollection } from '../lib/data'
import { Empty, Icon, PageHead, confirmDelete, toast } from '../components/ui'
import type { Base } from '../lib/types'
import { newId } from '../lib/store'
import { BlockInline } from './Stories'

export type Task = { id: string; text: string; done: boolean }
export type Phase = Base & { title: string; period: string; tasks: Task[]; order: number }

const TEMPLATE: { title: string; period: string; tasks: string[] }[] = [
  { title: 'Validação', period: 'Semana 1', tasks: ['Validar o novo posicionamento', 'Validar a paleta de cores', 'Aprovar a direção estética'] },
  {
    title: 'Preparação',
    period: 'Semana 2',
    tasks: ['Selecionar fotografias antigas', 'Levantar histórias reais da trajetória', 'Organizar referências visuais', 'Definir roupas para o ensaio', 'Definir ambientes e objetos para as gravações'],
  },
  { title: 'Produção', period: 'Semana 3', tasks: ['Realizar ensaio fotográfico', 'Gravar os vídeos do mês', 'Gravar o manifesto', 'Registrar cenas de estudo e de trabalho', 'Criar banco de imagens'] },
  { title: 'Finalização', period: 'Semana 4', tasks: ['Desenvolver os modelos gráficos', 'Editar os primeiros vídeos', 'Finalizar as legendas', 'Revisar os conteúdos'] },
  { title: 'Aprovação', period: 'Antes do início', tasks: ['Aprovar os conteúdos iniciais', 'Programar as publicações', 'Organizar o calendário', 'Alinhar os rituais de stories'] },
  { title: 'Início da nova comunicação', period: 'Dia do início', tasks: ['Publicar o primeiro conteúdo', 'Iniciar a nova identidade visual', 'Atualizar a bio e os destaques', 'Começar os novos rituais de stories'] },
]

/** Próximas tarefas em aberto (para o painel). */
export function useNextTasks(limit = 3) {
  const phases = [...useCollection<Phase>('phases').items].sort((a, b) => (a.order || 0) - (b.order || 0))
  const all = phases.flatMap((p) => p.tasks.map((t) => ({ ...t, phase: p.title })))
  return { next: all.filter((t) => !t.done).slice(0, limit), total: all.length, done: all.filter((t) => t.done).length }
}

export default function Execution() {
  const phases = useCollection<Phase>('phases')
  const sorted = [...phases.items].sort((a, b) => (a.order || 0) - (b.order || 0))
  const all = sorted.flatMap((p) => p.tasks)
  const done = all.filter((t) => t.done).length
  const pct = all.length ? Math.round((done / all.length) * 100) : 0

  const addPhase = () => phases.add({ title: 'Nova fase', period: '', tasks: [], order: (sorted.at(-1)?.order || 0) + 1 })
  const applyTemplate = async () => {
    for (const [i, t] of TEMPLATE.entries()) await phases.add({ title: t.title, period: t.period, order: i + 1, tasks: t.tasks.map((text) => ({ id: newId(), text, done: false })) })
    toast('Plano criado ✓ Ajuste as datas e as tarefas.')
  }

  return (
    <div className="page">
      <PageHead
        kicker="Plano de execução"
        title="Do planejamento para a prática"
        text="As fases e tarefas para colocar a nova comunicação no ar. Marque o que já foi feito."
        actions={
          <button className="btn btn-primary" onClick={addPhase}>
            <Icon name="plus" size={16} /> Nova fase
          </button>
        }
      />

      {!sorted.length ? (
        <Empty
          icon="check"
          title="Nenhuma fase ainda"
          text="Crie as fases do seu plano (ex.: validação, preparação, produção, lançamento) e as tarefas de cada uma."
          action={
            <button className="btn btn-primary" onClick={applyTemplate}>
              Começar com o modelo da mentoria
            </button>
          }
        />
      ) : (
        <>
          <section className="card exec-progress">
            <div>
              <strong>{pct}%</strong> concluído
              <span className="muted small">
                {' '}
                · {done} de {all.length} tarefas
              </span>
            </div>
            <div className="mini-bar big">
              <i style={{ width: `${pct}%` }} />
            </div>
          </section>
          <div className="phases">
            {sorted.map((p, i) => (
              <PhaseCard key={p.id} phase={p} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function PhaseCard({ phase, index }: { phase: Phase; index: number }) {
  const phases = useCollection<Phase>('phases')
  const [draft, setDraft] = useState('')
  const tasks = phase.tasks || []
  const done = tasks.filter((t) => t.done).length
  const setTasks = (next: Task[]) => phases.update(phase.id, { tasks: next })
  const add = () => {
    if (!draft.trim()) return
    setTasks([...tasks, { id: newId(), text: draft.trim(), done: false }])
    setDraft('')
  }
  const complete = tasks.length > 0 && done === tasks.length

  return (
    <section className={`card phase ${complete ? 'is-done' : ''}`}>
      <header className="phase-head">
        <span className="phase-n">{String(index + 1).padStart(2, '0')}</span>
        <div className="phase-titles">
          <BlockInline value={phase.title} placeholder="Nome da fase" onSave={(v) => phases.update(phase.id, { title: v })} />
          <BlockInline value={phase.period} placeholder="Período (ex.: 1 a 5 de dezembro)" onSave={(v) => phases.update(phase.id, { period: v })} />
        </div>
        <span className="phase-count">
          {done}/{tasks.length}
        </span>
        <button className="icon-btn" title="Excluir fase" onClick={() => confirmDelete(`a fase “${phase.title}”`) && phases.remove(phase.id)}>
          <Icon name="trash" size={15} />
        </button>
      </header>
      <ul className="checklist">
        {tasks.map((t) => (
          <li key={t.id} className={t.done ? 'done' : ''}>
            <button className={`check ${t.done ? 'on' : ''}`} onClick={() => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} aria-label="Concluir">
              <Icon name="check" size={13} />
            </button>
            <BlockInline value={t.text} onSave={(v) => setTasks(v.trim() ? tasks.map((x) => (x.id === t.id ? { ...x, text: v } : x)) : tasks.filter((x) => x.id !== t.id))} />
            <button className="icon-btn" title="Remover" onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}>
              <Icon name="x" size={13} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="block-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Adicionar tarefa e apertar Enter" />
      </form>
    </section>
  )
}
