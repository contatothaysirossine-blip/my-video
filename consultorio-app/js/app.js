import * as db from "./db.js";
import { TIPOS, TEM_OPCOES, esc, renderFormulario, formatarValor } from "./campos.js";
import { FORM_ANAMNESE, FORM_DIARIO, MENSAGENS, CONFIG_PADRAO } from "./modelos.js";

// ======================= Constantes =======================
const ETAPAS = [
  { id: "contato", nome: "Novo contato" },
  { id: "agendada", nome: "Consulta agendada" },
  { id: "anamnese-enviada", nome: "Anamnese enviada" },
  { id: "anamnese-recebida", nome: "Anamnese recebida" },
  { id: "tratamento", nome: "Prescrição / Tratamento" },
  { id: "acompanhamento", nome: "Acompanhamento (plano)" },
  { id: "retorno", nome: "Retorno" },
  { id: "alta", nome: "Alta" },
];
const ETAPAS_COM_PLANO = ["acompanhamento", "retorno"];
const MARCAS = {
  planner: "Planner enviado",
  orientacoes: "Orientações enviadas",
  plannerFisico: "Planner físico entregue",
  avaliacao: "Avaliação pedida",
};
const COLECOES = ["pacientes", "formularios", "respostas", "mensagens", "links", "prescricoes", "config"];
const VIEWS_NOMES = {
  inicio: "Início",
  kanban: "Kanban",
  pacientes: "Pacientes",
  formularios: "Formulários",
  respostas: "Respostas",
  mensagens: "Mensagens",
  orientacoes: "Orientações",
  config: "Configurações",
};

const estado = {
  pacientes: [],
  formularios: [],
  respostas: [],
  mensagens: [],
  links: [],
  prescricoes: [],
  config: { ...CONFIG_PADRAO },
  view: "inicio",
  carregado: new Set(),
  filtroResp: { form: "", busca: "", soNovas: false },
  buscaPac: "",
};
let pararObservacao = [];
let rascunhoForm = null; // formulário em edição no construtor

// ======================= Utilidades =======================
const $ = (s, r = document) => r.querySelector(s);
const hojeISO = () => new Date().toISOString().slice(0, 10);
const agoraISO = () => new Date().toISOString();
function fmtData(iso) {
  if (!iso) return "";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
function fmtDataHora(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
function diasDesde(iso) {
  if (!iso) return 0;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}
function diasAte(iso) {
  const alvo = new Date(String(iso).slice(0, 10) + "T00:00:00");
  const hoje = new Date(hojeISO() + "T00:00:00");
  return Math.round((alvo - hoje) / 86400000);
}
const primeiroNome = (n) => String(n || "").trim().split(/\s+/)[0] || "";
const paciente = (id) => estado.pacientes.find((p) => p.id === id);
const formulario = (id) => estado.formularios.find((f) => f.id === id);
const urlPublica = (arq) => new URL(arq, location.href).href;
const linkOrientacoes = () => urlPublica("orientacoes.html");

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("visivel");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("visivel"), 2600);
}
async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    toast("Copiado ✔");
  } catch {
    prompt("Copie o texto abaixo:", texto);
  }
}
function numeroWhats(tel) {
  let d = String(tel || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length <= 11) d = "55" + d;
  return d;
}
function abrirWhats(tel, texto) {
  const n = numeroWhats(tel);
  abrirLink(`https://wa.me/${n}?text=${encodeURIComponent(texto)}`);
}
function preencher(texto, pac, extras = {}) {
  const cfg = estado.config;
  const vars = {
    nome: pac?.nome || "",
    primeiro_nome: primeiroNome(pac?.nome),
    medica: cfg.nomeMedica || "",
    link_planner: cfg.linkPlanner || "[configure o link do planner]",
    link_avaliacao: cfg.linkAvaliacao || "[configure o link de avaliação]",
    link_orientacoes: linkOrientacoes(),
    data_retorno: pac?.proximoRetorno ? fmtData(pac.proximoRetorno) : "[data]",
    link_formulario: "[link do formulário]",
    ...extras,
  };
  return texto.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

// ======================= Modal =======================
function abrirModal(html, { largo = false } = {}) {
  const m = $("#modal");
  m.innerHTML = `<div class="modal-fundo" data-acao="fechar-modal"></div>
    <div class="modal-caixa ${largo ? "largo" : ""}" role="dialog" aria-modal="true">
      <button class="modal-x" data-acao="fechar-modal" aria-label="Fechar">✕</button>${html}</div>`;
  m.hidden = false;
  document.body.classList.add("modal-aberto");
  return m;
}
function fecharModal() {
  const m = $("#modal");
  m.hidden = true;
  m.innerHTML = "";
  document.body.classList.remove("modal-aberto");
  rascunhoForm = null;
}
// Confirmação dentro do próprio app (funciona mesmo onde o confirm() do navegador é bloqueado)
function confirmar(msg) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "confirmar";
    el.innerHTML = `<div class="modal-fundo"></div><div class="confirmar-caixa" role="alertdialog" aria-modal="true">
      <p>${esc(msg)}</p><div class="acoes acoes-fim">
      <button class="btn btn-sec" data-r="0">Cancelar</button><button class="btn btn-perigo-cheio" data-r="1">Confirmar</button></div></div>`;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-r]");
      if (!b && !e.target.classList.contains("modal-fundo")) return;
      e.stopPropagation();
      el.remove();
      resolve(b?.dataset.r === "1");
    });
    document.body.appendChild(el);
    el.querySelector('[data-r="1"]').focus();
  });
}
function abrirLink(url) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ======================= Inicialização =======================
async function iniciar() {
  try {
    await db.iniciar();
  } catch (e) {
    console.error(e);
    $("#tela-carregando").innerHTML =
      "<p>Não foi possível conectar ao Firebase. Confira a configuração em <code>js/firebase-config.js</code>.</p>";
    return;
  }
  if (db.modoDemo) $("#faixa-demo").hidden = false;
  db.observarAuth((usuario) => {
    $("#tela-carregando").hidden = true;
    if (usuario) {
      $("#tela-login").hidden = true;
      $("#app").hidden = false;
      $("#usuario-email").textContent = db.modoDemo ? "Modo demonstração" : usuario.email;
      comecarObservacao();
    } else {
      pararObservacao.forEach((f) => f());
      pararObservacao = [];
      $("#app").hidden = true;
      $("#tela-login").hidden = false;
    }
  });
  const v = location.hash.replace("#", "");
  if (VIEWS_NOMES[v]) estado.view = v;
}

function comecarObservacao() {
  pararObservacao.forEach((f) => f());
  estado.carregado = new Set();
  pararObservacao = COLECOES.map((col) =>
    db.observar(col, (docs) => {
      if (col === "config") {
        const pub = docs.find((d) => d.id === "publico");
        estado.config = { ...CONFIG_PADRAO, ...(pub || {}) };
        estado._temConfig = !!pub;
      } else {
        estado[col] = docs;
      }
      if (col === "formularios" || col === "config") {
        const d = estado.config.diarioFormId;
        estado.formularios.sort(
          (a, b) => (a.id === d) - (b.id === d) || (a.criadoEm || "").localeCompare(b.criadoEm || "") || (a.titulo || "").localeCompare(b.titulo || "")
        );
      }
      estado.carregado.add(col);
      if (estado.carregado.size === COLECOES.length) {
        semearSeVazio();
        automacoes();
      }
      render();
    })
  );
}

let semeando = false;
async function semearSeVazio() {
  if (semeando || estado._temConfig || estado.formularios.length || estado.mensagens.length) return;
  semeando = true;
  const agora = agoraISO();
  await db.adicionar("formularios", { ...FORM_ANAMNESE, criadoEm: agora });
  const diarioId = await db.adicionar("formularios", { ...FORM_DIARIO, criadoEm: agora });
  for (const m of MENSAGENS) await db.adicionar("mensagens", { ...m, criadoEm: agora });
  await db.definir("config", "publico", { ...CONFIG_PADRAO, diarioFormId: diarioId });
  if (db.modoDemo) {
    await db.adicionar("pacientes", {
      nome: "Maria Exemplo",
      telefone: "",
      email: "",
      nascimento: "",
      etapa: "agendada",
      notas: "Paciente de exemplo — pode excluir.",
      proximoRetorno: "",
      checklist: {},
      criadoEm: agora,
    });
  }
  semeando = false;
  toast("Modelos iniciais carregados 💚");
}

