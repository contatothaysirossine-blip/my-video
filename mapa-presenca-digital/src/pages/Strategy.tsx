import { useEffect, useState } from 'react'
import { useCollection, useData } from '../lib/data'
import { ARCHETYPES, BRAND_SECTIONS, brandCollection, type ArchetypeItem, type PaletteColor } from '../lib/brand'
import { DocFields, BlockField, progressOf, useDoc, type Doc } from '../components/Blocks'
import { Icon, PageHead, toast, confirmDelete } from '../components/ui'
import { useAppearance } from './Appearance'
import { compressImage } from '../lib/utils'
import type { Base } from '../lib/types'

const LS = 'mpd_strategy_section'

/** Progresso de cada parte da estratégia (para as abas e para o painel). */
export function useStrategyProgress() {
  const { rows } = useData()
  return BRAND_SECTIONS.map((s) => {
    const row = rows.find((r) => r.collection === brandCollection(s.id))
    const doc = row ? ({ ...row.data, id: row.id } as Doc) : undefined
    let pct = progressOf(doc, s.fields)
    if (s.id === 'arquetipos') pct = Math.round(((Array.isArray(doc?.items) && (doc!.items as unknown[]).length ? 1 : 0) + (pct ? 1 : 0)) * 50)
    if (s.id === 'visual') {
      const hasPalette = Array.isArray(doc?.palette) && (doc!.palette as unknown[]).length > 0
      pct = Math.round((pct * s.fields.length + (hasPalette ? 100 : 0)) / (s.fields.length + 1))
    }
    return { ...s, pct, doc }
  })
}

