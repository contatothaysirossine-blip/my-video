import React, { useMemo } from "react";
import {
  AbsoluteFill,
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
import type { Clip, Word } from "./types";

export const END_CARD_FRAMES = Math.round(8.868 * FPS);

// Área do vídeo dentro do reel 9:16
const FRAME_TOP = 470;
const FRAME_H = 1130;
// Centro horizontal do rosto no vídeo original (1024 px de largura)
const FACE_X = 0.465;

const ZOOMS = [1, 1.16, 1.06, 1.22];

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

// ---------- Vídeo com jump cuts + punch-in ----------
const Footage: React.FC<{ clip: Clip }> = ({ clip }) => {
  const segs = useMemo(() => segmentFrames(clip), [clip]);
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        top: FRAME_TOP,
        height: FRAME_H,
        overflow: "hidden",
        backgroundColor: theme.plumDark,
      }}
    >
      {segs.map((s, i) => {
        const zoom = ZOOMS[i % ZOOMS.length];
        const local = frame - s.start;
        // leve "respiração" dentro do corte para nunca ficar parado
        const drift = interpolate(local, [0, s.len], [0, 0.03], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const fade = Math.min(3, Math.floor(s.len / 3));
        return (
          <Sequence key={i} from={s.start} durationInFrames={s.len} layout="none">
            <AbsoluteFill>
              <div
                style={{
                  position: "absolute",
                  height: FRAME_H,
                  width: (FRAME_H * 1024) / 576,
                  left: 540 - FACE_X * ((FRAME_H * 1024) / 576),
                  top: 0,
                  transform: `scale(${zoom + drift})`,
                  transformOrigin: `${FACE_X * 100}% 32%`,
                }}
              >
                <OffthreadVideo
                  src={staticFile("longo.mp4")}
                  startFrom={Math.round(s.from * FPS)}
                  style={{ width: "100%", height: "100%" }}
                  volume={(f) =>
                    interpolate(f, [0, fade, s.len - fade, s.len], [0, 1, 1, 0], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })
                  }
                />
              </div>
            </AbsoluteFill>
          </Sequence>
        );
      })}
      {/* vinheta para integrar o vídeo ao fundo */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${theme.plum} 0%, rgba(72,33,54,0) 9%, rgba(72,33,54,0) 62%, rgba(46,20,34,0.85) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

// ---------- Legendas dinâmicas palavra a palavra ----------
type Chunk = { words: Word[]; s: number; e: number };

const buildChunks = (words: Word[]): Chunk[] => {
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
    if (cur.length && (len > 16 || cur.length >= 3 || (prev && w.s - prev.e > 0.35))) {
      flush();
    }
    cur.push(w);
    if (/[.!?,;:]$/.test(w.w.trim())) flush();
  });
  flush();
  // mantém cada bloco na tela até o próximo começar (sem piscar)
  return chunks.map((c, i) => ({
    ...c,
    e: chunks[i + 1] ? Math.min(chunks[i + 1].s, c.e + 0.6) : c.e + 0.4,
  }));
};

const clean = (w: string) => w.trim().replace(/[.,;:]+$/, "").toUpperCase();

