/**
 * IA incluída pela Unique.
 * As clientes usam o Claude e o ChatGPT com as chaves da Unique, que ficam guardadas
 * como segredos no Firebase e nunca chegam ao navegador.
 * Só quem está logada no app consegue usar, com um limite diário por cliente.
 */
const { onRequest } = require('firebase-functions/v2/https')
const { defineSecret, defineInt, defineString } = require('firebase-functions/params')
const logger = require('firebase-functions/logger')
const admin = require('firebase-admin')
const { default: Anthropic } = require('@anthropic-ai/sdk')
const { default: OpenAI } = require('openai')

admin.initializeApp()

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY')
const OPENAI_API_KEY = defineSecret('OPENAI_API_KEY')
const AI_DAILY_LIMIT = defineInt('AI_DAILY_LIMIT', { default: 60 })
const CLAUDE_MODEL = defineString('CLAUDE_MODEL', { default: 'claude-opus-5-5' })
const OPENAI_MODEL = defineString('OPENAI_MODEL', { default: 'gpt-6.2-sol' })

const MAX_CHARS = 12000
const usable = (key) => key && !/^(nao-usar|none|-)$/i.test(key.trim())

async function countUse(uid) {
  const day = new Date().toISOString().slice(0, 10)
  const ref = admin.firestore().doc(`aiUsage/${uid}_${day}`)
  return admin.firestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const count = (snap.exists ? snap.data().count : 0) + 1
    if (count > AI_DAILY_LIMIT.value()) return false
    tx.set(ref, { uid, day, count }, { merge: true })
    return true
  })
}

exports.ai = onRequest(
  { secrets: [ANTHROPIC_API_KEY, OPENAI_API_KEY], timeoutSeconds: 300, memory: '512MiB', cors: true, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' })

    // 1. Só clientes logadas
    const token = (req.get('Authorization') || '').replace(/^Bearer /, '')
    let uid
    try {
      uid = (await admin.auth().verifyIdToken(token)).uid
    } catch {
      return res.status(401).json({ error: 'Faça login novamente para usar a IA.' })
    }

    // 2. Pedido válido
    const { provider, system = '', prompt = '' } = req.body || {}
    if (!['claude', 'openai'].includes(provider)) return res.status(400).json({ error: 'IA desconhecida.' })
    if (!prompt.trim()) return res.status(400).json({ error: 'Escreva o que você quer criar.' })
    if (system.length > MAX_CHARS || prompt.length > MAX_CHARS) return res.status(400).json({ error: 'O pedido ficou longo demais. Resuma um pouco.' })

    // 3. Limite diário por cliente (controle de custo)
    if (!(await countUse(uid))) return res.status(429).json({ error: 'Você atingiu o limite de pedidos de hoje. Amanhã tem mais ✨' })

    try {
      if (provider === 'claude') {
        if (!usable(ANTHROPIC_API_KEY.value())) return res.status(503).json({ error: 'O Claude não está disponível no momento.' })
        const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() })
        const msg = await client.beta.messages
          .stream({
            model: CLAUDE_MODEL.value(),
            max_tokens: 16000,
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default', // em caso de recusa por segurança, a API tenta outro modelo
            output_config: { effort: 'medium' },
            system,
            messages: [{ role: 'user', content: prompt }],
          })
          .finalMessage()
        if (msg.stop_reason === 'refusal') return res.status(422).json({ error: 'O Claude preferiu não responder a esse pedido. Tente reformular.' })
        const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
        return res.json({ text })
      }

      if (!usable(OPENAI_API_KEY.value())) return res.status(503).json({ error: 'O ChatGPT não está disponível no momento.' })
      const client = new OpenAI({ apiKey: OPENAI_API_KEY.value() })
      const response = await client.responses.create({ model: OPENAI_MODEL.value(), instructions: system, input: prompt })
      return res.json({ text: response.output_text })
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError || e instanceof OpenAI.RateLimitError)
        return res.status(429).json({ error: 'A IA está muito requisitada agora. Tente em instantes.' })
      if (e instanceof Anthropic.APIError || e instanceof OpenAI.APIError) {
        logger.error('Erro da API de IA', { provider, status: e.status, message: e.message })
        return res.status(502).json({ error: 'A IA não respondeu. Tente novamente.' })
      }
      logger.error('Erro inesperado', e)
      return res.status(500).json({ error: 'Algo deu errado. Tente novamente.' })
    }
  },
)
