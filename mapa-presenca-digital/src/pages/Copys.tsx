import { useState } from 'react'
import { useCollection } from '../lib/data'
import type { Copy } from '../lib/types'
import { copyText, matches } from '../lib/utils'
import { useAI } from '../lib/useAI'
import { Chip, Empty, Field, Icon, Modal, PageHead, PillarSelect, PillarTag, SearchBox, Select, confirmDelete, toast } from '../components/ui'

const STATUS = [
  { value: 'rascunho', label: 'Rascunho', color: '#D4A24C' },
  { value: 'pronta', label: 'Pronta', color: '#5F8CA3' },
  { value: 'usada', label: 'Já usada', color: '#7A8B6F' },
]

const FORMULAS: { name: string; tip: string; text: string }[] = [
  {
    name: 'AIDA',
    tip: 'Atenção → Interesse → Desejo → Ação',
    text: '[ATENÇÃO] Uma frase forte que faz parar de rolar.\n\n[INTERESSE] Por que esse assunto importa pra ela agora.\n\n[DESEJO] Mostre como fica a vida depois da transformação.\n\n[AÇÃO] Diga exatamente o próximo passo.',
  },
  {
    name: 'PAS',
    tip: 'Problema → Agitação → Solução',
    text: '[PROBLEMA] Nomeie a dor que seu público sente.\n\n[AGITAÇÃO] Mostre o que acontece se nada mudar.\n\n[SOLUÇÃO] Apresente o caminho (seu conteúdo, serviço ou produto).',
  },
  {
    name: 'Storytelling',
    tip: 'Antes → Virada → Depois → Lição',
    text: '[ANTES] Como era a situação.\n\n[VIRADA] O momento em que algo mudou.\n\n[DEPOIS] Como está agora.\n\n[LIÇÃO] O que quem está lendo pode levar disso.',
  },
  {
    name: 'Lista de valor',
    tip: 'Promessa → Itens → Fechamento',
    text: '[PROMESSA] X coisas que ninguém te contou sobre ___:\n\n1. \n2. \n3. \n\n[FECHAMENTO] Qual delas você não sabia?',
  },
  {
    name: 'Venda direta',
    tip: 'Oferta clara com escassez',
    text: '[PARA QUEM] Se você é ___ e quer ___…\n\n[O QUE É] Apresente a oferta em uma frase.\n\n[O QUE INCLUI] • \n• \n• \n\n[POR QUE AGORA] Vagas/prazo/bônus.\n\n[COMO COMPRAR] Link na bio ou palavra-chave no direct.',
  },
]

const emptyCopy = (): Partial<Copy> => ({ title: '', pillarId: '', formula: '', text: '', cta: '', hashtags: '', status: 'rascunho' })

const full = (c: Partial<Copy>) => [c.text, c.cta, c.hashtags].filter(Boolean).join('\n\n')

