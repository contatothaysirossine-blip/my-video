import { useState, type FormEvent } from 'react'
import { useCollection } from '../lib/data'
import type { Idea, Post, Script } from '../lib/types'
import { domainOf, matches, normalizeUrl } from '../lib/utils'
import { useAI } from '../lib/useAI'
import { Chip, Empty, Field, Icon, Modal, PageHead, PillarSelect, PillarTag, SearchBox, Segmented, Select, confirmDelete, toast } from '../components/ui'
import { PostModal, emptyPost } from './Planner'

const STATUS = [
  { value: 'nova', label: 'Nova', color: '#C8775A' },
  { value: 'em-uso', label: 'Em uso', color: '#5F8CA3' },
  { value: 'usada', label: 'Já usada', color: '#7A8B6F' },
]

export const emptyIdea = (patch: Partial<Idea> = {}): Partial<Idea> => ({
  title: '',
  description: '',
  links: [],
  pillarId: '',
  tags: '',
  status: 'nova',
  favorite: false,
  ...patch,
})

export default function Ideas() {
  const ideas = useCollection<Idea>('ideas')
  const [quick, setQuick] = useState('')
  const [editing, setEditing] = useState<Partial<Idea> | null>(null)
  const [q, setQ] = useState('')
  const [pillar, setPillar] = useState('')
  const [show, setShow] = useState<'todas' | 'favoritas' | 'nova' | 'usada'>('todas')

  const ai = useAI()
  const [generating, setGenerating] = useState(false)
  const generateIdeas = async () => {
    setGenerating(true)
    try {
      const list = await ai.runJSON<{ title: string; description: string; pillar?: string }[]>(
        `Crie 8 ideias de conteúdo para Instagram${quick.trim() ? ` sobre "${quick.trim()}"` : ''}, variando pilares e formatos. Formato: array JSON de {"title": "ideia em uma frase", "description": "como executar, com formato sugerido", "pillar": "nome do pilar"}.`,
      )
      for (const i of list)
        await ideas.add(emptyIdea({ title: i.title, description: i.description, tags: 'ia', pillarId: ai.pillars.find((p) => p.name.toLowerCase() === i.pillar?.toLowerCase())?.id ?? '' }))
      setQuick('')
      toast(`${list.length} ideias novas no seu banco ✓`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setGenerating(false)
    }
  }

  const addQuick = async (e: FormEvent) => {
    e.preventDefault()
    const text = quick.trim()
    if (!text) return
    const isLink = /^(https?:\/\/|www\.)\S+$/i.test(text)
    await ideas.add(emptyIdea(isLink ? { title: `Inspiração de ${domainOf(text)}`, links: [normalizeUrl(text)] } : { title: text }))
    setQuick('')
    toast('Ideia guardada ✓')
  }

  const list = ideas.items
    .filter(
      (i) =>
        (!pillar || i.pillarId === pillar) &&
        (show === 'todas' || (show === 'favoritas' ? i.favorite : show === 'nova' ? i.status !== 'usada' : i.status === 'usada')) &&
        matches(q, i.title, i.description, i.tags, ...(i.links || [])),
    )
    .reverse()
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))

  return (
    <div className="page">
      <PageHead
        kicker="Banco de ideias"
        title="Nada de ideia perdida"
        text="Anote ideias no momento em que elas surgem e guarde links de inspiração (Reels, posts, vídeos, Pinterest…)."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(emptyIdea())}>
            <Icon name="plus" size={16} /> Ideia detalhada
          </button>
        }
      />

      <form className="card quick-add" onSubmit={addQuick}>
        <Icon name="bulb" />
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Escreva uma ideia ou cole um link de inspiração e aperte Enter" aria-label="Nova ideia" />
        <button className="btn btn-primary">Guardar</button>
        {ai.ready && (
          <button type="button" className="btn btn-ai" onClick={generateIdeas} disabled={generating} title="Usa o texto digitado como tema (opcional)">
            <Icon name="sparkle" size={16} /> {generating ? 'Gerando…' : 'Gerar com IA'}
          </button>
        )}
      </form>

      <div className="toolbar">
        <Segmented
          value={show}
          onChange={setShow}
          options={[
            { value: 'todas', label: 'Todas' },
            { value: 'favoritas', label: 'Favoritas', icon: 'star' },
            { value: 'nova', label: 'Para usar' },
            { value: 'usada', label: 'Usadas' },
          ]}
        />
        <SearchBox value={q} onChange={setQ} placeholder="Buscar ideias…" />
        <PillarFilter value={pillar} onChange={setPillar} />
      </div>

      {!ideas.items.length ? (
        <Empty icon="bulb" title="Seu banco de ideias está vazio" text="Tudo que te inspirar, anota aqui: uma frase, um tema, um link de um Reels que você amou." />
      ) : !list.length ? (
        <p className="muted">Nenhuma ideia encontrada com esses filtros.</p>
      ) : (
        <div className="cards masonry">
          {list.map((i) => (
            <IdeaCard key={i.id} idea={i} onOpen={() => setEditing(i)} />
          ))}
        </div>
      )}

      {editing && <IdeaModal idea={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function PillarFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="pillar-filter">
      <PillarSelect value={value} onChange={onChange} placeholder="Todos os pilares" />
    </div>
  )
}

