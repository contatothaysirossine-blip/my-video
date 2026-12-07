import { useEffect, useState } from 'react'
import { useCollection, useData, useProfile } from './data'
import { availableProviders, brandContext, generate, loadConnectors, parseJSON, SYSTEM_BASE, type Provider } from './ai'
import type { Pillar } from './types'

export function useAI() {
  const { user } = useData()
  const { profile } = useProfile()
  const pillars = useCollection<Pillar>('pillars').items
  const [settings, setSettings] = useState(() => loadConnectors(user.id))
  const providers = availableProviders(settings)
  const [chosen, setProvider] = useState<Provider | null>(null)
  const provider: Provider | null =
    chosen && providers.includes(chosen) ? chosen : providers.includes(settings.preferred) ? settings.preferred : (providers[0] ?? null)

  useEffect(() => {
    const reload = () => setSettings(loadConnectors(user.id))
    window.addEventListener('mpd-connectors', reload)
    return () => window.removeEventListener('mpd-connectors', reload)
  }, [user.id])

  const system = `${SYSTEM_BASE}\n\nSobre a cliente:\n${brandContext(profile, pillars, user.name)}`

  const run = (prompt: string, onText?: (t: string) => void) => {
    if (!provider) return Promise.reject(new Error('Conecte o Claude ou o ChatGPT na aba Conectores.'))
    return generate(provider, settings, { system, prompt, onText })
  }

  const runJSON = async <T,>(prompt: string) =>
    parseJSON<T>(await run(`${prompt}\n\nResponda SOMENTE com JSON válido, sem texto antes ou depois.`))

  return { ready: providers.length > 0, provider, setProvider, providers, run, runJSON, pillars }
}
