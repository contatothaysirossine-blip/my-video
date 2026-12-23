// Filtros de cor próprios, calculados em Oklab (espaço perceptual) e exportados
// como LUT 3D (.cube), compatível com FFmpeg, Premiere, DaVinci e CapCut.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// contraste: curva em S | sombras: levanta os pretos | brancos: teto das luzes
// temp: + quente / - frio | tomSombras e tomLuzes: [a, b] em Oklab (a+ magenta, b+ amarelo)
// verdes / azuis: multiplicador de saturação só dessas cores | grao: 0 a 10
export const FILTROS = {
  natural: {
    nome: "Natural",
    contraste: 0.18,
    saturacao: 1.06,
    exposicao: 0.03,
  },
  luminoso: {
    nome: "Luminoso",
    contraste: 0.08,
    exposicao: 0.22,
    saturacao: 1.02,
    temp: 0.015,
    sombras: 0.015,
    verdes: 0.85,
  },
  pele: {
    nome: "Pele",
    contraste: 0.1,
    exposicao: 0.1,
    saturacao: 0.98,
    temp: 0.03,
    tomLuzes: [0.006, 0.006],
    verdes: 0.75,
    azuis: 0.85,
  },
  dourado: {
    nome: "Dourado",
    contraste: 0.2,
    exposicao: 0.06,
    saturacao: 1.05,
    temp: 0.05,
    tomLuzes: [0.004, 0.012],
    verdes: 0.8,
  },
  cinema: {
    nome: "Cinema",
    contraste: 0.32,
    saturacao: 0.98,
    tomSombras: [-0.02, -0.022],
    tomLuzes: [0.008, 0.02],
    verdes: 0.7,
    grao: 3,
  },
  editorial: {
    nome: "Editorial",
    contraste: 0.16,
    saturacao: 0.78,
    sombras: 0.055,
    brancos: 0.97,
    tomSombras: [-0.003, -0.006],
    tomLuzes: [0.003, 0.006],
    verdes: 0.7,
    grao: 2,
  },
  analogico: {
    nome: "Analógico",
    contraste: 0.2,
    exposicao: 0.08,
    saturacao: 0.92,
    sombras: 0.04,
    brancos: 0.98,
    temp: 0.03,
    tomSombras: [-0.01, 0.002],
    tomLuzes: [0.006, 0.014],
    verdes: 0.75,
    azuis: 0.85,
    grao: 5,
  },
  vintage: {
    nome: "Vintage",
    contraste: 0.12,
    saturacao: 0.76,
    sombras: 0.1,
    brancos: 0.94,
    temp: 0.05,
    tomSombras: [0.01, -0.008],
    tomLuzes: [0.004, 0.028],
    azuis: 0.7,
    grao: 6,
  },
  cafe: {
    nome: "Café",
    contraste: 0.26,
    exposicao: -0.03,
    saturacao: 0.72,
    sombras: 0.03,
    temp: 0.05,
    tomSombras: [0.008, 0.012],
    tomLuzes: [0.004, 0.014],
    verdes: 0.45,
    azuis: 0.45,
    grao: 3,
  },
  nordico: {
    nome: "Nórdico",
    contraste: 0.14,
    exposicao: 0.12,
    saturacao: 0.8,
    sombras: 0.02,
    temp: -0.045,
    tomSombras: [-0.004, -0.01],
    verdes: 0.6,
  },
  vibrante: {
    nome: "Vibrante",
    contraste: 0.28,
    exposicao: 0.05,
    saturacao: 1.24,
  },
  noturno: {
    nome: "Noturno",
    contraste: 0.3,
    exposicao: -0.12,
    saturacao: 0.85,
    sombras: 0.02,
    temp: -0.06,
    tomSombras: [-0.006, -0.03],
    tomLuzes: [0, 0.008],
    grao: 4,
  },
  pb: { nome: "P&B", contraste: 0.36, saturacao: 0, grao: 4 },
  "pb-suave": {
    nome: "P&B Suave",
    contraste: 0.08,
    exposicao: 0.06,
    saturacao: 0,
    sombras: 0.07,
    brancos: 0.97,
    tomSombras: [0.001, 0.003],
    tomLuzes: [0.001, 0.005],
    grao: 3,
  },
};

