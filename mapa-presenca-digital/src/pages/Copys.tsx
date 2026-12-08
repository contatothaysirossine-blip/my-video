import { useState } from 'react'
import { useCollection } from '../lib/data'
import type { Copy, CopyKind, StoryFrame } from '../lib/types'
import { copyText, matches } from '../lib/utils'
import { Chip, Empty, Field, Icon, Modal, PageHead, PillarSelect, PillarTag, SearchBox, Segmented, Select, confirmDelete, toast } from '../components/ui'

const STATUS = [
  { value: 'rascunho', label: 'Rascunho', color: '#D4A24C' },
  { value: 'pronta', label: 'Pronta', color: '#5F8CA3' },
  { value: 'usada', label: 'Já usada', color: '#7A8B6F' },
]

export const KINDS: { id: CopyKind; label: string; plural: string; icon: string; text: string }[] = [
  { id: 'carrossel', label: 'Carrossel', plural: 'Carrosséis', icon: 'columns', text: 'O texto de cada card, da capa até a chamada final, mais a legenda.' },
  { id: 'stories', label: 'Stories', plural: 'Stories', icon: 'chat', text: 'A sequência de telas, com o recurso de cada uma (enquete, caixinha, link…).' },
  { id: 'estatico', label: 'Estático', plural: 'Estáticos', icon: 'image', text: 'A frase da arte, o texto de apoio e a legenda.' },
  { id: 'legenda', label: 'Legenda', plural: 'Legendas', icon: 'pen', text: 'Legenda de Reels ou de qualquer post, com fórmulas prontas.' },
]
const kindOf = (c: Partial<Copy>): CopyKind => c.kind || 'legenda'

const FORMULAS: { name: string; tip: string; text: string }[] = [
  {
    name: 'AIDA',
    tip: 'Atenção → Interesse → Desejo → Ação',
    text: '[ATENÇÃO] Uma frase forte que faz parar de rolar.\n\n[INTERESSE] Por que esse assunto importa pra ela agora.\n\n[DESEJO] Mostre como fica a vida depois da transformação.\n\n[AÇÃO] Diga exatamente o próximo passo.',
  },
  {
    name: 'PAS',
    tip: 'Problema → Agitação → Solução',
    text: '[PROBLEMA] Nomeie a dor que seu público sente.\n\n[AGITAÇÃO] Mostre o que acontece se nada mudar.\n\n[SOLUÇÃO] Apresente o caminho (seu conteúdo, serviço ou produto).',
  },
  {
    name: 'Storytelling',
    tip: 'Antes → Virada → Depois → Lição',
    text: '[ANTES] Como era a situação.\n\n[VIRADA] O momento em que algo mudou.\n\n[DEPOIS] Como está agora.\n\n[LIÇÃO] O que quem está lendo pode levar disso.',
  },
  {
    name: 'Reflexão',
    tip: 'Pergunta → Visão → Convite',
    text: '[PERGUNTA] Uma pergunta que faz pensar.\n\n[VISÃO] O que você enxerga sobre isso, com a sua experiência.\n\n[CONVITE] Convide para refletir ou comentar.',
  },
  {
    name: 'Lista de valor',
    tip: 'Promessa → Itens → Fechamento',
    text: '[PROMESSA] X coisas que ninguém te contou sobre ___:\n\n1. \n2. \n3. \n\n[FECHAMENTO] Qual delas você não sabia?',
  },
  {
    name: 'Venda direta',
    tip: 'Oferta clara com escassez',
    text: '[PARA QUEM] Se você é ___ e quer ___…\n\n[O QUE É] Apresente a oferta em uma frase.\n\n[O QUE INCLUI] • \n• \n• \n\n[POR QUE AGORA] Vagas/prazo/bônus.\n\n[COMO COMPRAR] Link na bio ou palavra-chave no direct.',
  },
]

