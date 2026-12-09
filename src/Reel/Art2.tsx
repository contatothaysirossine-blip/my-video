import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "./theme";

// Segunda leva de ilustrações animadas (mesma paleta: berinjela, rosa, bege, dourado)
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const rose = "#d98aa8";

const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, fps };
};

// Lâmpada que acende (insight, "cair a ficha")
export const Bulb: React.FC = () => {
  const { frame } = useT();
  const on = interpolate(frame, [18, 24], [0, 1], clamp);
  const flick = frame > 18 && frame < 30 && frame % 4 < 2 ? 0.5 : 1;
  return (
    <svg viewBox="0 0 400 400" style={{ width: 560 }}>
      {[...Array(8)].map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const r1 = 140, r2 = 140 + 40 * on;
        return (
          <line
            key={i}
            x1={200 + Math.cos(a) * r1}
            y1={170 + Math.sin(a) * r1}
            x2={200 + Math.cos(a) * r2}
            y2={170 + Math.sin(a) * r2}
            stroke={rose}
            strokeWidth={10}
            strokeLinecap="round"
            opacity={on * flick}
          />
        );
      })}
      <circle cx={200} cy={170} r={120} fill={theme.gold} opacity={0.25 * on * flick} />
      <path
        d="M200 60 C 130 60, 100 120, 115 170 C 125 205, 160 220, 160 260 L240 260 C 240 220, 275 205, 285 170 C 300 120, 270 60, 200 60 Z"
        fill={on > 0.5 ? theme.goldLight : "#fff"}
        stroke={theme.plum}
        strokeWidth={12}
      />
      <path d="M180 200 L200 170 L220 200" stroke={on > 0.5 ? theme.gold : theme.plumLight} strokeWidth={8} fill="none" />
      <rect x={160} y={265} width={80} height={22} rx={8} fill={theme.plum} />
      <rect x={168} y={292} width={64} height={22} rx={8} fill={theme.plum} />
      <rect x={180} y={319} width={40} height={16} rx={8} fill={theme.plumLight} />
    </svg>
  );
};

