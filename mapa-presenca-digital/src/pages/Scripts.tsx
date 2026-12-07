import { useState } from 'react'
import { useCollection } from '../lib/data'
import { FORMATS, type Script } from '../lib/types'
import { copyText, matches } from '../lib/utils'
import { useAI } from '../lib/useAI'
import { Chip, Empty, Field, Icon, Modal, PageHead, PillarSelect, PillarTag, SearchBox, Select, confirmDelete, toast } from '../components/ui'

const STATUS = [
  { value: 'rascunho', label: 'Rascunho', color: '#D4A24C' },
  { value: 'pronto', label: 'Pronto para gravar', color: '#5F8CA3' },
  { value: 'gravado', label: 'Gravado', color: '#7A8B6F' },
]

export const SCRIPT_TEMPLATES: { name: string; format: string; hook: string; body: string; cta: string }[] = [
  {
    name: 'Reels educativo',
    format: 'Reels',
    hook: 'Se você [faz X], para tudo e assiste isso até o final.',
    body: '1. Apresente o problema em uma frase.\n2. Dica 1 — explique rápido + exemplo.\n3. Dica 2 — explique rápido + exemplo.\n4. Dica 3 — a mais valiosa por último.',
    cta: 'Salva esse vídeo pra não esquecer e manda pra uma amiga que precisa ver isso.',
  },
  {
    name: 'Reels de conexão (história)',
    format: 'Reels',
    hook: 'Há [tempo] eu [situação difícil]… e ninguém sabia.',
    body: 'Contexto: onde você estava e o que sentia.\nVirada: o que mudou / o que você descobriu.\nHoje: onde você está agora.\nLição: o que isso ensina pra quem está assistindo.',
    cta: 'Se você se identificou, me conta nos comentários.',
  },
  {
    name: 'Carrossel passo a passo',
    format: 'Carrossel',
    hook: 'Capa: Como [resultado desejado] em [X] passos (sem [objeção]).',
    body: 'Slide 2: Por que isso importa.\nSlide 3: Passo 1.\nSlide 4: Passo 2.\nSlide 5: Passo 3.\nSlide 6: Erro comum que você deve evitar.\nSlide 7: Resumo.',
    cta: 'Último slide: Salve para aplicar depois e me siga para mais conteúdos assim.',
  },
  {
    name: 'Sequência de stories (venda leve)',
    format: 'Stories',
    hook: 'Story 1: Pergunta/enquete sobre uma dor do público.',
    body: 'Story 2: Mostre o resultado da enquete e valide a dor.\nStory 3: Conte um caso real (cliente ou você).\nStory 4: Apresente a solução (seu serviço/produto).\nStory 5: Prova social (print, depoimento).',
    cta: 'Story 6: “Me manda a palavra QUERO no direct que eu te explico tudo.”',
  },
  {
    name: 'Mito x Verdade',
    format: 'Reels',
    hook: 'Você ainda acredita que [mito comum]?',
    body: 'Mito: explique o que as pessoas pensam.\nVerdade: o que realmente acontece.\nPor quê: a explicação simples.\nExemplo prático.',
    cta: 'Comenta “EU” se você também acreditava nisso.',
  },
]

const emptyScript = (): Partial<Script> => ({ title: '', format: 'Reels', pillarId: '', status: 'rascunho', hook: '', body: '', cta: '', notes: '' })

export const scriptToText = (s: Partial<Script>) =>
  [`🎬 ${s.title}`, '', `GANCHO:\n${s.hook}`, '', `DESENVOLVIMENTO:\n${s.body}`, '', `CTA:\n${s.cta}`, s.notes ? `\nNOTAS:\n${s.notes}` : ''].join('\n')