const CAROUSEL_TEMPLATES: { name: string; slides: string[] }[] = [
  { name: 'Lista de valor', slides: ['[CAPA] X coisas sobre ___ que ninguém te contou', '1. ', '2. ', '3. ', '4. ', '[FECHAMENTO] Qual delas você não sabia? Salve para lembrar.'] },
  { name: 'Mito x verdade', slides: ['[CAPA] Mitos sobre ___ que você ainda acredita', 'MITO: ___\nVERDADE: ___', 'MITO: ___\nVERDADE: ___', 'MITO: ___\nVERDADE: ___', '[FECHAMENTO] Qual desses mitos você já ouviu?'] },
  { name: 'Passo a passo', slides: ['[CAPA] Como ___ em X passos', 'Passo 1: ', 'Passo 2: ', 'Passo 3: ', '[RESUMO] Recapitulando: ___', '[CTA] Comente ___ que eu te ajudo.'] },
  { name: 'Reflexão / visão', slides: ['[CAPA] Uma pergunta ou frase que faz pensar', 'O que a maioria pensa: ___', 'O que eu aprendi com a experiência: ___', 'Por que isso importa: ___', '[FECHAMENTO] A sua frase de bandeira.'] },
  { name: 'Antes e depois', slides: ['[CAPA] De ___ para ___', 'ANTES: como era', 'A VIRADA: o que mudou', 'DEPOIS: como ficou', '[LIÇÃO] O que você pode levar disso'] },
  { name: 'Storytelling', slides: ['[CAPA] Uma frase que abre a história', 'O contexto: ___', 'O desafio: ___', 'A virada: ___', 'O que aprendi: ___', '[FECHAMENTO] E você, já viveu algo parecido?'] },
]

const STORY_ACTIONS = ['Texto', 'Vídeo falando', 'Foto / bastidor', 'Enquete', 'Caixa de perguntas', 'Quiz', 'Controle deslizante', 'Link', 'Contagem regressiva', 'Repost']

const STORY_TEMPLATES: { name: string; frames: StoryFrame[] }[] = [
  {
    name: 'Conexão (história)',
    frames: [
      { action: 'Vídeo falando', text: 'Gancho: "Deixa eu te contar uma coisa que aconteceu…"' },
      { action: 'Foto / bastidor', text: 'O contexto da história' },
      { action: 'Vídeo falando', text: 'O que aconteceu e o que você sentiu' },
      { action: 'Texto', text: 'O aprendizado' },
      { action: 'Enquete', text: 'Pergunta: "Já aconteceu com você?" Sim / Não' },
    ],
  },
  {
    name: 'Autoridade (estudo/raciocínio)',
    frames: [
      { action: 'Foto / bastidor', text: 'Mostre o que está estudando ou analisando' },
      { action: 'Vídeo falando', text: 'O que você aprendeu ou percebeu' },
      { action: 'Texto', text: 'Como isso se aplica na prática' },
      { action: 'Quiz', text: 'Pergunta para testar o que a pessoa sabe' },
    ],
  },
  {
    name: 'Caixinha de perguntas',
    frames: [
      { action: 'Caixa de perguntas', text: 'Me pergunta qualquer coisa sobre ___' },
      { action: 'Vídeo falando', text: 'Resposta 1' },
      { action: 'Vídeo falando', text: 'Resposta 2' },
      { action: 'Vídeo falando', text: 'Resposta 3' },
    ],
  },
  {
    name: 'Sequência de venda',
    frames: [
      { action: 'Vídeo falando', text: 'Identificação: "Se você sente ___…"' },
      { action: 'Texto', text: 'O problema e o que acontece se nada mudar' },
      { action: 'Foto / bastidor', text: 'Prova: resultado, depoimento ou bastidor' },
      { action: 'Vídeo falando', text: 'Apresente a solução (serviço/produto)' },
      { action: 'Link', text: 'Chamada: "Toque no link para agendar"' },
    ],
  },
]

const emptyCopy = (kind: CopyKind): Partial<Copy> => ({
  kind,
  title: '',
  pillarId: '',
  formula: '',
  text: '',
  cta: '',
  hashtags: '',
  status: 'rascunho',
  slides: kind === 'carrossel' ? ['', '', ''] : undefined,
  frames: kind === 'stories' ? [{ action: 'Vídeo falando', text: '' }] : undefined,
  headline: kind === 'estatico' ? '' : undefined,
  support: kind === 'estatico' ? '' : undefined,
})

const caption = (c: Partial<Copy>) => [c.text, c.cta, c.hashtags].filter(Boolean).join('\n\n')

/** Texto completo para copiar (cards/telas + legenda). */
export function fullCopy(c: Partial<Copy>) {
  const k = kindOf(c)
  if (k === 'carrossel') {
    const cards = (c.slides || []).map((s, i, a) => `CARD ${i + 1}${i === 0 ? ' (capa)' : i === a.length - 1 ? ' (final)' : ''}\n${s}`).join('\n\n')
    return [cards, caption(c) && `— LEGENDA —\n${caption(c)}`].filter(Boolean).join('\n\n')
  }
  if (k === 'stories') return (c.frames || []).map((f, i) => `STORY ${i + 1} · ${f.action}\n${f.text}`).join('\n\n')
  if (k === 'estatico') return [c.headline && `ARTE\n${c.headline}${c.support ? `\n${c.support}` : ''}`, caption(c) && `— LEGENDA —\n${caption(c)}`].filter(Boolean).join('\n\n')
  return caption(c)
}