// Cadeado que se abre com a chave
export const Lock: React.FC = () => {
  const { frame } = useT();
  const keyIn = interpolate(frame, [0, 25], [-180, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const turn = interpolate(frame, [28, 40], [0, 90], clamp);
  const open = interpolate(frame, [42, 55], [0, 45], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return (
    <svg viewBox="0 0 400 400" style={{ width: 560 }}>
      <path
        d="M140 190 L140 130 C 140 70, 260 70, 260 130 L260 190"
        fill="none"
        stroke={theme.plumLight}
        strokeWidth={26}
        strokeLinecap="round"
        transform={`translate(0 ${-open}) rotate(${-open / 3} 260 190)`}
      />
      <rect x={100} y={185} width={200} height={170} rx={28} fill={theme.plum} />
      <circle cx={200} cy={255} r={20} fill={theme.cream} />
      <rect x={192} y={262} width={16} height={40} rx={6} fill={theme.cream} />
      <g transform={`translate(${keyIn} 0) rotate(${turn} 200 270)`}>
        <rect x={60} y={262} width={140} height={16} rx={6} fill={theme.gold} />
        <circle cx={50} cy={270} r={34} fill="none" stroke={theme.gold} strokeWidth={14} />
        <rect x={160} y={278} width={14} height={18} fill={theme.gold} />
      </g>
    </svg>
  );
};

// Balança que oscila e encontra o equilíbrio
export const Scale: React.FC = () => {
  const { frame } = useT();
  const ang = Math.sin(frame / 8) * 18 * Math.exp(-frame / 45);
  const rad = (ang * Math.PI) / 180;
  const lx = 200 - Math.cos(rad) * 130, ly = 110 - Math.sin(rad) * 130;
  const rx = 200 + Math.cos(rad) * 130, ry = 110 + Math.sin(rad) * 130;
  const pan = (x: number, y: number, c: string) => (
    <g>
      <line x1={x} y1={y} x2={x - 45} y2={y + 110} stroke={theme.plum} strokeWidth={4} />
      <line x1={x} y1={y} x2={x + 45} y2={y + 110} stroke={theme.plum} strokeWidth={4} />
      <path d={`M${x - 60} ${y + 110} Q ${x} ${y + 160} ${x + 60} ${y + 110} Z`} fill={c} />
    </g>
  );
  return (
    <svg viewBox="0 0 400 400" style={{ width: 600 }}>
      <rect x={190} y={100} width={20} height={240} fill={theme.plum} />
      <path d="M120 360 L280 360 L250 335 L150 335 Z" fill={theme.plum} />
      <line x1={lx} y1={ly} x2={rx} y2={ry} stroke={theme.plum} strokeWidth={14} strokeLinecap="round" />
      <circle cx={200} cy={108} r={16} fill={theme.gold} />
      {pan(lx, ly, rose)}
      {pan(rx, ry, theme.gold)}
    </svg>
  );
};

// Nuvem de chuva que vira sol
export const Weather: React.FC = () => {
  const { frame } = useT();
  const sun = interpolate(frame, [35, 60], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const cloudX = interpolate(frame, [35, 70], [0, 110], clamp);
  return (
    <svg viewBox="0 0 400 360" style={{ width: 620 }}>
      <g opacity={sun} transform={`translate(260 120) scale(${0.5 + sun * 0.5}) rotate(${frame * 1.5})`}>
        {[...Array(10)].map((_, i) => (
          <rect key={i} x={-6} y={-95} width={12} height={30} rx={6} fill={theme.gold} transform={`rotate(${i * 36})`} />
        ))}
        <circle r={58} fill={theme.gold} />
      </g>
      <g transform={`translate(${-cloudX} 0)`} opacity={1 - sun * 0.3}>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 210 + ((frame * 5 + i * 23) % 90);
          return (
            <line key={i} x1={110 + i * 35} y1={y} x2={104 + i * 35} y2={y + 20} stroke={rose} strokeWidth={8} strokeLinecap="round" opacity={1 - sun} />
          );
        })}
        <path
          d="M90 200 C 50 200, 50 140, 95 140 C 100 95, 170 80, 190 125 C 215 95, 275 110, 270 155 C 310 160, 305 200, 270 200 Z"
          fill={theme.plum}
        />
      </g>
    </svg>
  );
};

// Flor que desabrocha
export const Flower: React.FC = () => {
  const { frame, fps } = useT();
  const stem = interpolate(frame, [0, 25], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <svg viewBox="0 0 400 400" style={{ width: 560 }}>
      <path d="M200 380 C 200 320, 190 270, 200 200" stroke="#6f8f55" strokeWidth={12} fill="none" strokeDasharray={190} strokeDashoffset={190 * (1 - stem)} strokeLinecap="round" />
      <path d="M198 300 C 160 270, 130 290, 140 300 C 160 310, 185 310, 198 300 Z" fill="#88a96a" opacity={stem} />
      {[...Array(6)].map((_, i) => {
        const p = spring({ frame: frame - 20 - i * 3, fps, config: { damping: 10 } });
        return (
          <ellipse
            key={i}
            cx={200}
            cy={150}
            rx={32}
            ry={62 * p}
            fill={i % 2 ? rose : theme.plumLight}
            transform={`rotate(${i * 60 + frame * 0.3} 200 200)`}
          />
        );
      })}
      <circle cx={200} cy={200} r={30 * spring({ frame: frame - 30, fps })} fill={theme.gold} />
    </svg>
  );
};

// Casa com coração (família, lar)
export const House: React.FC = () => {
  const { frame, fps } = useT();
  const pop = spring({ frame, fps, config: { damping: 12 } });
  const heart = spring({ frame: frame - 18, fps, config: { damping: 8 } });
  const beat = 1 + Math.sin(frame / 5) * 0.06;
  return (
    <svg viewBox="0 0 400 400" style={{ width: 560, transform: `scale(${pop})` }}>
      <path d="M60 190 L200 70 L340 190" fill="none" stroke={theme.plum} strokeWidth={22} strokeLinejoin="round" strokeLinecap="round" />
      <rect x={95} y={185} width={210} height={170} rx={10} fill={theme.plum} />
      <rect x={265} y={85} width={30} height={70} fill={theme.plum} />
      <g transform={`translate(200 265) scale(${heart * beat})`}>
        <path d="M0 40 C -60 0, -60 -50, -25 -50 C -8 -50, 0 -35, 0 -28 C 0 -35, 8 -50, 25 -50 C 60 -50, 60 0, 0 40 Z" fill={rose} />
      </g>
    </svg>
  );
};

// Espelho (olhar para si mesma)
export const Mirror: React.FC = () => {
  const { frame } = useT();
  const shine = interpolate(frame % 60, [0, 30], [-120, 160], clamp);
  return (
    <svg viewBox="0 0 400 400" style={{ width: 520 }}>
      <defs>
        <clipPath id="mirror">
          <ellipse cx={200} cy={180} rx={110} ry={145} />
        </clipPath>
      </defs>
      <ellipse cx={200} cy={180} rx={128} ry={163} fill={theme.gold} />
      <ellipse cx={200} cy={180} rx={110} ry={145} fill="#efe3ea" />
      <g clipPath="url(#mirror)">
        <circle cx={200} cy={150} r={45} fill={theme.plumLight} opacity={0.5} />
        <path d="M120 330 C 120 240, 280 240, 280 330 Z" fill={theme.plumLight} opacity={0.5} />
        <rect x={shine} y={0} width={40} height={400} fill="#fff" opacity={0.6} transform="skewX(-20)" />
      </g>
      <rect x={185} y={340} width={30} height={40} fill={theme.gold} />
      <rect x={140} y={375} width={120} height={16} rx={8} fill={theme.plum} />
    </svg>
  );
};

// Duas mãos que se aproximam
export const Hands: React.FC = () => {
  const { frame } = useT();
  const d = interpolate(frame, [0, 40], [90, 6], { ...clamp, easing: Easing.out(Easing.cubic) });
  const glow = interpolate(frame, [38, 50], [0, 1], clamp);
  const hand = (flip: boolean, c: string) => (
    <g transform={flip ? `translate(400 0) scale(-1 1) translate(${d} 0)` : `translate(${-d} 0)`}>
      <path d="M0 230 L120 230 C 150 230, 170 215, 185 200 L190 195 C 196 188, 188 178, 178 182 L150 200" fill="none" stroke={c} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M0 255 L130 255 C 160 255, 180 240, 190 228" fill="none" stroke={c} strokeWidth={30} strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 400 400" style={{ width: 660 }}>
      <circle cx={200} cy={210} r={60 * glow} fill={theme.gold} opacity={0.3} />
      {hand(false, theme.plum)}
      {hand(true, rose)}
      <path
        d="M200 150 C 180 130, 160 150, 200 175 C 240 150, 220 130, 200 150 Z"
        fill={theme.gold}
        transform={`translate(0 ${-20 * glow}) scale(1)`}
        opacity={glow}
      />
    </svg>
  );
};
