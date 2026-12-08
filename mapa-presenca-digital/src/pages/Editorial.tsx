import { useEffect, useRef, useState } from 'react'
import { useCollection, useProfile } from '../lib/data'
import { FORMATS, PILLAR_COLORS, WEEKDAYS, type Idea, type Pillar, type Post } from '../lib/types'
import { Empty, Field, Icon, Modal, PageHead, confirmDelete, toast } from '../components/ui'

export default function Editorial({ go }: { go?: (t: 'estrategia') => void }) {
  const { profile, save } = useProfile()
  const profileRef = useRef(profile)
  profileRef.current = profile
  const pillars = useCollection<Pillar>('pillars')
  const [editing, setEditing] = useState<Partial<Pillar> | null>(null)
  const totalTarget = pillars.items.reduce((s, p) => s + (Number(p.target) || 0), 0)

  return (
    <div className="page">
      <PageHead
        kicker="Linha editorial"
        title="A base de tudo que você posta"
        text="Os pilares (as linhas editoriais) com o objetivo e os temas de cada um, e o ritmo da semana."
      />

      {go && (
        <button className="card strategy-link" onClick={() => go('estrategia')}>
          <Icon name="star" />
          <span>
            <strong>Posicionamento, persona e tom de voz</strong>
            <span className="muted small">ficam na Estratégia de marca</span>
          </span>
          <Icon name="arrow" size={16} />
        </button>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Linhas editoriais</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ name: '', color: PILLAR_COLORS[pillars.items.length % PILLAR_COLORS.length], description: '', examples: '', topics: [], target: 0 })}>
            <Icon name="plus" size={15} /> Nova linha
          </button>
        </div>
        <p className="muted small">
          Cada linha editorial (pilar) é um grande tema do perfil, com um objetivo e temas. Cada conteúdo planejado pertence a uma linha. Distribuição ideal definida: <strong className={totalTarget === 100 ? '' : 'text-danger'}>{totalTarget}%</strong>
          {totalTarget !== 100 && ' (o ideal é somar 100%)'}
        </p>
        {!pillars.items.length ? (
          <Empty icon="compass" title="Nenhum pilar" text="Crie de 3 a 5 pilares para organizar seus conteúdos." />
        ) : (
          <div className="cards">
            {pillars.items.map((p) => (
              <article key={p.id} className="card pillar-card" style={{ borderTopColor: p.color }} onClick={() => setEditing(p)}>
                <div className="item-top">
                  <h3 style={{ color: p.color }}>{p.name}</h3>
                  <span className="pct">{p.target || 0}%</span>
                </div>
                <p>
                  <strong>Objetivo:</strong> {p.description}
                </p>
                {!!p.topics?.length && <TopicList pillar={p} />}
                {p.examples && (
                  <p className="muted small">
                    <strong>Exemplos:</strong> {p.examples}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Ritmo da semana</h2>
          <span className="muted small">O que postar em cada dia — aparece no seu painel</span>
        </div>
        <div className="weekly">
          {WEEKDAYS.map((d) => (
            <AutoField
              key={d.id}
              compact
              label={d.label}
              hint={`Ex.: ${['Autoridade · Carrossel', 'Conexão · Reels', 'Desejo · Stories com depoimento', 'Venda · Reels', 'Bastidores · Stories', 'Descanso', 'Planejar a semana'][WEEKDAYS.indexOf(d)]}`}
              value={profile?.weekly?.[d.id] || ''}
              onSave={(v) => save({ weekly: { ...(profileRef.current?.weekly || {}), [d.id]: v } })}
            />
          ))}
        </div>
        <AutoField compact label="Frequência de postagem" hint="Ex.: 4 posts no feed + stories todos os dias." value={profile?.frequency || ''} onSave={(v) => save({ frequency: v })} />
        <p className="muted small">Formatos que você pode usar: {FORMATS.join(', ')}.</p>
      </section>

      {editing && <PillarModal pillar={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function AutoField({ label, hint, value, onSave, compact }: { label: string; hint: string; value: string; onSave: (v: string) => void; compact?: boolean }) {
  const [v, setV] = useState(value)
  const [saved, setSaved] = useState(false)
  const timer = useRef<number>(0)
  useEffect(() => setV(value), [value])
  const commit = (text: string) => {
    if (text === value) return
    onSave(text)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1500)
  }
  const change = (text: string) => {
    setV(text)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => commit(text), 900)
  }
  return (
    <label className={`card auto-field ${compact ? 'compact' : ''}`}>
      <span className="field-label">
        {label} {saved && <em className="saved">salvo ✓</em>}
      </span>
      {compact ? (
        <input value={v} onChange={(e) => change(e.target.value)} onBlur={() => commit(v)} placeholder={hint} />
      ) : (
        <textarea rows={3} value={v} onChange={(e) => change(e.target.value)} onBlur={() => commit(v)} placeholder={hint} />
      )}
    </label>
  )
}

function PillarModal({ pillar, onClose }: { pillar: Partial<Pillar>; onClose: () => void }) {
  const pillars = useCollection<Pillar>('pillars')
  const posts = useCollection<Post>('posts').items
  const [form, setForm] = useState(pillar)
  const set = (p: Partial<Pillar>) => setForm((f) => ({ ...f, ...p }))
  const isNew = !pillar.id
  const used = posts.filter((p) => p.pillarId === pillar.id).length

  const save = async () => {
    const data = { ...form, name: form.name?.trim() || 'Nova linha', target: Number(form.target) || 0, topics: (form.topics || []).map((t) => t.trim()).filter(Boolean) }
    if (isNew) await pillars.add(data)
    else await pillars.update(pillar.id!, data)
    toast('Pilar salvo ✓')
    onClose()
  }

  return (
    <Modal
      title={isNew ? 'Novo pilar' : 'Pilar de conteúdo'}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete(`o pilar “${pillar.name}”${used ? ` (usado em ${used} conteúdo(s))` : ''}`)) {
                  await pillars.remove(pillar.id!)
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
        <Field label="Nome do pilar">
          <input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Autoridade" />
        </Field>
        <Field label="% ideal dos conteúdos">
          <input type="number" min={0} max={100} value={form.target} onChange={(e) => set({ target: Number(e.target.value) })} />
        </Field>
        <Field label="Cor" full>
          <div className="swatches">
            {PILLAR_COLORS.map((c) => (
              <button key={c} type="button" className={`swatch ${form.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={`Cor ${c}`} />
            ))}
          </div>
        </Field>
        <Field label="Objetivo desta linha" full>
          <textarea rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="O que esse tipo de conteúdo gera no seu público?" />
        </Field>
        <Field label="Temas" full hint="Um tema por linha. Cada tema vira ideia com um clique.">
          <textarea rows={6} value={(form.topics || []).join('\n')} onChange={(e) => set({ topics: e.target.value.split('\n') })} placeholder={'Como começou minha história\nO que a experiência me ensinou\n…'} />
        </Field>
        <Field label="Formatos e exemplos (opcional)" full>
          <textarea rows={2} value={form.examples} onChange={(e) => set({ examples: e.target.value })} placeholder="Formatos que combinam com essa linha" />
        </Field>
      </div>
    </Modal>
  )
}

/** Temas da linha editorial: cada um vira uma ideia no banco com um clique. */
function TopicList({ pillar }: { pillar: Pillar }) {
  const ideas = useCollection<Idea>('ideas')
  const has = (t: string) => ideas.items.some((i) => i.title.trim().toLowerCase() === t.trim().toLowerCase())
  return (
    <ul className="topics" onClick={(e) => e.stopPropagation()}>
      {pillar.topics!.map((t) => (
        <li key={t}>
          <span>{t}</span>
          {has(t) ? (
            <span className="muted small">no banco ✓</span>
          ) : (
            <button
              className="link-inline small"
              onClick={async () => {
                await ideas.add({ title: t, description: '', links: [], pillarId: pillar.id, tags: '', status: 'nova', favorite: false })
                toast('Tema enviado para o banco de ideias ✓')
              }}
            >
              + ideia
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
