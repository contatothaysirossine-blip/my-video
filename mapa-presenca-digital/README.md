# Mapa de Presença Digital

Um presente da **Unique** para as clientes: um painel bonito e simples para planejar a produção de conteúdo. É mais fácil que o Notion e tem inteligência artificial (Claude e ChatGPT) que já conhece a linha editorial de cada cliente. Cada cliente tem o próprio login e só vê os próprios dados.

![Painel](docs/painel.png)

## O que tem dentro

| Aba | O que a cliente faz ali |
| --- | --- |
| **Painel** | Vê a **capa**, um **resumo da semana em frases** (o que foi publicado, o que atrasou, roteiros prontos, pilar abaixo do ideal), **atalhos**, os números do mês, a semana, os lembretes e o equilíbrio dos pilares. Em **Personalizar home** ela liga, desliga e reordena cada bloco. |
| **Números** | Anota os números do Instagram uma vez por mês e vê a evolução, o gráfico de seguidores, o **funil do conteúdo** (alcance → visitas → seguidores → direct, com a maior queda destacada) e uma leitura da IA. |
| **Linha editorial** | Preenche o posicionamento, os pilares (com cor e % ideal) e o ritmo da semana. Tudo salva sozinho. |
| **Planejamento** | Usa o calendário do mês (arrasta para mudar a data), o quadro por etapas (Ideia → Publicado), a **prévia do feed** do Instagram (com a capa de cada post) e a lista, com filtros de semana e atrasados. |
| **Lembretes** | Vê os lembretes atrasados, de hoje e dos próximos dias, com botão para o **Google Agenda**, que avisa no celular. |
| **Roteiros** | Escreve gancho, desenvolvimento e CTA. Tem 5 modelos prontos e o botão **✨ Escrever com IA**. |
| **Copys** | Usa fórmulas (AIDA, PAS, Storytelling…), contador do Instagram, **✨ Escrever legenda com IA** e botão de copiar. |
| **Banco de ideias** | Captura ideias e links de inspiração e usa **✨ Gerar com IA**. Uma ideia vira roteiro ou post com um clique. |
| **Assistente IA** | Gera 10 ideias (vão para o banco), planeja a semana (os posts entram no calendário), escreve ganchos, roteiros, legendas e bio, e aceita pedidos livres. |
| **Conectores** | Conecta o **Claude** e o **ChatGPT**: com a IA incluída pela Unique ou com a chave própria da cliente. |
| **Personalizar** | Edita a **capa** (foto ou gradiente, título, frase, @ e foto de perfil) e escolhe as **cores**, o fundo (claro, creme ou escuro) e a fonte dos títulos. |

<p>
<img src="docs/personalizar.png" width="49%" alt="Personalizar" />
<img src="docs/assistente.png" width="49%" alt="Assistente IA" />
</p>
<p>
<img src="docs/numeros.png" width="49%" alt="Números" />
<img src="docs/feed.png" width="49%" alt="Prévia do feed" />
</p>
<p>
<img src="docs/modo-escuro.png" width="49%" alt="Modo escuro" />
<img src="docs/celular.png" width="22%" alt="Celular" />
<img src="docs/celular-menu.png" width="22%" alt="Menu no celular" />
</p>

**Visual padrão:** preto e vermelho (`#E3242B`), com a capa "Mapa de presença digital" (`public/capa-mapa.jpg`). As cores ficam em `src/lib/theme.ts` (objeto `BRAND`). A cliente pode trocar de paleta em *Cores* (inclusive a versão clara e a marsala), mudar a capa e reorganizar a home, e tudo fica salvo na conta dela.

## Colocar no ar: Netlify (site) + Firebase (login e banco)

O site fica hospedado na **Netlify**. O **Firebase** guarda o login e os dados. **Cada cliente tem o próprio login e só enxerga os próprios dados.** Quem garante isso são as regras do banco (`firestore.rules`).

### 1. Firebase (login e banco)