// Automação: resposta de paciente (via link individual) move o card no kanban
async function automacoes() {
  for (const r of estado.respostas) {
    if (r.automacao || !r.pacienteId) continue;
    const p = paciente(r.pacienteId);
    if (!p) continue;
    const ehDiario = r.formId === estado.config.diarioFormId;
    if (!ehDiario && ["contato", "agendada", "anamnese-enviada"].includes(p.etapa)) {
      await db.atualizar("pacientes", p.id, { etapa: "anamnese-recebida" });
    }
    await db.atualizar("respostas", r.id, { automacao: true });
  }
}

// ======================= Render geral =======================
function render() {
  const novas = estado.respostas.filter((r) => !r.lida).length;
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("ativo", b.dataset.view === estado.view);
  });
  const badge = $("#badge-respostas");
  badge.textContent = novas;
  badge.hidden = !novas;
  $("#titulo-view").textContent = VIEWS_NOMES[estado.view];
  $("#conteudo").innerHTML = VIEWS[estado.view]();
}

// ======================= Pendências =======================
function calcularPendencias() {
  const out = [];
  const cfg = estado.config;
  const faltaCfg = [];
  if (!String(cfg.nomeMedica || "").replace("Dra.", "").trim()) faltaCfg.push("seu nome");
  if (!cfg.linkPlanner) faltaCfg.push("link do planner");
  if (!cfg.linkAvaliacao) faltaCfg.push("link de avaliação do Google");
  if (!cfg.whatsapp) faltaCfg.push("seu WhatsApp");
  if (faltaCfg.length)
    out.push({ icone: "⚙️", texto: `Complete as configurações: ${faltaCfg.join(", ")}`, acao: `data-acao="nav" data-view="config"`, botao: "Configurar" });
  if (!cfg.orientacoesRevisadas)
    out.push({ icone: "📝", texto: "Revise os textos da página de orientações ao paciente", acao: `data-acao="nav" data-view="orientacoes"`, botao: "Revisar" });
  for (const r of estado.respostas.filter((r) => !r.lida)) {
    const p = paciente(r.pacienteId);
    out.push({
      tipo: "resposta",
      icone: "📥",
      texto: `Nova resposta de <b>${esc(p?.nome || r.nome || "paciente")}</b> — ${esc(r.formTitulo)}`,
      acao: `data-acao="ver-resposta" data-id="${r.id}"`,
      botao: "Ver",
    });
  }
  for (const p of estado.pacientes) {
    if (p.etapa === "alta") continue;
    const ck = p.checklist || {};
    const acaoPac = `data-acao="abrir-paciente" data-id="${p.id}" data-aba="enviar"`;
    if (p.proximoRetorno) {
      const d = diasAte(p.proximoRetorno);
      if (d < 0) out.push({ icone: "⏰", texto: `Retorno de <b>${esc(p.nome)}</b> estava marcado para ${fmtData(p.proximoRetorno)}`, acao: acaoPac, botao: "Abrir" });
      else if (d <= 3) out.push({ icone: "🗓️", texto: `Retorno de <b>${esc(p.nome)}</b> ${d === 0 ? "é hoje" : `em ${d} dia(s)`} — enviar lembrete?`, acao: acaoPac, botao: "Lembrar" });
    }
    if (ETAPAS_COM_PLANO.includes(p.etapa)) {
      if (!ck.planner) out.push({ icone: "📒", texto: `Enviar o link do planner para <b>${esc(p.nome)}</b>`, acao: acaoPac, botao: "Enviar" });
      if (!ck.plannerFisico) out.push({ icone: "📦", texto: `Entregar o planner físico para <b>${esc(p.nome)}</b>`, acao: `data-acao="abrir-paciente" data-id="${p.id}"`, botao: "Abrir" });
      const inicio = p.inicioPlano || p.criadoEm;
      if (!ck.avaliacao && diasDesde(inicio) >= Number(cfg.diasAvaliacao || 30))
        out.push({ icone: "⭐", texto: `<b>${esc(p.nome)}</b> está há ${diasDesde(inicio)} dias em acompanhamento — pedir avaliação no Google?`, acao: acaoPac, botao: "Pedir" });
    }
    const temPresc = estado.prescricoes.some((x) => x.pacienteId === p.id);
    if (temPresc && !ck.orientacoes) out.push({ icone: "💊", texto: `Enviar orientações do medicamento para <b>${esc(p.nome)}</b>`, acao: acaoPac, botao: "Enviar" });
  }
  for (const l of estado.links) {
    if (l.usado || !l.pacienteId || diasDesde(l.criadoEm) < 3) continue;
    const p = paciente(l.pacienteId);
    if (!p) continue;
    out.push({ icone: "✉️", texto: `<b>${esc(p.nome)}</b> ainda não respondeu “${esc(l.formTitulo)}” (enviado há ${diasDesde(l.criadoEm)} dias)`, acao: `data-acao="abrir-paciente" data-id="${p.id}" data-aba="enviar"`, botao: "Reenviar" });
  }
  return out;
}

