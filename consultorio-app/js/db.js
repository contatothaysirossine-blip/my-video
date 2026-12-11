// Camada de dados: usa o Firestore quando configurado,
// ou o localStorage (modo demonstração) quando não.
import { firebaseConfig } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/10.12.2";
export const modoDemo = !firebaseConfig.apiKey;

let fs, fsdb, authMod, auth;

export async function iniciar() {
  if (modoDemo || fs) return;
  const appMod = await import(`${FB}/firebase-app.js`);
  fs = await import(`${FB}/firebase-firestore.js`);
  authMod = await import(`${FB}/firebase-auth.js`);
  const app = appMod.initializeApp(firebaseConfig);
  fsdb = fs.getFirestore(app);
  auth = authMod.getAuth(app);
}

export function uid(n = 20) {
  const c = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (x) => c[x % c.length]).join("");
}

// ---------------- Modo demonstração (localStorage) ----------------
// Cada documento fica numa chave própria ("consultorio-demo:colecao:id"),
// para que abas diferentes não sobrescrevam o trabalho uma da outra.
const PREFIXO = "consultorio-demo:";
const ouvintes = new Map(); // col -> Set(cb)
const chave = (col, id) => `${PREFIXO}${col}:${id}`;

function docsDemo(col) {
  const pre = `${PREFIXO}${col}:`;
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(pre)) continue;
    try {
      out.push({ id: k.slice(pre.length), ...JSON.parse(localStorage.getItem(k)) });
    } catch {}
  }
  return out;
}
function lerDoc(col, id) {
  try {
    return JSON.parse(localStorage.getItem(chave(col, id)));
  } catch {
    return null;
  }
}
function avisar(col) {
  (ouvintes.get(col) || []).forEach((cb) => cb(docsDemo(col)));
}
if (modoDemo) {
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith(PREFIXO)) return;
    const col = e.key.slice(PREFIXO.length).split(":")[0];
    avisar(col);
  });
}

// ---------------- API ----------------
export async function listar(col) {
  if (modoDemo) return docsDemo(col);
  const s = await fs.getDocs(fs.collection(fsdb, col));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function obter(col, id) {
  if (modoDemo) {
    const v = lerDoc(col, id);
    return v ? { id, ...v } : null;
  }
  const s = await fs.getDoc(fs.doc(fsdb, col, id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

export async function definir(col, id, dados) {
  const limpo = { ...dados };
  delete limpo.id;
  if (modoDemo) {
    localStorage.setItem(chave(col, id), JSON.stringify(limpo));
    avisar(col);
    return id;
  }
  await fs.setDoc(fs.doc(fsdb, col, id), limpo);
  return id;
}

export async function adicionar(col, dados) {
  return definir(col, uid(), dados);
}

export async function atualizar(col, id, dados) {
  const limpo = { ...dados };
  delete limpo.id;
  if (modoDemo) {
    localStorage.setItem(chave(col, id), JSON.stringify({ ...(lerDoc(col, id) || {}), ...limpo }));
    avisar(col);
    return;
  }
  await fs.updateDoc(fs.doc(fsdb, col, id), limpo);
}

export async function remover(col, id) {
  if (modoDemo) {
    localStorage.removeItem(chave(col, id));
    avisar(col);
    return;
  }
  await fs.deleteDoc(fs.doc(fsdb, col, id));
}

export function observar(col, cb) {
  if (modoDemo) {
    if (!ouvintes.has(col)) ouvintes.set(col, new Set());
    ouvintes.get(col).add(cb);
    cb(docsDemo(col));
    return () => ouvintes.get(col).delete(cb);
  }
  return fs.onSnapshot(
    fs.collection(fsdb, col),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => console.error("Erro ao observar", col, err)
  );
}

// ---------------- Login ----------------
export function observarAuth(cb) {
  if (modoDemo) {
    cb({ email: "demonstracao" });
    return () => {};
  }
  return authMod.onAuthStateChanged(auth, cb);
}
export async function entrar(email, senha) {
  return authMod.signInWithEmailAndPassword(auth, email, senha);
}
export async function sair() {
  if (!modoDemo) await authMod.signOut(auth);
}
export async function redefinirSenha(email) {
  return authMod.sendPasswordResetEmail(auth, email);
}

// Backup completo (exportar / importar)
export async function exportarTudo(colecoes) {
  const out = {};
  for (const c of colecoes) out[c] = await listar(c);
  return out;
}
export async function importarTudo(dados) {
  for (const [col, docs] of Object.entries(dados)) {
    for (const d of docs) await definir(col, d.id, d);
  }
}
