// Os SDKs de IA são carregados só quando a cliente usa a IA (o app abre mais rápido).
import { auth } from './store'
import { runtimeConfig } from './config'
import type { Pillar, Profile } from './types'

export type Provider = 'claude' | 'openai'

export const PROVIDERS: Record<Provider, { label: string; company: string; defaultModel: string; keyUrl: string; keyHint: string }> = {
  claude: {
    label: 'Claude',
    company: 'Anthropic',
    defaultModel: 'claude-opus-5-5',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyHint: 'sk-ant-…',
  },
  openai: {
    label: 'ChatGPT',
    company: 'OpenAI',
    // Confira o nome do modelo atual em platform.openai.com/docs/models; dá para trocar na aba Conectores.
    defaultModel: runtimeConfig.openaiModel || (import.meta.env.VITE_OPENAI_MODEL as string) || 'gpt-6.2-sol',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…',
  },
}

/** IA oferecida pela Unique (função da Netlify com as chaves da Unique). Ex.: "/api/ai" */
const PROXY_URL = runtimeConfig.aiProxyUrl ?? ((import.meta.env.VITE_AI_PROXY_URL as string) || '')
const PROXY_PROVIDERS = (runtimeConfig.aiProxyProviders || (import.meta.env.VITE_AI_PROXY_PROVIDERS as string) || 'claude,openai').split(',').map((s) => s.trim())

export type ConnectorSettings = {
  keys: Partial<Record<Provider, string>>
  models: Partial<Record<Provider, string>>
  preferred: Provider
}

/* A chave própria da cliente fica só no aparelho dela (nunca vai para o banco). */
const lsKey = (uid: string) => `mpd_ai_${uid}`
export function loadConnectors(uid: string): ConnectorSettings {
  try {
    return { keys: {}, models: {}, preferred: 'claude', ...JSON.parse(localStorage.getItem(lsKey(uid)) || '{}') }
  } catch {
    return { keys: {}, models: {}, preferred: 'claude' }
  }
}
export function saveConnectors(uid: string, s: ConnectorSettings) {
  localStorage.setItem(lsKey(uid), JSON.stringify(s))
  window.dispatchEvent(new Event('mpd-connectors'))
}

export type ConnectionKind = 'own' | 'unique' | 'none'
export function connectionOf(s: ConnectorSettings, p: Provider): ConnectionKind {
  if (s.keys[p]) return 'own'
  if (PROXY_URL && PROXY_PROVIDERS.includes(p)) return 'unique'
  return 'none'
}
export const availableProviders = (s: ConnectorSettings) => (Object.keys(PROVIDERS) as Provider[]).filter((p) => connectionOf(s, p) !== 'none')

/* ---------------- Contexto da linha editorial ---------------- */
export function brandContext(profile: Profile | undefined, pillars: Pillar[], name: string) {
  const lines = [
    `Nome: ${name}`,
    profile?.about && `Quem sou e o que faço: ${profile.about}`,
    profile?.audience && `Público: ${profile.audience}`,
    profile?.pains && `Dores do público: ${profile.pains}`,
    profile?.desires && `Desejos do público: ${profile.desires}`,
    profile?.voice && `Tom de voz: ${profile.voice}`,
    profile?.differentials && `Diferenciais: ${profile.differentials}`,
    profile?.goal && `Objetivo do perfil: ${profile.goal}`,
    pillars.length && `Pilares de conteúdo: ${pillars.map((p) => `${p.name} (${p.description})`).join('; ')}`,
  ].filter(Boolean)
  return lines.join('\n')
}

export const SYSTEM_BASE = `Você é a assistente de conteúdo do "Mapa de Presença Digital", um app criado pela Unique para empreendedoras planejarem o conteúdo das redes sociais.
Escreva sempre em português do Brasil, com linguagem natural, próxima e humana: nada de clichês de IA, excesso de emojis ou promessas exageradas.
Respeite o posicionamento, o público e o tom de voz da cliente descritos abaixo. Seja prática: entregue o conteúdo pronto para usar, sem explicar o que vai fazer.`

/* ---------------- Chamada ---------------- */
export class AIError extends Error {}

export async function generate(
  provider: Provider,
  settings: ConnectorSettings,
  { system, prompt, onText }: { system: string; prompt: string; onText?: (textSoFar: string) => void },
): Promise<string> {
  const kind = connectionOf(settings, provider)
  if (kind === 'none') throw new AIError(`Conecte o ${PROVIDERS[provider].label} na aba Conectores.`)
  const model = settings.models[provider] || PROVIDERS[provider].defaultModel

  if (kind === 'unique') return viaProxy(provider, system, prompt, onText)
  const apiKey = settings.keys[provider]!
  return provider === 'claude' ? viaClaude(apiKey, model, system, prompt, onText) : viaOpenAI(apiKey, model, system, prompt, onText)
}