// ======================= Views =======================
const VIEWS = {
  inicio() {
    const pend = calcularPendencias();
    const ativos = estado.pacientes.filter((p) => p.etapa !== "alta").length;
    const novas = estado.respostas.filter((r) => !r.lida).length;
    const retornos = estado.pacientes.filter((p) => p.proximoRetorno && diasAte(p.proximoRetorno) >= 0 && diasAte(p.proximoRetorno) <= 7).length;
    const h = new Date().getHours();
    const saud = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    return `
      <p class="saudacao">${saud}, ${esc(estado.config.nomeMedica || "")} 💚</p>
      <div class="cards-resumo">
        <div class="resumo"><span>${ativos}</span>pacientes ativos</div>
        <div class="resumo"><span>${novas}</span>respostas novas</div>
        <div class="resumo"><span>${retornos}</span>retornos em 7 dias</div>
        <div class="resumo"><span>${pend.length}</span>pendências</div>
      </div>
      <section class="painel">
        <div class="painel-cab"><h2>O que precisa da sua atenção</h2>
          <button class="btn" data-acao="novo-paciente">+ Novo paciente</button></div>
        ${pend.length
          ? `<ul class="pendencias">${pend.map((x) => `<li><span class="pi">${x.icone}</span><span class="pt">${x.texto}</span><button class="btn btn-sec btn-p" ${x.acao}>${x.botao}</button></li>`).join("")}</ul>`
          : `<p class="vazio-grande">Tudo em dia por aqui ✨</p>`}
      </section>`;
  },

  kanban() {
    return `
      <div class="barra"><button class="btn" data-acao="novo-paciente">+ Novo paciente</button>
      <span class="dica">Arraste os cards entre as colunas (no celular, abra o card e troque a etapa).</span></div>
      <div class="kanban">${ETAPAS.map((e) => {
        const lista = estado.pacientes.filter((p) => (p.etapa || "contato") === e.id).sort((a, b) => (a.nome || "").localeCompare(b.nome || ""));
        return `<div class="coluna" data-etapa="${e.id}">
          <div class="coluna-cab"><h3>${e.nome}</h3><span class="contador">${lista.length}</span></div>
          <div class="coluna-corpo">${lista.map(cardPaciente).join("") || '<p class="coluna-vazia">—</p>'}</div>
        </div>`;
      }).join("")}</div>`;
  },

  pacientes() {
    const b = estado.buscaPac.toLowerCase();
    const lista = estado.pacientes
      .filter((p) => !b || (p.nome || "").toLowerCase().includes(b) || (p.telefone || "").includes(b))
      .sort((a, z) => (a.nome || "").localeCompare(z.nome || ""));
    return `
      <div class="barra"><input type="search" id="busca-pac" placeholder="Buscar por nome ou telefone…" value="${esc(estado.buscaPac)}">
      <button class="btn" data-acao="novo-paciente">+ Novo paciente</button></div>
      <div class="lista">${lista.map((p) => `
        <button class="linha" data-acao="abrir-paciente" data-id="${p.id}">
          <span class="linha-titulo">${esc(p.nome)}</span>
          <span class="tag">${esc(ETAPAS.find((e) => e.id === p.etapa)?.nome || "")}</span>
          <span class="linha-sub">${esc(p.telefone || "")}${p.proximoRetorno ? ` · retorno ${fmtData(p.proximoRetorno)}` : ""}</span>
        </button>`).join("") || '<p class="vazio-grande">Nenhum paciente encontrado.</p>'}</div>`;
  },

  formularios() {
    return `
      <div class="barra"><button class="btn" data-acao="novo-form">+ Novo formulário</button>
      <span class="dica">Crie formulários e envie o link para o paciente responder pelo celular.</span></div>
      <div class="grade">${estado.formularios.map((f) => {
        const n = estado.respostas.filter((r) => r.formId === f.id).length;
        const ehDiario = f.id === estado.config.diarioFormId;
        return `<div class="cartao">
          <h3>${esc(f.titulo)} ${ehDiario ? '<span class="tag">Diário</span>' : ""} ${f.ativo === false ? '<span class="tag tag-cinza">Pausado</span>' : ""}</h3>
          <p class="cartao-sub">${(f.campos || []).filter((c) => c.tipo !== "secao").length} perguntas · ${n} resposta(s)</p>
          <div class="acoes">
            <button class="btn btn-sec btn-p" data-acao="editar-form" data-id="${f.id}">Editar</button>
            <button class="btn btn-sec btn-p" data-acao="copiar-link-form" data-id="${f.id}">Copiar link geral</button>
            <button class="btn btn-sec btn-p" data-acao="filtrar-respostas" data-id="${f.id}">Respostas</button>
            <button class="btn btn-sec btn-p" data-acao="duplicar-form" data-id="${f.id}">Duplicar</button>
            <button class="btn btn-perigo btn-p" data-acao="excluir-form" data-id="${f.id}">Excluir</button>
          </div></div>`;
      }).join("") || '<p class="vazio-grande">Nenhum formulário ainda.</p>'}</div>
      <p class="nota">💡 <b>Link geral</b>: um link só para todos (o paciente informa nome e telefone). <b>Link individual</b>: gere pelo card do paciente (aba “Enviar”) — a resposta já cai na ficha dele e o card anda sozinho no kanban.</p>`;
  },

  respostas() {
    const f = estado.filtroResp;
    const b = f.busca.toLowerCase();
    const lista = estado.respostas
      .filter((r) => !f.form || r.formId === f.form)
      .filter((r) => !f.soNovas || !r.lida)
      .filter((r) => !b || (paciente(r.pacienteId)?.nome || r.nome || "").toLowerCase().includes(b))
      .sort((a, z) => (z.criadoEm || "").localeCompare(a.criadoEm || ""));
    return `
      <div class="barra">
        <select id="filtro-form"><option value="">Todos os formulários</option>${estado.formularios.map((x) => `<option value="${x.id}" ${x.id === f.form ? "selected" : ""}>${esc(x.titulo)}</option>`).join("")}</select>
        <input type="search" id="busca-resp" placeholder="Buscar paciente…" value="${esc(f.busca)}">
        <label class="check"><input type="checkbox" id="so-novas" ${f.soNovas ? "checked" : ""}> Só novas</label>
      </div>
      <div class="lista">${lista.map((r) => {
        const p = paciente(r.pacienteId);
        return `<button class="linha ${r.lida ? "" : "nao-lida"}" data-acao="ver-resposta" data-id="${r.id}">
          <span class="linha-titulo">${r.lida ? "" : '<span class="ponto"></span>'}${esc(p?.nome || r.nome || "Sem nome")}</span>
          <span class="tag">${esc(r.formTitulo)}</span>
          <span class="linha-sub">${fmtDataHora(r.criadoEm)}${!p ? " · <i>não vinculada a paciente</i>" : ""}</span>
        </button>`;
      }).join("") || '<p class="vazio-grande">Nenhuma resposta por aqui.</p>'}</div>`;
  },

  mensagens() {
    return `
      <div class="barra"><button class="btn" data-acao="nova-msg">+ Nova mensagem</button>
      <button class="btn btn-sec" data-acao="exportar-whats">Levar para o WhatsApp Business</button></div>
      <p class="nota">Use variáveis que são preenchidas sozinhas: <code>{primeiro_nome}</code> <code>{nome}</code> <code>{medica}</code> <code>{link_planner}</code> <code>{link_avaliacao}</code> <code>{link_orientacoes}</code> <code>{link_formulario}</code> <code>{data_retorno}</code>. Para enviar a um paciente, abra o card dele → aba <b>Enviar</b>.</p>
      <div class="grade">${estado.mensagens.sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "")).map((m) => `
        <div class="cartao">
          <h3>${esc(m.titulo)} <span class="tag">${esc(m.atalho || "")}</span></h3>
          ${m.marcaComo ? `<p class="cartao-sub">Ao enviar, marca: ${esc(MARCAS[m.marcaComo])}</p>` : ""}
          <p class="previa">${esc(m.texto)}</p>
          <div class="acoes">
            <button class="btn btn-sec btn-p" data-acao="editar-msg" data-id="${m.id}">Editar</button>
            <button class="btn btn-sec btn-p" data-acao="copiar-msg" data-id="${m.id}">Copiar</button>
            <button class="btn btn-perigo btn-p" data-acao="excluir-msg" data-id="${m.id}">Excluir</button>
          </div></div>`).join("") || '<p class="vazio-grande">Nenhuma mensagem ainda.</p>'}</div>`;
  },

  orientacoes() {
    const cfg = estado.config;
    const secs = cfg.orientacoes || [];
    return `
      ${!cfg.orientacoesRevisadas ? `<div class="alerta">⚠️ Os textos abaixo são <b>rascunhos de exemplo</b>. Revise o conteúdo técnico antes de enviar aos pacientes e depois marque como revisado.</div>` : ""}
      <div class="barra">
        <a class="btn btn-sec" href="orientacoes.html" target="_blank">Ver página do paciente ↗</a>
        <button class="btn btn-sec" data-acao="copiar-texto" data-texto="${esc(linkOrientacoes())}">Copiar link</button>
      </div>
      <div class="painel">
        <label class="rotulo">Título da página<input id="ori-titulo" value="${esc(cfg.tituloOrientacoes || "")}"></label>
        <div id="ori-secoes">${secs.map((s, i) => `
          <div class="ori-secao" data-i="${i}">
            <div class="ori-cab"><b>Seção ${i + 1}</b>
              <span><button class="btn btn-sec btn-p" data-acao="ori-mover" data-i="${i}" data-d="-1">↑</button>
              <button class="btn btn-sec btn-p" data-acao="ori-mover" data-i="${i}" data-d="1">↓</button>
              <button class="btn btn-perigo btn-p" data-acao="ori-remover" data-i="${i}">Remover</button></span></div>
            <label class="rotulo">Título<input class="ori-t" value="${esc(s.titulo)}"></label>
            <label class="rotulo">Texto<textarea class="ori-x" rows="6">${esc(s.texto)}</textarea></label>
            <label class="rotulo">Vídeo (link do YouTube, opcional)<input class="ori-v" value="${esc(s.video || "")}" placeholder="https://youtube.com/…"></label>
          </div>`).join("")}</div>
        <div class="acoes">
          <button class="btn btn-sec" data-acao="ori-adicionar">+ Adicionar seção</button>
          <label class="check"><input type="checkbox" id="ori-revisado" ${cfg.orientacoesRevisadas ? "checked" : ""}> Conteúdo revisado pela médica</label>
          <button class="btn" data-acao="ori-salvar">Salvar orientações</button>
        </div>
        <p class="nota">No fim da página do paciente aparece o botão do <b>Diário de sintomas</b> (configure qual formulário em Configurações).</p>
      </div>`;
  },

  config() {
    const c = estado.config;
    return `
      <div class="painel">
        <h2>Dados do consultório</h2>
        <label class="rotulo">Seu nome (como aparece nas mensagens)<input id="cfg-nome" value="${esc(c.nomeMedica)}"></label>
        <label class="rotulo">Seu WhatsApp (só números, com DDD)<input id="cfg-whats" value="${esc(c.whatsapp)}" inputmode="tel"></label>
        <h2>Links</h2>
        <label class="rotulo">Link do planner<input id="cfg-planner" value="${esc(c.linkPlanner)}" placeholder="https://…"></label>
        <label class="rotulo">Link de avaliação do Google<input id="cfg-avaliacao" value="${esc(c.linkAvaliacao)}" placeholder="https://g.page/r/…/review">
          <small>No Google: Perfil da Empresa → “Pedir avaliações” → copiar o link.</small></label>
        <h2>Lembretes</h2>
        <label class="rotulo">Lembrar de pedir avaliação após quantos dias de acompanhamento?<input id="cfg-dias" type="number" min="1" value="${esc(c.diasAvaliacao)}"></label>
        <label class="rotulo">Formulário usado como “Diário de sintomas”
          <select id="cfg-diario"><option value="">— nenhum —</option>${estado.formularios.map((f) => `<option value="${f.id}" ${f.id === c.diarioFormId ? "selected" : ""}>${esc(f.titulo)}</option>`).join("")}</select></label>
        <div class="acoes"><button class="btn" data-acao="salvar-config">Salvar</button></div>
      </div>
      <div class="painel">
        <h2>Backup</h2>
        <p class="nota">Baixe uma cópia de todos os dados (recomendado uma vez por mês) ou restaure um backup.</p>
        <div class="acoes">
          <button class="btn btn-sec" data-acao="exportar">Baixar backup</button>
          <label class="btn btn-sec">Restaurar backup<input type="file" id="importar" accept="application/json" hidden></label>
        </div>
      </div>
      <div class="painel">
        <h2>Conta</h2>
        <p class="nota">${db.modoDemo ? "Você está no <b>modo demonstração</b>: os dados ficam só neste navegador. Configure o Firebase para usar de verdade (veja o README)." : `Conectada como <b>${esc($("#usuario-email").textContent)}</b>.`}</p>
        ${db.modoDemo ? "" : '<div class="acoes"><button class="btn btn-sec" data-acao="sair">Sair</button></div>'}
      </div>`;
  },
};