function IdeaCard({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  const { update } = useCollection<Idea>('ideas')
  const st = STATUS.find((s) => s.value === idea.status) ?? STATUS[0]
  return (
    <article className={`card item-card idea ${idea.status === 'usada' ? 'used' : ''}`} onClick={onOpen}>
      <div className="item-top">
        <Chip color={st.color}>{st.label}</Chip>
        <button
          className={`icon-btn star ${idea.favorite ? 'on' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            update(idea.id, { favorite: !idea.favorite })
          }}
          aria-label="Favoritar"
        >
          <Icon name="star" size={16} />
        </button>
      </div>
      <h3>{idea.title}</h3>
      {idea.description && <p className="excerpt">{idea.description}</p>}
      {!!idea.links?.length && (
        <div className="links">
          {idea.links.map((l) => (
            <a key={l} href={l} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="link-pill">
              <Icon name="link" size={13} /> {domainOf(l)}
            </a>
          ))}
        </div>
      )}
      <div className="item-bottom">
        <PillarTag id={idea.pillarId} />
        {idea.tags &&
          idea.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => (
              <span key={t} className="hashtag">
                #{t}
              </span>
            ))}
      </div>
    </article>
  )
}

function IdeaModal({ idea, onClose }: { idea: Partial<Idea>; onClose: () => void }) {
  const ideas = useCollection<Idea>('ideas')
  const scripts = useCollection<Script>('scripts')
  const [form, setForm] = useState<Partial<Idea>>({ ...idea, links: idea.links || [] })
  const [link, setLink] = useState('')
  const [toPost, setToPost] = useState<Partial<Post> | null>(null)
  const set = (p: Partial<Idea>) => setForm((f) => ({ ...f, ...p }))
  const isNew = !idea.id

  const addLink = () => {
    if (!link.trim()) return
    set({ links: [...(form.links || []), normalizeUrl(link.trim())] })
    setLink('')
  }

  const persist = async (extra: Partial<Idea> = {}) => {
    const pending = link.trim() ? [...(form.links || []), normalizeUrl(link.trim())] : form.links
    const data = { ...form, links: pending, ...extra, title: form.title?.trim() || 'Ideia sem título' }
    if (isNew) await ideas.add(data)
    else await ideas.update(idea.id!, data)
    return data
  }

  const save = async () => {
    await persist()
    toast('Ideia salva ✓')
    onClose()
  }

  const makeScript = async () => {
    const data = await persist({ status: 'em-uso' })
    await scripts.add({
      title: data.title,
      format: 'Reels',
      pillarId: data.pillarId,
      status: 'rascunho',
      hook: '',
      body: [data.description, ...(data.links || []).map((l) => `Referência: ${l}`)].filter(Boolean).join('\n'),
      cta: '',
      notes: '',
    })
    toast('Roteiro criado na aba Roteiros ✓')
    onClose()
  }

  const makePost = async () => {
    const data = await persist({ status: 'em-uso' })
    setToPost(emptyPost({ title: data.title, pillarId: data.pillarId, notes: [data.description, ...(data.links || [])].filter(Boolean).join('\n') }))
  }

  if (toPost) return <PostModal post={toPost} onClose={onClose} />

  return (
    <Modal
      title={isNew ? 'Nova ideia' : 'Ideia'}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('esta ideia')) {
                  await ideas.remove(idea.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <span className="spacer" />
          <button className="btn btn-ghost" onClick={makeScript}>
            <Icon name="film" size={16} /> Virar roteiro
          </button>
          <button className="btn btn-ghost" onClick={makePost}>
            <Icon name="calendar" size={16} /> Planejar
          </button>
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Ideia" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Mostrar meu processo de atendimento do início ao fim" />
        </Field>
        <Field label="Detalhes" full>
          <textarea rows={4} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Como você imagina esse conteúdo? Que formato, que gancho…" />
        </Field>
        <Field label="Links de inspiração" full hint="Cole links de Reels, posts, vídeos, Pinterest, artigos…">
          <div className="inline">
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addLink()
                }
              }}
              placeholder="https://www.instagram.com/reel/…"
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={addLink}>
              Adicionar
            </button>
          </div>
        </Field>
        {!!form.links?.length && (
          <ul className="link-list field-full">
            {form.links.map((l, idx) => (
              <li key={l + idx}>
                <a href={l} target="_blank" rel="noreferrer">
                  <Icon name="external" size={14} /> {l}
                </a>
                <button type="button" className="icon-btn" onClick={() => set({ links: form.links!.filter((_, j) => j !== idx) })} aria-label="Remover link">
                  <Icon name="x" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Field label="Pilar">
          <PillarSelect value={form.pillarId || ''} onChange={(v) => set({ pillarId: v })} />
        </Field>
        <Field label="Status">
          <Select value={form.status || 'nova'} onChange={(v) => set({ status: v as Idea['status'] })} options={STATUS} />
        </Field>
        <Field label="Etiquetas" hint="Separe por vírgula. Ex.: reels, bastidores, natal" full>
          <input value={form.tags} onChange={(e) => set({ tags: e.target.value })} />
        </Field>
        <label className="check field-full">
          <input type="checkbox" checked={!!form.favorite} onChange={(e) => set({ favorite: e.target.checked })} />
          <span>Marcar como favorita</span>
        </label>
      </div>
    </Modal>
  )
}
