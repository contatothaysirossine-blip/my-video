# Mapa de Presença Digital

Um presente da **Unique** para as clientes: um painel bonito e simples para planejar a produção de conteúdo. É mais fácil que o Notion. Cada cliente tem o próprio login e só vê os próprios dados.

![Painel](docs/painel.png)

## O que tem dentro

| Aba | O que a cliente faz ali |
| --- | --- |
| **Painel** | Vê a capa, o relógio, o **foco de hoje** (a bandeira da marca, o ritual de stories do dia e as próximas tarefas do plano), o resumo da semana, os números do mês, os lembretes e o equilíbrio dos pilares. Em **Personalizar home** ela liga, desliga e reordena cada bloco. |
| **Estratégia de marca** | Recebe a estratégia da mentoria em 7 partes, com o progresso de cada uma: **Posicionamento** (território, bandeira, essência, declaração, transição "de → para", objetivos e datas), **Arquétipos** (escolha entre os 12, com a % de cada um na comunicação), **Raiz do problema**, **Persona**, **Arquitetura das marcas**, **Identidade visual** (paleta com proporção, que pode ser aplicada no próprio app, tipografia, fotografia e referências em imagem) e **Comunicação verbal** (tom de voz, vocabulário, frases de reforço com botão de copiar e o que evitar). Tem botão para imprimir ou salvar em PDF. |
| **Linha editorial** | Cria as linhas editoriais (pilares) com objetivo, % ideal e **temas**. Cada tema vira ideia no banco com um clique. Define também o ritmo da semana. |
| **Instagram** | Vê uma prévia do perfil, escreve opções de **bio** (com contador de 150 caracteres e a marcação "em uso"), planeja os **destaques** (conceito, arquétipo, capa e checklist de conteúdos) e anota as publicações fixadas e o cronograma de mudanças no perfil. |
| **Planejamento** | Usa o calendário do mês, com o **objetivo do mês** em cima (arrasta o post para mudar a data), o quadro por etapas, a prévia do feed e a lista. Cada conteúdo tem a sua **intenção**. |
| **Copys** | Separadas por formato: **Carrossel** (o texto de cada card, da capa ao final, e a legenda), **Stories** (a sequência de telas, com o recurso de cada uma), **Estático** (a frase da arte e a legenda) e **Legenda**. Tem modelos prontos para cada formato e o botão **Copiar tudo**. |
| **Plano de stories** | Anota as ações que constroem a percepção da marca e os **rituais da semana**, e marca o ritual de cada dia como feito. |
| **Roteiros** | Escreve gancho, desenvolvimento e CTA. Tem 5 modelos prontos. |
| **Banco de ideias** | Captura ideias e links de inspiração. Uma ideia vira roteiro ou post com um clique. |
| **Plano de execução** | Organiza as fases (ex.: validação, preparação, produção, lançamento) com checklist de tarefas e o progresso geral. Pode começar com o modelo da mentoria. |
| **Números** | Anota os números do Instagram uma vez por mês e vê a evolução, o gráfico de seguidores e o **funil do conteúdo**. |
| **Lembretes** | Vê os lembretes atrasados, de hoje e dos próximos dias, com botão para o **Google Agenda**. |
| **Personalizar** | Edita a **capa** e escolhe as **cores**, o fundo e a fonte dos títulos. |

