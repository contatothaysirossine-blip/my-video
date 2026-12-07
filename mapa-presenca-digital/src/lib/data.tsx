import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db, type Row, type User } from './store'
import { DEFAULT_PILLARS, type Base, type Profile } from './types'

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

export function DataProvider({ user, children }: { user: User; children: ReactNode }) {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const rowsRef = useRef<Row[]>([])
  rowsRef.current = rows

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        let all = await db.all(user.id)
        // Primeiro acesso: cria o perfil e os pilares sugeridos
        if (!all.some((r) => r.collection === 'profile')) {
          const created: Row[] = []
          created.push(await db.insert(user.id, 'profile', { weekly: {} }))
          for (const p of DEFAULT_PILLARS) created.push(await db.insert(user.id, 'pillars', p))
          all = [...all, ...created]
        }
        if (alive) setRows(all)
      } catch (e) {
        if (alive) setError('Não foi possível carregar seus dados. Verifique sua conexão.')
        console.error(e)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [user.id])

  const add = useCallback(
    async (collection: string, data: Record<string, unknown>) => {
      const row = await db.insert(user.id, collection, clean(data))
      rowsRef.current = [...rowsRef.current, row]
      setRows(rowsRef.current)
      return row.id
    },
    [user.id],
  )

  const update = useCallback(
    async (id: string, patch: Record<string, unknown>) => {
      const current = rowsRef.current.find((r) => r.id === id)
      if (!current) return
      const merged = { ...current.data, ...clean(patch) }
      rowsRef.current = rowsRef.current.map((r) => (r.id === id ? { ...r, data: merged } : r))
      setRows(rowsRef.current)
      await db.update(user.id, id, merged)
    },
    [user.id],
  )

  const remove = useCallback(
    async (id: string) => {
      rowsRef.current = rowsRef.current.filter((r) => r.id !== id)
      setRows(rowsRef.current)
      await db.remove(user.id, id)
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

export function useProfile() {
  const { items, update } = useCollection<Profile>('profile')
  const profile = items[0]
  return { profile, save: (patch: Partial<Profile>) => (profile ? update(profile.id, patch) : Promise.resolve()) }
}
