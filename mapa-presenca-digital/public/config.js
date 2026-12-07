/*
 * Mapa de Presença Digital — configuração
 * Edite só este arquivo (não precisa recompilar o app).
 *
 * 1. Firebase: console.firebase.google.com > Configurações do projeto > Seus apps > Web.
 *    Copie apiKey, authDomain, projectId e appId para os campos abaixo.
 *    Deixando em branco, o app abre em "modo demonstração" (dados só no navegador).
 * 2. IA incluída pela Unique: deixe aiProxyUrl como "/api/ai" se o site foi publicado
 *    na Netlify pelo GitHub (a função de IA vai junto). Num deploy só de arrastar a pasta,
 *    deixe "" e cada cliente conecta a própria chave na aba Conectores.
 */
window.MPD_CONFIG = {
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },
  aiProxyUrl: '/api/ai',
  aiProxyProviders: 'claude,openai', // quais IAs a Unique oferece: "claude", "openai" ou os dois
  openaiModel: '', // modelo do ChatGPT para quem usa a própria chave (vazio = padrão do app)
}
