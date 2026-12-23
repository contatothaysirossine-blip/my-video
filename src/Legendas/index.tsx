import { loadFont } from "@remotion/google-fonts/Montserrat";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { zColor } from "@remotion/zod-types";

const { fontFamily } = loadFont("normal", {
  weights: ["800"],
  subsets: ["latin", "latin-ext"],
});

const palavraSchema = z.object({
  texto: z.string(),
  inicioMs: z.number(),
  fimMs: z.number(),
});

export const legendasSchema = z.object({
  video: z.string().nullable(),
  largura: z.number(),
  altura: z.number(),
  fps: z.number(),
  quadros: z.number(),
  estilo: z.enum(["destaque", "caixa", "limpo"]),
  cor: zColor(),
  caixaAlta: z.boolean(),
  posicao: z.number().min(0).max(100),
  blocos: z.array(z.array(palavraSchema)),
});

type Props = z.infer<typeof legendasSchema>;
type Palavra = z.infer<typeof palavraSchema>;

export const legendasMetadata: CalculateMetadataFunction<Props> = ({
  props,
}) => ({
  width: props.largura,
  height: props.altura,
  fps: props.fps,
  durationInFrames: props.quadros,
});

const textoSobre = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111111" : "#FFFFFF";
};

const Bloco: React.FC<
  { palavras: Palavra[] } & Pick<
    Props,
    "estilo" | "cor" | "caixaAlta" | "posicao"
  >
> = ({ palavras, estilo, cor, caixaAlta, posicao }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const agoraMs = palavras[0].inicioMs + (frame / fps) * 1000;
  const entrada = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: Math.round(fps * 0.16),
  });

  // Palavras longas diminuem a letra para nunca sair do quadro.
  const maior = Math.max(...palavras.map((p) => p.texto.length));
  const tamanho = Math.min(
    Math.min(width, height) * 0.078,
    (width * 0.82) / (maior * 0.8),
  );
  // A palavra ativa é a última que já começou, para não piscar nas pausas.
  const ativa = palavras.reduce(
    (atual, p, i) => (p.inicioMs <= agoraMs + 1 ? i : atual),
    0,
  );

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: `${posicao}%`,
          left: "9%",
          width: "82%",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: tamanho * 0.28,
          rowGap: tamanho * 0.12,
          fontFamily,
          fontWeight: 800,
          fontSize: tamanho,
          lineHeight: 1.15,
          color: "#FFFFFF",
          textTransform: caixaAlta ? "uppercase" : "none",
          opacity: interpolate(entrada, [0, 1], [0.3, 1]),
          transform: `translateY(-50%) scale(${interpolate(entrada, [0, 1], [estilo === "limpo" ? 1 : 0.92, 1])})`,
        }}
      >
        {palavras.map((p, i) => {
          const falada = i === ativa && estilo !== "limpo";
          const caixa = falada && estilo === "caixa";
          return (
            <span
              key={i}
              style={{
                position: "relative",
                color: caixa ? textoSobre(cor) : falada ? cor : undefined,
                paintOrder: "stroke",
                WebkitTextStroke: caixa
                  ? undefined
                  : `${tamanho * 0.12}px rgba(0,0,0,0.85)`,
                textShadow: caixa
                  ? undefined
                  : `0 ${tamanho * 0.05}px ${tamanho * 0.2}px rgba(0,0,0,0.45)`,
              }}
            >
              {caixa ? (
                <span
                  style={{
                    position: "absolute",
                    inset: `${-tamanho * 0.02}px ${-tamanho * 0.13}px`,
                    borderRadius: tamanho * 0.18,
                    backgroundColor: cor,
                  }}
                />
              ) : null}
              <span style={{ position: "relative" }}>{p.texto}</span>
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Legendas: React.FC<Props> = ({ video, blocos, ...visual }) => {
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{ background: "linear-gradient(160deg, #2b3a55, #11151f)" }}
    >
      {video ? <OffthreadVideo src={staticFile(video)} /> : null}
      {blocos.map((palavras, i) => {
        const inicio = Math.round((palavras[0].inicioMs / 1000) * fps);
        const proximo = blocos[i + 1]
          ? Math.round((blocos[i + 1][0].inicioMs / 1000) * fps)
          : durationInFrames;
        // Fica 0,4 s a mais na tela, sem invadir o bloco seguinte.
        const fim = Math.min(
          proximo,
          Math.round((palavras[palavras.length - 1].fimMs / 1000 + 0.4) * fps),
        );
        if (inicio >= durationInFrames) return null;
        return (
          <Sequence
            key={i}
            from={inicio}
            durationInFrames={Math.max(1, fim - inicio)}
          >
            <Bloco palavras={palavras} {...visual} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