1. No [console do Firebase](https://console.firebase.google.com), crie o projeto. O plano gratuito (Spark) basta.
2. Em **Authentication → Método de login**, ative **E-mail/senha**.
3. Em **Firestore Database**, crie o banco no **modo de produção**.
4. Em **Firestore Database → Regras**, cole o conteúdo do arquivo `firestore.rules` e clique em **Publicar**.
5. Em **Configurações do projeto → Seus apps**, adicione um app **Web** e copie `apiKey`, `authDomain`, `projectId` e `appId`.

### 2. Configurar o site (sem programar)

Abra o arquivo **`config.js`**, que está na pasta do site, e cole os 4 valores do Firebase:

```js
window.MPD_CONFIG = {
  firebase: {
    apiKey: 'AIza...',
    authDomain: 'seu-projeto.firebaseapp.com',
    projectId: 'seu-projeto',
    appId: '1:123:web:abc',
  },
  aiProxyUrl: '/api/ai',
  aiProxyProviders: 'claude,openai',
  openaiModel: '',
}
```

Esse arquivo pode ser editado a qualquer momento, sem recompilar o app.

### 3. Publicar na Netlify

Existem dois jeitos:

**A) Arrastar a pasta (mais simples).**
1. Descompacte o `mapa-presenca-digital-site.zip`.
2. Edite o `config.js` com os dados do Firebase. Nesse zip, `aiProxyUrl` já vem vazio.
3. Arraste a pasta em [app.netlify.com/drop](https://app.netlify.com/drop).

Nesse jeito, a função de IA da Unique não vai junto. As clientes usam a IA conectando a própria chave na aba Conectores.

**B) Pelo GitHub (recomendado: inclui a IA da Unique).**
1. Na Netlify, clique em **Add new site → Import an existing project** e escolha este repositório.
2. Em *Base directory*, coloque `mapa-presenca-digital`. O build (`npm run build`), a pasta `dist` e a função já vêm configurados no `netlify.toml`.
3. Preencha o `public/config.js` no repositório (ou use as variáveis `VITE_FIREBASE_*` do `.env.example` nas variáveis de ambiente da Netlify).

Nos dois jeitos, falta um passo no Firebase: em **Authentication → Configurações → Domínios autorizados**, adicione o endereço do site, como `seu-site.netlify.app` ou o seu domínio próprio. Sem isso, o login não funciona no site publicado.

### 4. Criar o acesso de cada cliente

Em **Firebase → Authentication → Users → Adicionar usuário**, coloque o e-mail da cliente e uma senha provisória. Depois mande para ela o link do site com o e-mail e a senha.

No app, em **Minha conta** (clique no nome dela), ela troca a senha e coloca o nome. Se esquecer a senha, usa "Esqueci minha senha" na tela de login.

O app não tem tela de cadastro, então só entra quem você criar. Para tirar o acesso de alguém, desative o usuário no Firebase.

### 5. IA: Claude e ChatGPT

**A) IA incluída pela Unique.** Só funciona no jeito B do passo 3. A cliente não precisa de chave: ela usa as chaves da Unique, que ficam na Netlify e nunca aparecem no navegador.

Em **Netlify → Site configuration → Environment variables**, crie as variáveis:

| Variável | Valor |
| --- | --- |
| `FIREBASE_PROJECT_ID` | o ID do projeto Firebase. A função usa esse ID para confirmar que quem pede está logada. |
| `ANTHROPIC_API_KEY` | a chave do Claude (console.anthropic.com). Deixe vazia para não oferecer o Claude. |
| `OPENAI_API_KEY` | a chave do ChatGPT (platform.openai.com). Deixe vazia para não oferecer o ChatGPT. |
| `AI_DAILY_LIMIT` | opcional: pedidos por cliente por dia. O padrão é 60. |
| `CLAUDE_MODEL` / `OPENAI_MODEL` | opcional: os padrões são `claude-opus-5-5` e `gpt-6.2-sol`. Confira o nome atual do modelo do ChatGPT na OpenAI. |

Depois de criar ou mudar as variáveis, faça um novo deploy (**Deploys → Trigger deploy**). Se for oferecer só uma das IAs, ajuste `aiProxyProviders` no `config.js` (ex.: `'claude'`).

**B) Chave própria da cliente.** Em **Conectores**, a cliente cola a chave dela do Claude e/ou do ChatGPT. A chave fica salva só no aparelho dela e o pedido vai direto para a Anthropic/OpenAI.

O assistente sempre envia para a IA a linha editorial da cliente (posicionamento, público, tom de voz e pilares). Por isso as respostas saem no jeito dela.

## Testar no computador (modo demonstração)

```bash
cd mapa-presenca-digital
npm install
npm run dev
```

Com o `config.js` vazio, clique em **"Criar acesso de teste"**. Os dados ficam só naquele navegador. Para gerar o zip do site de novo, rode `npm run pacote`.

## Estrutura técnica

- React + TypeScript + Vite, gerando HTML, CSS e JS estáticos na pasta `dist`.
- Firebase Auth e Firestore, com cache offline: o app abre instantâneo e salva em segundo plano.
- `public/config.js`: a configuração editável depois do build (Firebase e IA).
- `src/lib/store.ts`: login e dados, em `users/{uid}/items` no Firestore. Sem configuração, usa o modo demonstração.
- `firestore.rules`: cada cliente só lê e escreve dentro de `users/{o próprio uid}`.
- `netlify/functions/ai.mjs`: a função `/api/ai`. Ela confirma o login da cliente pelo token do Firebase, aplica o limite diário (Netlify Blobs) e devolve a resposta do Claude ou do ChatGPT aos poucos.
- `src/lib/ai.ts`: os conectores do Claude e do ChatGPT (SDKs oficiais) e a chamada para a função da Unique.
- `src/lib/theme.ts`: as cores da Unique, as paletas, as fontes e o modo escuro.
