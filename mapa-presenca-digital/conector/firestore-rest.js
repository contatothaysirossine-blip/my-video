/**
 * Acesso mínimo ao Firestore pela API REST, com a mesma forma de uso do firebase-admin
 * (collection/doc/get/set/update/where/limit), para o conector rodar no Cloudflare Workers.
 * As chamadas usam o token da conta de serviço do conector: as regras do Firestore valem.
 */

const toValue = (v) => {
  if (v === null || v === undefined) return { nullValue: null }
  if (v instanceof Date) return { timestampValue: v.toISOString() }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (typeof v === 'string') return { stringValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.filter((x) => x !== undefined).map(toValue) } }
  return { mapValue: { fields: toFields(v) } }
}
const toFields = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toValue(v)]))
const fromValue = (v) => {
  if ('nullValue' in v) return null
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('stringValue' in v) return v.stringValue
  if ('timestampValue' in v) return v.timestampValue
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue)
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {})
  if ('referenceValue' in v) return v.referenceValue
  return null
}
const fromFields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fromValue(v)]))

const AUTO_ID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const autoId = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => AUTO_ID[b % 62]).join('')

const snapOf = (doc) => {
  const id = doc.name.split('/').pop()
  const data = fromFields(doc.fields)
  return { id, exists: true, data: () => data }
}

/**
 * @param {{ projectId: string, base?: string, token: () => Promise<string> }} opts
 */
export function firestore({ projectId, base, token }) {
  const root = `projects/${projectId}/databases/(default)/documents`
  const api = `${base || 'https://firestore.googleapis.com'}/v1/`

  async function call(method, path, body, params = '') {
    const res = await fetch(api + path + params, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Firestore ${method} ${res.status}: ${(await res.text()).slice(0, 300)}`)
    return res.json()
  }

  const docRef = (path) => ({
    id: path.split('/').pop(),
    path,
    collection: (name) => colRef(`${path}/${name}`),
    async get() {
      const d = await call('GET', `${root}/${path}`)
      return d ? snapOf(d) : { id: path.split('/').pop(), exists: false, data: () => undefined }
    },
    async set(data) {
      await call('PATCH', `${root}/${path}`, { fields: toFields(data) })
    },
    async update(patch) {
      const mask = Object.keys(patch).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
      await call('PATCH', `${root}/${path}`, { fields: toFields(patch) }, `?${mask}&currentDocument.exists=true`)
    },
  })

  const query = (path, filters = [], limit) => ({
    where: (field, op, value) => {
      if (op !== '==') throw new Error('Só o operador == é suportado.')
      return query(path, [...filters, { field, value }], limit)
    },
    limit: (n) => query(path, filters, n),
    async get() {
      let docs = []
      if (!filters.length && !limit) {
        let pageToken = ''
        do {
          const r = await call('GET', `${root}/${path}`, null, `?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`)
          docs.push(...((r && r.documents) || []))
          pageToken = (r && r.nextPageToken) || ''
        } while (pageToken)
      } else {
        const parts = path.split('/')
        const collectionId = parts.pop()
        const parent = parts.length ? `${root}/${parts.join('/')}` : root
        const where = filters.map((f) => ({ fieldFilter: { field: { fieldPath: f.field }, op: 'EQUAL', value: toValue(f.value) } }))
        const structuredQuery = { from: [{ collectionId }] }
        if (where.length === 1) structuredQuery.where = where[0]
        if (where.length > 1) structuredQuery.where = { compositeFilter: { op: 'AND', filters: where } }
        if (limit) structuredQuery.limit = limit
        const r = await call('POST', `${parent}:runQuery`, { structuredQuery })
        docs = (r || []).filter((x) => x.document).map((x) => x.document)
      }
      const list = docs.map(snapOf)
      return { docs: list, empty: list.length === 0, size: list.length }
    },
  })

  const colRef = (path) => ({
    ...query(path),
    doc: (id) => docRef(`${path}/${id || autoId()}`),
  })

  return { collection: (name) => colRef(name) }
}
