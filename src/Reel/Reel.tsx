import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { theme, FPS } from "./theme";
import { fontFamily, serif } from "./fonts";
import { ArtScene } from "./Art";
import { ListScene, OpeningTitle, QuoteScene, Wipe } from "./Scenes";
import { fitText } from "@remotion/layout-utils";
import type { Beat, Clip, Word } from "./types";

export const END_CARD_FRAMES = Math.round(8.868 * FPS);

const SRC_H = 576; // altura de referência (a largura vem da proporção do vídeo)
const FACE_X = 0.465; // centro do rosto no vídeo original (0–1)
const FACE_Y = 0.3;

// Janela arredondada dos modos "window" e "art"
const WIN = { top: 540, height: 780, radius: 44 };
const BG = "#2e1422"; // berinjela escuro (bordas)

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const segmentFrames = (clip: Clip) => {
  let acc = 0;
  return clip.segments.map((s) => {
    const len = Math.round((s.to - s.from) * FPS);
    const out = { ...s, start: acc, len };
    acc += len;
    return out;
  });
};

export const clipFrames = (clip: Clip) =>
  segmentFrames(clip).reduce((a, s) => a + s.len, 0);

// ---------- Áudio: jump cuts sem pausas, com micro-fades ----------
const SpeechAudio: React.FC<{ clip: Clip }> = ({ clip }) => {
  const segs = useMemo(() => segmentFrames(clip), [clip]);
  return (
    <>
      {segs.map((s, i) => {
        const fade = Math.min(2, Math.floor(s.len / 3));
        return (
          <Sequence key={i} from={s.start} durationInFrames={s.len} layout="none">
            <Audio
              src={staticFile(clip.source ?? "longo.mp4")}
              startFrom={Math.round(s.from * FPS)}
              volume={(f) =>
                interpolate(f, [0, fade, s.len - fade, s.len], [0, 1, 1, 0], clamp)
              }
            />
          </Sequence>
        );
      })}
    </>
  );
};

// ---------- Imagem da Flávia, enquadrada num retângulo ----------
// `offset` = frame do reel em que o componente começa (para alinhar os jump cuts)
const Footage: React.FC<{
  clip: Clip;
  offset: number;
  w: number;
  h: number;
  baseScale: number;
  punch: boolean;
}> = ({ clip, offset, w, h, baseScale, punch }) => {
  const segs = useMemo(() => segmentFrames(clip), [clip]);
  const frame = useCurrentFrame() + offset;
  const vw = SRC_H * (clip.aspect ?? 1024 / 576) * baseScale;
  const vh = SRC_H * baseScale;
  const left = Math.min(0, Math.max(w - vw, w / 2 - FACE_X * vw));
  const top = Math.min(0, Math.max(h - vh, h * 0.36 - FACE_Y * vh));
  return (
    <AbsoluteFill style={{ width: w, height: h, overflow: "hidden" }}>
      {segs.map((s, i) => {
        if (s.start + s.len <= offset - 1) return null;
        const local = frame - s.start;
        const z = punch ? [1, 1.14, 1.05, 1.2][i % 4] : 1;
        const drift = interpolate(local, [0, s.len], [0, 0.035], clamp);
        return (
          <Sequence key={i} from={s.start - offset} durationInFrames={s.len} layout="none">
            <div
              style={{
                position: "absolute",
                width: vw,
                height: vh,
                left,
                top,
                transform: `scale(${z + drift})`,
                transformOrigin: `${FACE_X * 100}% ${FACE_Y * 100}%`,
              }}
            >
              <OffthreadVideo
                src={staticFile(clip.source ?? "longo.mp4")}
                startFrom={Math.round(s.from * FPS)}
                muted
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Legenda: blocos curtos ----------
type Chunk = { words: Word[]; s: number; e: number };

const buildChunks = (words: Word[], maxChars: number, maxWords: number): Chunk[] => {
  const chunks: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) {
      chunks.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e });
      cur = [];
    }
  };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const len = cur.map((c) => c.w.trim()).join(" ").length + w.w.trim().length;
    if (cur.length && (len > maxChars || cur.length >= maxWords || (prev && w.s - prev.e > 0.35))) {
      flush();
    }
    cur.push(w);
    if (/[.!?;:]$/.test(w.w.trim())) flush();
  });
  flush();
  return chunks.map((c, i) => ({
    ...c,
    e: chunks[i + 1] ? Math.min(chunks[i + 1].s, c.e + 0.7) : c.e + 0.5,
  }));
};

