import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where, type Timestamp } from 'firebase/firestore'
import { firestore, isDemo, type User } from '../lib/store'
import { runtimeConfig } from '../lib/config'
import { Icon, PageHead, Segmented, toast } from '../components/ui'

type IA = 'claude' | 'chatgpt'
const IA_NAME: Record<IA, string> = { claude: 'Claude', chatgpt: 'ChatGPT' }

/** Endereço do servidor do conector (Cloudflare Workers). Pode ser trocado no public/config.js. */
const CONECTOR_URL = (runtimeConfig.conectorUrl || 'https://mapa-conector.mapa-presenca-digital.workers.dev').replace(/\/$/, '')

type Link = { id: string; nome: string; criadoEm?: Timestamp; usadoEm?: Timestamp }

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function sha256hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const fmt = (t?: Timestamp) => (t ? t.toDate().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

const EXAMPLES = [
  'Leia meu mapa e me diga o que ainda falta preencher.',
  'Preencha minha persona com base no que eu te contei sobre minhas clientes.',
  'Crie 3 copys de carrossel para o pilar de autoridade e salve no meu mapa.',
  'Monte o planejamento de conteúdo das próximas 2 semanas, 3 posts por semana.',
  'Escreva 3 opções de bio para o meu Instagram.',
  'Crie um roteiro de reels sobre o erro mais comum das minhas clientes.',
]

export default function Connect({ user }: { user: User }) {
  const [links, setLinks] = useState<Link[]>([])
  const [fresh, setFresh] = useState('')
  const [busy, setBusy] = useState(false)
  const [ia, setIa] = useState<IA>(() => (sessionStorage.getItem('mpd_conectar_ia') as IA) || 'claude')
  const pick = (v: IA) => {
    setIa(v)
    setFresh('')
    sessionStorage.setItem('mpd_conectar_ia', v)
  }

  useEffect(() => {
    if (!firestore) return
    const q = query(collection(firestore, 'conectores'), where('uid', '==', user.id))
    return onSnapshot(
      q,
      (snap) => setLinks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Link, 'id'>) })).sort((a, b) => (b.criadoEm?.seconds ?? 0) - (a.criadoEm?.seconds ?? 0))),
      () => setLinks([]),
    )
  }, [user.id])

  async function create() {
    if (!firestore) return
    setBusy(true)
    try {
      const token = 'mpd_' + b64url(crypto.getRandomValues(new Uint8Array(32)))
      const hash = await sha256hex(token)
      const nome = `${IA_NAME[ia]} · ${new Date().toLocaleDateString('pt-BR')}`
      await setDoc(doc(firestore, 'conectores', hash), { uid: user.id, email: user.email.toLowerCase(), nome, criadoEm: serverTimestamp() })
      setFresh(`${CONECTOR_URL}/mcp/${token}`)
    } catch (e) {
      console.error(e)
      toast('Não foi possível criar o link. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  async function revoke(l: Link) {
    if (!firestore || !confirm('Desconectar este link? A IA que usa ele perde o acesso ao seu mapa.')) return
    await deleteDoc(doc(firestore, 'conectores', l.id))
    toast('Link desconectado.')
  }

  const copy = async () => {
    await navigator.clipboard.writeText(fresh)
    toast('Link copiado!')
  }

  return (
    <div className="page connect">
      <PageHead
        kicker="Conectar IA"
        title="Seu Claude ou ChatGPT preenchendo o seu mapa"
        text="Conecte o mapa ao seu próprio Claude ou ChatGPT. Depois é só pedir na conversa: ele lê sua estratégia, preenche as abas e cria conteúdos direto aqui."
      />

      <div className="connect-pick">
        <span className="muted small">Qual IA você usa?</span>
        <Segmented<IA> value={ia} onChange={pick} options={[{ value: 'claude', label: 'Claude' }, { value: 'chatgpt', label: 'ChatGPT' }]} />
      </div>

      {isDemo ? (
        <section className="card connect-card">
          <p>No modo demonstração não dá para conectar. Entre com a sua conta para gerar o link.</p>
        </section>
      ) : (
        <section className="card connect-card">
          <div className="section-head">
            <h2>1. Gere o seu link</h2>
          </div>
          {fresh ? (
            <>
              <p className="muted small">Copie agora: por segurança, este link aparece uma única vez. Ele dá acesso ao seu mapa, então não compartilhe.</p>
              <div className="connect-link">
                <code>{fresh}</code>
                <button className="btn btn-primary btn-sm" onClick={copy}>
                  <Icon name="copy" size={15} /> Copiar
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted small">O link é pessoal: quem tiver ele consegue mexer no seu mapa pela IA. Gere um link para cada IA que você usar. Você pode desconectar quando quiser.</p>
              <button className="btn btn-primary" onClick={create} disabled={busy}>
                <Icon name="plug" size={16} /> {busy ? 'Gerando…' : 'Gerar link do conector'}
              </button>
            </>
          )}
        </section>
      )}

      {ia === 'claude' ? (
        <section className="card connect-card">
          <div className="section-head">
            <h2>2. Adicione no Claude</h2>
          </div>
          <ol className="connect-steps">
            <li>
              Abra o <a href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer">Claude → Configurações → Conectores</a>.
            </li>
            <li>
              Clique em <strong>Adicionar conector personalizado</strong>.
            </li>
            <li>
              Em nome, escreva <strong>Mapa de Presença Digital</strong>. Em URL, cole o seu link. Clique em <strong>Adicionar</strong>.
            </li>
            <li>Numa conversa nova, confira se o conector está ligado (botão de ferramentas, abaixo da caixa de mensagem).</li>
            <li>
              Na primeira vez que o Claude usar o mapa, ele pede permissão: clique em <strong>Permitir</strong> (ou <strong>Sempre permitir</strong>).
            </li>
          </ol>
          <p className="muted small">Funciona no Claude pelo navegador, no app do computador e no celular (o conector adicionado no computador aparece no celular também).</p>
        </section>
      ) : (
        <section className="card connect-card">
          <div className="section-head">
            <h2>2. Adicione no ChatGPT</h2>
          </div>
          <ol className="connect-steps">
            <li>
              Abra o <a href="https://chatgpt.com" target="_blank" rel="noreferrer">ChatGPT pelo navegador</a> e clique no seu nome (canto inferior esquerdo) → <strong>Configurações</strong>.
            </li>
            <li>
              Vá em <strong>Apps e Conectores</strong> → <strong>Configurações avançadas</strong> e ative o <strong>Modo desenvolvedor</strong>.
            </li>
            <li>
              Volte em <strong>Apps e Conectores</strong> e clique em <strong>Criar</strong>.
            </li>
            <li>
              Em nome, escreva <strong>Mapa de Presença Digital</strong>. Em URL, cole o seu link. Em autenticação, escolha <strong>Nenhuma</strong>. Marque que confia no app e clique em <strong>Criar</strong>.
            </li>
            <li>
              Numa conversa nova, clique no <strong>+</strong> da caixa de mensagem → <strong>Modo desenvolvedor</strong> (ou <strong>Mais</strong>) e ative o <strong>Mapa de Presença Digital</strong>.
            </li>
            <li>
              Quando o ChatGPT for salvar algo no mapa, ele pede confirmação: clique em <strong>Confirmar</strong>.
            </li>
          </ol>
          <p className="muted small">Precisa do ChatGPT Plus ou superior. Não achou o Modo desenvolvedor? Tente em chatgpt.com/plugins → Adicionar → Criar app MCP.</p>
        </section>
      )}

      <section className="card connect-card">
        <div className="section-head">
          <h2>3. Peça o que quiser</h2>
        </div>
        <ul className="connect-examples">
          {EXAMPLES.map((e) => (
            <li key={e}>
              <Icon name="chat" size={15} /> “{e}”
            </li>
          ))}
        </ul>
        <p className="muted small">Tudo o que a IA salvar aparece aqui na hora, e você pode editar normalmente depois.</p>
      </section>

      {!isDemo && links.length > 0 && (
        <section className="card connect-card">
          <div className="section-head">
            <h2>Links ativos</h2>
          </div>
          <ul className="connect-list">
            {links.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{l.nome}</strong>
                  <span className="muted small">
                    criado em {fmt(l.criadoEm)} · {l.usadoEm ? `usado pela última vez em ${fmt(l.usadoEm)}` : 'ainda não usado'}
                  </span>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => revoke(l)}>
                  <Icon name="x" size={15} /> Desconectar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
