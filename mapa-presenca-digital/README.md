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

**Cores da Unique:** marsala `#8C3A44`, amarelo manteiga `#F3E2A0`, branco e preto. Elas ficam em `src/lib/theme.ts` (objeto `BRAND`) e são o padrão de toda cliente nova. A cliente pode mudar para a paleta que preferir em *Personalizar*, e a escolha fica salva na conta dela, em qualquer aparelho.

## Testar agora (modo demonstração)

```bash
cd mapa-presenca-digital
npm install
npm run dev
```

Clique em **"Criar acesso de teste"**. Sem o Firebase configurado, os dados ficam só naquele navegador.

## Colocar no ar com Firebase

### 1. Projeto e login

1. No [console do Firebase](https://console.firebase.google.com), crie (ou abra) o projeto.
2. Em **Configurações do projeto → Seus apps**, adicione um app **Web** e copie os valores de configuração.
3. Copie `.env.example` para `.env` e preencha `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID`.
4. Em **Authentication → Método de login**, ative **E-mail/senha**.
5. Em **Firestore Database**, crie o banco no **modo de produção**.

### 2. Publicar

```bash
npm install -g firebase-tools
firebase login
firebase use --add        # escolha o projeto
npm run deploy            # gera o site e publica hosting, regras do banco e a função de IA
```

As regras em `firestore.rules` garantem que **cada cliente só lê e escreve os próprios dados**.

Se ainda não for usar a IA incluída pela Unique (passo 4), publique só o site e as regras com `npm run build && firebase deploy --only hosting,firestore` e deixe `VITE_AI_PROXY_URL` vazio no `.env`.

### 3. Criar o acesso de cada cliente

Em **Authentication → Users → Adicionar usuário**, coloque o e-mail da cliente e uma senha provisória. Mande para ela o link do site com o login e a senha. No app, em **Minha conta** (clique no nome dela), ela troca a senha e coloca o nome. Se esquecer a senha, ela usa "Esqueci minha senha" na tela de login.

O app não tem tela de cadastro, então só entra quem você criar.

### 4. IA: Claude e ChatGPT

Existem duas formas, e dá para usar as duas juntas.

**A) IA incluída pela Unique (recomendado para presente).** A cliente não precisa de conta nem de chave: ela usa as chaves da Unique, que ficam guardadas como segredos no Firebase e nunca aparecem no navegador. Essa forma exige o **plano Blaze** do Firebase, por causa da Cloud Function.

```bash
cd functions && npm install && cd ..
firebase functions:secrets:set ANTHROPIC_API_KEY   # chave do Claude (console.anthropic.com)
firebase functions:secrets:set OPENAI_API_KEY      # chave do ChatGPT (platform.openai.com)
```

- Se for oferecer só uma das IAs, preencha a outra chave com `nao-usar` e ajuste `VITE_AI_PROXY_PROVIDERS` no `.env` (ex.: `claude`).
- Cada cliente tem um **limite diário** de 60 pedidos por padrão, para controlar o custo. Para mudar, crie `functions/.env` com `AI_DAILY_LIMIT=100`.
- Os modelos padrão são o `claude-opus-5-5` e o `gpt-6.2-sol`. Para trocar, use `CLAUDE_MODEL=` e `OPENAI_MODEL=` no mesmo `functions/.env`. Confira o nome atual do modelo do ChatGPT na página de modelos da OpenAI, porque ele muda com frequência.

**B) Chave própria da cliente.** Em **Conectores**, a cliente cola a chave dela do Claude e/ou do ChatGPT. A chave fica salva só no aparelho dela e o pedido vai direto para a Anthropic/OpenAI, sem passar pelos seus servidores.

O assistente sempre envia para a IA a linha editorial da cliente (posicionamento, público, dores, tom de voz e pilares). Por isso as respostas saem no jeito dela.

## Estrutura técnica

- React + TypeScript + Vite. Firebase Auth e Firestore, com cache offline: o app abre instantâneo e salva em segundo plano.
- `src/lib/store.ts`: login e dados (Firestore em `users/{uid}/items`). Sem configuração, usa o modo demonstração.
- `src/lib/ai.ts`: os conectores do Claude (SDK oficial da Anthropic) e do ChatGPT (SDK oficial da OpenAI), mais a chamada para a função da Unique. Os SDKs só são carregados quando a cliente usa a IA.
- `src/lib/theme.ts`: as cores da Unique, as paletas prontas, as fontes e o modo escuro. `src/styles.css` deriva todas as outras cores das cores base.
- `src/components/Cover.tsx`: a capa editável. As fotos são comprimidas no próprio aparelho, então não é preciso Firebase Storage.
- `functions/index.js`: a Cloud Function `ai`, que verifica o login, aplica o limite diário e chama o Claude ou o ChatGPT.
