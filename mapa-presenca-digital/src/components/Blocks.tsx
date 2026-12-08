import { useEffect, useRef, useState } from 'react'
import { useSingleton } from '../lib/data'
import type { Base } from '../lib/types'
import { copyText } from '../lib/utils'
import { Icon, toast } from './ui'

/**
 * Blocos de edição que salvam sozinhos (sem botão "Salvar").
 * Cada aba da estratégia é descrita por uma lista de campos (FieldDef) e guardada num documento único.
 */
export type Pair = { a: string; b: string }
export type CardItem = Record<string, string>

export type FieldDef =
  | { key: string; type: 'text'; label: string; hint?: string; rows?: number }
  | { key: string; type: 'line'; label: string; hint?: string; big?: boolean }
  | { key: string; type: 'list'; label: string; hint?: string; placeholder?: string; quote?: boolean; copy?: boolean }
  | { key: string; type: 'tags'; label: string; hint?: string; placeholder?: string }
  | { key: string; type: 'pairs'; label: string; hint?: string; left: string; right: string; joiner?: string }
  | { key: string; type: 'cards'; label: string; hint?: string; fields: { key: string; label: string; multiline?: boolean }[]; addLabel?: string }

export type Doc = Base & Record<string, unknown>

/** Debounce: guarda a última versão e salva depois de uma pausa (ou ao sair do campo). */
function useDebouncedSave<T>(value: T, onSave: (v: T) => void, delay = 700) {
  const [local, setLocal] = useState(value)
  const timer = useRef<number>(0)
  const pending = useRef(false)
  const latest = useRef(value)
  const saveRef = useRef(onSave)
  saveRef.current = onSave
  const valueKey = JSON.stringify(value)
  useEffect(() => {
    if (!pending.current) {
      setLocal(value)
      latest.current = value
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueKey])
  const flush = () => {
    if (!pending.current) return
    clearTimeout(timer.current)
    pending.current = false
    saveRef.current(latest.current)
  }
  const change = (v: T) => {
    setLocal(v)
    latest.current = v
    pending.current = true
    clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, delay)
  }
  useEffect(() => () => flush(), []) // eslint-disable-line react-hooks/exhaustive-deps
  return { local, change, flush }
}

export function isFilled(v: unknown) {
  if (Array.isArray(v)) return v.some((x) => (typeof x === 'string' ? x.trim() : x && Object.values(x).some((y) => String(y ?? '').trim())))
  return typeof v === 'string' ? !!v.trim() : v != null && v !== ''
}

export function progressOf(doc: Doc | undefined, fields: FieldDef[]) {
  if (!fields.length) return 0
  const done = fields.filter((f) => isFilled(doc?.[f.key])).length
  return Math.round((done / fields.length) * 100)
}

/** Documento da seção + função de salvar um campo. */
export function useDoc(collection: string) {
  const { item, save } = useSingleton<Doc>(collection)
  return { doc: item, set: (key: string, value: unknown) => save({ [key]: value } as Partial<Doc>) }
}

/* ---------------- Campo genérico ---------------- */
export function BlockField({ def, value, onSave }: { def: FieldDef; value: unknown; onSave: (v: unknown) => void }) {
  switch (def.type) {
    case 'text':
    case 'line':
      return <TextBlock def={def} value={(value as string) || ''} onSave={onSave} />
    case 'list':
      return <ListBlock def={def} value={(value as string[]) || []} onSave={onSave} />
    case 'tags':
      return <TagsBlock def={def} value={(value as string[]) || []} onSave={onSave} />
    case 'pairs':
      return <PairsBlock def={def} value={(value as Pair[]) || []} onSave={onSave} />
    case 'cards':
      return <CardsBlock def={def} value={(value as CardItem[]) || []} onSave={onSave} />
  }
}

function Head({ label, hint, saved }: { label: string; hint?: string; saved?: boolean }) {
  return (
    <div className="block-head">
      <span className="block-label">
        {label} {saved && <em className="saved">salvo ✓</em>}
      </span>
      {hint && <span className="block-hint">{hint}</span>}
    </div>
  )
}

function useSavedFlag() {
  const [saved, setSaved] = useState(false)
  const t = useRef<number>(0)
  return {
    saved,
    ping: () => {
      setSaved(true)
      clearTimeout(t.current)
      t.current = window.setTimeout(() => setSaved(false), 1400)
    },
  }
}

function TextBlock({ def, value, onSave }: { def: Extract<FieldDef, { type: 'text' | 'line' }>; value: string; onSave: (v: string) => void }) {
  const flag = useSavedFlag()
  const { local, change, flush } = useDebouncedSave(value, (v) => {
    onSave(v)
    flag.ping()
  })
  return (
    <div className={`block ${def.type === 'line' && def.big ? 'block-big' : ''}`}>
      <Head label={def.label} hint={def.hint} saved={flag.saved} />
      {def.type === 'line' ? (
        <input value={local} onChange={(e) => change(e.target.value)} onBlur={flush} placeholder="Escreva aqui…" />
      ) : (
        <textarea rows={def.rows ?? 4} value={local} onChange={(e) => change(e.target.value)} onBlur={flush} placeholder="Escreva aqui…" />
      )}
    </div>
  )
}

