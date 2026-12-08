export type Base = { id: string; createdAt?: string }

export type Profile = Base & {
  about: string
  audience: string
  pains: string
  desires: string
  voice: string
  differentials: string
  goal: string
  frequency: string
  weekly: Record<string, string>
}

export type Pillar = Base & {
  name: string
  color: string
  description: string
  examples: string
  topics?: string[] // temas do pilar (viram ideias com um clique)
  target: number // % ideal do conteúdo
}

export type PostStatus = 'ideia' | 'roteiro' | 'producao' | 'agendado' | 'publicado'

export type Post = Base & {
  title: string
  date: string // YYYY-MM-DD (pode ficar vazio enquanto é só ideia)
  time: string
  platform: string
  format: string
  pillarId: string
  status: PostStatus
  scriptId: string
  copyId: string
  notes: string
  intention?: string // a intenção estratégica do conteúdo (ex.: autoridade, conexão)
  image?: string // capa do post para a prévia do feed (data URL comprimida)
}

export type Reminder = Base & {
  title: string
  date: string
  time: string
  done: boolean
  notes: string
}

export type Script = Base & {
  title: string
  format: string
  pillarId: string
  status: 'rascunho' | 'pronto' | 'gravado'
  hook: string
  body: string
  cta: string
  notes: string
}

export type CopyKind = 'carrossel' | 'stories' | 'estatico' | 'legenda'
export type StoryFrame = { text: string; action: string }

export type Copy = Base & {
  kind?: CopyKind // copys antigas não têm: são legendas
  slides?: string[] // carrossel: texto de cada card (o 1º é a capa)
  frames?: StoryFrame[] // stories: sequência de telas
  headline?: string // estático: texto principal da arte
  support?: string // estático: texto de apoio da arte
  title: string
  pillarId: string
  formula: string
  text: string
  cta: string
  hashtags: string
  status: 'rascunho' | 'pronta' | 'usada'
}

export type Idea = Base & {
  title: string
  description: string
  links: string[]
  pillarId: string
  tags: string
  status: 'nova' | 'em-uso' | 'usada'
  favorite: boolean
}

export const PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'LinkedIn', 'Pinterest', 'Facebook', 'Blog', 'Outro']
export const FORMATS = ['Reels', 'Carrossel', 'Post estático', 'Stories', 'Live', 'Vídeo longo', 'Artigo']

export const POST_STATUS: { id: PostStatus; label: string; color: string }[] = [
  { id: 'ideia', label: 'Ideia', color: '#B9AEA6' },
  { id: 'roteiro', label: 'Em roteiro', color: '#D4A24C' },
  { id: 'producao', label: 'Em produção', color: '#B08BBB' },
  { id: 'agendado', label: 'Agendado', color: '#5F8CA3' },
  { id: 'publicado', label: 'Publicado', color: '#7A8B6F' },
]

export const PILLAR_COLORS = ['#8C3A44', '#C29A2E', '#7A8B6F', '#B07CA8', '#5F8CA3', '#C8775A', '#8C7B6B', '#4E8C83']

export const WEEKDAYS = [
  { id: 'seg', label: 'Segunda' },
  { id: 'ter', label: 'Terça' },
  { id: 'qua', label: 'Quarta' },
  { id: 'qui', label: 'Quinta' },
  { id: 'sex', label: 'Sexta' },
  { id: 'sab', label: 'Sábado' },
  { id: 'dom', label: 'Domingo' },
]

export const DEFAULT_PILLARS: Omit<Pillar, 'id'>[] = [
  {
    name: 'Autoridade',
    color: PILLAR_COLORS[0],
    description: 'Mostra que você domina o assunto: ensina, explica, quebra mitos.',
    examples: 'Dicas práticas, tutoriais, erros comuns, mitos x verdades',
    target: 35,
  },
  {
    name: 'Conexão',
    color: PILLAR_COLORS[1],
    description: 'Aproxima as pessoas de você: sua história, valores e rotina.',
    examples: 'Bastidores, sua história, opiniões, dia a dia',
    target: 30,
  },
  {
    name: 'Desejo / Prova',
    color: PILLAR_COLORS[2],
    description: 'Mostra resultados e transformações para gerar desejo.',
    examples: 'Depoimentos, antes e depois, resultados de clientes',
    target: 20,
  },
  {
    name: 'Venda',
    color: PILLAR_COLORS[3],
    description: 'Convida para comprar: apresenta o produto, oferta e próximos passos.',
    examples: 'Apresentação do serviço, oferta, quebra de objeções, chamada para o direct',
    target: 15,
  },
]

export type Cover = Base & {
  image: string // foto da capa (data URL comprimida) — vazio usa o gradiente
  gradient: string
  posY: number // enquadramento vertical da foto (0–100)
  overlay: number // escurecer a foto (0–80)
  title: string
  subtitle: string
  handle: string
  photo: string // foto de perfil (data URL)
}

export type Appearance = Base & {
  accent: string
  highlight: string
  mode: 'claro' | 'creme' | 'escuro'
  font: 'elegante' | 'classica' | 'delicada' | 'moderna'
}

/** Números do Instagram de um mês (a cliente preenche à mão). */
export type Metric = Base & {
  month: string // YYYY-MM
  followers: number // total no fim do mês
  newFollowers: number
  reach: number // contas alcançadas
  views: number
  interactions: number
  profileVisits: number
  linkClicks: number
  messages: number // conversas no direct
  notes: string
}

export const HOME_SECTIONS = [
  { id: 'capa', label: 'Capa' },
  { id: 'hoje', label: 'Relógio e cartões do dia' },
  { id: 'foco', label: 'Foco de hoje (bandeira, stories e plano)' },
  { id: 'resumo', label: 'Resumo da semana' },
  { id: 'atalhos', label: 'Atalhos' },
  { id: 'semana', label: 'Sua semana' },
  { id: 'metricas', label: 'Números do mês' },
  { id: 'proximas', label: 'Próximas postagens' },
  { id: 'lembretes', label: 'Lembretes' },
  { id: 'pilares', label: 'Equilíbrio dos pilares' },
  { id: 'ideia', label: 'Ideia rápida' },
] as const
export type HomeSectionId = (typeof HOME_SECTIONS)[number]['id']
export type HomeLayout = Base & { order: HomeSectionId[]; hidden: HomeSectionId[] }
