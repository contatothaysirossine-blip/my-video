import type { FieldDef } from '../components/Blocks'

/** As partes da Estratégia de Marca que a cliente recebe na mentoria. */
export type BrandSection = {
  id: string
  label: string
  icon: string
  title: string
  text: string
  fields: FieldDef[]
}

export const BRAND_SECTIONS: BrandSection[] = [
  {
    id: 'posicionamento',
    label: 'Posicionamento',
    icon: 'compass',
    title: 'O lugar que você quer ocupar',
    text: 'A base de toda a comunicação: território, bandeira, essência e como você quer ser percebida.',
    fields: [
      { key: 'place', type: 'text', label: 'O lugar que desejamos ocupar', hint: 'Ser reconhecida como referência em…', rows: 3 },
      { key: 'territory', type: 'line', label: 'Território de posicionamento', hint: 'Ex.: Longevidade, movimento e autonomia.' },
      { key: 'flag', type: 'line', label: 'Bandeira da marca', hint: 'A frase que resume no que você acredita.', big: true },
      { key: 'essence', type: 'line', label: 'Essência da marca' },
      { key: 'philosophy', type: 'line', label: 'Filosofia' },
      { key: 'differential', type: 'text', label: 'Diferencial', rows: 3 },
      { key: 'statement', type: 'text', label: 'Declaração de posicionamento', hint: 'Quem você é, o que faz, como faz e no que acredita.', rows: 6 },
      { key: 'perception', type: 'tags', label: 'Percepção de marca desejada', hint: 'Como você quer ser percebida.', placeholder: 'Ex.: Inteligente, Elegante, Segura…' },
      { key: 'transition', type: 'pairs', label: 'A transição de posicionamento', left: 'De', right: 'Para' },
      { key: 'goals', type: 'list', label: 'Nossos grandes objetivos', placeholder: 'Adicionar objetivo e apertar Enter' },
      { key: 'milestones', type: 'pairs', label: 'Datas importantes', left: 'Data', right: 'O que acontece', joiner: '·' },
    ],
  },
  {
    id: 'arquetipos',
    label: 'Arquétipos',
    icon: 'star',
    title: 'Personalidade e arquétipos',
    text: 'A combinação de arquétipos que dá personalidade à marca e quanto cada um aparece na comunicação.',
    fields: [{ key: 'leadership', type: 'text', label: 'Direcionamento', hint: 'Como essa personalidade deve aparecer na prática.', rows: 4 }],
  },
  {
    id: 'raiz',
    label: 'Raiz do problema',
    icon: 'bulb',
    title: 'Raiz única do problema',
    text: 'O que a sua marca combate, o que defende e o caminho que você apresenta.',
    fields: [
      { key: 'problem', type: 'text', label: 'Raiz única do problema', hint: 'O problema de fundo que está por trás das dores do seu público.', rows: 4 },
      { key: 'antidote', type: 'text', label: 'Antídoto (o seu método)', hint: 'A solução própria que você apresenta.', rows: 4 },
      { key: 'transformation', type: 'text', label: 'Transformação desejada', rows: 3 },
      { key: 'fight', type: 'line', label: 'O que combatemos' },
      { key: 'defend', type: 'line', label: 'O que defendemos' },
      { key: 'path', type: 'line', label: 'O caminho que apresentamos' },
    ],
  },
  {
    id: 'persona',
    label: 'Persona',
    icon: 'user',
    title: 'Para quem você fala',
    text: 'Quem é a sua cliente ideal: o que sente, o que deseja e o que procura em você.',
    fields: [
      { key: 'name', type: 'line', label: 'Persona central', hint: 'Ex.: A mulher que deseja viver melhor ao longo dos anos.', big: true },
      { key: 'who', type: 'text', label: 'Quem é essa pessoa?', rows: 5 },
      { key: 'traits', type: 'list', label: 'Características comportamentais' },
      { key: 'pains', type: 'list', label: 'Dores conscientes', hint: 'O que ela sabe e fala que sente.' },
      { key: 'hidden', type: 'list', label: 'Dores inconscientes', hint: 'Os medos que estão por trás.' },
      { key: 'desire', type: 'text', label: 'Desejo profundo', rows: 2 },
      { key: 'thoughts', type: 'list', label: 'O que ela pensa, mas nem sempre fala', quote: true, copy: true, placeholder: 'Ex.: Tenho medo de precisar depender de alguém.' },
      { key: 'seeks', type: 'text', label: 'O que ela procura em você?', rows: 3 },
      { key: 'moments', type: 'pairs', label: 'Diferentes momentos da mesma persona', left: 'Momento', right: 'O que ela busca' },
      { key: 'priority', type: 'text', label: 'Prioridade comercial', rows: 2 },
      { key: 'others', type: 'text', label: 'Públicos complementares', rows: 2 },
    ],
  },
  {
    id: 'arquitetura',
    label: 'Arquitetura',
    icon: 'columns',
    title: 'Arquitetura das marcas',
    text: 'Como a marca pessoal, a filosofia, o método e a empresa se conectam.',
    fields: [
      {
        key: 'brands',
        type: 'cards',
        label: 'Marcas',
        addLabel: 'Adicionar marca',
        fields: [
          { key: 'name', label: 'Nome (ex.: Método Viva Melhor)' },
          { key: 'role', label: 'Papel (ex.: a metodologia)' },
          { key: 'text', label: 'O que representa', multiline: true },
          { key: 'sign', label: 'Assinatura (opcional)' },
        ],
      },
    ],
  },
  {
    id: 'visual',
    label: 'Identidade visual',
    icon: 'palette',
    title: 'Universo visual e sensorial',
    text: 'Paleta, tipografia, fotografia e referências. Você pode aplicar a paleta no próprio app.',
    fields: [
      { key: 'concept', type: 'text', label: 'Conceito estético', rows: 3 },
      { key: 'type', type: 'text', label: 'Direção tipográfica', rows: 3 },
      { key: 'photo', type: 'list', label: 'Direção fotográfica' },
      { key: 'look', type: 'list', label: 'Imagem pessoal', hint: 'Roupas, acessórios, maquiagem.' },
      { key: 'sensory', type: 'tags', label: 'Elementos sensoriais', placeholder: 'Ex.: Livros, Madeira, Luz natural…' },
      { key: 'direction', type: 'text', label: 'Direcionamento de imagem', rows: 3 },
    ],
  },
  {
    id: 'verbal',
    label: 'Comunicação verbal',
    icon: 'chat',
    title: 'Como você fala',
    text: 'Tom de voz, vocabulário próprio, frases de reforço e o que evitar.',
    fields: [
      { key: 'tone', type: 'text', label: 'Tom de voz', rows: 4 },
      { key: 'traits', type: 'pairs', label: 'Características da comunicação', left: 'É…', right: '…sem ser', joiner: 'sem ser' },
      { key: 'vocabulary', type: 'tags', label: 'Vocabulário próprio', placeholder: 'Ex.: longevidade, autonomia…' },
      { key: 'phrases', type: 'list', label: 'Frases de reforço do posicionamento', copy: true, placeholder: 'Adicionar frase e apertar Enter' },
      { key: 'avoid', type: 'list', label: 'O que devemos evitar' },
      { key: 'signature', type: 'line', label: 'Assinatura', hint: 'Ex.: Acolher. Acompanhar. Cuidar.' },
    ],
  },
]

export const brandCollection = (id: string) => `brand_${id}`

export const ARCHETYPES = [
  { name: 'Inocente', motto: 'Leveza, esperança e confiança' },
  { name: 'Sábia', motto: 'Conhecimento que direciona' },
  { name: 'Exploradora', motto: 'Liberdade e descoberta' },
  { name: 'Fora da lei', motto: 'Ruptura e transformação' },
  { name: 'Maga', motto: 'Visão que transforma' },
  { name: 'Heroína', motto: 'Coragem e superação' },
  { name: 'Amante', motto: 'Beleza, desejo e conexão' },
  { name: 'Bobo da corte', motto: 'Alegria e leveza' },
  { name: 'Cara comum', motto: 'Pertencimento e proximidade' },
  { name: 'Cuidadora', motto: 'Acolhimento e proteção' },
  { name: 'Governante', motto: 'Liderança e controle' },
  { name: 'Criadora', motto: 'Criatividade e originalidade' },
]

export type ArchetypeItem = { name: string; pct: number; motto: string; activate: string[]; perception: string }
export type PaletteColor = { name: string; hex: string; pct: number; meaning: string }