function ListBlock({ def, value, onSave }: { def: Extract<FieldDef, { type: 'list' }>; value: string[]; onSave: (v: string[]) => void }) {
  const flag = useSavedFlag()
  const { local, change, flush } = useDebouncedSave(value, (v) => {
    onSave(v)
    flag.ping()
  })
  const [draft, setDraft] = useState('')
  const add = () => {
    const t = draft.trim()
    if (!t) return
    change([...local, t])
    setDraft('')
  }
  return (
    <div className="block">
      <Head label={def.label} hint={def.hint} saved={flag.saved} />
      <ul className={`block-list ${def.quote ? 'quotes' : ''}`}>
        {local.map((item, i) => (
          <li key={i}>
            <input
              value={item}
              onChange={(e) => change(local.map((x, j) => (j === i ? e.target.value : x)))}
              onBlur={() => {
                if (!local[i].trim()) change(local.filter((_, j) => j !== i))
                flush()
              }}
            />
            {def.copy && (
              <button type="button" className="icon-btn" title="Copiar" onClick={async () => toast((await copyText(item)) ? 'Copiado ✓' : 'Não foi possível copiar')}>
                <Icon name="copy" size={14} />
              </button>
            )}
            <button type="button" className="icon-btn" title="Remover" onClick={() => change(local.filter((_, j) => j !== i))}>
              <Icon name="x" size={14} />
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
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={add} placeholder={def.placeholder || 'Adicionar item e apertar Enter'} />
      </form>
    </div>
  )
}

function TagsBlock({ def, value, onSave }: { def: Extract<FieldDef, { type: 'tags' }>; value: string[]; onSave: (v: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const parts = draft
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !value.includes(s))
    if (parts.length) onSave([...value, ...parts])
    setDraft('')
  }
  return (
    <div className="block">
      <Head label={def.label} hint={def.hint} />
      <div className="block-tags">
        {value.map((t) => (
          <span key={t} className="btag">
            {t}
            <button type="button" onClick={() => onSave(value.filter((x) => x !== t))} aria-label={`Remover ${t}`}>
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add()
            }
          }}
          onBlur={add}
          placeholder={def.placeholder || 'Digite e aperte Enter'}
        />
      </div>
    </div>
  )
}

function PairsBlock({ def, value, onSave }: { def: Extract<FieldDef, { type: 'pairs' }>; value: Pair[]; onSave: (v: Pair[]) => void }) {
  const flag = useSavedFlag()
  const { local, change, flush } = useDebouncedSave(value, (v) => {
    onSave(v.filter((p) => p.a.trim() || p.b.trim()))
    flag.ping()
  })
  return (
    <div className="block">
      <Head label={def.label} hint={def.hint} saved={flag.saved} />
      <div className="pairs">
        <div className="pair pair-head">
          <span>{def.left}</span>
          <i />
          <span>{def.right}</span>
          <i />
        </div>
        {local.map((p, i) => (
          <div className="pair" key={i}>
            <textarea rows={1} value={p.a} onChange={(e) => change(local.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} onBlur={flush} />
            <span className="joiner">{def.joiner ?? '→'}</span>
            <textarea rows={1} value={p.b} onChange={(e) => change(local.map((x, j) => (j === i ? { ...x, b: e.target.value } : x)))} onBlur={flush} />
            <button type="button" className="icon-btn" title="Remover" onClick={() => change(local.filter((_, j) => j !== i))}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => change([...local, { a: '', b: '' }])}>
        <Icon name="plus" size={14} /> Adicionar linha
      </button>
    </div>
  )
}

function CardsBlock({ def, value, onSave }: { def: Extract<FieldDef, { type: 'cards' }>; value: CardItem[]; onSave: (v: CardItem[]) => void }) {
  const flag = useSavedFlag()
  const { local, change, flush } = useDebouncedSave(value, (v) => {
    onSave(v)
    flag.ping()
  })
  const blank = () => Object.fromEntries(def.fields.map((f) => [f.key, '']))
  return (
    <div className="block">
      <Head label={def.label} hint={def.hint} saved={flag.saved} />
      <div className="block-cards">
        {local.map((c, i) => (
          <div className="bcard" key={i}>
            {def.fields.map((f, k) =>
              f.multiline ? (
                <textarea key={f.key} rows={3} placeholder={f.label} value={c[f.key] || ''} onChange={(e) => change(local.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} onBlur={flush} />
              ) : (
                <input key={f.key} className={k === 0 ? 'bcard-title' : ''} placeholder={f.label} value={c[f.key] || ''} onChange={(e) => change(local.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} onBlur={flush} />
              ),
            )}
            <button type="button" className="icon-btn bcard-x" title="Remover" onClick={() => change(local.filter((_, j) => j !== i))}>
              <Icon name="trash" size={14} />
            </button>
          </div>
        ))}
        <button type="button" className="bcard bcard-add" onClick={() => change([...local, blank()])}>
          <Icon name="plus" size={18} /> {def.addLabel || 'Adicionar'}
        </button>
      </div>
    </div>
  )
}

/** Renderiza uma lista de campos ligados a um documento único. */
export function DocFields({ collection, fields }: { collection: string; fields: FieldDef[] }) {
  const { doc, set } = useDoc(collection)
  return (
    <div className="blocks">
      {fields.map((f) => (
        <BlockField key={f.key} def={f} value={doc?.[f.key]} onSave={(v) => set(f.key, v)} />
      ))}
    </div>
  )
}
