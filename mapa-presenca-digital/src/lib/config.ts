/** Configuração lida do public/config.js em tempo de execução (dá para mudar sem recompilar). */
export type RuntimeConfig = {
  firebase?: { apiKey?: string; authDomain?: string; projectId?: string; appId?: string }
  aiProxyUrl?: string
  aiProxyProviders?: string
  openaiModel?: string
}
export const runtimeConfig: RuntimeConfig = (window as unknown as { MPD_CONFIG?: RuntimeConfig }).MPD_CONFIG ?? {}