export default function Strategy() {
  const [section, setSection] = useState(() => localStorage.getItem(LS) || BRAND_SECTIONS[0].id)
  useEffect(() => localStorage.setItem(LS, section), [section])
  const progress = useStrategyProgress()
  const current = BRAND_SECTIONS.find((s) => s.id === section) ?? BRAND_SECTIONS[0]
  const total = Math.round(progress.reduce((s, p) => s + p.pct, 0) / progress.length)
  const idx = BRAND_SECTIONS.indexOf(current)

  return (
    <div className="page strategy">
      <PageHead
        kicker="Estratégia de marca"
        title={current.title}
        text={current.text}
        actions={
          <button className="btn btn-ghost" onClick={() => window.print()} title="Imprimir ou salvar em PDF">
            <Icon name="external" size={16} /> Imprimir / PDF
          </button>
        }
      />

      <nav className="subtabs" aria-label="Partes da estratégia">
        {progress.map((s, i) => (
          <button key={s.id} className={s.id === current.id ? 'on' : ''} onClick={() => setSection(s.id)}>
            <span className="subtab-n">{String(i + 1).padStart(2, '0')}</span>
            <span className="subtab-label">{s.label}</span>
            <span className="subtab-bar">
              <i style={{ width: `${s.pct}%` }} />
            </span>
          </button>
        ))}
        <span className="subtabs-total">
          Estratégia <strong>{total}%</strong> preenchida
        </span>
      </nav>

      <div className="strategy-body" key={current.id}>
        {current.id === 'arquetipos' && <Archetypes />}
        {current.id === 'visual' && <Palette />}
        <DocFields collection={brandCollection(current.id)} fields={current.fields} />
        {current.id === 'visual' && <Moodboard />}
      </div>

      <div className="strategy-nav">
        {idx > 0 ? (
          <button className="btn btn-ghost" onClick={() => setSection(BRAND_SECTIONS[idx - 1].id)}>
            ← {BRAND_SECTIONS[idx - 1].label}
          </button>
        ) : (
          <span />
        )}
        {idx < BRAND_SECTIONS.length - 1 && (
          <button className="btn btn-primary" onClick={() => setSection(BRAND_SECTIONS[idx + 1].id)}>
            {BRAND_SECTIONS[idx + 1].label} →
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------------- Arquétipos ---------------- */
function Archetypes() {
  const { doc, set } = useDoc(brandCollection('arquetipos'))
  const items = (doc?.items as ArchetypeItem[]) || []
  const save = (next: ArchetypeItem[]) => set('items', next)
  const total = items.reduce((s, a) => s + (Number(a.pct) || 0), 0)
  const toggle = (name: string) => {
    if (items.some((a) => a.name === name)) {
      const a = items.find((x) => x.name === name)!
      if ((a.activate.length || a.perception) && !confirmDelete(`o arquétipo ${name} e o que foi escrito nele`)) return
      save(items.filter((x) => x.name !== name))
    } else {
      const base = ARCHETYPES.find((x) => x.name === name)!
      save([...items, { name, motto: base.motto, pct: 0, activate: [], perception: '' }])
    }
  }
  const patch = (name: string, p: Partial<ArchetypeItem>) => save(items.map((a) => (a.name === name ? { ...a, ...p } : a)))
  const colors = ['var(--accent)', 'color-mix(in srgb, var(--accent) 60%, var(--highlight))', 'var(--highlight)', '#8C7B6B']

  return (
    <div className="blocks">
      <div className="block">
        <div className="block-head">
          <span className="block-label">Composição arquetípica</span>
          <span className="block-hint">Escolha de 1 a 3 arquétipos principais.</span>
        </div>
        <div className="arch-picker">
          {ARCHETYPES.map((a) => (
            <button key={a.name} type="button" className={items.some((x) => x.name === a.name) ? 'on' : ''} onClick={() => toggle(a.name)}>
              <strong>{a.name}</strong>
              <span>{a.motto}</span>
            </button>
          ))}
        </div>
        {items.length > 0 && (
          <>
            <div className="arch-bar" title="Intensidade na comunicação">
              {items.map((a, i) => (
                <i key={a.name} style={{ flex: Math.max(Number(a.pct) || 0, 1), background: colors[i % colors.length] }}>
                  {a.pct ? `${a.name} ${a.pct}%` : ''}
                </i>
              ))}
            </div>
            <p className={`small ${total === 100 ? 'muted' : 'text-danger'}`}>Intensidade na comunicação: {total}% {total !== 100 && '(o ideal é somar 100%)'}</p>
          </>
        )}
      </div>
      {items.map((a) => (
        <div className="block arch-card" key={a.name}>
          <div className="arch-top">
            <h3>{a.name}</h3>
            <label className="arch-pct">
              <input type="number" min={0} max={100} value={a.pct} onChange={(e) => patch(a.name, { pct: Number(e.target.value) })} />%
            </label>
          </div>
          <BlockField def={{ key: 'motto', type: 'line', label: 'Frase do arquétipo' }} value={a.motto} onSave={(v) => patch(a.name, { motto: v as string })} />
          <BlockField def={{ key: 'activate', type: 'list', label: 'Como ativar na prática' }} value={a.activate} onSave={(v) => patch(a.name, { activate: v as string[] })} />
          <BlockField def={{ key: 'perception', type: 'line', label: 'Percepção desejada', hint: 'Ex.: Ela possui conhecimento e sabe direcionar.' }} value={a.perception} onSave={(v) => patch(a.name, { perception: v as string })} />
        </div>
      ))}
    </div>
  )
}

/* ---------------- Paleta ---------------- */
function Palette() {
  const { doc, set } = useDoc(brandCollection('visual'))
  const palette = (doc?.palette as PaletteColor[]) || []
  const save = (next: PaletteColor[]) => set('palette', next)
  const { theme, save: saveTheme } = useAppearance()
  const total = palette.reduce((s, c) => s + (Number(c.pct) || 0), 0)
  const patch = (i: number, p: Partial<PaletteColor>) => save(palette.map((c, j) => (j === i ? { ...c, ...p } : c)))

  return (
    <div className="blocks">
      <div className="block">
        <div className="block-head">
          <span className="block-label">Paleta cromática</span>
          <span className="block-hint">Clique na cor para trocar. A proporção mostra quanto cada cor aparece.</span>
        </div>
        {palette.length > 0 && (
          <div className="palette-bar">
            {palette.map((c, i) => (
              <i key={i} style={{ flex: Math.max(Number(c.pct) || 0, 4), background: c.hex }} title={`${c.name} ${c.pct}%`} />
            ))}
          </div>
        )}
        <div className="palette">
          {palette.map((c, i) => (
            <div className="pcolor" key={i}>
              <label className="pswatch" style={{ background: c.hex }}>
                <input type="color" value={c.hex} onChange={(e) => patch(i, { hex: e.target.value.toUpperCase() })} aria-label={`Cor ${c.name}`} />
              </label>
              <input className="pname" value={c.name} placeholder="Nome da cor" onChange={(e) => patch(i, { name: e.target.value })} />
              <div className="prow">
                <input className="phex" value={c.hex} onChange={(e) => patch(i, { hex: e.target.value })} />
                <label className="ppct">
                  <input type="number" min={0} max={100} value={c.pct} onChange={(e) => patch(i, { pct: Number(e.target.value) })} />%
                </label>
              </div>
              <textarea rows={2} placeholder="O que essa cor representa" value={c.meaning} onChange={(e) => patch(i, { meaning: e.target.value })} />
              <div className="prow">
                <button type="button" className={`btn btn-sm ${theme.accent.toLowerCase() === c.hex.toLowerCase() ? 'btn-primary' : 'btn-ghost'}`} onClick={() => saveTheme({ accent: c.hex })} title="Usar como cor principal do app">
                  Principal
                </button>
                <button type="button" className={`btn btn-sm ${theme.highlight.toLowerCase() === c.hex.toLowerCase() ? 'btn-primary' : 'btn-ghost'}`} onClick={() => saveTheme({ highlight: c.hex })} title="Usar como cor de destaque do app">
                  Destaque
                </button>
                <button type="button" className="icon-btn" title="Remover cor" onClick={() => save(palette.filter((_, j) => j !== i))}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>
          ))}
          <button type="button" className="pcolor pcolor-add" onClick={() => save([...palette, { name: '', hex: '#D6C6AE', pct: 0, meaning: '' }])}>
            <Icon name="plus" size={18} /> Adicionar cor
          </button>
        </div>
        {palette.length > 0 && (
          <p className={`small ${total === 100 ? 'muted' : 'text-danger'}`}>
            Proporção: {total}% {total !== 100 && '(o ideal é somar 100%)'} · Os botões <em>Principal</em> e <em>Destaque</em> aplicam a cor no app.
          </p>
        )}
      </div>
    </div>
  )
}

/* ---------------- Referências visuais ---------------- */
type Ref = Base & { image: string; caption: string }
function Moodboard() {
  const refs = useCollection<Ref>('moodboard')
  const [busy, setBusy] = useState(false)
  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of Array.from(files).slice(0, 8)) {
        const image = await compressImage(f, 900, 180_000)
        await refs.add({ image, caption: '' })
      }
    } catch {
      toast('Não foi possível usar essa imagem.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="block">
      <div className="block-head">
        <span className="block-label">Referências visuais</span>
        <span className="block-hint">Fotos, paletas e inspirações do seu universo visual.</span>
      </div>
      <div className="moodboard">
        {refs.items.map((r) => (
          <figure key={r.id}>
            <img src={r.image} alt={r.caption || 'Referência'} />
            <figcaption>
              <input value={r.caption} placeholder="Legenda" onChange={(e) => refs.update(r.id, { caption: e.target.value })} />
              <button className="icon-btn" title="Remover" onClick={() => confirmDelete('esta referência') && refs.remove(r.id)}>
                <Icon name="trash" size={14} />
              </button>
            </figcaption>
          </figure>
        ))}
        <label className="mood-add">
          <input type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
          <Icon name="upload" size={20} />
          {busy ? 'Enviando…' : 'Adicionar imagens'}
        </label>
      </div>
    </div>
  )
}
