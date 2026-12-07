import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = url && key ? createClient(url, key) : null
/** Sem Supabase configurado o app funciona em modo demonstração (dados no navegador). */
export const isDemo = !supabase

export type User = { id: string; email: string; name: string }
export type Row = { id: string; collection: string; data: Record<string, unknown>; created_at: string }
export type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'PASSWORD_RECOVERY' | 'OTHER'

const uid = () => crypto.randomUUID()

/* ---------------- Modo demonstração (localStorage) ---------------- */
type DemoUser = User & { password: string }
const LS_USERS = 'mpd_users'
const LS_SESSION = 'mpd_session'
const lsGet = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const lsSet = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v))
const demoUsers = () => lsGet<DemoUser[]>(LS_USERS, [])
const demoRowsKey = (userId: string) => `mpd_data_${userId}`
const demoListeners = new Set<(u: User | null, e: AuthEvent) => void>()
const strip = (u: DemoUser): User => ({ id: u.id, email: u.email, name: u.name })
const demoCurrent = (): User | null => {
  const id = lsGet<string | null>(LS_SESSION, null)
  const u = demoUsers().find((x) => x.id === id)
  return u ? strip(u) : null
}
const demoEmit = (e: AuthEvent) => demoListeners.forEach((cb) => cb(demoCurrent(), e))

/* ---------------- Autenticação ---------------- */
const fromSupabaseUser = (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }): User => ({
  id: u.id,
  email: u.email ?? '',
  name: (u.user_metadata?.name as string) || (u.email ?? '').split('@')[0],
})

export const auth = {
  async current(): Promise<User | null> {
    if (!supabase) return demoCurrent()
    const { data } = await supabase.auth.getSession()
    return data.session ? fromSupabaseUser(data.session.user) : null
  },

  onChange(cb: (u: User | null, e: AuthEvent) => void): () => void {
    if (!supabase) {
      demoListeners.add(cb)
      return () => demoListeners.delete(cb)
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const e: AuthEvent =
        event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'PASSWORD_RECOVERY' ? event : 'OTHER'
      cb(session ? fromSupabaseUser(session.user) : null, e)
    })
    return () => data.subscription.unsubscribe()
  },

  async signIn(email: string, password: string) {
    email = email.trim().toLowerCase()
    if (!supabase) {
      const u = demoUsers().find((x) => x.email === email && x.password === password)
      if (!u) throw new Error('E-mail ou senha incorretos.')
      lsSet(LS_SESSION, u.id)
      demoEmit('SIGNED_IN')
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error('E-mail ou senha incorretos.')
  },

  /** Cadastro livre só existe no modo demonstração. Com Supabase, você cria o acesso de cada cliente. */
  async signUpDemo(name: string, email: string, password: string) {
    email = email.trim().toLowerCase()
    const users = demoUsers()
    if (users.some((u) => u.email === email)) throw new Error('Já existe uma conta com esse e-mail.')
    const u: DemoUser = { id: uid(), name: name.trim(), email, password }
    lsSet(LS_USERS, [...users, u])
    lsSet(LS_SESSION, u.id)
    demoEmit('SIGNED_IN')
  },

  async signOut() {
    if (!supabase) {
      localStorage.removeItem(LS_SESSION)
      demoEmit('SIGNED_OUT')
      return
    }
    await supabase.auth.signOut()
  },

  async resetPassword(email: string) {
    if (!supabase) throw new Error('No modo demonstração não há recuperação de senha.')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    })
    if (error) throw new Error('Não foi possível enviar o e-mail. Tente novamente.')
  },

  async updatePassword(password: string) {
    if (!supabase) {
      const cur = demoCurrent()
      lsSet(LS_USERS, demoUsers().map((u) => (u.id === cur?.id ? { ...u, password } : u)))
      return
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error('Não foi possível alterar a senha (mínimo de 6 caracteres).')
  },

  async updateName(name: string) {
    if (!supabase) {
      const cur = demoCurrent()
      lsSet(LS_USERS, demoUsers().map((u) => (u.id === cur?.id ? { ...u, name } : u)))
      demoEmit('OTHER')
      return
    }
    await supabase.auth.updateUser({ data: { name } })
  },
}

/* ---------------- Dados ---------------- */
export const db = {
  async all(userId: string): Promise<Row[]> {
    if (!supabase) return lsGet<Row[]>(demoRowsKey(userId), [])
    const { data, error } = await supabase
      .from('items')
      .select('id, collection, data, created_at')
      .order('created_at', { ascending: true })
    if (error) throw error
    return data as Row[]
  },

  async insert(userId: string, collection: string, data: Record<string, unknown>): Promise<Row> {
    if (!supabase) {
      const row: Row = { id: uid(), collection, data, created_at: new Date().toISOString() }
      lsSet(demoRowsKey(userId), [...lsGet<Row[]>(demoRowsKey(userId), []), row])
      return row
    }
    const { data: row, error } = await supabase
      .from('items')
      .insert({ collection, data })
      .select('id, collection, data, created_at')
      .single()
    if (error) throw error
    return row as Row
  },

  async update(userId: string, id: string, data: Record<string, unknown>) {
    if (!supabase) {
      lsSet(
        demoRowsKey(userId),
        lsGet<Row[]>(demoRowsKey(userId), []).map((r) => (r.id === id ? { ...r, data } : r)),
      )
      return
    }
    const { error } = await supabase.from('items').update({ data, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw error
  },

  async remove(userId: string, id: string) {
    if (!supabase) {
      lsSet(demoRowsKey(userId), lsGet<Row[]>(demoRowsKey(userId), []).filter((r) => r.id !== id))
      return
    }
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (error) throw error
  },
}
