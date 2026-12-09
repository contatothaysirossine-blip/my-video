import { useState } from 'react'
import type { Tab } from '../App'
import { Icon, PageHead, SearchBox } from '../components/ui'

type Topic = {
  id: string
  tab?: Tab
  icon: string
  title: string
  what: string
  steps: string[]
  tips?: string[]
  claude?: string
}

type Group = { title: string; topics: Topic[] }

/** Manual do mapa: o que é cada aba e como usar, passo a passo. */
export const MANUAL: Group[] = [
  {
    title: 'Comece por aqui',
    topics: [
      {
        id: 'primeiros-passos',
        icon: 'sparkle',
        title: 'Primeiros passos',
        what: 'O mapa junta, num lugar só, a sua estratégia de marca e a rotina de conteúdo. A ordem abaixo é a que mais rende.',
        steps: [
          'Preencha a Estratégia de marca: comece pelo Posicionamento e pela Persona.',
          'Defina as Linhas editoriais (de 3 a 5 pilares) e o ritmo da semana.',
          'Organize o Instagram: bio, destaques e publicações fixadas.',
          'Planeje o mês no Planejamento e escreva as Copys e os Roteiros de cada conteúdo.',
          'Use o Plano de stories no dia a dia e acompanhe os Números no fim do mês.',
          'Quer ajuda? Conecte o seu Claude ou ChatGPT ao mapa (veja “Conectar ao Claude” e “Conectar ao ChatGPT”) e peça para ele preencher com você.',
        ],
        tips: [
          'Tudo salva sozinho enquanto você digita. Não existe botão “Salvar”.',
          'Funciona no computador e no celular, com a mesma conta. No celular, o menu fica embaixo e “Menu” abre todas as abas.',
          'O botão “Novo conteúdo”, no topo, funciona de qualquer aba.',
        ],
      },
    ],
  },
  {
    title: 'Geral',
    topics: [
      {
        id: 'painel',
        tab: 'painel',
        icon: 'home',
        title: 'Painel',
        what: 'A sua página inicial: o resumo do que importa hoje.',
        steps: [
          'Veja o Foco de hoje: sua bandeira, o ritual de stories do dia e as próximas tarefas do plano de execução.',
          'Confira a semana, as próximas postagens, os lembretes e o equilíbrio entre os pilares.',
          'Teve uma ideia? Anote no campo “Teve uma ideia?”. Ela vai direto para o Banco de ideias.',
          'Para mudar a ordem ou esconder blocos, use o botão “Personalizar minha home” (o ícone de ajustes do Painel).',
        ],
      },
      {
        id: 'lembretes',
        tab: 'lembretes',
        icon: 'bell',
        title: 'Lembretes',
        what: 'Avisos para postar, gravar, responder e revisar.',
        steps: [
          'No topo, escreva o lembrete (ex.: “Gravar os Reels da semana”), escolha o dia e o horário e clique em Adicionar.',
          'Para receber o aviso no celular, clique em “Adicionar ao Google Agenda”.',
          'Marque como feito quando concluir.',
        ],
        tips: ['Ao criar um conteúdo no Planejamento, marque “Criar lembrete” para o aviso ser criado junto.'],
        claude: '“Crie um lembrete para gravar os reels na quinta às 10h.”',
      },
    ],
  },
  {
    title: 'Estratégia',
    topics: [
      {
        id: 'estrategia',
        tab: 'estrategia',
        icon: 'star',
        title: 'Estratégia de marca',
        what: 'A base da sua marca, dividida em sub-abas. A barrinha de cada uma mostra quanto já foi preenchido.',
        steps: [
          'Posicionamento: o lugar que você quer ocupar, a bandeira, a essência, o diferencial e a declaração de posicionamento.',
          'Arquétipos: escolha os arquétipos da sua marca e a porcentagem de cada um (a soma dá 100%). Para cada um, escreva a frase e como ativar na prática.',
          'Raiz do problema: a dor real que a sua cliente vive e que o seu trabalho resolve.',
          'Persona: quem é a sua cliente, o que ela pensa, sente, quer e o que a impede.',
          'Arquitetura: como os seus produtos e serviços se organizam.',
          'Identidade visual: monte a paleta (nome, cor, % de uso e significado). Os botões “Principal” e “Destaque” usam a cor no próprio app. Use o moodboard para guardar imagens de referência.',
          'Comunicação verbal: tom de voz, palavras que você usa e palavras que evita.',
          'Para ter tudo em PDF, use o botão “Imprimir / PDF” no topo.',
        ],
        tips: ['Em listas, digite e aperte Enter para adicionar. Em etiquetas, separe por vírgula.'],
        claude: '“Leia minha estratégia e preencha a persona com base no que eu te contei sobre minhas clientes.”',
      },
      {
        id: 'linha-editorial',
        tab: 'linha-editorial',
        icon: 'compass',
        title: 'Linha editorial',
        what: 'Os pilares de conteúdo: sobre o que você fala e por quê.',
        steps: [
          'Crie de 3 a 5 linhas editoriais e escreva o objetivo de cada uma.',
          'Em cada linha, use “+ ideia” para guardar temas que cabem nela.',
          'No Ritmo da semana, defina o que entra em cada dia (ex.: segunda = autoridade) e a sua frequência de postagem.',
        ],
        claude: '“Sugira 10 temas para a minha linha de autoridade e salve no mapa.”',
      },
      {
        id: 'instagram',
        tab: 'instagram',
        icon: 'user',
        title: 'Instagram',
        what: 'A organização estratégica do perfil, com uma prévia de como ele fica.',
        steps: [
          'Bio: escreva opções (máximo de 150 caracteres) e marque a que está ativa. O botão de copiar leva o texto pronto para o Instagram.',
          'Destaques: para cada destaque, escreva o nome, o conceito, os conteúdos (marque os já publicados) e a capa.',
          'Publicações fixadas, cronograma de implementação, direção visual das capas e orientações gerais ficam nos campos de baixo.',
        ],
        claude: '“Escreva 3 opções de bio para o meu Instagram.”',
      },
    ],
  },
  {
    title: 'Produção',
    topics: [
      {
        id: 'planejamento',
        tab: 'planejamento',
        icon: 'calendar',
        title: 'Planejamento',
        what: 'O calendário de conteúdos, da ideia até a publicação.',
        steps: [
          'Clique em “Novo conteúdo” e escolha a data, o formato, o pilar, o status e a intenção do post.',
          'Troque a visualização: Calendário, Etapas (arraste entre ideia, produção e publicado), Prévia do feed ou Lista.',
          'Escreva o objetivo do mês no topo do calendário.',
          'Marque “Criar lembrete” para ser avisada no dia de postar.',
        ],
        claude: '“Monte o planejamento das próximas 2 semanas, 3 posts por semana, equilibrando os pilares.”',
      },
      {
        id: 'copys',
        tab: 'copys',
        icon: 'pen',
        title: 'Copys',
        what: 'Os textos de cada formato, prontos para copiar na hora de postar.',
        steps: [
          'Clique em “Nova copy” e escolha o tipo: Carrossel, Stories, Estático ou Legenda.',
          'Carrossel: escreva lâmina por lâmina. Stories: escreva cada tela e a ação (enquete, caixinha, link…). Estático: título e texto de apoio.',
          'Use os modelos prontos para não travar. Filtre por tipo no topo.',
          'Mude o status para Rascunho, Pronta ou Já usada, e use o botão de copiar.',
        ],
        claude: '“Crie 3 copys de carrossel para o pilar de autoridade.”',
      },
      {
        id: 'stories',
        tab: 'stories',
        icon: 'chat',
        title: 'Plano de stories',
        what: 'O que mostrar nos stories para construir a percepção que você quer.',
        steps: [
          'Em Rituais semanais, defina o ritual de cada dia e a percepção que ele gera. O ritual de hoje aparece no Painel.',
          'Marque o dia como feito quando postar.',
          'Em Ações, liste o que mostrar (bastidores, estudos, resultados). Use as sugestões prontas.',
        ],
        claude: '“Defina os rituais de stories da minha semana.”',
      },
      {
        id: 'roteiros',
        tab: 'roteiros',
        icon: 'film',
        title: 'Roteiros',
        what: 'Roteiros de vídeo com gancho, desenvolvimento e chamada para ação.',
        steps: [
          'Clique em “Novo roteiro” e comece do zero ou de um modelo pronto.',
          'Preencha o gancho (os primeiros segundos), o desenvolvimento e a chamada para ação.',
          'Acompanhe o status: Rascunho, Pronto para gravar ou Gravado.',
        ],
        claude: '“Crie um roteiro de reels sobre o erro mais comum das minhas clientes.”',
      },
      {
        id: 'ideias',
        tab: 'ideias',
        icon: 'bulb',
        title: 'Banco de ideias',
        what: 'O lugar para não perder nenhuma ideia.',
        steps: [
          'Anote a ideia assim que ela surgir. Pode colar links de inspiração (Reels, posts, Pinterest).',
          'Marque as favoritas e mude o status para Em uso ou Já usada.',
          'Filtre por Todas, Favoritas, Para usar ou Usadas.',
        ],
        claude: '“Guarde no meu banco 10 ideias de conteúdo sobre longevidade.”',
      },
    ],
  },
  {
    title: 'Acompanhamento',
    topics: [
      {
        id: 'execucao',
        tab: 'execucao',
        icon: 'check',
        title: 'Plano de execução',
        what: 'As fases e tarefas para colocar a nova comunicação no ar.',
        steps: [
          'Comece pelo modelo da mentoria ou crie as fases do zero (ex.: validação, preparação, produção, lançamento).',
          'Adicione as tarefas de cada fase e marque o que for concluindo.',
          'As próximas tarefas aparecem no Painel.',
        ],
        claude: '“Marque como feita a tarefa de atualizar a bio.”',
      },
      {
        id: 'metricas',
        tab: 'metricas',
        icon: 'chart',
        title: 'Números',
        what: 'As métricas do Instagram, mês a mês.',
        steps: [
          'No fim de cada mês, abra o painel profissional do Instagram e copie os números: seguidores, alcance, visualizações, interações, visitas, cliques e conversas no direct.',
          'Compare com os meses anteriores nos gráficos.',
        ],
      },
    ],
  },
  {
    title: 'Ajustes',
    topics: [
      {
        id: 'conectar',
        tab: 'conectar',
        icon: 'plug',
        title: 'Conectar ao Claude',
        what: 'Conecte o mapa ao seu próprio Claude. Depois é só pedir na conversa: ele lê o seu mapa, preenche as abas e cria conteúdos direto aqui.',
        steps: [
          'No mapa, abra Ajustes → Conectar IA e clique em “Gerar link do conector”.',
          'Clique em “Copiar”. O link aparece uma única vez. Se perder, é só gerar outro.',
          'No Claude (claude.ai ou o app do computador), abra Configurações → Conectores.',
          'Clique em “Adicionar conector personalizado”.',
          'Em Nome, escreva “Mapa de Presença Digital”. Em URL, cole o link e clique em Adicionar.',
          'Abra uma conversa nova e confira se o conector está ligado no botão de ferramentas, abaixo da caixa de mensagem.',
          'Na primeira vez que o Claude usar o mapa, ele pede permissão: clique em “Permitir” (ou “Sempre permitir”).',
          'Peça o que quiser, por exemplo: “Leia meu mapa e me diga o que falta preencher”.',
        ],
        tips: [
          'O que o Claude salvar aparece no mapa na hora, e você pode editar depois.',
          'O link é pessoal: não compartilhe. Para cortar o acesso, clique em “Desconectar” em Links ativos (Ajustes → Conectar IA).',
          'O e-mail da sua conta do Claude pode ser diferente do e-mail do mapa: o que liga os dois é o link.',
          'Depois de adicionado no computador, o conector aparece também no app do Claude no celular.',
        ],
      },
      {
        id: 'chatgpt',
        tab: 'conectar',
        icon: 'plug',
        title: 'Conectar ao ChatGPT',
        what: 'O mesmo link do conector também funciona no ChatGPT. Depois é só pedir na conversa: ele lê o seu mapa e preenche as abas.',
        steps: [
          'No mapa, abra Ajustes → Conectar IA, clique em “Gerar link do conector” e depois em “Copiar”. Se você já gerou um link para o Claude, gere outro só para o ChatGPT: assim dá para desconectar cada um separado.',
          'Abra o ChatGPT pelo navegador (chatgpt.com) e clique no seu nome, no canto inferior esquerdo → Configurações.',
          'Vá em “Apps e Conectores” → “Configurações avançadas” e ative o “Modo desenvolvedor”.',
          'Volte em “Apps e Conectores” e clique em “Criar”.',
          'Em Nome, escreva “Mapa de Presença Digital”. Em URL, cole o link. Em Autenticação, escolha “Nenhuma”.',
          'Marque a caixa de que você confia neste app e clique em “Criar”.',
          'Abra uma conversa nova, clique no “+” da caixa de mensagem → “Modo desenvolvedor” (ou “Mais”) e ative o “Mapa de Presença Digital”.',
          'Peça o que quiser, por exemplo: “Leia meu mapa e me diga o que falta preencher”. Quando ele for salvar algo, clique em “Confirmar”.',
        ],
        tips: [
          'Precisa de uma conta paga do ChatGPT (Plus ou superior). O Modo desenvolvedor fica nas configurações pelo navegador.',
          'O e-mail da sua conta do ChatGPT pode ser diferente do e-mail do mapa: o que liga os dois é o link.',
          'Se não encontrar o Modo desenvolvedor, tente pelo endereço chatgpt.com/plugins → Adicionar → Criar app MCP.',
          'O que o ChatGPT salvar aparece no mapa na hora. Para cortar o acesso, clique em “Desconectar” no link dele.',
        ],
      },
      {
        id: 'personalizar',
        tab: 'personalizar',
        icon: 'palette',
        title: 'Cores e capa',
        what: 'Deixe o mapa com a sua cara.',
        steps: [
          'Abra “Cores”, no rodapé do menu.',
          'Escolha uma paleta pronta ou a cor principal, a cor de destaque, o fundo (claro, creme ou escuro) e a fonte dos títulos.',
          'Para trocar a imagem e o texto da capa, passe o mouse (ou toque) nela e clique em “Editar capa”.',
        ],
      },
      {
        id: 'conta',
        icon: 'lock',
        title: 'Minha conta e senha',
        what: 'Seus dados de acesso.',
        steps: [
          'Clique no seu nome, no rodapé do menu (ou na bolinha com a sua inicial, no celular).',
          'Ali você muda o nome e a senha e sai da conta.',
          'Esqueceu a senha? Na tela de entrada, clique em “Esqueci minha senha” para receber o link por e-mail.',
        ],
      },
    ],
  },
]

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const textOf = (t: Topic) => norm([t.title, t.what, ...t.steps, ...(t.tips ?? []), t.claude ?? ''].join(' '))

