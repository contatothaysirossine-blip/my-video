/**
 * Conector do Mapa de Presença Digital para o Claude (servidor MCP remoto).
 *
 * A cliente gera no app um link só dela: https://mapa-presenca-digital.web.app/mcp/<chave>
 * e cola esse link no Claude em Configurações → Conectores → Adicionar conector personalizado.
 * A chave nunca fica guardada: o banco guarda só o hash dela em conectores/{sha256}, com o uid da dona.
 */
import { createHash } from 'node:crypto'
import { onRequest } from 'firebase-functions/v2/https'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { registerTools, SERVER_INSTRUCTIONS, store } from './mapa.js'

initializeApp()
const db = getFirestore()

const TOKEN = /mpd_[A-Za-z0-9_-]{32,64}/
const sha256 = (s) => createHash('sha256').update(s).digest('hex')

/** Confere a chave (sempre, para o "Desconectar" valer na hora) e se a cliente continua liberada. */
const cache = new Map() // uid → { who, until }: a checagem da conta/compradores vale por 1 minuto
async function whoIs(token) {
  const hash = sha256(token)
  const link = await db.collection('conectores').doc(hash).get()
  if (!link.exists) return null
  const uid = link.data().uid
  const hit = cache.get(uid)
  if (hit && hit.until > Date.now()) return hit.who
  const user = await getAuth()
    .getUser(uid)
    .catch(() => null)
  if (!user || user.disabled || !user.email) return null
  const allowed = await db.collection('compradores').doc(user.email.toLowerCase()).get()
  if (!allowed.exists) return null
  const who = { uid, name: user.displayName || allowed.data().nome || user.email.split('@')[0] }
  cache.set(uid, { who, until: Date.now() + 60_000 })
  db.collection('conectores').doc(hash).update({ usadoEm: FieldValue.serverTimestamp() }).catch(() => {})
  return who
}

const rpcError = (res, status, message) => res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null })

export const mcp = onRequest({ region: 'southamerica-east1', cors: true, memory: '256MiB', timeoutSeconds: 60, maxInstances: 10 }, async (req, res) => {
  const token = (req.path.match(TOKEN) || [])[0]
  if (!token) return rpcError(res, 404, 'Link do conector incompleto. Gere o link de novo no app, em Conectar ao Claude.')
  const who = await whoIs(token)
  if (!who) return rpcError(res, 401, 'Este link não vale mais. Gere um novo no app, em Conectar ao Claude.')
  if (req.method !== 'POST') return rpcError(res, 405, 'Método não permitido.')

  // Sem sessão: cada pedido cria o servidor, responde em JSON e fecha.
  const server = new McpServer({ name: 'mapa-presenca-digital', title: 'Mapa de Presença Digital', version: '1.0.0' }, { instructions: SERVER_INSTRUCTIONS })
  registerTools(server, store(db, who.uid), who)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  res.on('close', () => {
    transport.close()
    server.close()
  })
  try {
    await server.connect(transport)
    await transport.handleRequest(req, res, req.body)
  } catch (e) {
    console.error('mcp', e)
    if (!res.headersSent) rpcError(res, 500, 'Erro interno.')
  }
})