function cardPaciente(p) {
  const ck = p.checklist || {};
  const novas = estado.respostas.filter((r) => r.pacienteId === p.id && !r.lida).length;
  const selos = [];
  if (novas) selos.push(`<span class="selo selo-novo" title="Respostas novas">📥 ${novas}</span>`);
  if (p.proximoRetorno) {
    const d = diasAte(p.proximoRetorno);
    selos.push(`<span class="selo ${d < 0 ? "selo-atraso" : d <= 3 ? "selo-alerta" : ""}" title="Retorno">🗓️ ${fmtData(p.proximoRetorno).slice(0, 5)}</span>`);
  }
  if (ETAPAS_COM_PLANO.includes(p.etapa)) {
    for (const [k, nome] of Object.entries(MARCAS)) {
      const ic = { planner: "📒", orientacoes: "💊", plannerFisico: "📦", avaliacao: "⭐" }[k];
      selos.push(`<span class="selo ${ck[k] ? "selo-ok" : "selo-falta"}" title="${nome}${ck[k] ? " ✔" : " — pendente"}">${ic}</span>`);
    }
  }
  return `<div class="card" draggable="true" data-id="${p.id}" data-acao="abrir-paciente">
    <div class="card-nome">${esc(p.nome)}</div>
    ${selos.length ? `<div class="selos">${selos.join("")}</div>` : ""}
  </div>`;
}

// ======================= Paciente (modal) =======================
function modalPaciente(id, aba = "dados") {
  const p = id ? paciente(id) : { nome: "", telefone: "", email: "", nascimento: "", etapa: "contato", notas: "", proximoRetorno: "", checklist: {} };
  if (!p) return;
  const novo = !id;
  const abas = novo ? ["dados"] : ["dados", "enviar", "historico"];
  const nomesAbas = { dados: "Dados", enviar: "Enviar", historico: "Histórico" };
  abrirModal(`
    <h2>${novo ? "Novo paciente" : esc(p.nome)}</h2>
    ${abas.length > 1 ? `<div class="abas">${abas.map((a) => `<button class="aba ${a === aba ? "ativa" : ""}" data-acao="aba-paciente" data-id="${id}" data-aba="${a}">${nomesAbas[a]}</button>`).join("")}</div>` : ""}
    <div class="aba-conteudo">${ABAS_PACIENTE[aba](p, id)}</div>`, { largo: true });
}

