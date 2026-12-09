import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fitText } from "@remotion/layout-utils";
import { theme } from "./theme";
import { fontFamily, serif } from "./fonts";
import type { Beat, Clip } from "./types";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rose = "#c2557f"; // rosa mais forte, para destaque sobre o bege

// ---------- Citação: fundo bege, frase surgindo palavra por palavra ----------
// `offset` em frames do reel, para saber o tempo absoluto
export const QuoteScene: React.FC<{ clip: Clip; beat: Beat; offset: number; bubble: React.ReactNode }> = ({
  clip,
  beat,
  offset,
  bubble,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame + offset) / fps;
  const words = clip.words.filter((w) => w.s >= beat.s - 0.05 && w.s < beat.e);
  const emph = new Set((clip.emphasis ?? []).map((e) => e.toUpperCase()));
  const text = words.map((w) => w.w).join(" ");
  // tamanho para caber em até ~5 linhas
  const size = Math.max(62, Math.min(108, Math.sqrt((880 * 1000) / Math.max(1, text.length)) * 0.82));
  const marks = spring({ frame, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, #fffaf4 0%, ${theme.cream} 55%, #ead9c6 100%)` }}>
      <div
        style={{
          position: "absolute",
          top: 230,
          left: 70,
          fontFamily: serif,
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: 300,
          lineHeight: 1,
          color: theme.pink,
          transform: `scale(${marks}) rotate(${(1 - marks) * -30}deg)`,
          transformOrigin: "left top",
        }}
      >
        “
      </div>
      <AbsoluteFill style={{ top: 420, height: 1050, padding: "0 90px", justifyContent: "flex-start" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: `0 ${size * 0.28}px` }}>
          {words.map((w, i) => {
            const p = spring({ frame: Math.round((t - w.s) * fps), fps, config: { damping: 14, stiffness: 200 } });
            const key = w.w.replace(/[.,;:!?…"“”]/g, "").toUpperCase();
            const isE = emph.has(key);
            return (
              <span
                key={i}
                style={{
                  fontFamily: serif,
                  fontStyle: "italic",
                  fontWeight: 700,
                  fontSize: size,
                  lineHeight: 1.22,
                  color: isE ? rose : theme.plum,
                  opacity: t >= w.s - 0.05 ? interpolate(p, [0, 0.5], [0, 1], clamp) : 0.12,
                  transform: `translateY(${t >= w.s - 0.05 ? interpolate(p, [0, 1], [20, 0]) : 0}px)`,
                  display: "inline-block",
                  borderBottom: isE ? `6px solid ${theme.pink}` : "none",
                }}
              >
                {w.w}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 90,
          bottom: 170,
          fontFamily,
          fontWeight: 800,
          fontSize: 28,
          letterSpacing: 6,
          color: theme.plumLight,
        }}
      >
        — FLÁVIA BOLZONELLO
      </div>
      {bubble}
    </AbsoluteFill>
  );
};

// ---------- Checklist ----------
export const ListScene: React.FC<{ beat: Beat; offset: number }> = ({ beat, offset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame + offset) / fps;
  const items = beat.items ?? [];
  const longest = items.reduce((a, b) => (b.t.length > a.length ? b.t : a), "");
  const size = Math.min(70, fitText({ text: longest, withinWidth: 700, fontFamily, fontWeight: "800" }).fontSize);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 40%, #fffaf4 0%, ${theme.cream} 60%, #ead9c6 100%)`,
        padding: "50px 80px",
        justifyContent: "center",
      }}
    >
      {beat.title && (
        <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 700, fontSize: 60, color: theme.plum, marginBottom: 26 }}>
          {beat.title}
        </div>
      )}
      {items.map((it, i) => {
        const p = spring({ frame: Math.round((t - it.at) * fps), fps, config: { damping: 12, stiffness: 200 } });
        const shown = t >= it.at;
        const check = interpolate(Math.round((t - it.at) * fps), [6, 16], [0, 1], clamp);
        const ok = it.ok !== false;
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 30,
              margin: "14px 0",
              opacity: shown ? p : 0.15,
              transform: `translateX(${shown ? interpolate(p, [0, 1], [-60, 0]) : 0}px)`,
            }}
          >
            <svg width={76} height={76} viewBox="0 0 76 76">
              <rect x={4} y={4} width={68} height={68} rx={18} fill={ok ? theme.plum : "#b9a3ad"} />
              {ok ? (
                <path d="M20 39 L33 52 L57 25" stroke={theme.pink} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={60 * (1 - check)} />
              ) : (
                <path d="M24 24 L52 52 M52 24 L24 52" stroke={theme.cream} strokeWidth={9} strokeLinecap="round" strokeDasharray={80} strokeDashoffset={80 * (1 - check)} />
              )}
            </svg>
            <span
              style={{
                fontFamily,
                fontWeight: 800,
                fontSize: size,
                color: theme.plum,
                textDecoration: ok ? "none" : "line-through",
                textDecorationColor: rose,
                textDecorationThickness: 6,
              }}
            >
              {it.t}
            </span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Abertura: título grande no centro ----------
export const OpeningTitle: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const out = interpolate(frame, [44, 52], [1, 0], clamp);
  const words: { t: string; hi: boolean }[] = [];
  text
    .split(/(\*[^*]+\*)/g)
    .filter(Boolean)
    .forEach((p) => {
      const hi = p.startsWith("*");
      p.replace(/\*/g, "").split(" ").filter(Boolean).forEach((t) => words.push({ t, hi }));
    });
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ background: "rgba(46,20,34,0.55)" }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 90px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", gap: "0 30px" }}>
          {words.map((w, i) => {
            const s = spring({ frame: frame - i * 3, fps, config: { damping: 11, stiffness: 220 } });
            return (
              <span
                key={i}
                style={{
                  fontFamily: w.hi ? serif : fontFamily,
                  fontStyle: w.hi ? "italic" : "normal",
                  fontWeight: w.hi ? 700 : 900,
                  fontSize: w.hi ? 112 : 96,
                  lineHeight: 1.12,
                  color: w.hi ? theme.pink : theme.cream,
                  textShadow: "0 10px 40px rgba(0,0,0,0.5)",
                  display: "inline-block",
                  opacity: s,
                  transform: `scale(${Math.min(1, interpolate(s, [0, 1], [0.5, 1]))})`,
                }}
              >
                {w.t}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Cortina diagonal rosa/berinjela ----------
export const Wipe: React.FC = () => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 10], [-2000, 2600], clamp);
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: -400, left: x, width: 900, height: 2800, background: theme.pink, transform: "rotate(18deg)" }} />
      <div style={{ position: "absolute", top: -400, left: x - 500, width: 520, height: 2800, background: theme.plumLight, transform: "rotate(18deg)" }} />
    </AbsoluteFill>
  );
};
