import { useState } from 'react'
import type { Tab } from '../App'
import { useCollection } from '../lib/data'
import { PROVIDERS, type Provider } from '../lib/ai'
import { useAI } from '../lib/useAI'
import type { Copy, Idea, Post, Script } from '../lib/types'
import { addDays, copyText, toISO } from '../lib/utils'
import { Empty, Icon, PageHead, Segmented, toast } from '../components/ui'
import { emptyIdea } from './Ideas'
import { emptyPost } from './Planner'

type Action = { id: string; icon: string; title: string; text: string; placeholder: string; prompt: (topic: string) => string; kind: 'text' | 'ideas' | 'week' }

const ACTIONS: Action[] = [
  {
    id: 'ideias',
    icon: 'bulb',
    title: '10 ideias de conteúdo',
    text: 'Vão direto para o seu banco de ideias.',
    placeholder: 'Tema opcional (ex.: precificação, Natal, bastidores)',
    kind: 'ideas',
    prompt: (t) =>
      `Crie 10 ideias de conteúdo para Instagram${t ? ` sobre "${t}"` : ''}, variando entre os meus pilares e formatos (Reels, carrossel, stories). Formato: um array JSON de objetos {"title": "ideia em uma frase", "description": "como executar em 1 ou 2 frases, com formato sugerido", "pillar": "nome do pilar"}.`,
  },
  {
    id: 'semana',
    icon: 'calendar',
    title: 'Planejar minha semana',
    text: 'Sugestão de 5 posts que você coloca no calendário.',
    placeholder: 'Foco da semana (opcional): lançamento, autoridade…',
    kind: 'week',
    prompt: (t) =>
      `Monte um plano de 5 conteúdos para a próxima semana${t ? ` com foco em "${t}"` : ''}, equilibrando meus pilares e respeitando o ritmo da semana. Formato: array JSON de objetos {"day": número de 0 (segunda) a 6 (domingo), "title": "tema do post", "format": "Reels|Carrossel|Post estático|Stories|Live", "pillar": "nome do pilar", "notes": "gancho sugerido"}.`,
  },
  {
    id: 'ganchos',
    icon: 'sparkle',
    title: 'Ganchos que prendem',
    text: '10 primeiras frases para Reels e carrosséis.',
    placeholder: 'Sobre qual assunto?',
    kind: 'text',
    prompt: (t) => `Escreva 10 ganchos (primeira frase dos primeiros 3 segundos) para Reels sobre "${t || 'o meu nicho'}". Varie os estilos: pergunta, polêmica leve, número, história, erro comum. Liste numerado, só os ganchos.`,
  },
  {
    id: 'roteiro',
    icon: 'film',
    title: 'Roteiro de Reels',
    text: 'Gancho, desenvolvimento e CTA prontos para gravar.',
    placeholder: 'Tema do vídeo',
    kind: 'text',
    prompt: (t) => `Escreva um roteiro de Reels de até 45 segundos sobre "${t || 'um tema do meu nicho'}". Estruture em GANCHO, DESENVOLVIMENTO (com cenas/falas) e CTA, e sugira texto na tela.`,
  },
  {
    id: 'legenda',
    icon: 'pen',
    title: 'Legenda para post',
    text: 'Copy com chamada para ação e hashtags.',
    placeholder: 'Sobre o que é o post?',
    kind: 'text',
    prompt: (t) => `Escreva uma legenda de Instagram sobre "${t || 'um tema do meu nicho'}", com primeira linha forte, parágrafos curtos, chamada para ação no final e 8 hashtags relevantes.`,
  },
  {
    id: 'bio',
    icon: 'user',
    title: 'Bio do Instagram',
    text: '3 opções de bio com até 150 caracteres.',
    placeholder: 'Algo que não pode faltar? (opcional)',
    kind: 'text',
    prompt: (t) => `Escreva 3 opções de bio para o meu Instagram, cada uma com no máximo 150 caracteres, deixando claro o que faço, para quem e o próximo passo.${t ? ` Inclua: ${t}.` : ''}`,
  },
]