const ABAS_PACIENTE = {
  dados(p, id) {
    const ck = p.checklist || {};
    return `
      <div class="form-grade">
        <label class="rotulo">Nome completo<input id="p-nome" value="${esc(p.nome)}" required></label>
        <label class="rotulo">WhatsApp<input id="p-tel" value="${esc(p.telefone)}" inputmode="tel" placeholder="(11) 99999-9999"></label>
        <label class="rotulo">E-mail<input id="p-email" type="email" value="${esc(p.email)}"></label>
        <label class="rotulo">Data de nascimento<input id="p-nasc" type="date" value="${esc(p.nascimento)}"></label>
        <label class="rotulo">Etapa<select id="p-etapa">${ETAPAS.map((e) => `<option value="${e.id}" ${e.id === p.etapa ? "selected" : ""}>${e.nome}</option>`).join("")}</select></label>
        <label class="rotulo">Próximo retorno<input id="p-retorno" type="date" value="${esc(p.proximoRetorno)}"></label>
      </div>
      <label class="rotulo">Anotações<textarea id="p-notas" rows="4">${esc(p.notas)}</textarea></label>
      ${id ? `<h3>Checklist do acompanhamento</h3>
      <div class="checklist">${Object.entries(MARCAS).map(([k, nome]) => `
        <label class="check"><input type="checkbox" class="p-ck" data-k="${k}" ${ck[k] ? "checked" : ""}> ${nome}${ck[k] && ck[k] !== true ? ` <small>(${fmtData(ck[k])})</small>` : ""}</label>`).join("")}</div>` : ""}
      <div class="acoes acoes-fim">
        ${id ? `<button class="btn btn-perigo" data-acao="excluir-paciente" data-id="${id}">Excluir</button>` : ""}
        <button class="btn" data-acao="salvar-paciente" data-id="${id || ""}">Salvar</button>
      </div>`;
  },

  enviar(p, id) {
    const pendentes = estado.links.filter((l) => l.pacienteId === id);
    return `
      <h3>Enviar formulário (link individual)</h3>
      <div class="linha-form">
        <select id="env-form">${estado.formularios.filter((f) => f.ativo !== false).map((f) => `<option value="${f.id}">${esc(f.titulo)}</option>`).join("")}</select>
        <button class="btn" data-acao="enviar-form" data-id="${id}">Gerar link e abrir WhatsApp</button>
      </div>
      ${pendentes.length ? `<ul class="mini-lista">${pendentes.sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || "")).map((l) => `
        <li>${esc(l.formTitulo)} — enviado ${fmtData(l.criadoEm)} · ${l.usado ? "✅ respondido" : "⏳ aguardando"}
        ${l.usado ? "" : `<button class="btn btn-sec btn-p" data-acao="copiar-texto" data-texto="${esc(urlPublica("responder.html?l=" + l.id))}">Copiar link</button>`}</li>`).join("")}</ul>` : ""}
      <h3>Mensagens prontas</h3>
      ${!p.telefone ? '<p class="alerta">Cadastre o WhatsApp do paciente na aba Dados para abrir a conversa direto.</p>' : ""}
      <div class="msgs">${estado.mensagens.sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "")).map((m) => {
        const ja = m.marcaComo && (p.checklist || {})[m.marcaComo];
        return `<div class="msg">
          <div class="msg-cab"><b>${esc(m.titulo)}</b>${ja ? ` <span class="tag tag-ok">já enviado ${ja !== true ? fmtData(ja) : ""}</span>` : ""}</div>
          <p class="previa">${esc(preencher(m.texto, p))}</p>
          <div class="acoes">
            <button class="btn btn-p" data-acao="whats-msg" data-id="${m.id}" data-pac="${id}">WhatsApp</button>
            <button class="btn btn-sec btn-p" data-acao="copiar-msg-pac" data-id="${m.id}" data-pac="${id}">Copiar</button>
          </div></div>`;
      }).join("")}</div>`;
  },

  historico(p, id) {
    const resp = estado.respostas.filter((r) => r.pacienteId === id).sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
    const presc = estado.prescricoes.filter((x) => x.pacienteId === id).sort((a, b) => (b.data || "").localeCompare(a.data || ""));
    return `
      <h3>Respostas de formulários</h3>
      ${resp.length ? `<ul class="mini-lista">${resp.map((r) => `<li><button class="link" data-acao="ver-resposta" data-id="${r.id}">${r.lida ? "" : "🟢 "}${esc(r.formTitulo)} — ${fmtDataHora(r.criadoEm)}</button></li>`).join("")}</ul>` : '<p class="nota">Nenhuma resposta ainda.</p>'}
      <h3>Prescrições</h3>
      ${presc.length ? `<ul class="mini-lista">${presc.map((x) => `<li><b>${esc(x.medicamento)}</b> ${esc(x.potencia)} — ${esc(x.posologia)} <small>(${fmtData(x.data)})</small>${x.obs ? `<br><small>${esc(x.obs)}</small>` : ""}
        <button class="btn btn-perigo btn-p" data-acao="excluir-presc" data-id="${x.id}" data-pac="${id}">✕</button></li>`).join("")}</ul>` : '<p class="nota">Nenhuma prescrição registrada.</p>'}
      <div class="painel painel-leve">
        <div class="form-grade">
          <label class="rotulo">Medicamento<input id="rx-med"></label>
          <label class="rotulo">Potência<input id="rx-pot" placeholder="ex.: 30CH, LM6"></label>
          <label class="rotulo">Posologia<input id="rx-pos" placeholder="ex.: 5 glóbulos, 2x ao dia"></label>
          <label class="rotulo">Data<input id="rx-data" type="date" value="${hojeISO()}"></label>
        </div>
        <label class="rotulo">Observações<textarea id="rx-obs" rows="2"></textarea></label>
        <div class="acoes"><button class="btn" data-acao="salvar-presc" data-pac="${id}">+ Registrar prescrição</button></div>
      </div>`;
  },
};

async function salvarPaciente(id) {
  const nome = $("#p-nome").value.trim();
  if (!nome) return toast("Informe o nome do paciente");
  const antigo = id ? paciente(id) : null;
  const etapa = $("#p-etapa").value;
  const dados = {
    nome,
    telefone: $("#p-tel").value.trim(),
    email: $("#p-email").value.trim(),
    nascimento: $("#p-nasc").value,
    etapa,
    proximoRetorno: $("#p-retorno").value,
    notas: $("#p-notas").value,
  };
  if (id) {
    const ck = { ...(antigo.checklist || {}) };
    document.querySelectorAll(".p-ck").forEach((el) => {
      const k = el.dataset.k;
      if (el.checked && !ck[k]) ck[k] = hojeISO();
      if (!el.checked) ck[k] = false;
    });
    dados.checklist = ck;
    if (ETAPAS_COM_PLANO.includes(etapa) && !antigo.inicioPlano) dados.inicioPlano = hojeISO();
    await db.atualizar("pacientes", id, dados);
    toast("Paciente salvo ✔");
    modalPaciente(id, "dados");
  } else {
    dados.checklist = {};
    dados.criadoEm = agoraISO();
    if (ETAPAS_COM_PLANO.includes(etapa)) dados.inicioPlano = hojeISO();
    const novoId = await db.adicionar("pacientes", dados);
    toast("Paciente cadastrado ✔");
    modalPaciente(novoId, "enviar");
  }
}

async function moverEtapa(id, etapa) {
  const p = paciente(id);
  if (!p || p.etapa === etapa) return;
  const dados = { etapa };
  if (ETAPAS_COM_PLANO.includes(etapa) && !p.inicioPlano) dados.inicioPlano = hojeISO();
  await db.atualizar("pacientes", id, dados);
}

async function enviarMensagem(msgId, pacId, modo) {
  const m = estado.mensagens.find((x) => x.id === msgId);
  const p = paciente(pacId);
  if (!m || !p) return;
  if (m.texto.includes("{link_formulario}")) {
    toast("Essa mensagem usa {link_formulario}: use “Gerar link e abrir WhatsApp” acima");
  }
  const texto = preencher(m.texto, p);
  if (modo === "whats") abrirWhats(p.telefone, texto);
  else await copiar(texto);
  if (m.marcaComo && !(p.checklist || {})[m.marcaComo]) {
    await db.atualizar("pacientes", p.id, { checklist: { ...(p.checklist || {}), [m.marcaComo]: hojeISO() } });
    toast(`Marcado: ${MARCAS[m.marcaComo]} ✔`);
    modalPaciente(p.id, "enviar");
  }
}

async function enviarFormulario(pacId) {
  const p = paciente(pacId);
  const f = formulario($("#env-form").value);
  if (!p || !f) return;
  const token = db.uid(24);
  await db.definir("links", token, {
    formId: f.id,
    formTitulo: f.titulo,
    pacienteId: p.id,
    primeiroNome: primeiroNome(p.nome),
    usado: false,
    usadoEm: null,
    criadoEm: agoraISO(),
  });
  const link = urlPublica(`responder.html?l=${token}`);
  const modelo = estado.mensagens.find((m) => m.texto.includes("{link_formulario}"));
  const texto = modelo
    ? preencher(modelo.texto, p, { link_formulario: link })
    : `Olá, ${primeiroNome(p.nome)}! Segue o formulário "${f.titulo}" para você responder: ${link}`;
  abrirWhats(p.telefone, texto);
  if (["contato", "agendada"].includes(p.etapa) && f.id !== estado.config.diarioFormId) {
    await db.atualizar("pacientes", p.id, { etapa: "anamnese-enviada" });
  }
  toast("Link gerado ✔");
  modalPaciente(p.id, "enviar");
}

// ======================= Respostas =======================
async function verResposta(id) {
  const r = estado.respostas.find((x) => x.id === id);
  if (!r) return;
  if (!r.lida) db.atualizar("respostas", id, { lida: true });
  const p = paciente(r.pacienteId);
  abrirModal(`
    <h2>${esc(r.formTitulo)}</h2>
    <p class="cartao-sub">${esc(p?.nome || r.nome || "Sem nome")}${r.telefone ? " · " + esc(r.telefone) : ""} · ${fmtDataHora(r.criadoEm)}</p>
    ${!p ? `<div class="painel painel-leve"><b>Vincular a um paciente</b>
      <div class="linha-form"><select id="vinc-pac"><option value="">Escolha…</option>${estado.pacientes.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join("")}</select>
      <button class="btn btn-sec" data-acao="vincular" data-id="${id}">Vincular</button>
      <button class="btn btn-sec" data-acao="criar-pac-resp" data-id="${id}">Criar paciente com esses dados</button></div></div>` : ""}
    <div id="resposta-imprimir">${renderResposta(r)}</div>
    <label class="rotulo">Suas observações sobre esta resposta<textarea id="resp-notas" rows="3">${esc(r.notasMedica || "")}</textarea></label>
    <div class="acoes acoes-fim">
      <button class="btn btn-perigo" data-acao="excluir-resposta" data-id="${id}">Excluir</button>
      <button class="btn btn-sec" data-acao="imprimir-resposta" data-id="${id}">Imprimir / PDF</button>
      ${p ? `<button class="btn btn-sec" data-acao="abrir-paciente" data-id="${p.id}">Abrir paciente</button>` : ""}
      <button class="btn" data-acao="salvar-notas-resp" data-id="${id}">Salvar observações</button>
    </div>`, { largo: true });
}

