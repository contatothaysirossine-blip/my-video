// Uso: node scripts/editor.mjs <legendar|filtrar|filtros|luts> [video] [opções]
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { serializeSrt } from "@remotion/captions";
import { FILTROS, gravarLut } from "./filtros.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AJUDA = `
npm run legendar -- video.mp4    legendas automáticas (aceita --filtro)
npm run filtrar  -- video.mp4 --filtro=cinema
npm run filtros  -- video.mp4    imagem comparando todos os filtros
npm run luts                     exporta os filtros em .cube (pasta luts/)

--filtro=NOME        ${Object.keys(FILTROS).join(", ")}
--intensidade=0-100  força do filtro (padrão 100)
--estilo=NOME        destaque, caixa, limpo (padrão destaque)
--cor=#RRGGBB        cor da palavra falada (padrão #FFD60A)
--posicao=0-100      altura da legenda, 0 = topo (padrão 70)
--palavras=N         máximo de palavras por bloco (padrão 4)
--minusculas         não usa caixa alta
--vocabulario="..."  nomes e marcas, para acertar a grafia
--idioma=pt          pt, en, es... ou auto
--modelo=NOME        modelo do Whisper (padrão large-v3-turbo; small é mais leve)
--refazer            transcreve de novo, descartando correções
--em=SEGUNDOS        momento do vídeo usado na comparação de filtros
`;

const parar = (msg) => {
  console.error(`\n${msg}`);
  process.exit(1);
};
const rodar = (cmd, args, opcoes = {}) => {
  const r = spawnSync(cmd, args, { cwd: RAIZ, stdio: "inherit", ...opcoes });
  if (r.error?.code === "ENOENT")
    parar(`Programa não encontrado: ${cmd}. Instale-o e tente de novo.`);
  if (r.status !== 0)
    parar(`Falhou: ${path.basename(cmd)}${r.stderr ? `\n${r.stderr}` : ""}`);
  return r.stdout?.toString() ?? "";
};
const capturar = (cmd, args) =>
  rodar(cmd, args, { stdio: ["ignore", "pipe", "inherit"] });

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      filtro: { type: "string" },
      intensidade: { type: "string", default: "100" },
      estilo: { type: "string", default: "destaque" },
      cor: { type: "string", default: "#FFD60A" },
      posicao: { type: "string", default: "70" },
      palavras: { type: "string", default: "4" },
      minusculas: { type: "boolean", default: false },
      vocabulario: { type: "string" },
      idioma: { type: "string", default: "pt" },
      modelo: { type: "string", default: "large-v3-turbo" },
      refazer: { type: "boolean", default: false },
      em: { type: "string" },
    },
  });
} catch (e) {
  parar(`${e.message}\n${AJUDA}`);
}
const { values: op, positionals } = args;
const [comando, arquivo] = positionals;

const numero = (nome, min, max) => {
  const n = Number(op[nome]);
  if (!Number.isFinite(n) || n < min || n > max)
    parar(`--${nome} deve ser um número entre ${min} e ${max}.`);
  return n;
};
const intensidade = numero("intensidade", 0, 100) / 100;
if (op.filtro !== undefined && !Object.hasOwn(FILTROS, op.filtro))
  parar(
    `Filtro desconhecido: ${op.filtro}\nOpções: ${Object.keys(FILTROS).join(", ")}`,
  );
if (!["destaque", "caixa", "limpo"].includes(op.estilo))
  parar("--estilo: destaque, caixa ou limpo.");
if (!/^#[0-9a-f]{6}$/i.test(op.cor))
  parar("--cor deve ser no formato #RRGGBB.");

if (comando === "luts") {
  for (const id of Object.keys(FILTROS))
    gravarLut(id, path.join(RAIZ, "luts", `${id}.cube`), intensidade);
  console.log(`${Object.keys(FILTROS).length} filtros em luts/`);
  process.exit(0);
}
if (!["legendar", "filtrar", "filtros"].includes(comando) || !arquivo)
  parar(AJUDA);
if (comando === "filtrar" && !op.filtro)
  parar(`Escolha um filtro com --filtro=NOME\n${AJUDA}`);

const entrada = path.resolve(process.env.INIT_CWD ?? process.cwd(), arquivo);
if (!existsSync(entrada)) parar(`Vídeo não encontrado: ${entrada}`);
const nome = path
  .parse(entrada)
  .name.normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\w-]+/g, "-")
  .toLowerCase();
const pasta = path.join(RAIZ, "public", "projetos", nome);
const saida = path.join(RAIZ, "out");
mkdirSync(pasta, { recursive: true });
mkdirSync(saida, { recursive: true });

// ---------- Leitura do vídeo ----------
const info = JSON.parse(
  capturar("ffprobe", [
    "-v",
    "error",
    "-show_streams",
    "-show_format",
    "-of",
    "json",
    entrada,
  ]),
);
const video = info.streams.find(
  (s) => s.codec_type === "video" && !s.disposition?.attached_pic,
);
if (!video) parar("Este arquivo não tem imagem de vídeo.");
const temAudio = info.streams.some((s) => s.codec_type === "audio");
const hdr = ["arib-std-b67", "smpte2084"].includes(video.color_transfer);
const [fn, fd] = video.avg_frame_rate.split("/").map(Number);
const fpsOriginal = fn && fd ? fn / fd : 30;
const FPS = [
  ["24000/1001"],
  ["24"],
  ["25"],
  ["30000/1001"],
  ["30"],
  ["50"],
  ["60000/1001"],
  ["60"],
].map(([t]) => {
  const [n, d = 1] = t.split("/").map(Number);
  return { t, v: n / d };
});
const fps = FPS.reduce((m, f) =>
  Math.abs(f.v - fpsOriginal) < Math.abs(m.v - fpsOriginal) ? f : m,
);

// Entrega SDR Rec.709, lado menor em até 1080 px. A cor é calculada em 16 bits.
const cadeia = (lut, grao = 0) =>
  [
    hdr &&
      "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.8:peak=4.93:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p10le",
    "scale=w='if(lt(iw,ih),min(1080,iw),-2)':h='if(lt(iw,ih),-2,min(1080,ih))':flags=lanczos+accurate_rnd+full_chroma_int",
    "crop=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1",
    lut && `format=gbrp16le,lut3d=file='${lut}':interp=tetrahedral`,
    `scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int:sws_dither=ed,format=yuv420p`,
    grao && `noise=c0s=${grao}:c0f=t+u`,
    "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv",
  ]
    .filter(Boolean)
    .join(",");

const relativo = (p) => path.relative(RAIZ, p).split(path.sep).join("/");
const preparar = (destino, crf, preset) => {
  let lut;
  if (op.filtro) {
    lut = path.join(pasta, "filtro.cube");
    gravarLut(op.filtro, lut, intensidade, 65);
  }
  const grao = op.filtro
    ? Math.round((FILTROS[op.filtro].grao ?? 0) * intensidade)
    : 0;
  console.log(
    op.filtro
      ? `Aplicando o filtro ${FILTROS[op.filtro].nome}...`
      : "Preparando o vídeo...",
  );
  rodar("ffmpeg", [
    "-v",
    "error",
    "-stats",
    "-y",
    "-i",
    entrada,
    "-map",
    `0:${video.index}`,
    "-map",
    "0:a:0?",
    "-vf",
    `fps=${fps.t},${cadeia(lut && relativo(lut), grao)}`,
    "-c:v",
    "libx264",
    "-crf",
    String(crf),
    "-preset",
    preset,
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "320k",
    "-movflags",
    "+faststart",
    destino,
  ]);
};

const chromeDaNuvem = "/opt/pw-browsers/chromium"; // carrega Google Fonts na nuvem
const remotion = (argumentos) =>
  rodar(process.execPath, [
    path.join(RAIZ, "node_modules", "@remotion", "cli", "remotion-cli.js"),
    ...argumentos,
    ...(existsSync(chromeDaNuvem)
      ? [
          `--browser-executable=${chromeDaNuvem}`,
          "--chrome-mode=chrome-for-testing",
        ]
      : []),
    "--log=warn",
  ]);

// ---------- Comparação de filtros ----------
if (comando === "filtros") {
  const em =
    op.em === undefined
      ? Number(info.format.duration || 0) / 3
      : numero("em", 0, 1e6);
  const opcoes = [
    ["original", "Original"],
    ...Object.entries(FILTROS).map(([id, f]) => [id, f.nome]),
  ];
  for (const [id] of opcoes) {
    const lut = path.join(pasta, "filtro.cube");
    if (id !== "original") gravarLut(id, lut, intensidade, 65);
    rodar("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-ss",
      String(em),
      "-i",
      entrada,
      "-map",
      `0:${video.index}`,
      "-vf",
      cadeia(
        id !== "original" && relativo(lut),
        Math.round((FILTROS[id]?.grao ?? 0) * intensidade),
      ),
      "-frames:v",
      "1",
      path.join(pasta, `filtro-${id}.png`),
    ]);
  }
  const png = capturar("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    path.join(pasta, "filtro-original.png"),
  ])
    .trim()
    .split(",")
    .map(Number);
  const props = path.join(pasta, "filtros.json");
  writeFileSync(
    props,
    JSON.stringify({
      proporcao: png[0] / png[1],
      itens: opcoes.map(([id, rotulo]) => ({
        id,
        rotulo,
        imagem: `projetos/${nome}/filtro-${id}.png`,
      })),
    }),
  );
  const destino = path.join(saida, `${nome}-filtros.png`);
  remotion(["still", "Filtros", destino, `--props=${props}`]);
  console.log(`\nPronto: ${destino}`);
  process.exit(0);
}

if (comando === "filtrar") {
  const destino = path.join(saida, `${nome}-${op.filtro}.mp4`);
  preparar(destino, 16, "slow");
  console.log(`\nPronto: ${destino}`);
  process.exit(0);
}

// ---------- Legendas ----------
if (!temAudio) parar("Este vídeo não tem áudio para transcrever.");
const palavrasPorBloco = numero("palavras", 1, 12);
const posicao = numero("posicao", 0, 100);

const venv = path.join(RAIZ, ".venv");
const python = path.join(
  venv,
  ...(process.platform === "win32"
    ? ["Scripts", "python.exe"]
    : ["bin", "python"]),
);
const temWhisper = () =>
  spawnSync(python, ["-c", "import faster_whisper"]).status === 0;
if (!temWhisper()) {
  console.log("Instalando o transcritor (só na primeira vez)...");
  rodar(process.platform === "win32" ? "python" : "python3", [
    "-m",
    "venv",
    venv,
  ]);
  rodar(python, [
    "-m",
    "pip",
    "install",
    "-q",
    "--disable-pip-version-check",
    "faster-whisper==1.2.1",
    "av<17",
  ]);
}

const agrupar = (palavras) => {
  const blocos = [];
  for (const p of palavras) {
    const atual = blocos.at(-1);
    const ultima = atual?.at(-1);
    const letras = atual?.reduce((n, w) => n + w.texto.length + 1, 0) ?? 0;
    const novo =
      !ultima ||
      atual.length >= palavrasPorBloco ||
      /[.!?…,;:]$/.test(ultima.texto) ||
      p.inicioMs - ultima.fimMs > 600 ||
      letras + p.texto.length > 26;
    if (novo) blocos.push([p]);
    else atual.push(p);
  }
  return blocos;
};

// legendas.json guarda as palavras e pode ser corrigido à mão entre execuções.
const arquivoLegendas = path.join(pasta, "legendas.json");
const origem = statSync(entrada).size;
let legendas = existsSync(arquivoLegendas)
  ? JSON.parse(readFileSync(arquivoLegendas, "utf8"))
  : null;
if (!legendas || legendas.origem !== origem || op.refazer) {
  if (legendas)
    renameSync(arquivoLegendas, path.join(pasta, "legendas.anterior.json"));
  console.log("Transcrevendo a fala...");
  const bruto = path.join(pasta, "palavras.json");
  rodar(python, [
    path.join(RAIZ, "scripts", "transcrever.py"),
    entrada,
    bruto,
    `--modelo=${op.modelo}`,
    `--idioma=${op.idioma}`,
    ...(op.vocabulario ? [`--vocabulario=${op.vocabulario}`] : []),
  ]);
  legendas = { origem, palavras: JSON.parse(readFileSync(bruto, "utf8")) };
  rmSync(bruto);
  if (legendas.palavras.length === 0)
    parar("Nenhuma fala encontrada neste vídeo.");
  writeFileSync(
    arquivoLegendas,
    `{"origem": ${origem}, "palavras": [\n${legendas.palavras.map((p) => "  " + JSON.stringify(p)).join(",\n")}\n]}\n`,
  );
} else {
  console.log("Usando as legendas já salvas (--refazer transcreve de novo).");
}

const blocos = agrupar(legendas.palavras);
const base = path.join(pasta, "base.mp4");
preparar(base, 12, "fast");
const [largura, altura, quadros] = capturar("ffprobe", [
  "-v",
  "error",
  "-select_streams",
  "v:0",
  "-show_entries",
  "stream=width,height,nb_frames",
  "-of",
  "csv=p=0",
  base,
])
  .trim()
  .split(",")
  .map(Number);

const props = path.join(pasta, "projeto.json");
writeFileSync(
  props,
  JSON.stringify({
    video: `projetos/${nome}/base.mp4`,
    largura,
    altura,
    quadros,
    fps: fps.v,
    blocos,
    posicao,
    estilo: op.estilo,
    cor: op.cor,
    caixaAlta: !op.minusculas,
  }),
);
const destino = path.join(saida, `${nome}-legendado.mp4`);
console.log("Renderizando...");
remotion([
  "render",
  "Legendas",
  destino,
  `--props=${props}`,
  "--crf=16",
  "--jpeg-quality=96",
  "--color-space=bt709",
  "--audio-bitrate=320k",
]);
writeFileSync(
  path.join(saida, `${nome}.srt`),
  serializeSrt({
    lines: blocos.map((b) =>
      b.map((p, i) => ({
        text: (i ? " " : "") + p.texto,
        startMs: p.inicioMs,
        endMs: p.fimMs,
        timestampMs: null,
        confidence: null,
      })),
    ),
  }),
);
console.log(
  `\nPronto: ${destino}\nLegenda separada: ${path.join(saida, `${nome}.srt`)}\nPara corrigir palavras: ${arquivoLegendas}`,
);