export default function Copys() {
  const copies = useCollection<Copy>('copies')
  const [editing, setEditing] = useState<Partial<Copy> | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState<'todas' | CopyKind>(() => (sessionStorage.getItem('mpd_copy_kind') as CopyKind) || 'todas')
  const pickKind = (k: 'todas' | CopyKind) => {
    setKind(k)
    sessionStorage.setItem('mpd_copy_kind', k)
  }
  const count = (k: CopyKind) => copies.items.filter((c) => kindOf(c) === k).length
  const list = copies.items
    .filter((c) => (kind === 'todas' || kindOf(c) === kind) && (!status || c.status === status) && matches(q, c.title, c.text, c.hashtags, c.headline, ...(c.slides || []), ...(c.frames || []).map((f) => f.text)))
    .reverse()
  const startNew = () => (kind === 'todas' ? setChoosing(true) : setEditing(emptyCopy(kind)))
  const current = KINDS.find((k) => k.id === kind)

  return (
    <div className="page">
      <PageHead
        kicker="Copys"
        title="Textos de cada formato"
        text="Carrosséis, stories, posts estáticos e legendas: tudo pronto para copiar na hora de postar."
        actions={
          <button className="btn btn-primary" onClick={startNew}>
            <Icon name="plus" size={16} /> {current ? `Novo ${current.label.toLowerCase()}` : 'Nova copy'}
          </button>
        }
      />
      <div className="toolbar">
        <Segmented
          value={kind}
          onChange={pickKind}
          options={[{ value: 'todas', label: `Todas · ${copies.items.length}` }, ...KINDS.map((k) => ({ value: k.id, label: `${k.plural} · ${count(k.id)}`, icon: k.icon }))]}
        />
        <SearchBox value={q} onChange={setQ} placeholder="Buscar copys…" />
        <Select value={status} onChange={setStatus} placeholder="Todos os status" options={STATUS} />
      </div>

      {!list.length ? (
        <Empty
          icon={current?.icon || 'pen'}
          title={q || status ? 'Nada encontrado' : current ? `Nenhum ${current.label.toLowerCase()} ainda` : 'Nenhuma copy ainda'}
          text={current?.text || 'Escolha o formato e use um modelo pronto para começar.'}
          action={
            <button className="btn btn-primary" onClick={startNew}>
              Escrever {current ? current.label.toLowerCase() : 'copy'}
            </button>
          }
        />
      ) : (
        <div className="cards">
          {list.map((c) => (
            <CopyCard key={c.id} c={c} onOpen={() => setEditing(c)} />
          ))}
        </div>
      )}

      {choosing && (
        <Modal title="Que tipo de copy?" onClose={() => setChoosing(false)}>
          <div className="kind-picker">
            {KINDS.map((k) => (
              <button
                key={k.id}
                onClick={() => {
                  setChoosing(false)
                  setEditing(emptyCopy(k.id))
                }}
              >
                <Icon name={k.icon} size={22} />
                <strong>{k.label}</strong>
                <span>{k.text}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {editing && <CopyModal copy={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function CopyCard({ c, onOpen }: { c: Copy; onOpen: () => void }) {
  const k = kindOf(c)
  const st = STATUS.find((x) => x.value === c.status) ?? STATUS[0]
  const kd = KINDS.find((x) => x.id === k)!
  return (
    <article className="card item-card copy-card" onClick={onOpen}>
      <div className="item-top">
        <span className="tag tag-accent">{kd.label}</span>
        <Chip color={st.color}>{st.label}</Chip>
      </div>
      <h3>{c.title || 'Sem título'}</h3>
      {k === 'carrossel' && (
        <div className="mini-slides">
          {(c.slides || []).slice(0, 5).map((s, i) => (
            <span key={i} className={i === 0 ? 'cover' : ''}>
              {s.replace(/^\[[^\]]*\]\s*/, '').slice(0, 60) || '…'}
            </span>
          ))}
          {(c.slides?.length || 0) > 5 && <em>+{c.slides!.length - 5}</em>}
        </div>
      )}
      {k === 'stories' && (
        <div className="mini-stories">
          {(c.frames || []).slice(0, 6).map((f, i) => (
            <span key={i} title={f.action}>
              <b>{f.action}</b>
              {f.text.slice(0, 50)}
            </span>
          ))}
        </div>
      )}
      {k === 'estatico' && <div className="mini-static">{c.headline || 'Sem frase da arte'}</div>}
      {k === 'legenda' && <p className="excerpt">{c.text || 'Sem texto ainda…'}</p>}
      <div className="item-bottom">
        <PillarTag id={c.pillarId} />
        <span className="muted small">
          {k === 'carrossel' && `${c.slides?.length || 0} cards`}
          {k === 'stories' && `${c.frames?.length || 0} telas`}
        </span>
        <button
          className="icon-btn"
          title="Copiar"
          onClick={async (e) => {
            e.stopPropagation()
            toast((await copyText(fullCopy(c))) ? 'Copiado ✓' : 'Não foi possível copiar')
          }}
        >
          <Icon name="copy" size={16} />
        </button>
      </div>
    </article>
  )
}

function CopyModal({ copy, onClose }: { copy: Partial<Copy>; onClose: () => void }) {
  const copies = useCollection<Copy>('copies')
  const [form, setForm] = useState(copy)
  const set = (p: Partial<Copy>) => setForm((f) => ({ ...f, ...p }))
  const isNew = !copy.id
  const k = kindOf(form)
  const kd = KINDS.find((x) => x.id === k)!
  const slides = form.slides || []
  const frames = form.frames || []
  const hasCaption = k !== 'stories'

  const applyFormula = (name: string) => {
    const f = FORMULAS.find((x) => x.name === name)
    if (!f) return set({ formula: '' })
    if (form.text && !window.confirm('Substituir o texto atual pela estrutura da fórmula?')) return set({ formula: name })
    set({ formula: name, text: f.text })
  }
  const applyCarousel = (name: string) => {
    const t = CAROUSEL_TEMPLATES.find((x) => x.name === name)
    if (!t) return
    if (slides.some((s) => s.trim()) && !window.confirm('Substituir os cards atuais pelo modelo?')) return
    set({ slides: [...t.slides], formula: name })
  }
  const applyStories = (name: string) => {
    const t = STORY_TEMPLATES.find((x) => x.name === name)
    if (!t) return
    if (frames.some((f) => f.text.trim()) && !window.confirm('Substituir as telas atuais pelo modelo?')) return
    set({ frames: t.frames.map((f) => ({ ...f })), formula: name })
  }
  const move = <T,>(arr: T[], i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= arr.length) return arr
    const next = [...arr]
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  }

  const save = async () => {
    const data = { ...form, kind: k, title: form.title?.trim() || `${kd.label} sem título` }
    if (isNew) await copies.add(data)
    else await copies.update(copy.id!, data)
    toast('Copy salva ✓')
    onClose()
  }

  return (
    <Modal
      title={`${isNew ? 'Novo' : ''} ${kd.label}`.trim()}
      onClose={onClose}
      wide
      footer={
        <>
          {!isNew && (
            <button
              className="btn btn-danger-ghost"
              onClick={async () => {
                if (confirmDelete('esta copy')) {
                  await copies.remove(copy.id!)
                  onClose()
                }
              }}
            >
              <Icon name="trash" size={16} /> Excluir
            </button>
          )}
          <button className="btn btn-ghost" onClick={async () => toast((await copyText(fullCopy(form))) ? 'Copiado ✓' : 'Não foi possível copiar')}>
            <Icon name="copy" size={16} /> Copiar tudo
          </button>
          <span className="spacer" />
          <button className="btn btn-primary" onClick={save}>
            Salvar
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Título (só para você)" full>
          <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: O que 17 anos me ensinaram" />
        </Field>
        <Field label="Pilar">
          <PillarSelect value={form.pillarId || ''} onChange={(v) => set({ pillarId: v })} />
        </Field>
        <Field label="Status">
          <Select value={form.status || 'rascunho'} onChange={(v) => set({ status: v as Copy['status'] })} options={STATUS} />
        </Field>

        {k === 'carrossel' && (
          <div className="field field-full">
            <div className="field-row">
              <span className="field-label">Cards do carrossel</span>
              <Select value="" onChange={applyCarousel} placeholder="Usar um modelo…" options={CAROUSEL_TEMPLATES.map((t) => ({ value: t.name, label: t.name }))} />
            </div>
            <ol className="slides-editor">
              {slides.map((s, i) => (
                <li key={i}>
                  <span className="slide-n">{i === 0 ? 'Capa' : i === slides.length - 1 ? 'Final' : i + 1}</span>
                  <textarea rows={3} value={s} onChange={(e) => set({ slides: slides.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={i === 0 ? 'A frase da capa: precisa fazer parar de rolar' : 'Texto do card'} />
                  <div className="slide-tools">
                    <button type="button" className="icon-btn" title="Subir" onClick={() => set({ slides: move(slides, i, -1) })}>
                      <Icon name="up" size={13} />
                    </button>
                    <button type="button" className="icon-btn" title="Descer" onClick={() => set({ slides: move(slides, i, 1) })}>
                      <Icon name="down" size={13} />
                    </button>
                    <button type="button" className="icon-btn" title="Remover card" onClick={() => set({ slides: slides.filter((_, j) => j !== i) })}>
                      <Icon name="x" size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-ghost btn-sm" disabled={slides.length >= 20} onClick={() => set({ slides: [...slides, ''] })}>
              <Icon name="plus" size={14} /> Adicionar card {slides.length >= 20 && '(máximo de 20)'}
            </button>
          </div>
        )}

        {k === 'stories' && (
          <div className="field field-full">
            <div className="field-row">
              <span className="field-label">Sequência de stories</span>
              <Select value="" onChange={applyStories} placeholder="Usar um modelo…" options={STORY_TEMPLATES.map((t) => ({ value: t.name, label: t.name }))} />
            </div>
            <div className="frames-editor">
              {frames.map((f, i) => (
                <div className="frame" key={i}>
                  <div className="frame-top">
                    <span className="slide-n">{i + 1}</span>
                    <select value={f.action} onChange={(e) => set({ frames: frames.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)) })}>
                      {STORY_ACTIONS.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                    <button type="button" className="icon-btn" title="Remover" onClick={() => set({ frames: frames.filter((_, j) => j !== i) })}>
                      <Icon name="x" size={13} />
                    </button>
                  </div>
                  <textarea rows={5} value={f.text} onChange={(e) => set({ frames: frames.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} placeholder="O que falar ou escrever nesta tela" />
                  <div className="slide-tools">
                    <button type="button" className="icon-btn" title="Para trás" onClick={() => set({ frames: move(frames, i, -1) })}>
                      ←
                    </button>
                    <button type="button" className="icon-btn" title="Para frente" onClick={() => set({ frames: move(frames, i, 1) })}>
                      →
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="frame frame-add" onClick={() => set({ frames: [...frames, { action: 'Texto', text: '' }] })}>
                <Icon name="plus" size={18} /> Tela
              </button>
            </div>
          </div>
        )}

        {k === 'estatico' && (
          <>
            <Field label="Frase da arte" full hint="O texto principal que vai na imagem. Quanto mais curto, melhor.">
              <textarea rows={2} className="headline-input" value={form.headline} onChange={(e) => set({ headline: e.target.value })} placeholder="Ex.: Não basta viver mais. É preciso viver melhor." />
            </Field>
            <Field label="Texto de apoio da arte (opcional)" full>
              <input value={form.support} onChange={(e) => set({ support: e.target.value })} placeholder="Ex.: assinatura, subtítulo ou crédito" />
            </Field>
          </>
        )}

        {hasCaption && (
          <>
            <Field label="Fórmula da legenda" hint={FORMULAS.find((f) => f.name === form.formula)?.tip}>
              <Select value={FORMULAS.some((f) => f.name === form.formula) ? form.formula! : ''} onChange={applyFormula} placeholder="Texto livre" options={FORMULAS.map((f) => ({ value: f.name, label: f.name }))} />
            </Field>
            <span />
            <Field label="Legenda" full hint={`${caption(form).length} / 2.200 caracteres (limite do Instagram)`}>
              <textarea rows={k === 'legenda' ? 10 : 6} value={form.text} onChange={(e) => set({ text: e.target.value })} placeholder="Escreva a legenda…" />
            </Field>
            <Field label="Chamada para ação" full>
              <input value={form.cta} onChange={(e) => set({ cta: e.target.value })} placeholder="Ex.: Salve para reler quando precisar." />
            </Field>
            <Field label="Hashtags" full>
              <input value={form.hashtags} onChange={(e) => set({ hashtags: e.target.value })} placeholder="#longevidade #fisioterapia" />
            </Field>
          </>
        )}
      </div>
    </Modal>
  )
}
