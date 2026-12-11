// Página pública: o paciente responde ao formulário
import * as db from "./db.js";
import { esc, renderFormulario, lerValores } from "./campos.js";

const pagina = document.getElementById("pagina");
const params = new URLSearchParams(location.search);

function mensagem(titulo, texto) {
  pagina.innerHTML = `<div class="cartao-publico centro"><h1>${titulo}</h1><p>${texto}</p></div>`;
}

async function iniciar() {
  await db.iniciar();
  let link = null;
  let formId = params.get("f");
  const token = params.get("l");

  if (token) {
    link = await db.obter("links", token);
    if (!link) return mensagem("Link não encontrado", "Confira se o link foi copiado por inteiro ou peça um novo.");
    if (link.usado) return mensagem("Formulário já respondido 💚", "Recebi suas respostas. Se precisar complementar algo, é só me mandar uma mensagem.");
    formId = link.formId;
  }
  if (!formId) return mensagem("Link incompleto", "Peça um novo link, por favor.");

  let form = null;
  try {
    form = await db.obter("formularios", formId);
  } catch {
    form = null;
  }
  if (!form || form.ativo === false)
    return mensagem("Formulário indisponível", "Este formulário não está recebendo respostas no momento.");

  let cfg = {};
  try {
    cfg = (await db.obter("config", "publico")) || {};
  } catch {}
  document.title = form.titulo;

  const ola = link?.primeiroNome ? `<p class="ola">Olá, ${esc(link.primeiroNome)}!</p>` : "";
  const identificacao = link
    ? ""
    : `<div class="campo"><label class="campo-label" for="id-nome">Seu nome completo <span class="obrig">*</span></label><input id="id-nome" autocomplete="name" required></div>
       <div class="campo"><label class="campo-label" for="id-tel">Seu WhatsApp (com DDD)</label><input id="id-tel" inputmode="tel" autocomplete="tel"></div>`;

  pagina.innerHTML = `
    <div class="cartao-publico">
      ${cfg.nomeMedica ? `<p class="assinatura">${esc(cfg.nomeMedica)}</p>` : ""}
      ${ola}
      <h1>${esc(form.titulo)}</h1>
      ${form.descricao ? `<p class="descricao">${esc(form.descricao).replace(/\n/g, "<br>")}</p>` : ""}
      <form id="form-resp" novalidate>
        ${identificacao}
        ${renderFormulario(form)}
        <p id="erro" class="erro" role="alert"></p>
        <button class="btn btn-largo" type="submit">Enviar respostas</button>
        <p class="privacidade">🔒 Suas respostas são confidenciais e só podem ser vistas pela sua médica.</p>
      </form>
    </div>`;

  document.getElementById("form-resp").addEventListener("submit", async (e) => {
    e.preventDefault();
    const erro = document.getElementById("erro");
    const btn = e.target.querySelector("button[type=submit]");
    const nome = link ? link.primeiroNome || "" : document.getElementById("id-nome").value.trim();
    const tel = link ? "" : document.getElementById("id-tel").value.trim();
    const { valores, faltando } = lerValores(e.target, form.campos);
    if (!link && !nome) faltando.unshift("Seu nome completo");
    if (faltando.length) {
      erro.innerHTML = `Por favor, responda: <b>${faltando.map(esc).join("</b>, <b>")}</b>`;
      return;
    }
    erro.textContent = "";
    btn.disabled = true;
    btn.textContent = "Enviando…";
    try {
      await db.adicionar("respostas", {
        formId: form.id,
        formTitulo: form.titulo,
        linkId: token || null,
        pacienteId: link ? link.pacienteId : null,
        nome,
        telefone: tel,
        campos: form.campos.map((c) => ({ id: c.id, tipo: c.tipo, label: c.label })),
        valores,
        criadoEm: new Date().toISOString(),
        lida: false,
      });
      if (token) await db.atualizar("links", token, { usado: true, usadoEm: new Date().toISOString() });
      window.scrollTo(0, 0);
      mensagem("Respostas enviadas! 💚", "Muito obrigada por dedicar esse tempo. Já recebi tudo por aqui.");
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      btn.textContent = "Enviar respostas";
      erro.textContent = "Não foi possível enviar agora. Verifique sua internet e tente novamente.";
    }
  });
}

iniciar().catch((e) => {
  console.error(e);
  mensagem("Não foi possível carregar", "Tente novamente em alguns instantes.");
});
