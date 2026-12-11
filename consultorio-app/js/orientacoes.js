// Página pública de orientações ao paciente
import * as db from "./db.js";
import { esc } from "./campos.js";
import { CONFIG_PADRAO } from "./modelos.js";

const pagina = document.getElementById("pagina");

function idYoutube(url) {
  const m = String(url || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

function video(url) {
  if (!url) return "";
  const id = idYoutube(url);
  if (id)
    return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vídeo" loading="lazy" allowfullscreen></iframe></div>`;
  return `<p><a class="btn btn-sec" href="${esc(url)}" target="_blank" rel="noopener">▶ Assistir vídeo</a></p>`;
}

async function iniciar() {
  await db.iniciar();
  const cfg = { ...CONFIG_PADRAO, ...((await db.obter("config", "publico")) || {}) };
  document.title = cfg.tituloOrientacoes || "Orientações";
  const secoes = cfg.orientacoes || [];
  const diario = cfg.diarioFormId ? new URL(`responder.html?f=${cfg.diarioFormId}`, location.href).href : "";
  const whats = String(cfg.whatsapp || "").replace(/\D/g, "");

  pagina.innerHTML = `
    <div class="cartao-publico">
      ${cfg.nomeMedica ? `<p class="assinatura">${esc(cfg.nomeMedica)}</p>` : ""}
      <h1>${esc(cfg.tituloOrientacoes)}</h1>
      ${secoes.length > 1 ? `<nav class="indice">${secoes.map((s, i) => `<a href="#s${i}">${esc(s.titulo)}</a>`).join("")}</nav>` : ""}
    </div>
    ${secoes.map((s, i) => `
      <section class="cartao-publico" id="s${i}">
        <h2>${esc(s.titulo)}</h2>
        ${video(s.video)}
        <p class="texto">${esc(s.texto).replace(/\n/g, "<br>")}</p>
      </section>`).join("")}
    <div class="cartao-publico centro">
      ${diario ? `<h2>Diário de sintomas</h2><p>Conte como você está entre as consultas — chega direto para mim.</p>
        <p><a class="btn btn-largo" href="${diario}">📝 Preencher o diário</a></p>` : ""}
      ${whats ? `<p><a class="btn btn-sec btn-largo" href="https://wa.me/${whats.length <= 11 ? "55" + whats : whats}" target="_blank" rel="noopener">💬 Falar comigo no WhatsApp</a></p>` : ""}
    </div>`;
}

iniciar().catch((e) => {
  console.error(e);
  pagina.innerHTML = `<div class="cartao-publico centro"><h1>Não foi possível carregar</h1><p>Tente novamente em alguns instantes.</p></div>`;
});