// Legenda dos modos com janela: frase curta, dourada, embaixo da janela
const WindowCaption: React.FC<{ clip: Clip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunks = useMemo(() => buildChunks(clip.words, 24, 5), [clip.words]);
  const chunk = chunks.find((c) => t >= c.s - 0.05 && t < c.e);
  if (!chunk) return null;
  const enter = spring({
    frame: frame - Math.round((chunk.s - 0.05) * fps),
    fps,
    config: { damping: 14, stiffness: 240, mass: 0.6 },
  });
  return (
    <AbsoluteFill
      style={{
        top: WIN.top + WIN.height + 46,
        height: 330,
        alignItems: "center",
        justifyContent: "flex-start",
        padding: "0 70px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0 20px",
          transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
          opacity: enter,
        }}
      >
        {chunk.words.map((w, i) => {
          const said = t >= w.s - 0.03;
          const pop = spring({ frame: frame - Math.round(w.s * fps), fps, config: { damping: 11, stiffness: 320 } });
          return (
            <span
              key={i}
              style={{
                fontFamily,
                fontWeight: 900,
                fontSize: 78,
                lineHeight: 1.15,
                letterSpacing: -1.5,
                color: said ? theme.pink : theme.pinkDim,
                textShadow: "0 6px 20px rgba(0,0,0,0.6)",
                display: "inline-block",
                transform: `scale(${said ? interpolate(pop, [0, 1], [0.85, 1]) : 0.85})`,
              }}
            >
              {w.w.trim()}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Palavra gigante no modo rosto (uma por vez)
const BigWord: React.FC<{ clip: Clip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const idx = clip.words.findIndex(
    (w, i) => t >= w.s - 0.03 && t < Math.min(clip.words[i + 1]?.s ?? w.e + 0.5, w.e + 0.5),
  );
  if (idx < 0) return null;
  const w = clip.words[idx];
  const word = w.w.trim().replace(/[.,;:!?…"“”]+/g, "").toUpperCase();
  if (!word) return null;
  const emph = (clip.emphasis ?? []).map((e) => e.toUpperCase()).includes(word);
  const pop = spring({ frame: frame - Math.round(w.s * fps), fps, config: { damping: 9, stiffness: 400, mass: 0.5 } });
  // mede a largura real da palavra: nunca passa de ~76% da tela (sobra margem para o zoom do "pop")
  const fitted = fitText({ text: word, withinWidth: 820, fontFamily, fontWeight: "900", letterSpacing: "-2px" }).fontSize;
  const size = Math.min(emph ? 200 : 170, fitted);
  return (
    <AbsoluteFill style={{ top: 1080, height: 340, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          fontFamily,
          fontWeight: 900,
          fontSize: size,
          letterSpacing: -2,
          lineHeight: 1,
          whiteSpace: "nowrap",
          color: emph ? theme.pink : theme.cream,
          WebkitTextStroke: `${Math.round(size / 16)}px ${theme.plumDark}`,
          paintOrder: "stroke fill",
          textShadow: "0 12px 40px rgba(0,0,0,0.55)",
          transform: `scale(${Math.min(1.04, interpolate(pop, [0, 1], [0.6, 1]))})`,
          opacity: interpolate(pop, [0, 0.4], [0, 1], clamp),
        }}
      >
        {word}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Título (gancho) no topo dos modos com janela ----------
const Hook: React.FC<{ text: string; show: boolean }> = ({ text, show }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words: { t: string; gold: boolean }[] = [];
  text
    .split(/(\*[^*]+\*)/g)
    .filter(Boolean)
    .forEach((p) => {
      const gold = p.startsWith("*");
      p.replace(/\*/g, "")
        .split(" ")
        .filter(Boolean)
        .forEach((t) => words.push({ t, gold }));
    });
  return (
    <AbsoluteFill
      style={{ top: 150, height: 360, alignItems: "center", padding: "0 70px", opacity: show ? 1 : 0 }}
    >
      <div style={{ fontFamily, fontWeight: 600, fontSize: 26, letterSpacing: 8, color: theme.pink, marginBottom: 22 }}>
        ☕ CHÁ PRA RESTAURAR
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px" }}>
        {words.map((w, i) => {
          const s = spring({ frame: frame - 4 - i * 2, fps, config: { damping: 14, stiffness: 180 } });
          return (
            <span
              key={i}
              style={{
                fontFamily: w.gold ? serif : fontFamily,
                fontStyle: w.gold ? "italic" : "normal",
                fontWeight: w.gold ? 700 : 800,
                fontSize: w.gold ? 72 : 62,
                lineHeight: 1.15,
                color: w.gold ? theme.pink : theme.cream,
                display: "inline-block",
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px)`,
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Uma cena com transição de entrada ----------
const BeatView: React.FC<{ clip: Clip; beat: Beat; index: number; offset: number }> = ({
  clip,
  beat,
  index,
  offset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = index === 0 ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 170 } });
  // alterna o tipo de transição: zoom-in, deslizar lateral, zoom-out
  const kind = index % 3;
  const tx = kind === 1 ? interpolate(enter, [0, 1], [index % 2 ? 1080 : -1080, 0]) : 0;
  const sc =
    kind === 0 ? interpolate(enter, [0, 1], [1.25, 1]) : kind === 2 ? interpolate(enter, [0, 1], [0.8, 1]) : 1;
  const blur = index === 0 ? 0 : interpolate(frame, [0, 6], [14, 0], clamp);

  if (beat.mode === "quote") {
    const bubble = (
      <div
        style={{
          position: "absolute",
          right: 70,
          bottom: 120,
          width: 300,
          height: 300,
          borderRadius: "50%",
          overflow: "hidden",
          boxShadow: `0 0 0 8px ${theme.pink}, 0 20px 50px rgba(46,20,34,0.4)`,
        }}
      >
        <Footage clip={clip} offset={offset} w={300} h={300} baseScale={(300 / SRC_H) * 1.55} punch={false} />
      </div>
    );
    return (
      <AbsoluteFill style={{ transform: `translateX(${tx}px) scale(${sc})`, filter: `blur(${blur}px)` }}>
        <QuoteScene clip={clip} beat={beat} offset={offset} bubble={bubble} />
      </AbsoluteFill>
    );
  }
  if (beat.mode === "face") {
    return (
      <AbsoluteFill style={{ transform: `translateX(${tx}px) scale(${sc})`, filter: `blur(${blur}px)` }}>
        <Footage clip={clip} offset={offset} w={1080} h={1920} baseScale={1920 / SRC_H} punch />
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 70%, rgba(46,20,34,0.65) 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        top: WIN.top,
        height: WIN.height,
        borderRadius: WIN.radius,
        overflow: "hidden",
        transform: `translateX(${tx}px) scale(${sc})`,
        filter: `blur(${blur}px)`,
        boxShadow: `0 0 0 3px rgba(246,196,214,0.45), 0 30px 80px rgba(0,0,0,0.6)`,
      }}
    >
      {beat.mode === "window" ? (
        <Footage clip={clip} offset={offset} w={1080} h={WIN.height} baseScale={(WIN.height / SRC_H) * 1.4} punch={false} />
      ) : beat.mode === "list" ? (
        <ListScene beat={beat} offset={offset} />
      ) : (
        <ArtScene art={beat.art ?? "coracao"} note={beat.note} />
      )}
    </AbsoluteFill>
  );
};

// ---------- Flash curto entre cenas ----------
const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ backgroundColor: theme.cream, opacity: interpolate(frame, [0, 1, 5], [0, 0.5, 0], clamp) }}
    />
  );
};

const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, total], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, background: "rgba(247,239,230,0.12)" }}>
      <div style={{ width: `${p * 100}%`, height: "100%", background: theme.pink }} />
    </div>
  );
};

// ---------- Encerramento (vídeo curto) ----------
const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [0, 10], [1.1, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ backgroundColor: theme.plum }}>
      <AbsoluteFill style={{ transform: `scale(${s})` }}>
        <OffthreadVideo src={staticFile("encerramento.mp4")} />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: theme.cream, opacity: interpolate(frame, [0, 7], [0.85, 0], clamp) }} />
    </AbsoluteFill>
  );
};

const TextLayer: React.FC<{ clip: Clip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const beat = clip.beats.find((b) => t >= b.s && t < b.e) ?? clip.beats[clip.beats.length - 1];
  const isFace = beat.mode === "face";
  if (beat.mode === "quote") return null; // a citação já é a legenda
  if (t < 1.75 && clip.beats[0].mode === "face") {
    return (
      <Sequence durationInFrames={53} layout="none">
        <OpeningTitle text={clip.hook} />
      </Sequence>
    );
  }
  return (
    <>
      <Hook text={clip.hook} show={!isFace} />
      {isFace ? <BigWord clip={clip} /> : <WindowCaption clip={clip} />}
    </>
  );
};

export const Reel: React.FC<{ clip: Clip }> = ({ clip }) => {
  const total = clipFrames(clip);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(110% 70% at 50% 45%, #5a2a45 0%, ${theme.plum} 45%, ${BG} 100%)` }}>
      <Sequence durationInFrames={total}>
        <SpeechAudio clip={clip} />
        {clip.beats.map((b, i) => {
          const from = Math.round(b.s * FPS);
          const to = i === clip.beats.length - 1 ? total : Math.round(b.e * FPS);
          return (
            <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)}>
              <BeatView clip={clip} beat={b} index={i} offset={from} />
              {i > 0 && (i % 4 === 2 ? <Wipe /> : <Flash />)}
            </Sequence>
          );
        })}
        <TextLayer clip={clip} />
        <Progress total={total} />
      </Sequence>
      <Sequence from={total} durationInFrames={END_CARD_FRAMES}>
        <EndCard />
      </Sequence>
    </AbsoluteFill>
  );
};
