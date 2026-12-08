/**
 * IA incluída pela Unique — função da Netlify em /api/ai.
 *
 * As clientes usam o Claude e o ChatGPT com as chaves da Unique, guardadas nas variáveis
 * de ambiente da Netlify (nunca chegam ao navegador). Só quem está logada no app
 * (token do Firebase Auth) consegue usar, com um limite diário por cliente.
 *
 * Variáveis (Netlify > Site configuration > Environment variables):
 *   FIREBASE_PROJECT_ID  (obrigatória) o ID do projeto Firebase
 *   ANTHROPIC_API_KEY    chave do Claude   — deixe vazia para não oferecer
 *   OPENAI_API_KEY       chave do ChatGPT  — deixe vazia para não oferecer
 *   AI_DAILY_LIMIT       pedidos por cliente por dia (padrão 60)
 *   CLAUDE_MODEL         padrão claude-opus-5-5
 *   OPENAI_MODEL         padrão gpt-6.2-sol (confira o nome atual na OpenAI)
 */
import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { getStore } from '@netlify/blobs'

const env = (k, fallback = '') => (process.env[k] ?? '').trim() || fallback
const MAX_CHARS = 12000
const ERR = '\u0000ERRO:' // marcador de erro no meio da resposta (o app entende)
const GOOGLE_KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

/** Confere o token do Firebase Auth sem precisar de conta de serviço. */
async function verifyUser(req) {
  const projectId = env('FIREBASE_PROJECT_ID', 'mapa-presenca-digital')
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID não configurado.')
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '')
  const { payload } = await jwtVerify(token, GOOGLE_KEYS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  })
  if (!payload.sub) throw new Error('Token sem usuário.')
  return payload.sub
}

/** Conta o uso do dia (Netlify Blobs). Retorna false se passou do limite. */
async function countUse(uid) {
  const limit = Number(env('AI_DAILY_LIMIT', '60')) || 60
  const day = new Date().toISOString().slice(0, 10)
  const store = getStore('ai-usage')
  const key = `${day}/${uid}`
  const count = Number((await store.get(key)) || 0) + 1
  if (count > limit) return false
  await store.set(key, String(count))
  return true
}

function friendlyError(e) {
  if (e instanceof Anthropic.RateLimitError || e instanceof OpenAI.RateLimitError) return 'A IA está muito requisitada agora. Tente em instantes.'
  if (e instanceof Anthropic.AuthenticationError || e instanceof OpenAI.AuthenticationError) return 'A chave da IA da Unique não é válida. Avise a Unique.'
  if (e instanceof Anthropic.NotFoundError || e instanceof OpenAI.NotFoundError) return 'O modelo de IA configurado não foi encontrado. Avise a Unique.'
  return 'A IA não respondeu. Tente novamente.'
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Método não permitido.' })

  // 1. Só clientes logadas
  let uid
  try {
    uid = await verifyUser(req)
  } catch (e) {
    console.error('login', e?.message)
    return json(401, { error: 'Faça login novamente para usar a IA.' })
  }

  // 2. Pedido válido
  const body = await req.json().catch(() => ({}))
  const provider = body.provider
  const system = String(body.system || '')
  const prompt = String(body.prompt || '')
  if (!['claude', 'openai'].includes(provider)) return json(400, { error: 'IA desconhecida.' })
  if (!prompt.trim()) return json(400, { error: 'Escreva o que você quer criar.' })
  if (system.length > MAX_CHARS || prompt.length > MAX_CHARS) return json(400, { error: 'O pedido ficou longo demais. Resuma um pouco.' })
  const apiKey = env(provider === 'claude' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY')
  if (!apiKey) return json(503, { error: `O ${provider === 'claude' ? 'Claude' : 'ChatGPT'} não está disponível no momento.` })

  // 3. Limite diário por cliente (controle de custo)
  if (!(await countUse(uid))) return json(429, { error: 'Você atingiu o limite de pedidos de hoje. Amanhã tem mais ✨' })

  // 4. Resposta aos poucos (texto puro), para não estourar o tempo da função
  const enc = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (t) => controller.enqueue(enc.encode(t))
      try {
        if (provider === 'claude') {
          const client = new Anthropic({ apiKey })
          const s = client.beta.messages.stream({
            model: env('CLAUDE_MODEL', 'claude-opus-5-5'),
            max_tokens: 16000,
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default', // em caso de recusa por segurança, a API tenta outro modelo
            output_config: { effort: 'medium' },
            system,
            messages: [{ role: 'user', content: prompt }],
          })
          s.on('text', send)
          const msg = await s.finalMessage()
          if (msg.stop_reason === 'refusal') send(`${ERR}O Claude preferiu não responder a esse pedido. Tente reformular.`)
        } else {
          const client = new OpenAI({ apiKey })
          const s = client.responses.stream({ model: env('OPENAI_MODEL', 'gpt-6.2-sol'), instructions: system, input: prompt })
          s.on('response.output_text.delta', (e) => send(e.delta))
          await s.finalResponse()
        }
      } catch (e) {
        console.error('Erro da IA', provider, e?.status, e?.message)
        send(`${ERR}${friendlyError(e)}`)
      } finally {
        controller.close()
      }
    },
  })
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
}

export const config = { path: '/api/ai' }
