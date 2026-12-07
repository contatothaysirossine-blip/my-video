# Mapa de Presença Digital

App web de presente para clientes: um painel simples e bonito para planejar a produção de conteúdo, mais fácil que o Notion. Cada cliente tem o próprio login e só vê os próprios dados.

![Painel](docs/painel.png)

## O que tem dentro

| Aba | O que a cliente faz ali |
| --- | --- |
| **Painel** | Vê a semana, as próximas postagens, os lembretes do dia, o equilíbrio dos pilares no mês e o "hoje é dia de…". Também anota uma ideia rápida. |
| **Linha editorial** | Preenche o posicionamento (quem é, público, dores, desejos, tom de voz, diferenciais, objetivo e frequência), os **pilares de conteúdo** com cor e % ideal, e o **ritmo da semana**. Tudo salva sozinho. |
| **Planejamento** | Usa o calendário mensal (clica no dia para criar e arrasta para mudar a data), o quadro por etapas (Ideia → Em roteiro → Em produção → Agendado → Publicado) e a lista. Cada conteúdo pode ter roteiro, copy e lembrete ligados. |
| **Lembretes** | Organiza os lembretes em atrasados, hoje, próximos 7 dias e concluídos. Com um botão, manda o lembrete para o **Google Agenda**, que avisa no celular. Também tem aviso do navegador. |
| **Roteiros** | Escreve gancho, desenvolvimento, CTA e notas de gravação. Tem 5 modelos prontos (Reels educativo, história, carrossel, sequência de stories, mito x verdade) e um botão para copiar o roteiro. |
| **Copys** | Escreve legendas com fórmulas (AIDA, PAS, Storytelling, Lista, Venda direta), com contador de caracteres do Instagram e botão para copiar com CTA e hashtags. |
| **Banco de ideias** | Captura rápida: escreve ou cola um link e aperta Enter. Tem links de inspiração, favoritas, etiquetas e filtros. Uma ideia vira **roteiro** ou entra no **planejamento** com um clique. |

Funciona no computador e no celular (no celular, o menu fica embaixo).

## Testar agora (modo demonstração)

```bash
cd mapa-presenca-digital
npm install
npm run dev
```

Abra o endereço que aparecer no terminal e clique em **"Criar acesso de teste"**. Sem o Supabase configurado, os dados ficam salvos só naquele navegador. Esse modo serve para você conhecer o app.

## Colocar no ar com um acesso para cada cliente

Para isso você usa o **Supabase**, que guarda os logins e os dados (o plano gratuito atende bem), e a **Netlify** ou a Vercel, que publicam o site (também grátis).

### 1. Criar o banco (Supabase)

1. Crie uma conta em [supabase.com](https://supabase.com) e depois um **New project**.
2. Vá em **SQL Editor**, cole todo o conteúdo do arquivo [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
   Isso cria a tabela e as regras de segurança que fazem cada cliente enxergar só os próprios dados.
3. Vá em **Authentication → Sign In / Providers** e **desative "Allow new users to sign up"**.
   Assim só entra quem você cadastrar.
4. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.

### 2. Publicar o site (Netlify)

1. Em [netlify.com](https://netlify.com), clique em **Add new site → Import from Git** e escolha este repositório.
2. Em **Base directory**, coloque `mapa-presenca-digital`. O build e a pasta de publicação já vêm do `netlify.toml`.
3. Em **Environment variables**, adicione:
   - `VITE_SUPABASE_URL`: a Project URL
   - `VITE_SUPABASE_ANON_KEY`: a chave anon public
4. Publique. Depois, no Supabase, vá em **Authentication → URL Configuration** e coloque o endereço do site em **Site URL**. Isso faz os e-mails de recuperação de senha apontarem para o seu app.

### 3. Criar o acesso de cada cliente

No Supabase, vá em **Authentication → Users → Add user** e escolha uma das opções:

- **Create new user**: você define o e-mail e uma senha provisória e marca *Auto Confirm User*. Depois manda o link do app com o login e a senha para a cliente. Ela troca a senha em **Minha conta**.
- **Send invitation**: a cliente recebe um e-mail de convite. Ao clicar, ela entra no app e pode definir a senha em **Minha conta**.

Para o app chamar a cliente pelo nome, edite o usuário e coloque em *User Metadata*: `{"name": "Juliana"}`. Ela também pode mudar o nome em **Minha conta**.

No primeiro acesso, o app já cria 4 pilares sugeridos (Autoridade, Conexão, Desejo/Prova e Venda), que ela pode editar.

Se a cliente esquecer a senha, ela clica em **"Esqueci minha senha"** na tela de login.

## Estrutura técnica

- React + TypeScript + Vite, sem outras dependências de interface.
- `src/lib/store.ts`: login e dados. Usa o Supabase quando as variáveis existem; sem elas, usa o modo demonstração com `localStorage`.
- Os dados ficam numa única tabela `items` (`collection` + `data` em JSON), protegida por Row Level Security.
- `src/pages/`: uma página por aba.
- `src/styles.css`: identidade visual (Fraunces + Inter, tons terracota). Para mudar as cores, edite as variáveis no topo do arquivo.

```bash
npm run build    # gera a pasta dist/
npm run preview  # testa a versão de produção
```
