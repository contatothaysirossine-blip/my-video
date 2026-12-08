/**
 * Ferramentas do conector: o Claude da cliente lê e preenche o Mapa de Presença Digital dela.
 * Os dados ficam em users/{uid}/items/{id} → { collection, data, created_at } (o mesmo formato do app).
 */
import { readFileSync } from 'node:fs'
import { z } from 'zod'

const { sections: SECTIONS, archetypes: ARCHETYPES } = JSON.parse(readFileSync(new URL('./brand-sections.json', import.meta.url), 'utf8'))
const collectionOf = (s) => s.collection || `brand_${s.id}`

const FORMATS = ['Reels', 'Carrossel', 'Post estático', 'Stories', 'Live', 'Vídeo longo', 'Artigo']
const STAGES = ['ideia', 'roteiro', 'producao', 'agendado', 'publicado']
const DAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']
const DAY_LABEL = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' }
const PILLAR_COLORS = ['#8C3A44', '#C29A2E', '#7A8B6F', '#B07CA8', '#5F8CA3', '#C8775A', '#8C7B6B', '#4E8C83']
const STORY_ACTIONS = ['Texto', 'Vídeo falando', 'Foto / bastidor', 'Enquete', 'Caixa de perguntas', 'Quiz', 'Controle deslizante', 'Link', 'Contagem regressiva', 'Repost']

const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD')
const TIME = z.string().regex(/^\d{2}:\d{2}$/, 'Use o formato HH:MM')
const text = (max = 4000) => z.string().max(max)

/* ---------------- Acesso aos dados ---------------- */
export function store(db, uid) {
  const col = db.collection('users').doc(uid).collection('items')
  const now = () => new Date().toISOString()
  return {
    async all() {
      const snap = await col.get()
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
    },
    async list(collection) {
      const snap = await col.where('collection', '==', collection).get()
      return snap.docs.map((d) => ({ id: d.id, ...d.data().data, _created: d.data().created_at })).sort((a, b) => (a._created || '').localeCompare(b._created || ''))
    },
    async add(collection, data) {
      const ref = col.doc()
      await ref.set({ collection, data, created_at: now(), by: 'claude' })
      return ref.id
    },
    async patch(id, collection, patch) {
      const ref = col.doc(id)
      const snap = await ref.get()
      if (!snap.exists || snap.data().collection !== collection) return false
      await ref.update({ data: { ...snap.data().data, ...patch }, updated_at: now() })
      return true
    },
    async singleton(collection) {
      const snap = await col.where('collection', '==', collection).limit(1).get()
      return snap.empty ? null : { id: snap.docs[0].id, data: snap.docs[0].data().data || {} }
    },
    async saveSingleton(collection, patch) {
      const cur = await this.singleton(collection)
      if (!cur) return this.add(collection, patch)
      await col.doc(cur.id).update({ data: { ...cur.data, ...patch }, updated_at: now() })
      return cur.id
    },
  }
}

/* ---------------- Ajudantes ---------------- */
const ok = (msg) => ({ content: [{ type: 'text', text: msg }] })
const fail = (msg) => ({ content: [{ type: 'text', text: msg }], isError: true })
const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function findPillar(pillars, name) {
  if (!name) return { id: '' }
  const n = norm(name)
  const p = pillars.find((x) => norm(x.name) === n) || pillars.find((x) => norm(x.name).includes(n) || n.includes(norm(x.name)))
  return p ? { id: p.id, name: p.name } : { id: '', missing: name }
}

function asList(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean)
  if (typeof v === 'string')
    return v
      .split('\n')
      .map((x) => x.replace(/^[-•*\d.)\s]+/, '').trim())
      .filter(Boolean)
  return null
}

function asPairs(v) {
  if (!Array.isArray(v)) return null
  return v
    .map((p) => {
      if (Array.isArray(p)) return { a: String(p[0] ?? ''), b: String(p[1] ?? '') }
      if (p && typeof p === 'object') {
        const vals = Object.values(p).map(String)
        return { a: String(p.a ?? p.de ?? p.esquerda ?? vals[0] ?? ''), b: String(p.b ?? p.para ?? p.direita ?? vals[1] ?? '') }
      }
      return { a: String(p), b: '' }
    })
    .filter((p) => p.a.trim() || p.b.trim())
}

