// Conteúdo inicial: carregado automaticamente no primeiro acesso.
// Tudo pode ser editado depois pelo próprio sistema.

let n = 0;
const c = (tipo, label, extra = {}) => ({ id: `q${++n}`, tipo, label, obrigatorio: false, ...extra });

export const FORM_ANAMNESE = {
  titulo: "Anamnese – Primeira consulta",
  descricao:
    "Estas perguntas me ajudam a conhecer você antes da nossa consulta. Responda com calma, do seu jeito — não existe resposta certa ou errada. 💚",
  ativo: true,
  campos: [
    c("secao", "Sobre o que te trouxe até aqui"),
    c("longo", "Qual é a sua principal queixa hoje?", { obrigatorio: true }),
    c("curto", "Há quanto tempo isso acontece?"),
    c("longo", "O que melhora ou piora esse incômodo?", {
      ajuda: "Ex.: horário do dia, frio/calor, repouso/movimento, alimentação, emoções…",
    }),
    c("secao", "Sintomas gerais"),
    c("unica", "Em relação à temperatura, você se considera:", {
      opcoes: ["Mais calorenta(o)", "Mais friorenta(o)", "Depende / indiferente"],
    }),
    c("longo", "Como é o seu sono? Em que posição costuma dormir?"),
    c("longo", "Você costuma lembrar dos seus sonhos? Algum se repete?"),
    c("longo", "Alimentos que você deseja muito ou que não suporta:"),
    c("unica", "Como é a sua sede?", { opcoes: ["Bebo muita água", "Bebo pouca água", "Normal"] }),
    c("escala", "Como está a sua disposição/energia no dia a dia?"),
    c("secao", "Emocional"),
    c("longo", "Como você reage quando é contrariada(o)?"),
    c("longo", "Você tem medos ou preocupações frequentes?"),
    c("longo", "O que te faz sentir bem? O que te consola?"),
    c("secao", "Histórico de saúde"),
    c("longo", "Medicamentos, suplementos ou tratamentos em uso:"),
    c("curto", "Alergias:"),
    c("longo", "Doenças importantes na família:"),
    c("longo", "Quer me contar mais alguma coisa?"),
  ],
};

export const FORM_DIARIO = {
  titulo: "Diário de sintomas",
  descricao:
    "Use este diário entre as consultas para me contar como você está. Essas anotações ajudam muito no seu acompanhamento.",
  ativo: true,
  campos: [
    c("data", "Data", { obrigatorio: true }),
    c("escala", "De 0 a 10, como você está se sentindo hoje?", { obrigatorio: true }),
    c("unica", "Seu sintoma principal:", { opcoes: ["Melhorou", "Está igual", "Piorou", "Está oscilando"] }),
    c("longo", "Apareceu algum sintoma novo ou voltou algum antigo?"),
    c("unica", "Como foi o seu sono?", { opcoes: ["Bom", "Regular", "Ruim"] }),
    c("simnao", "Teve alguma dificuldade em tomar o medicamento?"),
    c("longo", "Observações (humor, disposição, acontecimentos marcantes…)"),
  ],
};

export const MENSAGENS = [
  {
    titulo: "Boas-vindas",
    atalho: "/boasvindas",
    marcaComo: "",
    texto:
      "Olá, {primeiro_nome}! Aqui é a {medica} 💚\n\nQue alegria ter você por aqui. A partir de agora, este é o nosso canal direto para tudo o que você precisar no seu tratamento.\n\nQualquer dúvida, pode me chamar!",
  },
  {
    titulo: "Envio da anamnese",
    atalho: "/anamnese",
    marcaComo: "",
    texto:
      "Oi, {primeiro_nome}! Para eu conhecer você melhor antes da nossa consulta, preparei algumas perguntas. Responda com calma, do seu jeito:\n\n{link_formulario}\n\nLeva uns 15 minutinhos. Qualquer dúvida, é só me chamar 💚",
  },
  {
    titulo: "Link do planner",
    atalho: "/planner",
    marcaComo: "planner",
    texto:
      "{primeiro_nome}, aqui está o seu planner de acompanhamento 📒\n\n{link_planner}\n\nEle vai te ajudar a acompanhar o tratamento no dia a dia. Salva este link para não perder!",
  },
  {
    titulo: "Orientações do medicamento",
    atalho: "/orientacoes",
    marcaComo: "orientacoes",
    texto:
      "{primeiro_nome}, separei aqui tudo sobre como armazenar, como tomar o seu medicamento e o que observar nos próximos dias:\n\n{link_orientacoes}\n\nSe surgir qualquer dúvida, me chama 💚",
  },
  {
    titulo: "Pedido de avaliação no Google",
    atalho: "/avaliacao",
    marcaComo: "avaliacao",
    texto:
      "Oi, {primeiro_nome}! Tudo bem? 💚\n\nTenho um pedido especial: se puder, conte como está sendo a sua experiência no meu atendimento lá no Google. Leva menos de 1 minuto e ajuda outras pessoas a me encontrarem.\n\n{link_avaliacao}\n\nMuito obrigada pela confiança!",
  },
  {
    titulo: "Lembrete de retorno",
    atalho: "/retorno",
    marcaComo: "",
    texto:
      "Oi, {primeiro_nome}! Passando para lembrar do nosso retorno no dia {data_retorno} 🗓️\n\nSe puder, preencha o diário de sintomas antes, para eu acompanhar sua evolução:\n{link_orientacoes}\n\nAté lá!",
  },
];

export const ORIENTACOES = [
  {
    titulo: "Como armazenar o seu medicamento",
    texto:
      "• Mantenha o frasco sempre bem fechado.\n• Guarde em local fresco, seco e protegido da luz do sol.\n• Deixe longe de cheiros fortes (perfumes, cânfora, mentol, produtos de limpeza).\n• Não guarde no banheiro nem dentro do carro.\n• Mantenha fora do alcance de crianças e animais.",
    video: "",
  },
  {
    titulo: "Como tomar",
    texto:
      "• Siga exatamente a dose e os horários da sua prescrição.\n• [Dra., ajuste conforme a sua orientação: ex. distância das refeições, da escovação, do café…]\n• Se esquecer uma dose, não dobre a próxima — apenas siga normalmente.",
    video: "",
  },
  {
    titulo: "O que observar depois",
    texto:
      "Nos próximos dias, preste atenção e anote:\n• Como está o seu sono, disposição e humor.\n• Sintomas que melhoraram, pioraram ou apareceram.\n• Sintomas antigos que voltaram por um período.\n\nUse o diário de sintomas abaixo — ele chega direto para mim.",
    video: "",
  },
  {
    titulo: "Quando falar comigo",
    texto:
      "Se tiver dúvidas ou sentir algo diferente, me mande uma mensagem.\n\nEm caso de urgência, procure imediatamente um pronto-atendimento.",
    video: "",
  },
];

export const CONFIG_PADRAO = {
  nomeMedica: "Dra. ",
  whatsapp: "",
  linkPlanner: "",
  linkAvaliacao: "",
  diasAvaliacao: 30,
  diarioFormId: "",
  tituloOrientacoes: "Orientações para o seu tratamento",
  orientacoes: ORIENTACOES,
  orientacoesRevisadas: false,
};
