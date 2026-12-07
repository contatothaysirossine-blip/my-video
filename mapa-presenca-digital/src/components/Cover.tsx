import { useRef, useState, type CSSProperties } from 'react'
import { useData, useSingleton } from '../lib/data'
import type { Cover as CoverT } from '../lib/types'
import { compressImage } from '../lib/utils'
import { Field, Icon, Modal, Segmented, toast } from './ui'

export const GRADIENTS: { id: string; label: string; css: string }[] = [
  { id: 'tema', label: 'Minhas cores', css: 'linear-gradient(125deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 70%, var(--highlight)) 60%, var(--highlight) 130%)' },
  { id: 'manteiga', label: 'Manteiga', css: 'linear-gradient(135deg, var(--highlight) 0%, color-mix(in srgb, var(--highlight) 75%, white) 55%, color-mix(in srgb, var(--accent) 25%, var(--highlight)) 100%)' },
  { id: 'noite', label: 'Noite', css: 'linear-gradient(135deg, #161213 0%, color-mix(in srgb, var(--accent) 70%, #161213) 100%)' },
  { id: 'aurora', label: 'Aurora', css: 'radial-gradient(circle at 15% 20%, var(--highlight) 0%, transparent 45%), radial-gradient(circle at 85% 80%, color-mix(in srgb, var(--accent) 60%, white) 0%, transparent 50%), var(--accent)' },
  { id: 'papel', label: 'Papel', css: 'radial-gradient(circle at 80% 10%, color-mix(in srgb, var(--highlight) 70%, transparent) 0%, transparent 40%), var(--surface-2)' },
  { id: 'listras', label: 'Editorial', css: 'repeating-linear-gradient(115deg, var(--accent) 0 38px, color-mix(in srgb, var(--accent) 88%, black) 38px 76px)' },
]

const DARK_TEXT = new Set(['manteiga', 'papel'])
export const DEFAULT_COVER_IMAGE = '/capa-mapa.jpg'

export const defaultCover = (name: string): Partial<CoverT> => ({
  // Capa padrão: a foto com o título "Mapa de presença digital" já aplicado na imagem.
  image: DEFAULT_COVER_IMAGE,
  gradient: 'tema',
  posY: 50,
  overlay: 0,
  title: '',
  subtitle: '',
  handle: '',
  photo: '',
})

export function CoverView({ cover, onEdit, compact }: { cover: Partial<CoverT>; onEdit?: () => void; compact?: boolean }) {
  const g = GRADIENTS.find((x) => x.id === cover.gradient) ?? GRADIENTS[0]
  const dark = !cover.image && DARK_TEXT.has(g.id)
  const style: CSSProperties = cover.image
    ? { backgroundImage: `url(${cover.image})`, backgroundPosition: `center ${cover.posY ?? 50}%` }
    : { background: g.css }
  return (
    <section className={`cover ${dark ? 'cover-dark' : ''} ${compact ? 'cover-compact' : ''}`} style={style}>
      {cover.image && <div className="cover-shade" style={{ opacity: (cover.overlay ?? 35) / 100 }} />}
      {!cover.image && <div className="cover-deco" aria-hidden="true" />}
      <div className="cover-inner">
        {cover.photo && <img className="cover-photo" src={cover.photo} alt="" />}
        <div className="cover-text">
          {cover.handle && <span className="cover-handle">{cover.handle.startsWith('@') ? cover.handle : `@${cover.handle}`}</span>}
          {(cover.title || !cover.image) && <h2 className="cover-title">{cover.title || 'Mapa de Presença Digital'}</h2>}
          {cover.subtitle && <p className="cover-sub">{cover.subtitle}</p>}
        </div>
      </div>
      {onEdit && (
        <button className="cover-edit" onClick={onEdit}>
          <Icon name="image" size={15} /> Editar capa
        </button>
      )}
    </section>
  )
}

