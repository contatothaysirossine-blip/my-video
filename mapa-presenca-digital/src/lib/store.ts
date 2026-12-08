import { initializeApp } from 'firebase/app'
import {
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User as FbUser,
} from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  updateDoc,
} from 'firebase/firestore'

import { runtimeConfig } from './config'

const env = import.meta.env
const rc = runtimeConfig.firebase ?? {}
// O public/config.js (editável depois do build) tem prioridade sobre o .env.
const firebaseConfig = {
  apiKey: rc.apiKey || (env.VITE_FIREBASE_API_KEY as string | undefined),
  authDomain: rc.authDomain || (env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined),
  projectId: rc.projectId || (env.VITE_FIREBASE_PROJECT_ID as string | undefined),
  appId: rc.appId || (env.VITE_FIREBASE_APP_ID as string | undefined),
}

const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId)
const app = configured ? initializeApp(firebaseConfig) : null
export const fbAuth = app ? getAuth(app) : null
// Cache local: o app abre instantâneo, funciona com internet instável e sincroniza sozinho.
const fs = app
  ? initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null

/** Instância do Firestore (null no modo demonstração). */
export const firestore = fs

/** Sem Firebase configurado o app funciona em modo demonstração (dados só no navegador). */
export const isDemo = !configured

export type User = { id: string; email: string; name: string }
export type Row = { id: string; collection: string; data: Record<string, unknown>; created_at: string }

export const newId = () => (fs ? doc(collection(fs, '_')).id : crypto.randomUUID())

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
const demoListeners = new Set<(u: User | null) => void>()
const strip = (u: DemoUser): User => ({ id: u.id, email: u.email, name: u.name })
const demoCurrent = (): User | null => {
  const id = lsGet<string | null>(LS_SESSION, null)
  const u = demoUsers().find((x) => x.id === id)
  return u ? strip(u) : null
}
const demoEmit = () => demoListeners.forEach((cb) => cb(demoCurrent()))
const fbListeners = new Set<(u: User | null) => void>()

/* ---------------- Autenticação ---------------- */
const fromFirebase = (u: FbUser): User => ({
  id: u.uid,
  email: u.email ?? '',
  name: u.displayName || (u.email ?? '').split('@')[0],
})

const friendly = (e: unknown, fallback: string) => {
  const code = (e as { code?: string })?.code ?? ''
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(code)) return 'E-mail ou senha incorretos.'
  if (/too-many-requests/.test(code)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (/weak-password/.test(code)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/requires-recent-login/.test(code)) return 'Por segurança, saia e entre de novo antes de trocar a senha.'
  if (/network/.test(code)) return 'Sem conexão com a internet.'
  return fallback
}

export const auth = {
  onChange(cb: (u: User | null) => void): () => void {
    if (!fbAuth) {
      demoListeners.add(cb)
      cb(demoCurrent())
      return () => demoListeners.delete(cb)
    }
    fbListeners.add(cb)
    const off = onAuthStateChanged(fbAuth, (u) => cb(u ? fromFirebase(u) : null))
    return () => {
      fbListeners.delete(cb)
      off()
    }
  },

  async idToken(): Promise<string | null> {
    return fbAuth?.currentUser ? fbAuth.currentUser.getIdToken() : null
  },

  async signIn(email: string, password: string) {
    email = email.trim().toLowerCase()
    if (!fbAuth) {
      const u = demoUsers().find((x) => x.email === email && x.password === password)
      if (!u) throw new Error('E-mail ou senha incorretos.')
      lsSet(LS_SESSION, u.id)
      demoEmit()
      return
    }
    try {
      await signInWithEmailAndPassword(fbAuth, email, password)
    } catch (e) {
      throw new Error(friendly(e, 'Não foi possível entrar. Tente novamente.'))
    }
  },

  /** Cadastro livre só existe no modo demonstração. Com Firebase, você cria o acesso de cada cliente no console. */
  async signUpDemo(name: string, email: string, password: string) {
    email = email.trim().toLowerCase()
    const users = demoUsers()
    if (users.some((u) => u.email === email)) throw new Error('Já existe uma conta com esse e-mail.')
    const u: DemoUser = { id: crypto.randomUUID(), name: name.trim(), email, password }
    lsSet(LS_USERS, [...users, u])
    lsSet(LS_SESSION, u.id)
    demoEmit()
  },

  async signOut() {
    if (!fbAuth) {
      localStorage.removeItem(LS_SESSION)
      demoEmit()
      return
    }
    await signOut(fbAuth)
  },

  async resetPassword(email: string) {
    if (!fbAuth) throw new Error('No modo demonstração não há recuperação de senha.')
    try {
      await sendPasswordResetEmail(fbAuth, email.trim())
    } catch (e) {
      throw new Error(friendly(e, 'Não foi possível enviar o e-mail. Confira o endereço.'))
    }
  },

  async updatePassword(password: string) {
    if (!fbAuth) {
      const cur = demoCurrent()
      lsSet(LS_USERS, demoUsers().map((u) => (u.id === cur?.id ? { ...u, password } : u)))
      return
    }
    try {
      if (fbAuth.currentUser) await updatePassword(fbAuth.currentUser, password)
    } catch (e) {
      throw new Error(friendly(e, 'Não foi possível alterar a senha.'))
    }
  },

  async updateName(name: string) {
    if (!fbAuth) {
      const cur = demoCurrent()
      lsSet(LS_USERS, demoUsers().map((u) => (u.id === cur?.id ? { ...u, name } : u)))
      demoEmit()
      return
    }
    if (fbAuth.currentUser) {
      await updateProfile(fbAuth.currentUser, { displayName: name })
      await fbAuth.currentUser.reload()
      const u = fromFirebase(fbAuth.currentUser)
      fbListeners.forEach((cb) => cb(u))
    }
  },
}

/* ---------------- Dados ----------------
   Firestore: users/{uid}/items/{id}  →  { collection, data, created_at }
   As regras (firestore.rules) garantem que cada cliente só lê e escreve o que é dela. */
const itemsCol = (uid: string) => collection(fs!, 'users', uid, 'items')

export const db = {
  async all(userId: string): Promise<Row[]> {
    if (!fs) return lsGet<Row[]>(demoRowsKey(userId), [])
    const snap = await getDocs(itemsCol(userId))
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Row, 'id'>) }))
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
  },

  async insert(userId: string, row: Row) {
    if (!fs) {
      lsSet(demoRowsKey(userId), [...lsGet<Row[]>(demoRowsKey(userId), []), row])
      return
    }
    await setDoc(doc(itemsCol(userId), row.id), { collection: row.collection, data: row.data, created_at: row.created_at })
  },

  async update(userId: string, id: string, data: Record<string, unknown>) {
    if (!fs) {
      lsSet(demoRowsKey(userId), lsGet<Row[]>(demoRowsKey(userId), []).map((r) => (r.id === id ? { ...r, data } : r)))
      return
    }
    await updateDoc(doc(itemsCol(userId), id), { data, updated_at: new Date().toISOString() })
  },

  /** Escuta mudanças feitas fora desta tela (outro aparelho ou o conector do Claude). */
  watch(userId: string, cb: (rows: Row[]) => void): () => void {
    if (!fs) return () => {}
    return onSnapshot(itemsCol(userId), (snap) =>
      cb(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Row, 'id'>) }))
          .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '')),
      ),
    )
  },

  async remove(userId: string, id: string) {
    if (!fs) {
      lsSet(demoRowsKey(userId), lsGet<Row[]>(demoRowsKey(userId), []).filter((r) => r.id !== id))
      return
    }
    await deleteDoc(doc(itemsCol(userId), id))
  },
}