const Captions: React.FC<{ clip: Clip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunks = useMemo(() => buildChunks(clip.words), [clip.words]);
  const emph = useMemo(
    () => new Set((clip.emphasis ?? []).map((e) => e.toUpperCase())),
    [clip.emphasis],
  );
  const chunk = chunks.find((c) => t >= c.s - 0.05 && t < c.e);
  if (!chunk) return null;
  const enter = spring({
    frame: frame - Math.round((chunk.s - 0.05) * fps),
    fps,
    config: { damping: 12, stiffness: 220, mass: 0.6 },
  });
  return (
    <AbsoluteFill
      style={{
        top: 1290,
        height: 300,
        alignItems: "center",
        justifyContent: "center",
        padding: "0 60px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0 34px",
          transform: `scale(${interpolate(enter, [0, 1], [0.7, 1])}) translateY(${interpolate(enter, [0, 1], [30, 0])}px)`,
          opacity: enter,
        }}
      >
        {chunk.words.map((w, i) => {
          const word = clean(w.w);
          const active = t >= w.s - 0.03 && t < (chunk.words[i + 1]?.s ?? chunk.e);
          const said = t >= w.s - 0.03;
          const isEmph = emph.has(word.replace(/[!?"“”]/g, ""));
          const pop = spring({
            frame: frame - Math.round(w.s * fps),
            fps,
            config: { damping: 10, stiffness: 300, mass: 0.5 },
          });
          return (
            <span
              key={i}
              style={{
                fontFamily,
                fontWeight: 900,
                fontSize: isEmph ? 92 : 78,
                lineHeight: 1.12,
                letterSpacing: -1,
                color: active || isEmph ? theme.gold : said ? "#ffffff" : "rgba(255,255,255,0.55)",
                WebkitTextStroke: `9px ${theme.plumDark}`,
                paintOrder: "stroke fill",
                textShadow: `0 8px 24px rgba(0,0,0,0.45)`,
                display: "inline-block",
                transform: active ? `scale(${interpolate(pop, [0, 1], [1, 1.12])}) rotate(${i % 2 ? 1.5 : -1.5}deg)` : "none",
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Título de topo (gancho) ----------
const Hook: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  const words: { t: string; gold: boolean }[] = [];
  parts.forEach((p) => {
    const gold = p.startsWith("*");
    p.replace(/\*/g, "")
      .split(" ")
      .filter(Boolean)
      .forEach((t) => words.push({ t, gold }));
  });
  return (
    <AbsoluteFill style={{ top: 95, height: 360, alignItems: "center", padding: "0 70px" }}>
      <div
        style={{
          fontFamily,
          fontWeight: 600,
          fontSize: 26,
          letterSpacing: 8,
          color: theme.gold,
          marginBottom: 22,
          opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" }),
        }}
      >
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
                fontSize: w.gold ? 70 : 62,
                lineHeight: 1.15,
                color: w.gold ? theme.gold : theme.cream,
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

// ---------- Rodapé: assinatura + barra de progresso ----------
const Footer: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, total], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ top: FRAME_TOP + FRAME_H + 40, alignItems: "center" }}>
      <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 700, fontSize: 46, color: theme.cream }}>
        Flávia Bolzonello
      </div>
      <div
        style={{
          fontFamily,
          fontWeight: 600,
          fontSize: 22,
          letterSpacing: 5,
          color: theme.gold,
          marginTop: 10,
        }}
      >
        PSICANALISTA & TERAPEUTA INTEGRATIVA
      </div>
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 120,
          right: 120,
          height: 8,
          borderRadius: 8,
          background: "rgba(247,239,230,0.15)",
          overflow: "hidden",
        }}
      >
        <div style={{ width: `${p * 100}%`, height: "100%", background: theme.gold, borderRadius: 8 }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Encerramento (vídeo curto) ----------
const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [0, 8], [1.08, 1], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <AbsoluteFill style={{ backgroundColor: theme.plum }}>
      <AbsoluteFill style={{ transform: `scale(${s})` }}>
        <OffthreadVideo src={staticFile("encerramento.mp4")} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          backgroundColor: theme.cream,
          opacity: interpolate(frame, [0, 6], [0.8, 0], { extrapolateRight: "clamp" }),
        }}
      />
    </AbsoluteFill>
  );
};

export const Reel: React.FC<{ clip: Clip }> = ({ clip }) => {
  const total = clipFrames(clip);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 80% at 50% 0%, ${theme.plumLight} 0%, ${theme.plum} 45%, ${theme.plumDark} 100%)`,
      }}
    >
      <Sequence durationInFrames={total}>
        <Footage clip={clip} />
        <Hook text={clip.hook} />
        <Captions clip={clip} />
        <Footer total={total} />
      </Sequence>
      <Sequence from={total} durationInFrames={END_CARD_FRAMES}>
        <EndCard />
      </Sequence>
    </AbsoluteFill>
  );
};