function renderResposta(r) {
  return `<dl class="respostas">${(r.campos || []).map((c) => c.tipo === "secao"
    ? `<h3 class="resp-secao">${esc(c.label)}</h3>`
    : `<dt>${esc(c.label)}</dt><dd>${formatarValor(r.valores?.[c.id], c.tipo)}</dd>`).join("")}</dl>`;
}

function imprimirResposta(id) {
  const r = estado.respostas.find((x) => x.id === id);
  const p = paciente(r.pacienteId);
  const w = window.open("", "_blank");
  if (!w) return toast("Não foi possível abrir a impressão neste navegador");
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.formTitulo)} – ${esc(p?.nome || r.nome || "")}</title>
    <style>body{font-family:Georgia,serif;max-width:720px;margin:32px auto;padding:0 16px;color:#222;line-height:1.5}
    h1{font-size:22px;margin:0}.sub{color:#666;margin:4px 0 24px}dt{font-weight:bold;margin-top:14px}dd{margin:4px 0 0}
    .resp-secao{border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:28px;font-size:16px;text-transform:uppercase;letter-spacing:.05em;color:#4a6b57}
    .vazio{color:#999}.notas{margin-top:28px;padding:12px;border:1px solid #ddd;border-radius:6px}</style></head><body>
    <h1>${esc(r.formTitulo)}</h1><p class="sub">${esc(p?.nome || r.nome || "")} · ${fmtDataHora(r.criadoEm)} · ${esc(estado.config.nomeMedica)}</p>
    ${renderResposta(r)}${r.notasMedica ? `<div class="notas"><b>Observações:</b><br>${esc(r.notasMedica).replace(/\n/g, "<br>")}</div>` : ""}
    <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

// ======================= Construtor de formulários =======================
function abrirConstrutor(id) {
  const f = id ? formulario(id) : null;
  rascunhoForm = f
    ? JSON.parse(JSON.stringify({ ...f }))
    : { titulo: "Novo formulário", descricao: "", ativo: true, campos: [] };
  rascunhoForm._id = id || null;
  renderConstrutor();
}

function renderConstrutor() {
  const f = rascunhoForm;
  abrirModal(`
    <h2>${f._id ? "Editar formulário" : "Novo formulário"}</h2>
    <label class="rotulo">Título<input id="fb-titulo" value="${esc(f.titulo)}"></label>
    <label class="rotulo">Descrição / mensagem de abertura<textarea id="fb-desc" rows="2">${esc(f.descricao)}</textarea></label>
    <label class="check"><input type="checkbox" id="fb-ativo" ${f.ativo !== false ? "checked" : ""}> Formulário ativo (aceitando respostas)</label>
    <div class="fb-campos">${f.campos.map((c, i) => `
      <div class="fb-campo ${c.tipo === "secao" ? "fb-secao" : ""}">
        <div class="fb-topo">
          <select data-fb="tipo" data-i="${i}">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === c.tipo ? "selected" : ""}>${v}</option>`).join("")}</select>
          ${c.tipo !== "secao" ? `<label class="check"><input type="checkbox" data-fb="obrigatorio" data-i="${i}" ${c.obrigatorio ? "checked" : ""}> Obrigatória</label>` : ""}
          <span class="fb-btns">
            <button class="btn btn-sec btn-p" data-acao="fb-mover" data-i="${i}" data-d="-1" title="Subir">↑</button>
            <button class="btn btn-sec btn-p" data-acao="fb-mover" data-i="${i}" data-d="1" title="Descer">↓</button>
            <button class="btn btn-perigo btn-p" data-acao="fb-remover" data-i="${i}" title="Remover">✕</button>
          </span>
        </div>
        <input data-fb="label" data-i="${i}" value="${esc(c.label)}" placeholder="${c.tipo === "secao" ? "Título da seção" : "Escreva a pergunta"}">
        ${TEM_OPCOES.includes(c.tipo) ? `<textarea data-fb="opcoes" data-i="${i}" rows="3" placeholder="Uma opção por linha">${esc((c.opcoes || []).join("\n"))}</textarea>` : ""}
        <input data-fb="ajuda" data-i="${i}" value="${esc(c.ajuda || "")}" placeholder="Texto de ajuda (opcional)" class="fb-ajuda">
      </div>`).join("") || '<p class="nota">Adicione as perguntas usando os botões abaixo.</p>'}</div>
    <div class="fb-add"><span>Adicionar:</span>${Object.entries(TIPOS).map(([k, v]) => `<button class="btn btn-sec btn-p" data-acao="fb-add" data-tipo="${k}">${v}</button>`).join("")}</div>
    <div class="acoes acoes-fim">
      <button class="btn btn-sec" data-acao="fb-previa">Pré-visualizar</button>
      <button class="btn" data-acao="fb-salvar">Salvar formulário</button>
    </div>`, { largo: true });
}

function lerCabecalhoConstrutor() {
  if (!rascunhoForm || !$("#fb-titulo")) return;
  rascunhoForm.titulo = $("#fb-titulo").value;
  rascunhoForm.descricao = $("#fb-desc").value;
  rascunhoForm.ativo = $("#fb-ativo").checked;
}

async function salvarConstrutor() {
  lerCabecalhoConstrutor();
  const f = rascunhoForm;
  if (!f.titulo.trim()) return toast("Dê um título ao formulário");
  if (!f.campos.some((c) => c.tipo !== "secao")) return toast("Adicione pelo menos uma pergunta");
  if (f.campos.some((c) => !String(c.label).trim())) return toast("Há perguntas sem texto");
  const dados = {
    titulo: f.titulo.trim(),
    descricao: f.descricao,
    ativo: f.ativo,
    campos: f.campos.map((c) => ({
      id: c.id, tipo: c.tipo, label: c.label.trim(), obrigatorio: !!c.obrigatorio,
      ajuda: c.ajuda || "", opcoes: TEM_OPCOES.includes(c.tipo) ? (c.opcoes || []).filter(Boolean) : [],
    })),
  };
  if (f._id) await db.atualizar("formularios", f._id, dados);
  else await db.adicionar("formularios", { ...dados, criadoEm: agoraISO() });
  fecharModal();
  toast("Formulário salvo ✔");
}

// ======================= Mensagens =======================
function modalMensagem(id) {
  const m = id ? estado.mensagens.find((x) => x.id === id) : { titulo: "", atalho: "/", texto: "", marcaComo: "" };
  abrirModal(`
    <h2>${id ? "Editar mensagem" : "Nova mensagem"}</h2>
    <div class="form-grade">
      <label class="rotulo">Nome<input id="m-titulo" value="${esc(m.titulo)}"></label>
      <label class="rotulo">Atalho (para o WhatsApp Business)<input id="m-atalho" value="${esc(m.atalho)}"></label>
    </div>
    <label class="rotulo">Texto<textarea id="m-texto" rows="9">${esc(m.texto)}</textarea></label>
    <div class="vars">${["primeiro_nome", "nome", "medica", "link_planner", "link_avaliacao", "link_orientacoes", "link_formulario", "data_retorno"].map((v) => `<button class="btn btn-sec btn-p" data-acao="inserir-var" data-v="{${v}}">{${v}}</button>`).join("")}</div>
    <label class="rotulo">Ao enviar esta mensagem, marcar no checklist do paciente:
      <select id="m-marca"><option value="">— nada —</option>${Object.entries(MARCAS).map(([k, v]) => `<option value="${k}" ${k === m.marcaComo ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    <div class="acoes acoes-fim"><button class="btn" data-acao="salvar-msg" data-id="${id || ""}">Salvar</button></div>`);
}

function modalExportarWhats() {
  const lista = estado.mensagens.map((m) => {
    const t = preencher(m.texto, null).replace(/\{primeiro_nome\}|\{nome\}/g, "");
    return `<div class="msg"><div class="msg-cab"><b>Atalho:</b> <code>${esc(m.atalho)}</code>
      <button class="btn btn-sec btn-p" data-acao="copiar-texto" data-texto="${esc(m.atalho)}">Copiar atalho</button></div>
      <p class="previa">${esc(t)}</p><button class="btn btn-sec btn-p" data-acao="copiar-texto" data-texto="${esc(t)}">Copiar mensagem</button></div>`;
  }).join("");
  abrirModal(`
    <h2>Levar as mensagens para o WhatsApp Business</h2>
    <ol class="passos">
      <li>Abra o <b>WhatsApp Business</b> → <b>Ferramentas comerciais</b> → <b>Respostas rápidas</b>.</li>
      <li>Toque em <b>+</b>, cole a mensagem e o atalho abaixo e salve.</li>
      <li>Em qualquer conversa, digite <b>/</b> e escolha a mensagem — pronto!</li>
    </ol>
    <p class="nota">No WhatsApp o nome do paciente não entra sozinho; por isso, aqui as variáveis de nome foram retiradas. Para mensagens já personalizadas, use a aba “Enviar” no card do paciente.</p>
    <div class="msgs">${lista}</div>`, { largo: true });
}

// ======================= Ações (cliques) =======================
const ACOES = {
  "fechar-modal": () => fecharModal(),
  nav: (el) => {
    estado.view = el.dataset.view;
    location.hash = estado.view;
    document.body.classList.remove("menu-aberto");
    render();
    window.scrollTo(0, 0);
  },
  "abrir-menu": () => document.body.classList.toggle("menu-aberto"),
  "novo-paciente": () => modalPaciente(null),
  "abrir-paciente": (el) => modalPaciente(el.dataset.id, el.dataset.aba || "dados"),
  "aba-paciente": (el) => modalPaciente(el.dataset.id, el.dataset.aba),
  "salvar-paciente": (el) => salvarPaciente(el.dataset.id || null),
  "excluir-paciente": async (el) => {
    if (!(await confirmar("Excluir este paciente? As respostas e prescrições dele continuarão salvas."))) return;
    await db.remover("pacientes", el.dataset.id);
    fecharModal();
    toast("Paciente excluído");
  },
  "whats-msg": (el) => enviarMensagem(el.dataset.id, el.dataset.pac, "whats"),
  "copiar-msg-pac": (el) => enviarMensagem(el.dataset.id, el.dataset.pac, "copiar"),
  "enviar-form": (el) => enviarFormulario(el.dataset.id),
  "salvar-presc": async (el) => {
    const med = $("#rx-med").value.trim();
    if (!med) return toast("Informe o medicamento");
    await db.adicionar("prescricoes", {
      pacienteId: el.dataset.pac, medicamento: med, potencia: $("#rx-pot").value.trim(),
      posologia: $("#rx-pos").value.trim(), data: $("#rx-data").value, obs: $("#rx-obs").value.trim(), criadoEm: agoraISO(),
    });
    const p = paciente(el.dataset.pac);
    if (p && ["contato", "agendada", "anamnese-enviada", "anamnese-recebida"].includes(p.etapa)) await moverEtapa(p.id, "tratamento");
    toast("Prescrição registrada ✔");
    modalPaciente(el.dataset.pac, "historico");
  },
  "excluir-presc": async (el) => {
    if (!(await confirmar("Excluir esta prescrição?"))) return;
    await db.remover("prescricoes", el.dataset.id);
    modalPaciente(el.dataset.pac, "historico");
  },
  // respostas
  "ver-resposta": (el) => verResposta(el.dataset.id),
  "imprimir-resposta": (el) => imprimirResposta(el.dataset.id),
  "salvar-notas-resp": async (el) => {
    await db.atualizar("respostas", el.dataset.id, { notasMedica: $("#resp-notas").value });
    toast("Observações salvas ✔");
  },
  "excluir-resposta": async (el) => {
    if (!(await confirmar("Excluir esta resposta definitivamente?"))) return;
    await db.remover("respostas", el.dataset.id);
    fecharModal();
  },
  vincular: async (el) => {
    const pid = $("#vinc-pac").value;
    if (!pid) return toast("Escolha um paciente");
    await db.atualizar("respostas", el.dataset.id, { pacienteId: pid });
    toast("Resposta vinculada ✔");
    verResposta(el.dataset.id);
  },
  "criar-pac-resp": async (el) => {
    const r = estado.respostas.find((x) => x.id === el.dataset.id);
    const pid = await db.adicionar("pacientes", {
      nome: r.nome || "Paciente", telefone: r.telefone || "", email: "", nascimento: "",
      etapa: "anamnese-recebida", notas: "", proximoRetorno: "", checklist: {}, criadoEm: agoraISO(),
    });
    await db.atualizar("respostas", r.id, { pacienteId: pid, automacao: true });
    toast("Paciente criado ✔");
    modalPaciente(pid, "dados");
  },
  "filtrar-respostas": (el) => {
    estado.filtroResp.form = el.dataset.id;
    estado.view = "respostas";
    location.hash = "respostas";
    render();
  },
  // formulários
  "novo-form": () => abrirConstrutor(null),
  "editar-form": (el) => abrirConstrutor(el.dataset.id),
  "copiar-link-form": (el) => copiar(urlPublica(`responder.html?f=${el.dataset.id}`)),
  "duplicar-form": async (el) => {
    const f = formulario(el.dataset.id);
    const { id, ...resto } = f;
    await db.adicionar("formularios", { ...resto, titulo: f.titulo + " (cópia)", criadoEm: agoraISO() });
    toast("Formulário duplicado ✔");
  },
  "excluir-form": async (el) => {
    if (!(await confirmar("Excluir este formulário? As respostas já recebidas continuam salvas."))) return;
    await db.remover("formularios", el.dataset.id);
  },
  "fb-add": (el) => {
    lerCabecalhoConstrutor();
    const tipo = el.dataset.tipo;
    rascunhoForm.campos.push({
      id: db.uid(8), tipo, label: "", obrigatorio: false, ajuda: "",
      opcoes: TEM_OPCOES.includes(tipo) ? ["Opção 1", "Opção 2"] : [],
    });
    renderConstrutor();
    const inputs = document.querySelectorAll('[data-fb="label"]');
    inputs[inputs.length - 1]?.focus();
  },
  "fb-mover": (el) => {
    lerCabecalhoConstrutor();
    const i = +el.dataset.i, j = i + +el.dataset.d;
    const cs = rascunhoForm.campos;
    if (j < 0 || j >= cs.length) return;
    [cs[i], cs[j]] = [cs[j], cs[i]];
    renderConstrutor();
  },
  "fb-remover": (el) => {
    lerCabecalhoConstrutor();
    rascunhoForm.campos.splice(+el.dataset.i, 1);
    renderConstrutor();
  },
  "fb-previa": () => {
    lerCabecalhoConstrutor();
    const f = rascunhoForm;
    const html = `<div class="previa-form"><h2>${esc(f.titulo)}</h2><p>${esc(f.descricao)}</p><form>${renderFormulario(f)}</form></div>`;
    const salvo = JSON.parse(JSON.stringify(f));
    abrirModal(`${html}<div class="acoes acoes-fim"><button class="btn" data-acao="fb-voltar">← Voltar a editar</button></div>`, { largo: true });
    rascunhoForm = salvo;
  },
  "fb-voltar": () => renderConstrutor(),
  "fb-salvar": () => salvarConstrutor(),
  // mensagens
  "nova-msg": () => modalMensagem(null),
  "editar-msg": (el) => modalMensagem(el.dataset.id),
  "copiar-msg": (el) => copiar(estado.mensagens.find((m) => m.id === el.dataset.id).texto),
  "excluir-msg": async (el) => {
    if (!(await confirmar("Excluir esta mensagem?"))) return;
    await db.remover("mensagens", el.dataset.id);
  },
  "inserir-var": (el) => {
    const ta = $("#m-texto");
    const s = ta.selectionStart, e = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + el.dataset.v + ta.value.slice(e);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = s + el.dataset.v.length;
  },
  "salvar-msg": async (el) => {
    const dados = {
      titulo: $("#m-titulo").value.trim(), atalho: $("#m-atalho").value.trim(),
      texto: $("#m-texto").value, marcaComo: $("#m-marca").value,
    };
    if (!dados.titulo || !dados.texto.trim()) return toast("Preencha nome e texto");
    if (el.dataset.id) await db.atualizar("mensagens", el.dataset.id, dados);
    else await db.adicionar("mensagens", { ...dados, criadoEm: agoraISO() });
    fecharModal();
    toast("Mensagem salva ✔");
  },
  "exportar-whats": () => modalExportarWhats(),
  "copiar-texto": (el) => copiar(el.dataset.texto),
  // orientações
  "ori-adicionar": () => {
    const secs = lerOrientacoes();
    secs.push({ titulo: "Nova seção", texto: "", video: "" });
    estado.config.orientacoes = secs;
    render();
  },
  "ori-remover": (el) => {
    const secs = lerOrientacoes();
    secs.splice(+el.dataset.i, 1);
    estado.config.orientacoes = secs;
    render();
  },
  "ori-mover": (el) => {
    const secs = lerOrientacoes();
    const i = +el.dataset.i, j = i + +el.dataset.d;
    if (j < 0 || j >= secs.length) return;
    [secs[i], secs[j]] = [secs[j], secs[i]];
    estado.config.orientacoes = secs;
    render();
  },
  "ori-salvar": async () => {
    await salvarConfig({
      tituloOrientacoes: $("#ori-titulo").value,
      orientacoes: lerOrientacoes(),
      orientacoesRevisadas: $("#ori-revisado").checked,
    });
    toast("Orientações salvas ✔");
  },
  // config
  "salvar-config": async () => {
    await salvarConfig({
      nomeMedica: $("#cfg-nome").value.trim(),
      whatsapp: $("#cfg-whats").value.trim(),
      linkPlanner: $("#cfg-planner").value.trim(),
      linkAvaliacao: $("#cfg-avaliacao").value.trim(),
      diasAvaliacao: Number($("#cfg-dias").value) || 30,
      diarioFormId: $("#cfg-diario").value,
    });
    toast("Configurações salvas ✔");
  },
  exportar: async () => {
    const dados = await db.exportarTudo(COLECOES);
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `backup-consultorio-${hojeISO()}.json`;
    a.click();
  },
  sair: () => db.sair(),
};

function lerOrientacoes() {
  return [...document.querySelectorAll(".ori-secao")].map((el) => ({
    titulo: el.querySelector(".ori-t").value,
    texto: el.querySelector(".ori-x").value,
    video: el.querySelector(".ori-v").value.trim(),
  }));
}

async function salvarConfig(parcial) {
  const atual = { ...estado.config };
  delete atual.id;
  await db.definir("config", "publico", { ...atual, ...parcial });
}

// ======================= Eventos =======================
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-acao]");
  if (!el) return;
  const fn = ACOES[el.dataset.acao];
  if (fn) {
    e.preventDefault();
    Promise.resolve(fn(el, e)).catch((err) => {
      console.error(err);
      toast("Ops, algo deu errado: " + (err.message || err));
    });
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#modal").hidden) fecharModal();
});

document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.fb && rascunhoForm) {
    const c = rascunhoForm.campos[+t.dataset.i];
    if (t.dataset.fb === "opcoes") c.opcoes = t.value.split("\n").map((s) => s.trim()).filter(Boolean);
    else if (t.dataset.fb === "obrigatorio") c.obrigatorio = t.checked;
    else if (t.dataset.fb !== "tipo") c[t.dataset.fb] = t.value;
  }
  if (t.id === "busca-pac") {
    estado.buscaPac = t.value;
    const pos = t.selectionStart;
    render();
    const n = $("#busca-pac");
    n.focus();
    n.setSelectionRange(pos, pos);
  }
  if (t.id === "busca-resp") {
    estado.filtroResp.busca = t.value;
    const pos = t.selectionStart;
    render();
    const n = $("#busca-resp");
    n.focus();
    n.setSelectionRange(pos, pos);
  }
});

