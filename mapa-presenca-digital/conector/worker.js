/**
 * Conector do Mapa de Presença Digital para o Claude (servidor MCP remoto), no Cloudflare Workers.
 *
 * A cliente gera no app um link só dela: https://<este worker>/mcp/<chave>
 * e cola esse link no Claude em Configurações → Conectores → Adicionar conector personalizado.
 * A chave nunca fica guardada: o banco guarda só o hash dela em conectores/{sha256}, com o uid e o e-mail da dona.
 *
 * O worker entra no Firebase com uma conta de serviço própria (CONECTOR_EMAIL / CONECTOR_SENHA, guardadas
 * como segredos do Cloudflare). Essa conta tem a marca "servico" e as regras do Firestore dizem o que ela pode fazer.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { firestore } from './firestore-rest.js'
import { registerTools, SERVER_INSTRUCTIONS, store } from './mapa.js'

const TOKEN = /mpd_[A-Za-z0-9_-]{32,64}/

const sha256 = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')

/* Login da conta de serviço (o token do Firebase vale 1 hora; renova antes). */
let session = { token: '', until: 0 }
async function serviceToken(env) {
  if (session.token && session.until > Date.now()) return session.token
  const base = env.AUTH_BASE || 'https://identitytoolkit.googleapis.com'
  const res = await fetch(`${base}/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.CONECTOR_EMAIL, password: env.CONECTOR_SENHA, returnSecureToken: true }),
  })
  if (!res.ok) throw new Error(`Login do conector falhou: ${res.status}`)
  const j = await res.json()
  session = { token: j.idToken, until: Date.now() + (Number(j.expiresIn) - 300) * 1000 }
  return session.token
}

/* Confere a chave (sempre, para o "Desconectar" valer na hora) e se a cliente continua liberada. */
const allowedCache = new Map() // e-mail → { nome, until }
async function whoIs(db, token) {
  const hash = await sha256(token)
  const link = await db.collection('conectores').doc(hash).get()
  if (!link.exists) return null
  const { uid, email } = link.data()
  if (!uid || !email) return null
  let hit = allowedCache.get(email)
  if (!hit || hit.until < Date.now()) {
    const c = await db.collection('compradores').doc(email).get()
    if (!c.exists) return null
    hit = { nome: c.data().nome || '', until: Date.now() + 60_000 }
    allowedCache.set(email, hit)
  }
  db.collection('conectores').doc(hash).update({ usadoEm: new Date() }).catch(() => {})
  return { uid, name: hit.nome || email.split('@')[0] }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
}
const withCors = (res) => {
  const h = new Headers(res.headers)
  for (const [k, v] of Object.entries(CORS)) h.set(k, v)
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h })
}
const rpcError = (status, message) =>
  withCors(Response.json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }, { status }))

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    const url = new URL(request.url)
    if (url.pathname === '/' || url.pathname === '/mcp' || url.pathname === '/mcp/')
      return new Response('Conector do Mapa de Presença Digital. Gere o seu link no app, em Conectar ao Claude.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

    const token = (url.pathname.match(TOKEN) || [])[0]
    if (!token) return rpcError(404, 'Link do conector incompleto. Gere o link de novo no app, em Conectar ao Claude.')

    const db = firestore({ projectId: env.FIREBASE_PROJECT_ID, base: env.FIRESTORE_BASE, token: () => serviceToken(env) })
    let who
    try {
      who = await whoIs(db, token)
    } catch (e) {
      console.error('whoIs', e)
      return rpcError(503, 'O mapa não respondeu agora. Tente de novo em instantes.')
    }
    if (!who) return rpcError(401, 'Este link não vale mais. Gere um novo no app, em Conectar ao Claude.')
    if (request.method !== 'POST') return rpcError(405, 'Método não permitido.')

    // Sem sessão: cada pedido cria o servidor, responde em JSON e fecha.
    const server = new McpServer({ name: 'mapa-presenca-digital', title: 'Mapa de Presença Digital', version: '1.0.0' }, { instructions: SERVER_INSTRUCTIONS })
    registerTools(server, store(db, who.uid), who)
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
    try {
      await server.connect(transport)
      return withCors(await transport.handleRequest(request))
    } catch (e) {
      console.error('mcp', e)
      return rpcError(500, 'Erro interno.')
    }
  },
}
