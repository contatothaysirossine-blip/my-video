/** Identidade da Unique: cores padrão do app. Troque aqui se a marca mudar. */
export const BRAND = {
  name: 'Unique',
  accent: '#E3242B', // vermelho
  highlight: '#F6D3D5', // rosado claro (detalhes)
  ink: '#0A0A0A', // preto
  paper: '#FFFFFF', // branco
}

export type Mode = 'claro' | 'creme' | 'escuro'
export type FontId = 'elegante' | 'classica' | 'delicada' | 'moderna'

export type Theme = {
  accent: string
  highlight: string
  mode: Mode
  font: FontId
}

export const DEFAULT_THEME: Theme = { accent: BRAND.accent, highlight: BRAND.highlight, mode: 'escuro', font: 'elegante' }

export const PRESETS: { name: string; theme: Theme }[] = [
  { name: 'Unique', theme: DEFAULT_THEME },
  { name: 'Unique clara', theme: { accent: BRAND.accent, highlight: BRAND.highlight, mode: 'claro', font: 'elegante' } },
  { name: 'Marsala', theme: { accent: '#8C3A44', highlight: '#F3E2A0', mode: 'creme', font: 'elegante' } },
  { name: 'Rosé', theme: { accent: '#C0687A', highlight: '#F7D9DE', mode: 'claro', font: 'delicada' } },
  { name: 'Terracota', theme: { accent: '#B5654A', highlight: '#F1D7B8', mode: 'creme', font: 'elegante' } },
  { name: 'Oliva', theme: { accent: '#6B7A4B', highlight: '#E8E2C4', mode: 'creme', font: 'classica' } },
  { name: 'Oceano', theme: { accent: '#2F6E8E', highlight: '#CFE6EE', mode: 'claro', font: 'moderna' } },
  { name: 'Lavanda', theme: { accent: '#7A5CA6', highlight: '#E6DBF5', mode: 'claro', font: 'delicada' } },
  { name: 'Noir dourado', theme: { accent: '#C49A45', highlight: '#3A3122', mode: 'escuro', font: 'classica' } },
]

export const FONTS: { id: FontId; label: string; family: string }[] = [
  { id: 'elegante', label: 'Elegante', family: "'Fraunces', Georgia, serif" },
  { id: 'classica', label: 'Clássica', family: "'Playfair Display', Georgia, serif" },
  { id: 'delicada', label: 'Delicada', family: "'Cormorant Garamond', Georgia, serif" },
  { id: 'moderna', label: 'Moderna', family: "'Poppins', system-ui, sans-serif" },
]

const MODES: Record<Mode, { bg: string; surface: string; ink: string }> = {
  claro: { bg: '#FFFFFF', surface: '#FFFFFF', ink: BRAND.ink },
  creme: { bg: '#FBF8F1', surface: '#FFFFFF', ink: BRAND.ink },
  escuro: { bg: '#070707', surface: '#141414', ink: '#F4F1EE' },
}

const LS_KEY = 'mpd_theme'

export function applyTheme(t: Theme) {
  const root = document.documentElement
  const m = MODES[t.mode] ?? MODES.creme
  root.style.setProperty('--accent', t.accent)
  root.style.setProperty('--highlight', t.highlight)
  root.style.setProperty('--bg', m.bg)
  root.style.setProperty('--surface', m.surface)
  root.style.setProperty('--ink', m.ink)
  root.style.setProperty('--serif', (FONTS.find((f) => f.id === t.font) ?? FONTS[0]).family)
  root.dataset.mode = t.mode
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', m.bg)
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(t))
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

/** Aplica o último tema usado neste aparelho antes de desenhar a tela (sem "piscar"). */
export function applyCachedTheme() {
  try {
    const t = JSON.parse(localStorage.getItem(LS_KEY) || 'null') as Theme | null
    applyTheme(t ? { ...DEFAULT_THEME, ...t } : DEFAULT_THEME)
  } catch {
    applyTheme(DEFAULT_THEME)
  }
}

/** Cor de texto legível (preto ou branco) sobre uma cor de fundo. */
export function readableOn(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? BRAND.ink : '#FFFFFF'
}