export default function Scripts() {
  const scripts = useCollection<Script>('scripts')
  const [editing, setEditing] = useState<Partial<Script> | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const list = scripts.items
    .filter((s) => (!status || s.status === status) && matches(q, s.title, s.hook, s.body))
    .reverse()

  return (
    <div className="page">
      <PageHead
        kicker="Roteiros"
        title="Roteiros para gravar"
        text="Escreva gancho, desenvolvimento e chamada para ação. Comece do zero ou use um modelo pronto."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(emptyScript())}>
            <Icon name="plus" size={16} /> Novo roteiro
          </button>
        }
      />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar roteiros…" />
        <Select value={status} onChange={setStatus} placeholder="Todas as etapas" options={STATUS} />
      </div>

      {!scripts.items.length ? (
        <Empty
          icon="film"
          title="Seu primeiro roteiro começa aqui"
          text="Use um modelo pronto para não travar na hora de escrever."
          action={
            <button className="btn btn-primary" onClick={() => setEditing(emptyScript())}>
              Criar roteiro
            </button>
          }
        />
      ) : (
        <div className="cards">
          {list.map((s) => {
            const st = STATUS.find((x) => x.value === s.status) ?? STATUS[0]
            return (
              <article key={s.id} className="card item-card" onClick={() => setEditing(s)}>
                <div className="item-top">
                  <Chip>{s.format}</Chip>
                  <Chip color={st.color}>{st.label}</Chip>
                </div>
                <h3>{s.title || 'Sem título'}</h3>
                {s.hook && <p className="quote">“{s.hook}”</p>}
                <div className="item-bottom">
                  <PillarTag id={s.pillarId} />
                </div>
              </article>
            )
          })}
        </div>
      )}

      {editing && <ScriptModal script={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

export function ScriptModal({ script, onClose }: { script: Partial<Script>; onClose: () => void }) {
  const scripts = useCollection<Script>('scripts')
  const [form, setForm] = useState(script)
  const set = (p: Partial<Script>) => setForm((f) => ({ ...f, ...p }))
  const isNew = !script.id
  const ai = useAI()
  const [writing, setWriting] = useState(false)

  const writeWithAI = async () => {
    if (!form.title?.trim()) return toast('Escreva primeiro o título/tema do roteiro.')
    if ((form.hook || form.body) && !window.confirm('A IA vai substituir o gancho, o desenvolvimento e o CTA. Continuar?')) return
    setWriting(true)
    try {
      const r = await ai.runJSON<{ hook: string; body: string; cta: string; notes?: string }>(
        `Escreva um roteiro de ${form.format || 'Reels'} sobre "${form.title}". Formato JSON: {"hook": "gancho dos primeiros 3 segundos", "body": "desenvolvimento em tópicos/cenas, separados por quebras de linha", "cta": "chamada para ação", "notes": "dicas de gravação curtas"}.`,
      )
      set({ hook: r.hook, body: r.body, cta: r.cta, notes: r.notes || form.notes })
      toast('Roteiro escrito pela IA ✓ Revise e ajuste do seu jeito.')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setWriting(false)
    }
  }

  const applyTemplate = (name: string) => {
    const t = SCRIPT_TEMPLATES.find((x) => x.name === name)
    if (!t) return
    if ((form.hook || form.body || form.cta) && !window.confirm('Substituir o texto atual pelo modelo?')) return
    set({ format: t.format, hook: t.hook, body: t.body, cta: t.cta })
  }

  const save = async () => {
    const data = { ...form, title: form.title?.trim() || 'Roteiro sem título' }
    if (isNew) await scripts.add(data)
    else await scripts.update(script.id!, data)
    toast('Roteiro salvo ✓')
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Novo roteiro' : 'Roteiro'}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('este roteiro')) {
                  await scripts.remove(script.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <button className="btn btn-ghost" onClick={async () => toast((await copyText(scriptToText(form))) ? 'Roteiro copiado ✓' : 'Não foi possível copiar')}>
            <Icon name="copy" size={16} /> Copiar
          </button>
          <span className="spacer" />
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Título" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Sobre o que é esse vídeo?" />
        </Field>
        {ai.ready && (
          <button type="button" className="btn btn-ai field-full" onClick={writeWithAI} disabled={writing}>
            <Icon name="sparkle" size={16} /> {writing ? 'Escrevendo seu roteiro…' : 'Escrever com IA a partir do título'}
          </button>
        )}
        <Field label="Usar um modelo">
          <Select value="" onChange={applyTemplate} placeholder="Escolher modelo…" options={SCRIPT_TEMPLATES.map((t) => ({ value: t.name, label: t.name }))} />
        </Field>
        <Field label="Formato">
          <Select value={form.format || ''} onChange={(v) => set({ format: v })} options={FORMATS.map((f) => ({ value: f, label: f }))} />
        </Field>
        <Field label="Pilar">
          <PillarSelect value={form.pillarId || ''} onChange={(v) => set({ pillarId: v })} />
        </Field>
        <Field label="Etapa">
          <Select value={form.status || 'rascunho'} onChange={(v) => set({ status: v as Script['status'] })} options={STATUS} />
        </Field>
        <Field label="1. Gancho (primeiros 3 segundos)" hint="A frase que faz a pessoa parar de rolar o feed." full>
          <textarea rows={2} value={form.hook} onChange={(e) => set({ hook: e.target.value })} />
        </Field>
        <Field label="2. Desenvolvimento" hint="O conteúdo em si: tópicos, cenas ou slides." full>
          <textarea rows={7} value={form.body} onChange={(e) => set({ body: e.target.value })} />
        </Field>
        <Field label="3. Chamada para ação (CTA)" hint="O que você quer que a pessoa faça depois de assistir?" full>
          <textarea rows={2} value={form.cta} onChange={(e) => set({ cta: e.target.value })} />
        </Field>
        <Field label="Notas de gravação" hint="Cenário, roupa, takes, áudio em alta…" full>
          <textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}