export default function Assistant({ go }: { go: (t: Tab) => void }) {
  const ai = useAI()
  const ideas = useCollection<Idea>('ideas')
  const posts = useCollection<Post>('posts')
  const copies = useCollection<Copy>('copies')
  const scripts = useCollection<Script>('scripts')
  const [action, setAction] = useState<Action>(ACTIONS[0])
  const [topic, setTopic] = useState('')
  const [free, setFree] = useState('')
  const [output, setOutput] = useState('')
  const [busy, setBusy] = useState(false)

  if (!ai.ready)
    return (
      <div className="page">
        <PageHead kicker="Assistente IA" title="Sua parceira de criação" />
        <Empty
          icon="sparkle"
          title="Conecte o Claude ou o ChatGPT"
          text="Com uma IA conectada, o assistente cria ideias, roteiros e legendas usando a sua linha editorial."
          action={
            <button className="btn btn-primary" onClick={() => go('conectores')}>
              Ir para Conectores
            </button>
          }
        />
      </div>
    )

  const pillarId = (name?: string) => ai.pillars.find((p) => p.name.toLowerCase() === name?.toLowerCase())?.id ?? ''

  const runAction = async (a: Action) => {
    setBusy(true)
    setOutput('')
    try {
      if (a.kind === 'ideas') {
        const list = await ai.runJSON<{ title: string; description: string; pillar?: string }[]>(a.prompt(topic))
        for (const i of list) await ideas.add(emptyIdea({ title: i.title, description: i.description, pillarId: pillarId(i.pillar), tags: 'ia' }))
        toast(`${list.length} ideias guardadas no banco ✓`)
        setOutput(list.map((i, n) => `${n + 1}. ${i.title}\n   ${i.description}`).join('\n\n'))
      } else if (a.kind === 'week') {
        const list = await ai.runJSON<{ day: number; title: string; format: string; pillar?: string; notes?: string }[]>(a.prompt(topic))
        const today = new Date()
        const nextMonday = addDays(today, ((8 - today.getDay()) % 7) || 7)
        for (const p of list)
          await posts.add(emptyPost({ title: p.title, format: p.format, pillarId: pillarId(p.pillar), notes: p.notes ?? '', date: toISO(addDays(nextMonday, Math.min(6, Math.max(0, p.day)))) }) as Partial<Post>)
        toast(`${list.length} conteúdos colocados na próxima semana ✓`)
        setOutput(list.map((p) => `• ${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][p.day] ?? ''} — ${p.title} (${p.format})${p.notes ? `\n  ${p.notes}` : ''}`).join('\n'))
      } else {
        await ai.run(a.prompt(topic), setOutput).then(setOutput)
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setBusy(false)
    }
  }

  const runFree = async () => {
    if (!free.trim()) return
    setBusy(true)
    setOutput('')
    try {
      setOutput(await ai.run(free, setOutput))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'A IA não respondeu.')
    } finally {
      setBusy(false)
    }
  }

  const firstLine = (t: string) => t.trim().split('\n')[0].replace(/^[#*\d.\s-]+/, '').slice(0, 80) || 'Gerado pela IA'

  return (
    <div className="page">
      <PageHead
        kicker="Assistente IA"
        title="Sua parceira de criação"
        text="Escolha o que quer criar. A IA já conhece sua linha editorial, seu público e seu tom de voz."
        actions={
          ai.providers.length > 1 && (
            <Segmented<Provider> value={ai.provider!} onChange={ai.setProvider} options={ai.providers.map((p) => ({ value: p, label: PROVIDERS[p].label, icon: p === 'claude' ? 'sparkle' : 'chat' }))} />
          )
        }
      />

      <div className="action-grid">
        {ACTIONS.map((a) => (
          <button key={a.id} className={`card action ${action.id === a.id ? 'on' : ''}`} onClick={() => setAction(a)}>
            <span className="action-icon">
              <Icon name={a.icon} size={18} />
            </span>
            <strong>{a.title}</strong>
            <small>{a.text}</small>
          </button>
        ))}
      </div>

      <form
        className="card ai-run"
        onSubmit={(e) => {
          e.preventDefault()
          runAction(action)
        }}
      >
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={action.placeholder} />
        <button className="btn btn-primary" disabled={busy}>
          <Icon name="sparkle" size={16} /> {busy ? 'Criando…' : 'Criar'}
        </button>
      </form>

      <section className="card ai-free">
        <h2>Ou peça do seu jeito</h2>
        <textarea rows={3} value={free} onChange={(e) => setFree(e.target.value)} placeholder="Ex.: Me ajuda a responder uma cliente que achou meu preço caro, sem perder a venda." />
        <button className="btn btn-ghost align-start" onClick={runFree} disabled={busy}>
          <Icon name="send" size={16} /> Enviar para {ai.provider ? PROVIDERS[ai.provider].label : 'a IA'}
        </button>
      </section>

      {(busy || output) && (
        <section className="card ai-output">
          <div className="section-head">
            <h2>Resultado</h2>
            <span className="muted small">{ai.provider && PROVIDERS[ai.provider].label}</span>
          </div>
          {busy && !output ? <div className="thinking"><i /><i /><i /> Pensando na sua estratégia…</div> : <div className="ai-text">{output}</div>}
          {output && !busy && (
            <div className="ai-save">
              <button className="btn btn-ghost btn-sm" onClick={async () => toast((await copyText(output)) ? 'Copiado ✓' : 'Não foi possível copiar')}>
                <Icon name="copy" size={14} /> Copiar
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => { ideas.add(emptyIdea({ title: firstLine(output), description: output, tags: 'ia' })); toast('Salvo no banco de ideias ✓') }}>
                <Icon name="bulb" size={14} /> Salvar como ideia
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => { copies.add({ title: firstLine(topic || output), text: output, status: 'rascunho', pillarId: '', formula: '', cta: '', hashtags: '' }); toast('Salvo em Copys ✓') }}>
                <Icon name="pen" size={14} /> Salvar como copy
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => { scripts.add({ title: firstLine(topic || output), format: 'Reels', status: 'rascunho', pillarId: '', hook: '', body: output, cta: '', notes: '' }); toast('Salvo em Roteiros ✓') }}>
                <Icon name="film" size={14} /> Salvar como roteiro
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