<p>
<img src="docs/personalizar.png" width="49%" alt="Personalizar" />
<img src="docs/modo-escuro.png" width="49%" alt="Modo escuro" />
</p>
<p>
<img src="docs/numeros.png" width="49%" alt="Números" />
<img src="docs/feed.png" width="49%" alt="Prévia do feed" />
</p>
<p>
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
}
```

Esse arquivo pode ser editado a qualquer momento, sem recompilar o app.

### 3. Publicar na Netlify

Existem dois jeitos:

**A) Arrastar a pasta (mais simples).**
1. Descompacte o `mapa-presenca-digital-site.zip`.
2. Confira o `config.js` com os dados do Firebase.
3. Arraste a pasta em [app.netlify.com/drop](https://app.netlify.com/drop).

**B) Pelo GitHub (recomendado: cada mudança publica sozinha).**
1. Na Netlify, clique em **Add new site → Import an existing project** e escolha este repositório.
2. Em *Base directory*, coloque `mapa-presenca-digital`. O build (`npm run build`) e a pasta `dist` já vêm configurados no `netlify.toml`.
3. Preencha o `public/config.js` no repositório (ou use as variáveis `VITE_FIREBASE_*` do `.env.example` nas variáveis de ambiente da Netlify).

Nos dois jeitos, falta um passo no Firebase: em **Authentication → Configurações → Domínios autorizados**, adicione o endereço do site, como `seu-site.netlify.app` ou o seu domínio próprio. Sem isso, o login não funciona no site publicado.

### 4. Criar o acesso de cada cliente

Em **Firebase → Authentication → Users → Adicionar usuário**, coloque o e-mail da cliente e uma senha provisória. Depois mande para ela o link do site com o e-mail e a senha.

No app, em **Minha conta** (clique no nome dela), ela troca a senha e coloca o nome. Se esquecer a senha, usa "Esqueci minha senha" na tela de login.

O app não tem tela de cadastro, então só entra quem você criar. Para tirar o acesso de alguém, desative o usuário no Firebase.

## Endereço oficial e acesso das clientes

- O app está publicado no **Firebase Hosting**: **https://mapa-presenca-digital.web.app**. Para publicar de novo: `npm run build` e depois `firebase deploy --only hosting`.
- Só entra quem está **liberada**. Para liberar uma cliente:
  1. Em **Firebase → Authentication → Users → Adicionar usuário**, crie a conta com o e-mail dela e uma senha provisória.
  2. Em **Firestore → compradores**, crie um documento cujo ID é o e-mail dela em minúsculas, com os campos `nome` e `liberadoEm`.
  3. Marque a conta como compradora (custom claim `comprador: true`), ou peça para ela entrar com uma conta de e-mail verificado.
- As regras estão em `firestore.rules`: cada cliente só lê e escreve os próprios dados, e só se estiver na lista `compradores`.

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
- `public/config.js`: a configuração do Firebase, editável depois do build.
- `src/lib/store.ts`: login e dados, em `users/{uid}/items` no Firestore. Sem configuração, usa o modo demonstração.
- `firestore.rules`: cada cliente só lê e escreve dentro de `users/{o próprio uid}`.
- `src/lib/brand.ts`: as partes da Estratégia de marca e os campos de cada uma. Para mudar a estrutura da estratégia, basta editar essa lista.
- `src/components/Blocks.tsx`: os campos que salvam sozinhos (texto, lista, etiquetas, "de → para" e cartões).
- `src/lib/theme.ts`: as cores da Unique, as paletas, as fontes e o modo escuro.


## Manual do mapa

A aba **Manual do mapa** (grupo Geral) traz o passo a passo de cada aba, com busca e botão para abrir a aba. O conteúdo fica em `src/pages/Manual.tsx` (constante `MANUAL`): ao criar ou mudar uma aba, atualize o manual junto.

## Conector do Claude (MCP)

Cada cliente conecta o mapa ao **próprio Claude**, e o Claude lê e preenche as abas.

- **No app:** Ajustes → **Conectar IA** (Claude ou ChatGPT) → *Gerar link do conector*. O link (`https://mapa-conector.mapa-presenca-digital.workers.dev/mcp/mpd_…`) aparece uma única vez.
- **No Claude:** Configurações → Conectores → *Adicionar conector personalizado* → colar o link.
- **No ChatGPT (Plus ou superior):** Configurações → Apps e Conectores → Configurações avançadas → Modo desenvolvedor → Criar → colar o link, autenticação "Nenhuma".
- **Onde roda:** no Cloudflare Workers (plano gratuito, sem cartão). O código fica em `conector/`:
  - `worker.js` é o servidor MCP.
  - `mapa.js` tem as 22 ferramentas.
  - `firestore-rest.js` acessa o Firestore pela API REST.
- **Acesso ao banco:** o worker entra no Firebase com a conta de serviço `conector@mapa-presenca-digital.web.app`, marcada com a custom claim `servico: true`.
  - A senha dessa conta é o segredo `CONECTOR_SENHA` do worker. Ela fica só no Cloudflare.
  - As regras do Firestore limitam o que essa conta faz: ler os links e a lista de compradores, e ler, criar e alterar itens (nunca apagar).
- **Segurança:**
  - O banco guarda só o hash da chave (`conectores/{sha256}` com uid e e-mail da dona).
  - O link só funciona enquanto o e-mail da cliente estiver em `compradores`.
  - *Desconectar* corta o acesso na hora.
- **Publicar o worker:** `cd conector && npm install && npx wrangler deploy`. Precisa de um token do Cloudflare com o modelo "Editar Cloudflare Workers".
- **Tempo real:** as mudanças feitas pelo Claude aparecem na tela na hora (`onSnapshot`).
