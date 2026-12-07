import { useState, type FormEvent } from 'react'
import { auth, isDemo } from '../lib/store'
import { Logo } from '../components/ui'

type Mode = 'login' | 'signup' | 'forgot' | 'newPassword'

export default function Login({ recovery = false, onDone }: { recovery?: boolean; onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>(recovery ? 'newPassword' : 'login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'login') await auth.signIn(email, password)
      if (mode === 'signup') {
        if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
        await auth.signUpDemo(name || email.split('@')[0], email, password)
      }
      if (mode === 'forgot') {
        await auth.resetPassword(email)
        setInfo('Pronto! Enviamos um link para o seu e-mail para criar uma nova senha.')
      }
      if (mode === 'newPassword') {
        if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
        await auth.updatePassword(password)
        onDone?.()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<Mode, string> = {
    login: 'Que bom te ver por aqui',
    signup: 'Criar acesso de teste',
    forgot: 'Recuperar senha',
    newPassword: 'Crie sua nova senha',
  }

  return (
    <div className="login">
      <aside className="login-art">
        <div className="login-brand">
          <Logo /> Mapa de Presença Digital
        </div>
        <blockquote>
          “Presença digital não é sobre postar todo dia. É sobre saber <em>o que</em>, <em>por que</em> e <em>quando</em>.”
        </blockquote>
        <ul className="login-list">
          <li>Linha editorial clara</li>
          <li>Calendário de conteúdo</li>
          <li>Roteiros e copys organizados</li>
          <li>Banco de ideias com inspirações</li>
        </ul>
      </aside>

      <main className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <p className="kicker">Seu espaço de conteúdo</p>
          <h1>{titles[mode]}</h1>

          {mode === 'signup' && (
            <label className="field">
              <span className="field-label">Seu nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como quer ser chamada?" autoFocus />
            </label>
          )}

          {mode !== 'newPassword' && (
            <label className="field">
              <span className="field-label">E-mail</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" />
            </label>
          )}

          {mode !== 'forgot' && (
            <label className="field">
              <span className="field-label">{mode === 'newPassword' ? 'Nova senha' : 'Senha'}</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </label>
          )}

          {error && <p className="form-error">{error}</p>}
          {info && <p className="form-info">{info}</p>}

          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar e entrar' : mode === 'forgot' ? 'Enviar link' : 'Salvar senha'}
          </button>

          <div className="login-links">
            {mode === 'login' && !isDemo && (
              <button type="button" className="link" onClick={() => setMode('forgot')}>
                Esqueci minha senha
              </button>
            )}
            {mode === 'login' && isDemo && (
              <button type="button" className="link" onClick={() => setMode('signup')}>
                Criar acesso de teste
              </button>
            )}
            {(mode === 'signup' || mode === 'forgot') && (
              <button type="button" className="link" onClick={() => setMode('login')}>
                Voltar para o login
              </button>
            )}
          </div>

          {isDemo && (
            <p className="demo-note">
              Modo demonstração: os dados ficam salvos apenas neste navegador. Conecte o Supabase para dar um acesso individual a cada cliente.
            </p>
          )}
        </form>
      </main>
    </div>
  )
}
