import { useRef } from 'react'
import { useSingleton } from '../lib/data'
import { applyTheme, BRAND, DEFAULT_THEME, FONTS, PRESETS, type Mode, type Theme } from '../lib/theme'
import type { Appearance as AppearanceT } from '../lib/types'
import Cover from '../components/Cover'
import { Icon, PageHead, Segmented, toast } from '../components/ui'

const SWATCHES = ['#8C3A44', '#A8324A', '#C0687A', '#B5654A', '#C29A2E', '#6B7A4B', '#2F6E8E', '#7A5CA6', '#161213']
const HIGHLIGHTS = ['#F3E2A0', '#F7D9DE', '#F1D7B8', '#E8E2C4', '#CFE6EE', '#E6DBF5', '#FFFFFF', '#3A3122']

export function useAppearance() {
  const { item, save } = useSingleton<AppearanceT>('appearance')
  const theme: Theme = { ...DEFAULT_THEME, ...(item ? { accent: item.accent, highlight: item.highlight, mode: item.mode, font: item.font } : {}) }
  return { theme, save: (t: Partial<Theme>) => save({ ...theme, ...t }) }
}

export default function Appearance() {
  const { theme, save } = useAppearance()
  const isPreset = (t: Theme) => PRESETS.some((p) => JSON.stringify(p.theme) === JSON.stringify(t))

  return (
    <div className="page">
      <PageHead kicker="Personalizar" title="Do seu jeito" text="Escolha as cores, o fundo e a fonte dos títulos. Tudo muda na hora e fica salvo na sua conta." />

      <section className="section">
        <div className="section-head">
          <h2>Sua capa</h2>
          <span className="muted small">Passe o mouse (ou toque) na capa e clique em “Editar capa”</span>
        </div>
        <Cover />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Paletas prontas</h2>
        </div>
        <div className="preset-grid">
          {PRESETS.map((p) => {
            const on = JSON.stringify(p.theme) === JSON.stringify(theme)
            return (
              <button key={p.name} className={`preset ${on ? 'on' : ''}`} onClick={() => save(p.theme)}>
                <span className={`preset-sample mode-${p.theme.mode}`}>
                  <i style={{ background: p.theme.accent }} />
                  <i style={{ background: p.theme.highlight }} />
                </span>
                <strong>{p.name}</strong>
                {on && <Icon name="check" size={15} />}
              </button>
            )
          })}
        </div>
      </section>

      <div className="appearance-grid">
        <section className="card">
          <h2>Cor principal</h2>
          <p className="muted small">Botões, menu, destaques e gradiente da capa.</p>
          <ColorRow value={theme.accent} options={SWATCHES} onChange={(accent) => save({ accent })} />
        </section>

        <section className="card">
          <h2>Cor de destaque</h2>
          <p className="muted small">Detalhes delicados: marcações, favoritos, seleção de texto.</p>
          <ColorRow value={theme.highlight} options={HIGHLIGHTS} onChange={(highlight) => save({ highlight })} />
        </section>

        <section className="card">
          <h2>Fundo</h2>
          <p className="muted small">Claro, creme ou escuro (ótimo para usar à noite).</p>
          <Segmented<Mode>
            value={theme.mode}
            onChange={(mode) => save({ mode })}
            options={[
              { value: 'claro', label: 'Claro' },
              { value: 'creme', label: 'Creme' },
              { value: 'escuro', label: 'Escuro' },
            ]}
          />
        </section>

        <section className="card">
          <h2>Fonte dos títulos</h2>
          <div className="font-grid">
            {FONTS.map((f) => (
              <button key={f.id} className={`font-opt ${theme.font === f.id ? 'on' : ''}`} onClick={() => save({ font: f.id })}>
                <span style={{ fontFamily: f.family }}>Aa</span>
                <small>{f.label}</small>
              </button>
            ))}
          </div>
        </section>
      </div>

      {!isPreset(theme) && (
        <button
          className="btn btn-ghost align-start"
          onClick={() => {
            save(DEFAULT_THEME)
            toast(`Cores da ${BRAND.name} restauradas`)
          }}
        >
          Voltar às cores originais
        </button>
      )}
    </div>
  )
}

function ColorRow({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const { theme } = useAppearance()
  const timer = useRef(0)
  // O seletor livre dispara muitas vezes enquanto arrasta: mostra na hora e salva quando parar.
  const live = (c: string, key: 'accent' | 'highlight') => {
    applyTheme({ ...theme, [key]: c })
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => onChange(c), 450)
  }
  const key = options === SWATCHES ? 'accent' : 'highlight'
  return (
    <div className="swatches mt">
      {options.map((c) => (
        <button key={c} type="button" className={`swatch ${value.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ background: c }} onClick={() => onChange(c)} aria-label={`Cor ${c}`} />
      ))}
      <label className="swatch swatch-custom" title="Escolher qualquer cor">
        <input type="color" value={value} onChange={(e) => live(e.target.value, key)} aria-label="Escolher qualquer cor" />
        <Icon name="plus" size={14} />
      </label>
    </div>
  )
}
