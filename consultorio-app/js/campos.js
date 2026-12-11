// Renderização e leitura dos campos de formulário
// (usado pelo construtor, pela pré-visualização e pela página do paciente)

export const TIPOS = {
  curto: "Resposta curta",
  longo: "Resposta longa",
  unica: "Múltipla escolha (uma opção)",
  multipla: "Caixas de seleção (várias opções)",
  escala: "Escala de 0 a 10",
  simnao: "Sim / Não",
  data: "Data",
  secao: "Título de seção",
};

export const TEM_OPCOES = ["unica", "multipla"];

export function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

export function renderCampo(c) {
  const id = `c_${c.id}`;
  const obr = c.obrigatorio ? ' <span class="obrig" title="Obrigatório">*</span>' : "";
  const ajuda = c.ajuda ? `<p class="ajuda">${esc(c.ajuda)}</p>` : "";
  if (c.tipo === "secao") {
    return `<div class="campo-secao"><h3>${esc(c.label)}</h3>${ajuda}</div>`;
  }
  let input = "";
  switch (c.tipo) {
    case "curto":
      input = `<input type="text" id="${id}" name="${id}">`;
      break;
    case "longo":
      input = `<textarea id="${id}" name="${id}" rows="4"></textarea>`;
      break;
    case "data":
      input = `<input type="date" id="${id}" name="${id}">`;
      break;
    case "unica":
    case "multipla": {
      const t = c.tipo === "unica" ? "radio" : "checkbox";
      input = `<div class="opcoes">${(c.opcoes || [])
        .map(
          (o) =>
            `<label class="opcao"><input type="${t}" name="${id}" value="${esc(o)}"> <span>${esc(o)}</span></label>`
        )
        .join("")}</div>`;
      break;
    }
    case "simnao":
      input = `<div class="opcoes opcoes-linha">${["Sim", "Não"]
        .map((o) => `<label class="opcao"><input type="radio" name="${id}" value="${o}"> <span>${o}</span></label>`)
        .join("")}</div>`;
      break;
    case "escala":
      input = `<div class="escala">${Array.from({ length: 11 }, (_, i) =>
        `<label class="escala-item"><input type="radio" name="${id}" value="${i}"><span>${i}</span></label>`
      ).join("")}</div><div class="escala-legenda"><span>0 · nada / muito ruim</span><span>10 · muito / ótimo</span></div>`;
      break;
  }
  return `<div class="campo" data-campo="${esc(c.id)}">
    <label class="campo-label" for="${id}">${esc(c.label)}${obr}</label>${ajuda}${input}
  </div>`;
}

export function renderFormulario(form) {
  return (form.campos || []).map(renderCampo).join("");
}

// Lê os valores de um <form>; retorna { valores, faltando: [labels] }
export function lerValores(formEl, campos) {
  const valores = {};
  const faltando = [];
  for (const c of campos) {
    if (c.tipo === "secao") continue;
    const nome = `c_${c.id}`;
    let v;
    if (c.tipo === "multipla") {
      v = [...formEl.querySelectorAll(`[name="${nome}"]:checked`)].map((i) => i.value);
      if (!v.length) v = null;
    } else if (["unica", "simnao", "escala"].includes(c.tipo)) {
      const sel = formEl.querySelector(`[name="${nome}"]:checked`);
      v = sel ? sel.value : null;
    } else {
      const el = formEl.querySelector(`[name="${nome}"]`);
      v = el && el.value.trim() ? el.value.trim() : null;
    }
    if (c.obrigatorio && v == null) faltando.push(c.label);
    valores[c.id] = v;
  }
  return { valores, faltando };
}

export function formatarValor(v, tipo) {
  if (v == null || v === "") return '<span class="vazio">— sem resposta —</span>';
  if (Array.isArray(v)) return v.map(esc).join(", ");
  if (tipo === "data") {
    const [a, m, d] = String(v).split("-");
    return d ? `${d}/${m}/${a}` : esc(v);
  }
  if (tipo === "escala") return `${esc(v)} / 10`;
  return esc(v).replace(/\n/g, "<br>");
}