const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => {
  const t = limitar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const paraLinear = (v) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const paraSrgb = (v) =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

const paraOklab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const deOklab = (L, a, b) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

// Peso de uma faixa de matiz (graus Oklab), com bordas suaves.
const faixa = (matiz, centro, largura) => {
  const d = Math.abs(((matiz - centro + 540) % 360) - 180);
  return 1 - suave(largura * 0.4, largura, d);
};

const dentro = (rgb) => rgb.every((v) => v >= -1e-5 && v <= 1 + 1e-5);

export const aplicar = (srgb, f, intensidade = 1) => {
  const {
    contraste = 0,
    exposicao = 0,
    saturacao = 1,
    sombras = 0,
    brancos = 1,
    temp = 0,
  } = f;
  const { tomSombras = [0, 0], tomLuzes = [0, 0], verdes = 1, azuis = 1 } = f;
  const [L0, a0, b0] = paraOklab(srgb.map(paraLinear));

  // Tom: curvas na escala da tela, com inclinação limitada perto do preto para
  // não amplificar ruído. Contraste em S; "sombras" levanta só os pretos.
  let t = limitar(paraSrgb(limitar(L0) ** 3));
  t += exposicao * t * (1 - t);
  t += contraste * (suave(0, 1, t) - t);
  t = (t + sombras * (1 - t) ** 3) * brancos;
  let L = Math.cbrt(paraLinear(t));

  // Cor: saturação seletiva, com pele (matiz ~55) protegida dos excessos.
  const matiz = ((Math.atan2(b0, a0) * 180) / Math.PI + 360) % 360;
  const cromaReal = Math.hypot(a0, b0);
  const temCor = suave(0.01, 0.05, cromaReal);
  let sat = saturacao;
  if (sat > 1) {
    sat =
      1 +
      (sat - 1) *
        (1 - 0.6 * faixa(matiz, 55, 45)) *
        (1 - 0.5 * suave(0.1, 0.25, cromaReal));
  }
  sat *= 1 + (verdes - 1) * temCor * faixa(matiz, 135, 50);
  sat *= 1 + (azuis - 1) * temCor * faixa(matiz, 250, 60);

  // Tons somem no preto e no branco puros, para mantê-los limpos.
  const meio = suave(0, 0.25, L0) * (1 - suave(0.88, 1, L0));
  const pesoLuz = suave(0.3, 0.85, L0);
  const tomA =
    temp * 0.12 + tomSombras[0] * (1 - pesoLuz) + tomLuzes[0] * pesoLuz;
  const tomB =
    temp * 0.5 + tomSombras[1] * (1 - pesoLuz) + tomLuzes[1] * pesoLuz;
  // Tons frios quase não tocam a pele, em qualquer tom de pele.
  const pele = suave(0.01, 0.035, cromaReal) * faixa(matiz, 55, 50);
  let a = a0 * sat + meio * tomA * (tomA < 0 ? 1 - 0.85 * pele : 1);
  let b = b0 * sat + meio * tomB * (tomB < 0 ? 1 - 0.85 * pele : 1);

  L = L0 + (L - L0) * intensidade;
  a = a0 + (a - a0) * intensidade;
  b = b0 + (b - b0) * intensidade;

  // Cor fora do alcance da tela: reduz a saturação em vez de cortar canais.
  let rgb = deOklab(L, a, b);
  if (!dentro(rgb)) {
    let baixo = 0;
    let alto = 1;
    for (let i = 0; i < 18; i++) {
      const k = (baixo + alto) / 2;
      if (dentro(deOklab(L, a * k, b * k))) baixo = k;
      else alto = k;
    }
    rgb = deOklab(L, a * baixo, b * baixo);
  }
  return rgb.map((v) => limitar(paraSrgb(limitar(v))));
};

export const gravarLut = (id, destino, intensidade = 1, n = 33) => {
  const f = FILTROS[id];
  const linhas = [`TITLE "${id}"`, `LUT_3D_SIZE ${n}`];
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++)
        linhas.push(
          aplicar(
            [r, g, b].map((v) => v / (n - 1)),
            f,
            intensidade,
          )
            .map((v) => v.toFixed(6))
            .join(" "),
        );
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, linhas.join("\n") + "\n");
};
