import { useState } from 'react'
import { useCollection, useSingleton } from '../lib/data'
import { DocFields, type FieldDef } from '../components/Blocks'
import { Empty, Field, Icon, Modal, PageHead, confirmDelete, toast } from '../components/ui'
import { compressImage, copyText } from '../lib/utils'
import { ARCHETYPES } from '../lib/brand'
import type { Base, Cover } from '../lib/types'

export type Bio = Base & { title: string; text: string; active: boolean }
export type Highlight = Base & {
  name: string
  concept: string
  items: { text: string; done: boolean }[]
  perception: string
  archetype: string
  cover: string
  order: number
}

const BIO_LIMIT = 150

const PROFILE_FIELDS: FieldDef[] = [
  { key: 'pinned', type: 'pairs', label: 'Publicações fixadas', hint: 'As 3 publicações que apresentam você para quem chega no perfil.', left: 'Publicação', right: 'Conteúdo', joiner: '·' },
  { key: 'schedule', type: 'pairs', label: 'Cronograma de implementação', left: 'Data', right: 'O que muda no perfil', joiner: '·' },
  { key: 'visual', type: 'text', label: 'Direcionamento visual das capas', rows: 3 },
  { key: 'rules', type: 'list', label: 'Orientações gerais' },
]

export default function Instagram() {
  const bios = useCollection<Bio>('bios')
  const highlights = useCollection<Highlight>('highlights')
  const cover = useSingleton<Cover>('cover').item
  const [bio, setBio] = useState<Partial<Bio> | null>(null)
  const [hl, setHl] = useState<Partial<Highlight> | null>(null)
  const active = bios.items.find((b) => b.active)
  const sortedHl = [...highlights.items].sort((a, b) => (a.order || 0) - (b.order || 0))

  return (
    <div className="page">
      <PageHead kicker="Instagram" title="Organização estratégica do perfil" text="Bio, destaques, publicações fixadas e o cronograma das mudanças no perfil." />

      <section className="section ig-preview card">
        <div className="ig-head">
          <div className="ig-avatar">{cover?.photo ? <img src={cover.photo} alt="" /> : <Icon name="user" size={28} />}</div>
          <div>
            <strong>{cover?.handle || '@seuperfil'}</strong>
            <p className="ig-bio">{active?.text || <span className="muted">Marque uma bio como “em uso” para ver aqui.</span>}</p>
          </div>
        </div>
        <div className="ig-highlights">
          {sortedHl.map((h) => (
            <button key={h.id} className="ig-hl" onClick={() => setHl(h)}>
              <span className="ig-hl-cover">{h.cover ? <img src={h.cover} alt="" /> : h.name.slice(0, 1)}</span>
              {h.name}
            </button>
          ))}
          <button className="ig-hl" onClick={() => setHl({ name: '', concept: '', items: [], perception: '', archetype: '', cover: '', order: highlights.items.length + 1 })}>
            <span className="ig-hl-cover ig-hl-add">
              <Icon name="plus" size={20} />
            </span>
            Novo
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Bio</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => setBio({ title: '', text: '', active: !bios.items.length })}>
            <Icon name="plus" size={15} /> Nova opção de bio
          </button>
        </div>
        {!bios.items.length ? (
          <Empty icon="user" title="Nenhuma bio ainda" text="Escreva opções de bio para cada fase (antes e depois de um lançamento, por exemplo)." />
        ) : (
          <div className="cards">
            {bios.items.map((b) => (
              <article key={b.id} className={`card item-card ${b.active ? 'is-active' : ''}`} onClick={() => setBio(b)}>
                <div className="item-top">
                  <span className="action-n">{b.title || 'Bio'}</span>
                  {b.active && <span className="tag tag-accent">em uso</span>}
                </div>
                <p className="bio-text">{b.text}</p>
                <div className="item-bottom">
                  <span className={`small ${b.text.length > BIO_LIMIT ? 'text-danger' : 'muted'}`}>
                    {b.text.length}/{BIO_LIMIT}
                  </span>
                  <button
                    className="icon-btn"
                    title="Copiar bio"
                    onClick={async (e) => {
                      e.stopPropagation()
                      toast((await copyText(b.text)) ? 'Bio copiada ✓' : 'Não foi possível copiar')
                    }}
                  >
                    <Icon name="copy" size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Destaques</h2>
          <span className="muted small">Cada destaque conta uma parte da sua história</span>
        </div>
        {!sortedHl.length ? (
          <Empty icon="star" title="Nenhum destaque planejado" text="Planeje o conceito e os conteúdos de cada destaque e marque o que já foi publicado." />
        ) : (
          <div className="cards">
            {sortedHl.map((h) => {
              const done = h.items.filter((i) => i.done).length
              return (
                <article key={h.id} className="card item-card hl-card" onClick={() => setHl(h)}>
                  <div className="item-top">
                    <span className="ig-hl-cover sm">{h.cover ? <img src={h.cover} alt="" /> : h.name.slice(0, 1)}</span>
                    <div>
                      <h3>{h.name}</h3>
                      {h.archetype && <span className="muted small">{h.archetype}</span>}
                    </div>
                  </div>
                  {h.concept && <p className="hl-concept">{h.concept}</p>}
                  {h.items.length > 0 && (
                    <>
                      <div className="mini-bar">
                        <i style={{ width: `${(done / h.items.length) * 100}%` }} />
                      </div>
                      <span className="muted small">
                        {done} de {h.items.length} conteúdos publicados
                      </span>
                    </>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="section">
        <DocFields collection="instagram_plan" fields={PROFILE_FIELDS} />
      </section>

      {bio && <BioModal bio={bio} onClose={() => setBio(null)} />}
      {hl && <HighlightModal highlight={hl} onClose={() => setHl(null)} />}
    </div>
  )
}

function BioModal({ bio, onClose }: { bio: Partial<Bio>; onClose: () => void }) {
  const bios = useCollection<Bio>('bios')
  const [form, setForm] = useState(bio)
  const isNew = !bio.id
  const len = form.text?.length || 0
  const save = async () => {
    const data = { ...form, title: form.title?.trim() || 'Bio' }
    if (data.active) for (const b of bios.items) if (b.active && b.id !== bio.id) await bios.update(b.id, { active: false })
    if (isNew) await bios.add(data)
    else await bios.update(bio.id!, data)
    onClose()
  }
  return (
    <Modal
      title={isNew ? 'Nova bio' : 'Bio'}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button className="btn btn-danger-ghost" onClick={() => confirmDelete('esta bio') && bios.remove(bio.id!).then(onClose)}>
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
        <Field label="Nome desta opção" full>
          <input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Antes do lançamento" />
        </Field>
        <Field label="Bio" full hint={`${len}/${BIO_LIMIT} caracteres${len > BIO_LIMIT ? ' — passou do limite do Instagram' : ''}`}>
          <textarea rows={5} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder={'Fisioterapeuta há 17 anos\nNão basta viver mais. É preciso viver melhor.\n📍 Cidade · Agende ↓'} />
        </Field>
        <label className="check-line field-full">
          <input type="checkbox" checked={!!form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Esta é a bio em uso agora
        </label>
      </div>
    </Modal>
  )
}

function HighlightModal({ highlight, onClose }: { highlight: Partial<Highlight>; onClose: () => void }) {
  const highlights = useCollection<Highlight>('highlights')
  const [form, setForm] = useState(highlight)
  const [draft, setDraft] = useState('')
  const isNew = !highlight.id
  const items = form.items || []
  const set = (p: Partial<Highlight>) => setForm((f) => ({ ...f, ...p }))
  const addItem = () => {
    if (!draft.trim()) return
    set({ items: [...items, { text: draft.trim(), done: false }] })
    setDraft('')
  }
  const save = async () => {
    const data = { ...form, name: form.name?.trim() || 'Destaque', items }
    if (isNew) await highlights.add(data)
    else await highlights.update(highlight.id!, data)
    onClose()
  }
  return (
    <Modal
      title={isNew ? 'Novo destaque' : 'Destaque'}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button className="btn btn-danger-ghost" onClick={() => confirmDelete('este destaque') && highlights.remove(highlight.id!).then(onClose)}>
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
        <Field label="Nome na capa">
          <input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Trajetória" />
        </Field>
        <Field label="Arquétipo predominante">
          <select value={form.archetype || ''} onChange={(e) => set({ archetype: e.target.value })}>
            <option value="">—</option>
            {ARCHETYPES.map((a) => (
              <option key={a.name}>{a.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Conceito" full>
          <input value={form.concept} onChange={(e) => set({ concept: e.target.value })} placeholder="Ex.: O conhecimento de mais de 17 anos." />
        </Field>
        <div className="field field-full">
          <span className="field-label">Conteúdos deste destaque</span>
          <ul className="checklist">
            {items.map((it, i) => (
              <li key={i} className={it.done ? 'done' : ''}>
                <button type="button" className={`check ${it.done ? 'on' : ''}`} onClick={() => set({ items: items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}>
                  <Icon name="check" size={13} />
                </button>
                <span>{it.text}</span>
                <button type="button" className="icon-btn" onClick={() => set({ items: items.filter((_, j) => j !== i) })} title="Remover">
                  <Icon name="x" size={13} />
                </button>
              </li>
            ))}
          </ul>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addItem()
              }
            }}
            onBlur={addItem}
            placeholder="Adicionar conteúdo e apertar Enter"
          />
        </div>
        <Field label="Percepção construída" full>
          <input value={form.perception} onChange={(e) => set({ perception: e.target.value })} placeholder="Ex.: experiência, inteligência e autoridade" />
        </Field>
        <Field label="Capa do destaque" full>
          <div className="cover-upload">
            <span className="ig-hl-cover">{form.cover ? <img src={form.cover} alt="" /> : form.name?.slice(0, 1) || '?'}</span>
            <label className="btn btn-ghost btn-sm">
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) set({ cover: await compressImage(f, 300, 60_000) })
                }}
              />
              <Icon name="upload" size={14} /> Escolher imagem
            </label>
            {form.cover && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ cover: '' })}>
                Remover
              </button>
            )}
          </div>
        </Field>
      </div>
    </Modal>
  )
}