/** Converte o que o Claude mandou para o formato que o app usa em cada tipo de campo. */
function coerce(field, value, current, mode) {
  switch (field.type) {
    case 'text':
    case 'line':
      if (typeof value !== 'string') return { error: `"${field.key}" precisa ser um texto.` }
      return { value: mode === 'acrescentar' && current ? `${current}\n\n${value}` : value }
    case 'list':
    case 'tags': {
      const list = asList(value)
      if (!list) return { error: `"${field.key}" precisa ser uma lista de textos.` }
      return { value: mode === 'acrescentar' ? [...(current || []), ...list.filter((x) => !(current || []).includes(x))] : list }
    }
    case 'pairs': {
      const pairs = asPairs(value)
      if (!pairs) return { error: `"${field.key}" precisa ser uma lista de pares {a, b}.` }
      return { value: mode === 'acrescentar' ? [...(current || []), ...pairs] : pairs }
    }
    case 'cards': {
      if (!Array.isArray(value)) return { error: `"${field.key}" precisa ser uma lista de cartões.` }
      const keys = field.fields.map((f) => f.key)
      const cards = value.map((c) => Object.fromEntries(keys.map((k) => [k, String(c?.[k] ?? '')])))
      return { value: mode === 'acrescentar' ? [...(current || []), ...cards] : cards }
    }
  }
  return { error: 'Tipo de campo desconhecido.' }
}

const typeHelp = (f) =>
  ({
    text: 'texto',
    line: 'texto curto (uma linha)',
    list: 'lista de textos',
    tags: 'lista de palavras curtas',
    pairs: `lista de pares {a: "${f.left}", b: "${f.right}"}`,
    cards: `lista de objetos {${(f.fields || []).map((x) => x.key).join(', ')}}`,
  })[f.type]

const SECTION_HELP = SECTIONS.map((s) => `• ${s.id} (${s.label}): ${s.fields.map((f) => `${f.key} = ${f.label} [${typeHelp(f)}]`).join('; ')}`).join('\n')

function readable(value, field) {
  if (value == null || value === '' || (Array.isArray(value) && !value.length)) return '—'
  if (field.type === 'pairs') return value.map((p) => `  · ${p.a} ${field.joiner ?? '→'} ${p.b}`).join('\n')
  if (field.type === 'cards') return value.map((c) => `  · ${field.fields.map((f) => c[f.key]).filter(Boolean).join(' | ')}`).join('\n')
  if (Array.isArray(value)) return value.map((x) => `  · ${x}`).join('\n')
  return String(value)
}