export default function Cover() {
  const { user } = useData()
  const { item, save } = useSingleton<CoverT>('cover')
  const [editing, setEditing] = useState(false)
  const cover = { ...defaultCover(user.name), ...item }
  return (
    <>
      <CoverView cover={cover} onEdit={() => setEditing(true)} />
      {editing && (
        <CoverModal
          cover={cover}
          onClose={() => setEditing(false)}
          onSave={(c) => {
            save(c)
            toast('Capa atualizada ✓')
            setEditing(false)
          }}
        />
      )}
    </>
  )
}

function CoverModal({ cover, onClose, onSave }: { cover: Partial<CoverT>; onClose: () => void; onSave: (c: Partial<CoverT>) => void }) {
  const [form, setForm] = useState(cover)
  const [tab, setTab] = useState<'fundo' | 'textos'>('fundo')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const set = (p: Partial<CoverT>) => setForm((f) => ({ ...f, ...p }))

  const pick = async (file: File | undefined, kind: 'image' | 'photo') => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast('Escolha um arquivo de imagem.')
    setBusy(true)
    try {
      const data = kind === 'image' ? await compressImage(file, 1800) : await compressImage(file, 400, 120_000)
      set(kind === 'image' ? { image: data } : { photo: data })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível usar essa imagem.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Editar capa"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="spacer" />
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={() => onSave(form)} disabled={busy}>
            Salvar capa
          </button>
        </>
      }
    >
      <div className="cover-preview">
        <CoverView cover={form} compact />
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'fundo', label: 'Fundo', icon: 'image' },
          { value: 'textos', label: 'Textos e foto', icon: 'pen' },
        ]}
      />

      {tab === 'fundo' ? (
        <div className="form-grid mt">
          <div className="field-full">
            <span className="field-label">Capa do Mapa ou gradientes (acompanham as cores que você escolher)</span>
            <div className="gradient-grid">
              <button
                type="button"
                className={`gradient-opt ${form.image === DEFAULT_COVER_IMAGE ? 'on' : ''}`}
                style={{ backgroundImage: `url(${DEFAULT_COVER_IMAGE})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
                onClick={() => set({ image: DEFAULT_COVER_IMAGE, overlay: 0, title: '' })}
              >
                <span>Capa do Mapa</span>
              </button>
              {GRADIENTS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`gradient-opt ${!form.image && form.gradient === g.id ? 'on' : ''}`}
                  style={{ background: g.css }}
                  onClick={() => set({ gradient: g.id, image: '' })}
                >
                  <span>{g.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="field-full upload-row">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0], 'image')} />
            <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Icon name="upload" size={16} /> {busy ? 'Preparando…' : form.image ? 'Trocar foto da capa' : 'Usar uma foto minha'}
            </button>
            {form.image && (
              <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => set({ image: '' })}>
                Remover foto
              </button>
            )}
          </div>
          {form.image && (
            <>
              <Field label={`Enquadramento: ${form.posY ?? 50}%`}>
                <input type="range" min={0} max={100} value={form.posY ?? 50} onChange={(e) => set({ posY: Number(e.target.value) })} />
              </Field>
              <Field label={`Escurecer a foto: ${form.overlay ?? 35}%`} hint="Deixa o texto mais legível.">
                <input type="range" min={0} max={80} value={form.overlay ?? 35} onChange={(e) => set({ overlay: Number(e.target.value) })} />
              </Field>
            </>
          )}
        </div>
      ) : (
        <div className="form-grid mt">
          <Field label="Título" full>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Mapa de Presença Digital" />
          </Field>
          <Field label="Frase / subtítulo" full hint="Um lema, sua missão ou a frase do ano.">
            <input value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} placeholder="Ex.: Constância gera presença ✨" />
          </Field>
          <Field label="Seu @">
            <input value={form.handle} onChange={(e) => set({ handle: e.target.value })} placeholder="@seuperfil" />
          </Field>
          <Field label="Foto de perfil">
            <div className="inline">
              <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0], 'photo')} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => photoRef.current?.click()} disabled={busy}>
                <Icon name="upload" size={14} /> {form.photo ? 'Trocar' : 'Enviar foto'}
              </button>
              {form.photo && (
                <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => set({ photo: '' })}>
                  Remover
                </button>
              )}
            </div>
          </Field>
        </div>
      )}
    </Modal>
  )
}
