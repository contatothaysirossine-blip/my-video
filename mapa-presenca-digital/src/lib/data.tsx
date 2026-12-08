import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db, newId, type Row, type User } from './store'
import { DEFAULT_PILLARS, type Base, type Profile } from './types'
import { toast } from '../components/ui'

type Ctx = {
  user: User
  rows: Row[]
  loading: boolean
  error: string
  add: (collection: string, data: Record<string, unknown>) => Promise<string>
  update: (id: string, patch: Record<string, unknown>) => Promise<void>
  remove: (id: string) => Promise<void>
}

const DataContext = createContext<Ctx | null>(null)

const clean = (data: Record<string, unknown>) => {
  const { id: _id, createdAt: _c, ...rest } = data
  return rest
}

const saveFailed = (e: unknown) => {
  console.error(e)
  toast('Não foi possível salvar. Verifique sua conexão.')
}

export function DataProvider({ user, children }: { user: User; children: ReactNode }) {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const rowsRef = useRef<Row[]>([])

  const commit = (next: Row[]) => {
    rowsRef.current = next
    setRows(next)
  }

  useEffect(() => {
    let alive = true
    let stopWatch = () => {}
    ;(async () => {
      try {
        let all = await db.all(user.id)
        // Primeiro acesso: cria o perfil e os pilares sugeridos
        if (!all.some((r) => r.collection === 'profile')) {
          const now = Date.now()
          const created: Row[] = [
            { id: newId(), collection: 'profile', data: { weekly: {} }, created_at: new Date(now).toISOString() },
            ...DEFAULT_PILLARS.map((p, i) => ({
              id: newId(),
              collection: 'pillars',
              data: p as unknown as Record<string, unknown>,
              created_at: new Date(now + i + 1).toISOString(),
            })),
          ]
          await Promise.all(created.map((r) => db.insert(user.id, r)))
          all = [...all, ...created]
        }
        if (alive) commit(all)
        // Depois do primeiro carregamento, a tela acompanha mudanças feitas pelo Claude ou em outro aparelho.
        if (alive) stopWatch = db.watch(user.id, (next) => alive && commit(next))
      } catch (e) {
        if (alive) setError('Não foi possível carregar seus dados. Verifique sua conexão.')
        console.error(e)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
      stopWatch()
    }
  }, [user.id])

  // Tudo é otimista: a tela muda na hora e o salvamento acontece em segundo plano.
  const add = useCallback(
    async (collection: string, data: Record<string, unknown>) => {
      const row: Row = { id: newId(), collection, data: clean(data), created_at: new Date().toISOString() }
      commit([...rowsRef.current, row])
      db.insert(user.id, row).catch(saveFailed)
      return row.id
    },
    [user.id],
  )

  const update = useCallback(
    async (id: string, patch: Record<string, unknown>) => {
      const current = rowsRef.current.find((r) => r.id === id)
      if (!current) return
      const merged = { ...current.data, ...clean(patch) }
      commit(rowsRef.current.map((r) => (r.id === id ? { ...r, data: merged } : r)))
      db.update(user.id, id, merged).catch(saveFailed)
    },
    [user.id],
  )

  const remove = useCallback(
    async (id: string) => {
      commit(rowsRef.current.filter((r) => r.id !== id))
      db.remove(user.id, id).catch(saveFailed)
    },
    [user.id],
  )

  const value = useMemo(() => ({ user, rows, loading, error, add, update, remove }), [user, rows, loading, error, add, update, remove])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData fora do DataProvider')
  return ctx
}

export function useCollection<T extends Base>(collection: string) {
  const { rows, add, update, remove } = useData()
  const items = useMemo(
    () =>
      rows
        .filter((r) => r.collection === collection)
        .map((r) => ({ ...r.data, id: r.id, createdAt: r.created_at }) as unknown as T),
    [rows, collection],
  )
  return {
    items,
    add: (data: Partial<T>) => add(collection, data as Record<string, unknown>),
    update: (id: string, patch: Partial<T>) => update(id, patch as Record<string, unknown>),
    remove,
  }
}

/** Documento único (perfil, capa, aparência): cria na primeira gravação. */
export function useSingleton<T extends Base>(collection: string) {
  const { items, add, update } = useCollection<T>(collection)
  const item = items[0] as T | undefined
  const save = (patch: Partial<T>) => (item ? update(item.id, patch) : add(patch).then(() => undefined))
  return { item, save }
}

export function useProfile() {
  const { item, save } = useSingleton<Profile>('profile')
  return { profile: item, save }
}