export default function Manual({ go }: { go: (t: Tab) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string>(() => sessionStorage.getItem('mpd_manual_open') || 'primeiros-passos')
  const toggle = (id: string) => {
    const next = open === id ? '' : id
    setOpen(next)
    sessionStorage.setItem('mpd_manual_open', next)
  }
  const query = norm(q.trim())
  const groups = MANUAL.map((g) => ({ ...g, topics: g.topics.filter((t) => !query || textOf(t).includes(query)) })).filter((g) => g.topics.length)

  return (
    <div className="page manual">
      <PageHead
        kicker="Manual do mapa"
        title="Como usar cada ferramenta"
        text="O passo a passo de cada aba do seu mapa. Clique num tema para abrir."
        actions={<SearchBox value={q} onChange={setQ} placeholder="Buscar no manual…" />}
      />
      {groups.length === 0 && <p className="muted">Nada encontrado para “{q}”.</p>}
      {groups.map((g) => (
        <section key={g.title} className="manual-group">
          <p className="nav-title">{g.title}</p>
          <div className="manual-list">
            {g.topics.map((t) => {
              const isOpen = !!query || open === t.id
              return (
                <article key={t.id} className={`card manual-item${isOpen ? ' open' : ''}`}>
                  <button className="manual-head" onClick={() => toggle(t.id)} aria-expanded={isOpen}>
                    <i className="manual-icon">
                      <Icon name={t.icon} size={17} />
                    </i>
                    <span>
                      <strong>{t.title}</strong>
                      <small className="muted">{t.what}</small>
                    </span>
                    <Icon name={isOpen ? 'up' : 'down'} size={18} />
                  </button>
                  {isOpen && (
                    <div className="manual-body">
                      <ol>
                        {t.steps.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ol>
                      {t.tips && (
                        <div className="manual-tips">
                          <strong>Dicas</strong>
                          <ul>
                            {t.tips.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {t.claude && (
                        <p className="manual-claude">
                          <Icon name="chat" size={15} /> Peça ao Claude ou ChatGPT: {t.claude}
                        </p>
                      )}
                      {t.tab && (
                        <button className="btn btn-ghost btn-sm" onClick={() => go(t.tab!)}>
                          Abrir {t.title} <Icon name="arrow" size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