export default function Copys() {
  const copies = useCollection<Copy>('copies')
  const [editing, setEditing] = useState<Partial<Copy> | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const list = copies.items.filter((c) => (!status || c.status === status) && matches(q, c.title, c.text, c.hashtags)).reverse()

  return (
    <div className="page">
      <PageHead
        kicker="Copys"
        title="Legendas e textos"
        text="Guarde suas legendas, use fórmulas que vendem e copie com um clique na hora de postar."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(emptyCopy())}>
            <Icon name="plus" size={16} /> Nova copy
          </button>
        }
      />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar copys…" />
        <Select value={status} onChange={setStatus} placeholder="Todas" options={STATUS} />
      </div>

      {!copies.items.length ? (
        <Empty
          icon="pen"
          title="Nenhuma copy ainda"
          text="Escolha uma fórmula (AIDA, PAS, Storytelling…) e preencha os espaços."
          action={
            <button className="btn btn-primary" onClick={() => setEditing(emptyCopy())}>
              Escrever copy
            </button>
          }
        />
      ) : (
        <div className="cards">
          {list.map((c) => {
            const st = STATUS.find((x) => x.value === c.status) ?? STATUS[0]
            return (
              <article key={c.id} className="card item-card" onClick={() => setEditing(c)}>
                <div className="item-top">
                  {c.formula && <Chip>{c.formula}</Chip>}
                  <Chip color={st.color}>{st.label}</Chip>
                </div>
                <h3>{c.title || 'Sem título'}</h3>
                <p className="excerpt">{c.text || 'Sem texto ainda…'}</p>
                <div className="item-bottom">
                  <PillarTag id={c.pillarId} />
                  <button
                    className="icon-btn"
                    title="Copiar legenda"
                    onClick={async (e) => {
                      e.stopPropagation()
                      toast((await copyText(full(c))) ? 'Legenda copiada ✓' : 'Não foi possível copiar')
                    }}
                  >
                    <Icon name="copy" size={16} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {editing && <CopyModal copy={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function CopyModal({ copy, onClose }: { copy: Partial<Copy>; onClose: () => void }) {
  const copies = useCollection<Copy>('copies')
  const [form, setForm] = useState(copy)
  const set = (p: Partial<Copy>) => setForm((f) => ({ ...f, ...p }))
  const isNew = !copy.id
  const length = full(form).length
  const ai = useAI()
  const [writing, setWriting] = useState(false)

  const writeWithAI = async () => {
    if (!form.title?.trim()) return toast('Escreva primeiro sobre o que é a legenda (no título).')
    if (form.text && !window.confirm('A IA vai substituir a legenda atual. Continuar?')) return
    setWriting(true)
    try {
      const f = FORMULAS.find((x) => x.name === form.formula)
      const r = await ai.runJSON<{ text: string; cta: string; hashtags: string }>(
        `Escreva uma legenda de Instagram sobre "${form.title}"${f ? ` usando a fórmula ${f.name} (${f.tip}), sem escrever os nomes das etapas` : ''}. Primeira linha forte, parágrafos curtos. Formato JSON: {"text": "legenda sem a chamada final e sem hashtags", "cta": "chamada para ação", "hashtags": "8 hashtags separadas por espaço"}.`,
      )
      set({ text: r.text, cta: r.cta, hashtags: r.hashtags })
      toast('Legenda escrita pela IA ✓ Revise e ajuste do seu jeito.')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setWriting(false)
    }
  }

  const applyFormula = (name: string) => {
    const f = FORMULAS.find((x) => x.name === name)
    if (!f) return
    if (form.text && !window.confirm('Substituir o texto atual pela estrutura da fórmula?')) return set({ formula: name })
    set({ formula: name, text: f.text })
  }

  const save = async () => {
    const data = { ...form, title: form.title?.trim() || 'Copy sem título' }
    if (isNew) await copies.add(data)
    else await copies.update(copy.id!, data)
    toast('Copy salva ✓')
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Nova copy' : 'Copy'}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('esta copy')) {
                  await copies.remove(copy.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <button className="btn btn-ghost" onClick={async () => toast((await copyText(full(form))) ? 'Legenda copiada ✓' : 'Não foi possível copiar')}>
            <Icon name="copy" size={16} /> Copiar legenda
          </button>
          <span className="spacer" />
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Título (só para você)" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Legenda Reels erros comuns" />
        </Field>
        {ai.ready && (
          <button type="button" className="btn btn-ai field-full" onClick={writeWithAI} disabled={writing}>
            <Icon name="sparkle" size={16} /> {writing ? 'Escrevendo sua legenda…' : 'Escrever legenda com IA'}
          </button>
        )}
        <Field label="Fórmula" hint={FORMULAS.find((f) => f.name === form.formula)?.tip}>
          <Select value={form.formula || ''} onChange={applyFormula} placeholder="Texto livre" options={FORMULAS.map((f) => ({ value: f.name, label: f.name }))} />
        </Field>
        <Field label="Pilar">
          <PillarSelect value={form.pillarId || ''} onChange={(v) => set({ pillarId: v })} />
        </Field>
        <Field label="Legenda" full hint={`${length} / 2.200 caracteres (limite do Instagram)`}>
          <textarea rows={10} value={form.text} onChange={(e) => set({ text: e.target.value })} placeholder="Escreva sua legenda…" />
        </Field>
        <Field label="Chamada para ação" full>
          <input value={form.cta} onChange={(e) => set({ cta: e.target.value })} placeholder="Ex.: Comenta EU que te mando o link 💌" />
        </Field>
        <Field label="Hashtags" full>
          <input value={form.hashtags} onChange={(e) => set({ hashtags: e.target.value })} placeholder="#marketingdigital #empreendedorismofeminino" />
        </Field>
        <Field label="Status">
          <Select value={form.status || 'rascunho'} onChange={(v) => set({ status: v as Copy['status'] })} options={STATUS} />
        </Field>
      </div>
    </Modal>
  )
}