document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.fb === "tipo" && rascunhoForm) {
    lerCabecalhoConstrutor();
    const c = rascunhoForm.campos[+t.dataset.i];
    c.tipo = t.value;
    if (TEM_OPCOES.includes(c.tipo) && !(c.opcoes || []).length) c.opcoes = ["Opção 1", "Opção 2"];
    renderConstrutor();
  }
  if (t.dataset.fb === "obrigatorio" && rascunhoForm) rascunhoForm.campos[+t.dataset.i].obrigatorio = t.checked;
  if (t.id === "filtro-form") { estado.filtroResp.form = t.value; render(); }
  if (t.id === "so-novas") { estado.filtroResp.soNovas = t.checked; render(); }
  if (t.id === "importar" && t.files[0]) {
    if (!(await confirmar("Restaurar este backup? Os itens com o mesmo código serão substituídos."))) return;
    try {
      const dados = JSON.parse(await t.files[0].text());
      await db.importarTudo(dados);
      toast("Backup restaurado ✔");
    } catch (err) {
      toast("Arquivo inválido");
    }
  }
});

// Arrastar e soltar no kanban
let arrastando = null;
document.addEventListener("dragstart", (e) => {
  const card = e.target.closest?.(".card");
  if (!card) return;
  arrastando = card.dataset.id;
  card.classList.add("arrastando");
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", arrastando);
});
document.addEventListener("dragend", (e) => {
  e.target.closest?.(".card")?.classList.remove("arrastando");
  document.querySelectorAll(".coluna.alvo").forEach((c) => c.classList.remove("alvo"));
});
document.addEventListener("dragover", (e) => {
  // rola o kanban sozinho quando o card chega perto da borda
  const kb = arrastando && $(".kanban");
  if (kb) {
    const r = kb.getBoundingClientRect();
    if (e.clientX > r.right - 80) kb.scrollLeft += 18;
    else if (e.clientX < r.left + 80) kb.scrollLeft -= 18;
  }
  const col = e.target.closest?.(".coluna");
  if (!col || !arrastando) return;
  e.preventDefault();
  document.querySelectorAll(".coluna.alvo").forEach((c) => c !== col && c.classList.remove("alvo"));
  col.classList.add("alvo");
});
document.addEventListener("drop", async (e) => {
  const col = e.target.closest?.(".coluna");
  if (!col || !arrastando) return;
  e.preventDefault();
  const id = arrastando;
  arrastando = null;
  await moverEtapa(id, col.dataset.etapa);
});

// Login
$("#form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const erro = $("#login-erro");
  erro.textContent = "";
  try {
    await db.entrar($("#login-email").value.trim(), $("#login-senha").value);
  } catch (err) {
    erro.textContent = "E-mail ou senha incorretos.";
  }
});
$("#esqueci").addEventListener("click", async (e) => {
  e.preventDefault();
  const email = $("#login-email").value.trim();
  if (!email) return ($("#login-erro").textContent = "Digite seu e-mail acima primeiro.");
  try {
    await db.redefinirSenha(email);
    $("#login-erro").textContent = "Enviamos um link para redefinir a senha no seu e-mail.";
  } catch {
    $("#login-erro").textContent = "Não foi possível enviar o e-mail.";
  }
});

iniciar();