async function viaClaude(apiKey: string, model: string, system: string, prompt: string, onText?: (t: string) => void) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  try {
    let text = ''
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // se o modelo recusar por segurança, a própria API tenta outro modelo
      output_config: { effort: 'medium' },
      system,
      messages: [{ role: 'user', content: prompt }],
    })
    stream.on('text', (delta) => {
      text += delta
      onText?.(text)
    })
    const msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw new AIError('O Claude preferiu não responder a esse pedido. Tente reformular.')
    return msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  } catch (e) {
    if (e instanceof AIError) throw e
    if (e instanceof Anthropic.AuthenticationError) throw new AIError('A chave do Claude não é válida. Confira na aba Conectores.')
    if (e instanceof Anthropic.PermissionDeniedError) throw new AIError('Essa chave do Claude não tem permissão para esse modelo.')
    if (e instanceof Anthropic.NotFoundError) throw new AIError(`O modelo "${model}" não foi encontrado. Ajuste na aba Conectores.`)
    if (e instanceof Anthropic.RateLimitError) throw new AIError('Limite de uso do Claude atingido. Tente de novo em instantes.')
    if (e instanceof Anthropic.APIConnectionError) throw new AIError('Sem conexão com o Claude. Verifique a internet.')
    if (e instanceof Anthropic.APIError) throw new AIError(`O Claude retornou um erro (${e.status}). Tente novamente.`)
    throw e
  }
}

async function viaOpenAI(apiKey: string, model: string, system: string, prompt: string, onText?: (t: string) => void) {
  const { default: OpenAI } = await import('openai')
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true })
  try {
    let text = ''
    const stream = client.responses.stream({ model, instructions: system, input: prompt })
    stream.on('response.output_text.delta', (e) => {
      text += e.delta
      onText?.(text)
    })
    const res = await stream.finalResponse()
    return res.output_text
  } catch (e) {
    if (e instanceof OpenAI.AuthenticationError) throw new AIError('A chave do ChatGPT não é válida. Confira na aba Conectores.')
    if (e instanceof OpenAI.NotFoundError) throw new AIError(`O modelo "${model}" não foi encontrado. Ajuste na aba Conectores.`)
    if (e instanceof OpenAI.RateLimitError) throw new AIError('Limite de uso ou créditos do ChatGPT esgotados. Confira sua conta OpenAI.')
    if (e instanceof OpenAI.APIConnectionError) throw new AIError('Sem conexão com o ChatGPT. Verifique a internet.')
    if (e instanceof OpenAI.APIError) throw new AIError(`O ChatGPT retornou um erro (${e.status}). Tente novamente.`)
    throw e
  }
}

async function viaProxy(provider: Provider, system: string, prompt: string, onText?: (t: string) => void) {
  const token = await auth.idToken()
  let res: Response
  try {
    res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ provider, system, prompt }),
    })
  } catch {
    throw new AIError('Sem conexão com a IA. Verifique a internet.')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new AIError(body.error || (res.status === 404 ? 'A IA da Unique não está publicada neste site.' : 'A IA não respondeu. Tente novamente.'))
  }
  // A resposta chega aos poucos (texto puro); um erro no meio vem depois do marcador.
  const ERR = '\u0000ERRO:'
  let text = ''
  if (res.body) {
    const reader = res.body.getReader()
    const dec = new TextDecoder()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      text += dec.decode(value, { stream: true })
      const cut = text.indexOf(ERR)
      onText?.(cut >= 0 ? text.slice(0, cut) : text)
    }
    text += dec.decode()
  } else text = await res.text()
  const cut = text.indexOf(ERR)
  if (cut >= 0) throw new AIError(text.slice(cut + ERR.length) || 'A IA parou no meio. Tente novamente.')
  if (!text.trim()) throw new AIError('A IA não respondeu. Tente novamente.')
  return text
}

/** Extrai JSON da resposta (a IA às vezes envolve em ```json). */
export function parseJSON<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim()
  const start = cleaned.search(/[[{]/)
  const end = Math.max(cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}'))
  if (start < 0 || end < start) throw new AIError('A IA respondeu num formato inesperado. Tente de novo.')
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T
  } catch {
    throw new AIError('A IA respondeu num formato inesperado. Tente de novo.')
  }
}
