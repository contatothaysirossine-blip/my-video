import { useState, type FormEvent } from 'react'
import { auth, isDemo } from '../lib/store'
import { Logo } from '../components/ui'
import { BRAND } from '../lib/theme'

type Mode = 'login' | 'signup' | 'forgot'

export default function Login() {
  const [mode, setMode] = useState<Mode>('login')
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<Mode, string> = {
    login: 'Entrar no seu mapa',
    signup: 'Criar acesso de teste',
    forgot: 'Recuperar senha',
  }

  return (
    <div className="login">
      <main className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="login-cover" aria-hidden="true" />
          <div className="login-body">
          <p className="kicker">Mapa de Presença Digital</p>
          <h1>{titles[mode]}</h1>

          {mode === 'signup' && (
            <label className="field">
              <span className="field-label">Seu nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como quer ser chamada?" autoFocus />
            </label>
          )}

          <label className="field">
            <span className="field-label">E-mail</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" />
          </label>

          {mode !== 'forgot' && (
            <label className="field">
              <span className="field-label">Senha</span>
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
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar e entrar' : 'Enviar link'}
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
              Modo demonstração: os dados ficam salvos apenas neste navegador. Conecte o Firebase para dar um acesso individual a cada cliente.
            </p>
          )}
          </div>
        </form>
        <p className="login-gift">um presente {BRAND.name} ♡</p>
      </main>
    </div>
  )
}
