import { useState } from 'react'
import { useData } from '../lib/data'
import { connectionOf, generate, loadConnectors, PROVIDERS, saveConnectors, type Provider } from '../lib/ai'
import { BRAND } from '../lib/theme'
import { Chip, Field, Icon, PageHead, toast } from '../components/ui'

export default function Connectors() {
  const { user } = useData()
  const [settings, setSettings] = useState(() => loadConnectors(user.id))
  const update = (next: typeof settings) => {
    setSettings(next)
    saveConnectors(user.id, next)
  }

  return (
    <div className="page">
      <PageHead
        kicker="Conectores"
        title="Claude e ChatGPT"
        text="Conecte uma inteligência artificial para gerar ideias, roteiros e legendas com a sua linha editorial. Você pode usar uma das duas ou as duas."
      />
      <div className="connector-grid">
        {(Object.keys(PROVIDERS) as Provider[]).map((p) => (
          <ConnectorCard key={p} provider={p} settings={settings} onChange={update} />
        ))}
      </div>

      <section className="card">
        <h2>Assistente padrão</h2>
        <p className="muted small">Qual IA abre primeiro no Assistente (você pode trocar a qualquer momento).</p>
        <div className="inline mt">
          {(Object.keys(PROVIDERS) as Provider[]).map((p) => (
            <label key={p} className="radio">
              <input type="radio" name="preferred" checked={settings.preferred === p} onChange={() => update({ ...settings, preferred: p })} />
              <span>{PROVIDERS[p].label}</span>
            </label>
          ))}
        </div>
      </section>

      <p className="muted small privacy-note">
        <Icon name="lock" size={14} /> Sua chave pessoal fica salva somente neste aparelho e vai direto para a {`Anthropic/OpenAI`} — ela não é enviada para o banco de dados
        do app. A conexão “incluída pela {BRAND.name}” usa a conta da {BRAND.name}, sem custo para você.
      </p>
    </div>
  )
}

function ConnectorCard({ provider, settings, onChange }: { provider: Provider; settings: ReturnType<typeof loadConnectors>; onChange: (s: ReturnType<typeof loadConnectors>) => void }) {
  const info = PROVIDERS[provider]
  const kind = connectionOf(settings, provider)
  const [key, setKey] = useState('')
  const [model, setModel] = useState(settings.models[provider] || '')
  const [advanced, setAdvanced] = useState(false)
  const [testing, setTesting] = useState(false)

  const connect = () => {
    if (!key.trim()) return toast('Cole a sua chave de API.')
    onChange({ ...settings, keys: { ...settings.keys, [provider]: key.trim() } })
    setKey('')
    toast(`${info.label} conectado ✓`)
  }

  const disconnect = () => {
    const keys = { ...settings.keys }
    delete keys[provider]
    onChange({ ...settings, keys })
    toast(`${info.label} desconectado`)
  }

  const saveModel = () => {
    onChange({ ...settings, models: { ...settings.models, [provider]: model.trim() } })
    toast('Modelo salvo ✓')
  }

  const test = async () => {
    setTesting(true)
    try {
      const text = await generate(provider, settings, { system: 'Responda em uma frase curta, em português.', prompt: 'Diga olá para a cliente do Mapa de Presença Digital.' })
      toast(`Funcionando! “${text.trim().slice(0, 80)}”`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível conectar.')
    } finally {
      setTesting(false)
    }
  }

  return (
    <section className={`card connector ${kind !== 'none' ? 'is-on' : ''}`}>
      <header className="connector-head">
        <span className={`connector-logo logo-${provider}`}>
          <Icon name={provider === 'claude' ? 'sparkle' : 'chat'} size={22} />
        </span>
        <div>
          <h2>{info.label}</h2>
          <span className="muted small">{info.company}</span>
        </div>
        <span className="spacer" />
        {kind === 'own' && <Chip color="#4f7a45">Conectado</Chip>}
        {kind === 'unique' && <Chip color="var(--accent)">Incluído pela {BRAND.name}</Chip>}
        {kind === 'none' && <Chip>Não conectado</Chip>}
      </header>

      {kind === 'own' ? (
        <p className="muted small">Usando a sua chave pessoal ({`••••${settings.keys[provider]!.slice(-4)}`}).</p>
      ) : (
        <>
          {kind === 'unique' && <p className="muted small">Já está pronto para usar. Se preferir, conecte a sua própria conta abaixo.</p>}
          <Field label="Sua chave de API" hint="Crie a chave no site e cole aqui.">
            <div className="inline">
              <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={info.keyHint} autoComplete="off" />
              <button className="btn btn-primary btn-sm" onClick={connect}>
                Conectar
              </button>
            </div>
          </Field>
          <a className="link small" href={info.keyUrl} target="_blank" rel="noreferrer">
            Onde pego minha chave? <Icon name="external" size={13} />
          </a>
        </>
      )}

      <div className="connector-actions">
        {kind !== 'none' && (
          <button className="btn btn-ghost btn-sm" onClick={test} disabled={testing}>
            {testing ? 'Testando…' : 'Testar conexão'}
          </button>
        )}
        {kind === 'own' && (
          <button className="btn btn-danger-ghost btn-sm" onClick={disconnect}>
            Desconectar
          </button>
        )}
        <span className="spacer" />
        <button className="link small" onClick={() => setAdvanced((a) => !a)}>
          Avançado
        </button>
      </div>

      {advanced && (
        <Field label="Modelo" hint={`Padrão: ${info.defaultModel}`}>
          <div className="inline">
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={info.defaultModel} />
            <button className="btn btn-ghost btn-sm" onClick={saveModel}>
              Salvar
            </button>
          </div>
        </Field>
      )}
    </section>
  )
}