/* ---------------- Registro das ferramentas ---------------- */
export function registerTools(server, s, who) {
  const tool = (name, config, fn) =>
    server.registerTool(name, config, async (args) => {
      try {
        return await fn(args)
      } catch (e) {
        console.error('ferramenta', name, e)
        return fail('Não foi possível concluir agora. Tente de novo em instantes.')
      }
    })

  /* ---------- Leitura ---------- */
  tool(
    'ver_mapa',
    {
      title: 'Ver o mapa',
      description:
        'Resumo do Mapa de Presença Digital da cliente: o que já foi preenchido na estratégia, linhas editoriais (com ids), conteúdos dos próximos 21 dias, rituais de stories, plano de execução e contagens. Use primeiro, antes de preencher qualquer coisa.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const rows = await s.all()
      const by = (c) => rows.filter((r) => r.collection === c)
      const today = new Date().toISOString().slice(0, 10)
      const until = new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10)
      const pillars = by('pillars').map((r) => ({ id: r.id, ...r.data }))
      const posts = by('posts')
        .map((r) => ({ id: r.id, ...r.data }))
        .filter((p) => p.date >= today && p.date <= until)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      const strategy = SECTIONS.map((sec) => {
        const d = by(collectionOf(sec))[0]?.data || {}
        const filled = sec.fields.filter((f) => {
          const v = d[f.key]
          return Array.isArray(v) ? v.length : String(v ?? '').trim()
        }).length
        const extra = sec.id === 'arquetipos' ? `arquétipos: ${(d.items || []).map((a) => `${a.name} ${a.pct || 0}%`).join(', ') || 'nenhum'}` : sec.id === 'visual' ? ` · paleta: ${(d.palette || []).length} cores` : ''
        return `  · ${sec.id} (${sec.label}): ${sec.id === 'arquetipos' ? '' : `${filled}/${sec.fields.length} campos`}${extra}`
      }).join('\n')
      const rituals = by('stories_plan')[0]?.data?.rituals || {}
      const phases = by('phases')
        .map((r) => ({ id: r.id, ...r.data }))
        .sort((a, b) => (a.order || 0) - (b.order || 0))
      const lines = [
        `MAPA DE ${who.name.toUpperCase()} (hoje: ${today})`,
        '',
        'ESTRATÉGIA DE MARCA',
        strategy,
        '',
        'LINHAS EDITORIAIS',
        pillars.length ? pillars.map((p) => `  · [${p.id}] ${p.name} (${p.target || 0}%) — ${p.description || 'sem objetivo'}${p.topics?.length ? ` · temas: ${p.topics.join('; ')}` : ''}`).join('\n') : '  (nenhuma)',
        '',
        'PRÓXIMOS CONTEÚDOS (21 dias)',
        posts.length ? posts.map((p) => `  · [${p.id}] ${p.date} ${p.time || ''} · ${p.format} · ${p.title} (${p.status})`).join('\n') : '  (nada planejado)',
        '',
        'RITUAIS DE STORIES',
        DAYS.map((d) => `  · ${DAY_LABEL[d]}: ${rituals[d]?.ritual || '—'}${rituals[d]?.perception ? ` (${rituals[d].perception})` : ''}`).join('\n'),
        '',
        'PLANO DE EXECUÇÃO',
        phases.length ? phases.map((p) => `  · [${p.id}] ${p.title} (${p.period || 'sem período'}): ${(p.tasks || []).filter((t) => t.done).length}/${(p.tasks || []).length} tarefas`).join('\n') : '  (nenhuma fase)',
        '',
        `TOTAIS: ${by('copies').length} copys · ${by('scripts').length} roteiros · ${by('ideas').length} ideias · ${by('reminders').filter((r) => !r.data.done).length} lembretes abertos · ${by('bios').length} bios · ${by('highlights').length} destaques`,
      ]
      return ok(lines.join('\n'))
    },
  )

  tool(
    'ler_estrategia',
    {
      title: 'Ler a estratégia',
      description: `Lê o conteúdo completo de uma parte da estratégia de marca (ou de todas). Partes: ${SECTIONS.map((x) => x.id).join(', ')}.`,
      inputSchema: { secao: z.enum(SECTIONS.map((x) => x.id)).optional().describe('Deixe vazio para ler todas') },
      annotations: { readOnlyHint: true },
    },
    async ({ secao }) => {
      const out = []
      for (const sec of SECTIONS.filter((x) => !secao || x.id === secao)) {
        const d = (await s.singleton(collectionOf(sec)))?.data || {}
        out.push(`## ${sec.label} (${sec.id})`)
        if (sec.id === 'arquetipos')
          out.push(
            (d.items || []).map((a) => `${a.name} — ${a.pct || 0}% — ${a.motto || ''}\n  Como ativar: ${(a.activate || []).join('; ') || '—'}\n  Percepção: ${a.perception || '—'}`).join('\n') || 'Nenhum arquétipo escolhido.',
          )
        if (sec.id === 'visual') out.push(`Paleta: ${(d.palette || []).map((c) => `${c.name} ${c.hex} ${c.pct || 0}%${c.meaning ? ` (${c.meaning})` : ''}`).join('; ') || '—'}`)
        for (const f of sec.fields) out.push(`${f.label}:\n${readable(d[f.key], f)}`)
        out.push('')
      }
      return ok(out.join('\n'))
    },
  )

  /* ---------- Estratégia ---------- */
  tool(
    'preencher_estrategia',
    {
      title: 'Preencher a estratégia',
      description: `Preenche campos de uma parte da estratégia de marca (ou do plano do Instagram). Mande só os campos que quer mudar. Partes e campos:\n${SECTION_HELP}\nPara arquétipos use definir_arquetipos e para a paleta use definir_paleta.`,
      inputSchema: {
        secao: z.enum(SECTIONS.map((x) => x.id)),
        campos: z.record(z.string(), z.any()).describe('Objeto { chave_do_campo: valor }'),
        modo: z.enum(['substituir', 'acrescentar']).default('substituir').describe('acrescentar soma às listas e textos existentes'),
      },
    },
    async ({ secao, campos, modo }) => {
      const sec = SECTIONS.find((x) => x.id === secao)
      const cur = (await s.singleton(collectionOf(sec)))?.data || {}
      const patch = {}
      const errors = []
      for (const [k, v] of Object.entries(campos || {})) {
        const f = sec.fields.find((x) => x.key === k || norm(x.label) === norm(k))
        if (!f) {
          errors.push(`campo desconhecido "${k}"`)
          continue
        }
        const r = coerce(f, v, cur[f.key], modo)
        if (r.error) errors.push(r.error)
        else patch[f.key] = r.value
      }
      if (!Object.keys(patch).length) return fail(`Nada foi salvo. ${errors.join(' ')} Campos de ${sec.label}: ${sec.fields.map((f) => f.key).join(', ')}.`)
      await s.saveSingleton(collectionOf(sec), patch)
      const names = Object.keys(patch).map((k) => sec.fields.find((f) => f.key === k).label)
      return ok(`Salvo em ${sec.label}: ${names.join(', ')}.${errors.length ? ` Ignorado: ${errors.join(' ')}` : ''}`)
    },
  )

  tool(
    'definir_arquetipos',
    {
      title: 'Definir arquétipos',
      description: `Define a composição arquetípica (substitui a atual). Arquétipos válidos: ${ARCHETYPES.map((a) => a.name).join(', ')}. As porcentagens devem somar 100.`,
      inputSchema: {
        arquetipos: z
          .array(
            z.object({
              nome: z.string(),
              porcentagem: z.number().min(0).max(100),
              frase: z.string().optional(),
              como_ativar: z.array(z.string()).optional(),
              percepcao: z.string().optional(),
            }),
          )
          .min(1)
          .max(4),
        direcionamento: z.string().optional().describe('Como a personalidade aparece na prática'),
      },
    },
    async ({ arquetipos, direcionamento }) => {
      const items = []
      for (const a of arquetipos) {
        const base = ARCHETYPES.find((x) => norm(x.name) === norm(a.nome) || norm(x.name).startsWith(norm(a.nome).slice(0, 4)))
        if (!base) return fail(`Arquétipo desconhecido: ${a.nome}. Use: ${ARCHETYPES.map((x) => x.name).join(', ')}.`)
        items.push({ name: base.name, pct: a.porcentagem, motto: a.frase || base.motto, activate: a.como_ativar || [], perception: a.percepcao || '' })
      }
      await s.saveSingleton('brand_arquetipos', { items, ...(direcionamento ? { leadership: direcionamento } : {}) })
      const total = items.reduce((t, a) => t + a.pct, 0)
      return ok(`Arquétipos salvos: ${items.map((a) => `${a.name} ${a.pct}%`).join(', ')}.${total !== 100 ? ` Atenção: somam ${total}%.` : ''}`)
    },
  )

  tool(
    'definir_paleta',
    {
      title: 'Definir paleta de cores',
      description: 'Define a paleta cromática da identidade visual (substitui a atual). As porcentagens são a proporção de uso de cada cor.',
      inputSchema: {
        cores: z
          .array(z.object({ nome: z.string(), hex: z.string().regex(/^#?[0-9a-fA-F]{6}$/), porcentagem: z.number().min(0).max(100).default(0), significado: z.string().optional() }))
          .min(1)
          .max(10),
      },
    },
    async ({ cores }) => {
      const palette = cores.map((c) => ({ name: c.nome, hex: `#${c.hex.replace('#', '').toUpperCase()}`, pct: c.porcentagem, meaning: c.significado || '' }))
      await s.saveSingleton('brand_visual', { palette })
      return ok(`Paleta salva: ${palette.map((c) => `${c.name} ${c.hex}`).join(', ')}.`)
    },
  )

  /* ---------- Linha editorial ---------- */
  tool(
    'salvar_linha_editorial',
    {
      title: 'Criar ou atualizar linha editorial',
      description: 'Cria uma linha editorial (pilar) ou atualiza uma existente (pelo id ou pelo nome). Temas viram ideias com um clique no app.',
      inputSchema: {
        id: z.string().optional(),
        nome: z.string().min(1).max(80),
        objetivo: z.string().max(600).optional(),
        temas: z.array(z.string()).optional(),
        porcentagem: z.number().min(0).max(100).optional().describe('% ideal dos conteúdos'),
        formatos: z.string().max(400).optional(),
        modo_temas: z.enum(['substituir', 'acrescentar']).default('substituir'),
      },
    },
    async (a) => {
      const pillars = await s.list('pillars')
      const cur = (a.id && pillars.find((p) => p.id === a.id)) || pillars.find((p) => norm(p.name) === norm(a.nome))
      const data = {
        name: a.nome,
        ...(a.objetivo !== undefined && { description: a.objetivo }),
        ...(a.porcentagem !== undefined && { target: a.porcentagem }),
        ...(a.formatos !== undefined && { examples: a.formatos }),
        ...(a.temas && { topics: a.modo_temas === 'acrescentar' ? [...(cur?.topics || []), ...a.temas] : a.temas }),
      }
      if (cur) {
        await s.patch(cur.id, 'pillars', data)
        return ok(`Linha editorial "${a.nome}" atualizada.`)
      }
      const id = await s.add('pillars', { description: '', examples: '', topics: [], target: 0, color: PILLAR_COLORS[pillars.length % PILLAR_COLORS.length], ...data })
      return ok(`Linha editorial "${a.nome}" criada [${id}].`)
    },
  )

  tool(
    'definir_ritmo_da_semana',
    {
      title: 'Definir o ritmo da semana',
      description: 'Define o que postar em cada dia da semana (aparece no painel) e a frequência de postagem.',
      inputSchema: {
        dias: z.object(Object.fromEntries(DAYS.map((d) => [d, z.string().max(200).optional()]))).optional().describe('Ex.: { "seg": "Autoridade · Carrossel" }'),
        frequencia: z.string().optional(),
      },
    },
    async ({ dias, frequencia }) => {
      const cur = (await s.singleton('profile'))?.data || {}
      await s.saveSingleton('profile', { ...(dias && { weekly: { ...(cur.weekly || {}), ...dias } }), ...(frequencia && { frequency: frequencia }) })
      return ok('Ritmo da semana salvo.')
    },
  )

  /* ---------- Planejamento ---------- */
  const postShape = {
    titulo: z.string().min(1).max(200),
    data: ISO_DATE,
    horario: TIME.optional(),
    formato: z.enum(FORMATS).default('Reels'),
    linha_editorial: z.string().optional().describe('Nome da linha editorial (pilar)'),
    intencao: z.string().max(200).optional().describe('Ex.: Autoridade, Conexão, Introdução da nova fase'),
    etapa: z.enum(STAGES).default('ideia'),
    rede: z.string().default('Instagram'),
    notas: text(2000).optional(),
  }
  tool(
    'criar_conteudos',
    {
      title: 'Planejar conteúdos no calendário',
      description: 'Coloca um ou vários conteúdos no calendário de planejamento (ex.: o calendário do mês inteiro).',
      inputSchema: { conteudos: z.array(z.object(postShape)).min(1).max(60) },
    },
    async ({ conteudos }) => {
      const pillars = await s.list('pillars')
      const missing = new Set()
      for (const c of conteudos) {
        const p = findPillar(pillars, c.linha_editorial)
        if (p.missing) missing.add(p.missing)
        await s.add('posts', {
          title: c.titulo,
          date: c.data,
          time: c.horario || '18:00',
          platform: c.rede,
          format: c.formato,
          pillarId: p.id,
          status: c.etapa,
          scriptId: '',
          copyId: '',
          notes: c.notas || '',
          intention: c.intencao || '',
        })
      }
      return ok(`${conteudos.length} conteúdo(s) no calendário.${missing.size ? ` Linhas não encontradas (ficaram sem linha): ${[...missing].join(', ')}.` : ''}`)
    },
  )

  tool(
    'atualizar_conteudo',
    {
      title: 'Atualizar um conteúdo do calendário',
      description: 'Muda data, etapa, título ou outros dados de um conteúdo já planejado (use o id que aparece em ver_mapa ou listar_conteudos).',
      inputSchema: { id: z.string(), ...Object.fromEntries(Object.entries(postShape).map(([k, v]) => [k, v.optional()])) },
    },
    async (a) => {
      const pillars = a.linha_editorial ? await s.list('pillars') : []
      const map = { titulo: 'title', data: 'date', horario: 'time', formato: 'format', intencao: 'intention', etapa: 'status', rede: 'platform', notas: 'notes' }
      const patch = Object.fromEntries(Object.entries(map).filter(([k]) => a[k] !== undefined).map(([k, v]) => [v, a[k]]))
      if (a.linha_editorial) patch.pillarId = findPillar(pillars, a.linha_editorial).id
      return (await s.patch(a.id, 'posts', patch)) ? ok('Conteúdo atualizado.') : fail('Não encontrei esse conteúdo.')
    },
  )

  tool(
    'listar_conteudos',
    {
      title: 'Listar conteúdos do calendário',
      description: 'Lista os conteúdos planejados num período.',
      inputSchema: { de: ISO_DATE, ate: ISO_DATE },
      annotations: { readOnlyHint: true },
    },
    async ({ de, ate }) => {
      const pillars = await s.list('pillars')
      const posts = (await s.list('posts')).filter((p) => p.date >= de && p.date <= ate).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      if (!posts.length) return ok('Nenhum conteúdo nesse período.')
      return ok(posts.map((p) => `[${p.id}] ${p.date} ${p.time} · ${p.format} · ${p.title} · ${p.status}${p.pillarId ? ` · ${pillars.find((x) => x.id === p.pillarId)?.name || ''}` : ''}${p.intention ? ` · intenção: ${p.intention}` : ''}`).join('\n'))
    },
  )

  tool(
    'definir_objetivo_do_mes',
    {
      title: 'Definir o objetivo do mês',
      description: 'Escreve o objetivo do mês que aparece em cima do calendário.',
      inputSchema: { mes: z.string().regex(/^\d{4}-\d{2}$/).describe('AAAA-MM'), objetivo: z.string().max(400) },
    },
    async ({ mes, objetivo }) => {
      const cur = (await s.singleton('month_goals'))?.data || {}
      await s.saveSingleton('month_goals', { goals: { ...(cur.goals || {}), [mes]: objetivo } })
      return ok(`Objetivo de ${mes} salvo.`)
    },
  )

  /* ---------- Copys, roteiros, ideias, lembretes ---------- */
  tool(
    'criar_copy',
    {
      title: 'Criar copy',
      description:
        'Cria uma copy na aba Copys. Tipos: carrossel (cards: texto de cada card, o 1º é a capa e o último o fechamento, + legenda), stories (telas: sequência com o recurso de cada tela), estatico (frase_arte + legenda) e legenda (só a legenda). Escreva no tom de voz da cliente (leia a comunicação verbal antes).',
      inputSchema: {
        tipo: z.enum(['carrossel', 'stories', 'estatico', 'legenda']),
        titulo: z.string().min(1).max(200),
        cards: z.array(text(1200)).max(20).optional(),
        telas: z.array(z.object({ recurso: z.string().default('Texto').describe(STORY_ACTIONS.join(', ')), texto: text(1200) })).max(20).optional(),
        frase_arte: text(300).optional(),
        apoio_arte: text(200).optional(),
        legenda: text(2200).optional(),
        cta: text(300).optional(),
        hashtags: text(500).optional(),
        linha_editorial: z.string().optional(),
        pronta: z.boolean().default(false),
      },
    },
    async (a) => {
      if (a.tipo === 'carrossel' && !a.cards?.length) return fail('Para carrossel, mande os cards.')
      if (a.tipo === 'stories' && !a.telas?.length) return fail('Para stories, mande as telas.')
      const p = findPillar(await s.list('pillars'), a.linha_editorial)
      const id = await s.add('copies', {
        kind: a.tipo,
        title: a.titulo,
        pillarId: p.id,
        formula: '',
        text: a.legenda || '',
        cta: a.cta || '',
        hashtags: a.hashtags || '',
        status: a.pronta ? 'pronta' : 'rascunho',
        ...(a.tipo === 'carrossel' && { slides: a.cards }),
        ...(a.tipo === 'stories' && { frames: a.telas.map((t) => ({ action: STORY_ACTIONS.find((x) => norm(x) === norm(t.recurso)) || t.recurso, text: t.texto })) }),
        ...(a.tipo === 'estatico' && { headline: a.frase_arte || '', support: a.apoio_arte || '' }),
      })
      return ok(`Copy "${a.titulo}" (${a.tipo}) salva na aba Copys [${id}].`)
    },
  )

  tool(
    'listar_copys',
    {
      title: 'Listar copys',
      description: 'Lista as copys salvas (títulos, tipo e status).',
      inputSchema: { tipo: z.enum(['carrossel', 'stories', 'estatico', 'legenda']).optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ tipo }) => {
      const list = (await s.list('copies')).filter((c) => !tipo || (c.kind || 'legenda') === tipo)
      return ok(list.length ? list.map((c) => `[${c.id}] ${c.kind || 'legenda'} · ${c.title} · ${c.status}`).join('\n') : 'Nenhuma copy.')
    },
  )

  tool(
    'criar_roteiro',
    {
      title: 'Criar roteiro',
      description: 'Cria um roteiro de vídeo (gancho, desenvolvimento e CTA).',
      inputSchema: {
        titulo: z.string().min(1).max(200),
        formato: z.enum(FORMATS).default('Reels'),
        gancho: text(600),
        desenvolvimento: text(4000),
        cta: text(400).optional(),
        notas: text(1500).optional(),
        linha_editorial: z.string().optional(),
      },
    },
    async (a) => {
      const p = findPillar(await s.list('pillars'), a.linha_editorial)
      await s.add('scripts', { title: a.titulo, format: a.formato, pillarId: p.id, status: 'rascunho', hook: a.gancho, body: a.desenvolvimento, cta: a.cta || '', notes: a.notas || '' })
      return ok(`Roteiro "${a.titulo}" salvo na aba Roteiros.`)
    },
  )

  tool(
    'criar_ideias',
    {
      title: 'Guardar ideias',
      description: 'Guarda uma ou várias ideias no banco de ideias.',
      inputSchema: {
        ideias: z.array(z.object({ titulo: z.string().min(1).max(200), descricao: text(1500).optional(), linha_editorial: z.string().optional(), links: z.array(z.string().url()).optional() })).min(1).max(40),
      },
    },
    async ({ ideias }) => {
      const pillars = await s.list('pillars')
      for (const i of ideias)
        await s.add('ideas', { title: i.titulo, description: i.descricao || '', links: i.links || [], pillarId: findPillar(pillars, i.linha_editorial).id, tags: 'claude', status: 'nova', favorite: false })
      return ok(`${ideias.length} ideia(s) no banco de ideias.`)
    },
  )

  tool(
    'criar_lembrete',
    {
      title: 'Criar lembrete',
      description: 'Cria um lembrete na aba Lembretes.',
      inputSchema: { titulo: z.string().min(1).max(200), data: ISO_DATE, horario: TIME.default('09:00'), notas: text(1000).optional() },
    },
    async (a) => {
      await s.add('reminders', { title: a.titulo, date: a.data, time: a.horario, done: false, notes: a.notas || '' })
      return ok(`Lembrete "${a.titulo}" criado para ${a.data}.`)
    },
  )

  /* ---------- Stories ---------- */
  tool(
    'definir_rituais_de_stories',
    {
      title: 'Definir rituais de stories',
      description: 'Define o ritual de stories de cada dia da semana e a percepção que ele gera.',
      inputSchema: { rituais: z.array(z.object({ dia: z.enum(DAYS), ritual: z.string().max(200), percepcao: z.string().max(200).optional() })).min(1).max(7) },
    },
    async ({ rituais }) => {
      const cur = (await s.singleton('stories_plan'))?.data || {}
      const next = { ...(cur.rituals || {}) }
      for (const r of rituais) next[r.dia] = { ritual: r.ritual, perception: r.percepcao || next[r.dia]?.perception || '' }
      await s.saveSingleton('stories_plan', { rituals: next })
      return ok(`Rituais salvos: ${rituais.map((r) => DAY_LABEL[r.dia]).join(', ')}.`)
    },
  )

  tool(
    'criar_acoes_de_stories',
    {
      title: 'Criar ações de stories',
      description: 'Cria ações no plano de stories (o que mostrar para construir a percepção desejada).',
      inputSchema: { acoes: z.array(z.object({ titulo: z.string().min(1).max(160), como_fazer: text(1500), mais_para_frente: z.boolean().default(false) })).min(1).max(15) },
    },
    async ({ acoes }) => {
      const n = (await s.list('story_actions')).length
      for (const [i, a] of acoes.entries()) await s.add('story_actions', { title: a.titulo, text: a.como_fazer, later: a.mais_para_frente, order: n + i + 1 })
      return ok(`${acoes.length} ação(ões) no plano de stories.`)
    },
  )

  /* ---------- Instagram ---------- */
  tool(
    'criar_bio',
    {
      title: 'Criar opção de bio',
      description: 'Guarda uma opção de bio do Instagram (limite do Instagram: 150 caracteres).',
      inputSchema: { titulo: z.string().max(80).describe('Ex.: Antes do lançamento'), texto: z.string().max(300), em_uso: z.boolean().default(false) },
    },
    async (a) => {
      if (a.em_uso) for (const b of await s.list('bios')) if (b.active) await s.patch(b.id, 'bios', { active: false })
      await s.add('bios', { title: a.titulo, text: a.texto, active: a.em_uso })
      return ok(`Bio "${a.titulo}" salva (${a.texto.length}/150 caracteres${a.texto.length > 150 ? ' — passou do limite' : ''}).`)
    },
  )

  tool(
    'salvar_destaque',
    {
      title: 'Planejar destaque',
      description: 'Cria ou atualiza (pelo nome) um destaque do Instagram com conceito, conteúdos, percepção e arquétipo.',
      inputSchema: {
        nome: z.string().min(1).max(40),
        conceito: z.string().max(300).optional(),
        conteudos: z.array(z.string()).max(30).optional(),
        percepcao: z.string().max(300).optional(),
        arquetipo: z.string().optional(),
      },
    },
    async (a) => {
      const list = await s.list('highlights')
      const cur = list.find((h) => norm(h.name) === norm(a.nome))
      const data = {
        name: a.nome,
        ...(a.conceito !== undefined && { concept: a.conceito }),
        ...(a.percepcao !== undefined && { perception: a.percepcao }),
        ...(a.arquetipo !== undefined && { archetype: ARCHETYPES.find((x) => norm(x.name) === norm(a.arquetipo))?.name || a.arquetipo }),
        ...(a.conteudos && { items: a.conteudos.map((t) => ({ text: t, done: (cur?.items || []).some((x) => x.done && norm(x.text) === norm(t)) })) }),
      }
      if (cur) await s.patch(cur.id, 'highlights', data)
      else await s.add('highlights', { concept: '', perception: '', archetype: '', items: [], cover: '', order: list.length + 1, ...data })
      return ok(`Destaque "${a.nome}" ${cur ? 'atualizado' : 'criado'}.`)
    },
  )

  /* ---------- Plano de execução ---------- */
  tool(
    'criar_fase',
    {
      title: 'Criar fase do plano de execução',
      description: 'Cria uma fase no plano de execução com as tarefas dela.',
      inputSchema: { titulo: z.string().min(1).max(120), periodo: z.string().max(120).optional(), tarefas: z.array(z.string().max(300)).max(40).default([]) },
    },
    async (a) => {
      const phases = await s.list('phases')
      const order = Math.max(0, ...phases.map((p) => p.order || 0)) + 1
      const rid = () => Math.random().toString(36).slice(2, 12)
      await s.add('phases', { title: a.titulo, period: a.periodo || '', order, tasks: a.tarefas.map((t) => ({ id: rid(), text: t, done: false })) })
      return ok(`Fase "${a.titulo}" criada com ${a.tarefas.length} tarefa(s).`)
    },
  )

  tool(
    'marcar_tarefa',
    {
      title: 'Marcar tarefa do plano',
      description: 'Marca (ou desmarca) uma tarefa do plano de execução como feita, buscando pelo texto.',
      inputSchema: { tarefa: z.string().min(2), feita: z.boolean().default(true) },
    },
    async ({ tarefa, feita }) => {
      const n = norm(tarefa)
      for (const p of await s.list('phases')) {
        const t = (p.tasks || []).find((x) => norm(x.text).includes(n))
        if (t) {
          await s.patch(p.id, 'phases', { tasks: p.tasks.map((x) => (x.id === t.id ? { ...x, done: feita } : x)) })
          return ok(`"${t.text}" marcada como ${feita ? 'feita' : 'pendente'} (fase ${p.title}).`)
        }
      }
      return fail('Não encontrei essa tarefa no plano.')
    },
  )
}

export const SERVER_INSTRUCTIONS = `Este conector é o Mapa de Presença Digital da cliente (um app de estratégia e planejamento de conteúdo da Unique).
- Fale em português do Brasil.
- Comece com ver_mapa para entender o que já existe. Antes de escrever conteúdos, leia a estratégia (ler_estrategia), principalmente posicionamento, persona e comunicação verbal, e escreva no tom de voz dela.
- Preencher a estratégia substitui o campo; use modo "acrescentar" para somar a listas. Antes de substituir algo que já está preenchido, confirme com a cliente.
- Datas no formato AAAA-MM-DD. Use os nomes das linhas editoriais que aparecem em ver_mapa.
- Depois de salvar, diga em uma frase em qual aba do app ela encontra o resultado.`
