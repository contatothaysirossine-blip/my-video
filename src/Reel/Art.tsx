import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { theme } from "./theme";
import { fontFamily, serif } from "./fonts";
import { fitText } from "@remotion/layout-utils";
import { Bulb, Lock, Scale, Weather, Flower, House, Mirror, Hands } from "./Art2";

// Ilustrações vetoriais animadas, nas cores da marca, para os trechos em "janela".
export type ArtName =
  | "coracao" // coração rachado que é restaurado com fio de ouro
  | "aneis" // alianças que se afastam / se aproximam
  | "xicara" // xícara de chá com vapor
  | "perguntas" // pontos de interrogação flutuando
  | "bussola" // bússola girando até achar o norte (sentido)
  | "semente" // broto crescendo
  | "caminho" // estrada que se divide
  | "ampulheta" // tempo passando
  | "lampada" // lâmpada acendendo (insight)
  | "cadeado" // chave abrindo cadeado
  | "balanca" // equilíbrio
  | "tempo" // chuva que vira sol
  | "flor" // flor desabrochando
  | "casa" // lar / família
  | "espelho" // olhar para si mesma
  | "maos"; // mãos que se aproximam

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, fps };
};

const Heart: React.FC = () => {
  const { frame, fps } = useT();
  const beat = 1 + Math.sin(frame / 5) * 0.03;
  const split = interpolate(frame, [0, 20, 45, 70], [0, 26, 26, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const gold = interpolate(frame, [50, 85], [0, 1], clamp);
  const pop = spring({ frame, fps, config: { damping: 12 } });
  const crack = "M200 95 L185 140 L215 175 L180 220 L205 260 L200 300";
  const heart =
    "M200 300 C 120 240, 40 190, 40 120 C 40 60, 100 30, 145 45 C 175 55, 192 75, 200 95 C 208 75, 225 55, 255 45 C 300 30, 360 60, 360 120 C 360 190, 280 240, 200 300 Z";
  return (
    <svg viewBox="0 0 400 340" style={{ width: 620, transform: `scale(${pop * beat})` }}>
      <defs>
        <clipPath id="l">
          <path d={`M0 0 L200 0 L200 95 ${crack.replace("M200 95", "")} L200 340 L0 340 Z`} />
        </clipPath>
        <clipPath id="r">
          <path d={`M400 0 L200 0 L200 95 ${crack.replace("M200 95", "")} L200 340 L400 340 Z`} />
        </clipPath>
      </defs>
      <g clipPath="url(#l)" transform={`translate(${-split} ${split / 3}) rotate(${-split / 4} 200 300)`}>
        <path d={heart} fill={theme.plum} />
      </g>
      <g clipPath="url(#r)" transform={`translate(${split} ${split / 3}) rotate(${split / 4} 200 300)`}>
        <path d={heart} fill={theme.plumLight} />
      </g>
      <path
        d={crack}
        fill="none"
        stroke={theme.gold}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={260}
        strokeDashoffset={260 * (1 - gold)}
      />
      {gold > 0.95 &&
        [0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2 + frame / 20;
          const r = 170 + ((frame * 2 + i * 13) % 30);
          return (
            <circle
              key={i}
              cx={200 + Math.cos(a) * r}
              cy={170 + Math.sin(a) * r * 0.8}
              r={6}
              fill={theme.gold}
              opacity={0.8}
            />
          );
        })}
    </svg>
  );
};

const Rings: React.FC = () => {
  const { frame } = useT();
  const d = interpolate(frame, [0, 30, 60, 90], [0, 70, 70, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const shine = (frame * 4) % 400;
  return (
    <svg viewBox="0 0 400 300" style={{ width: 680 }}>
      <circle cx={160 - d} cy={150} r={80} fill="none" stroke={theme.gold} strokeWidth={22} />
      <circle cx={240 + d} cy={150} r={80} fill="none" stroke={theme.goldLight} strokeWidth={22} />
      <circle cx={160 - d} cy={150} r={80} fill="none" stroke="#fff" strokeWidth={6} strokeDasharray="30 470" strokeDashoffset={-shine} opacity={0.8} />
    </svg>
  );
};

const Cup: React.FC = () => {
  const { frame, fps } = useT();
  const pop = spring({ frame, fps, config: { damping: 13 } });
  return (
    <svg viewBox="0 0 400 340" style={{ width: 640, transform: `scale(${pop})` }}>
      {[0, 1, 2].map((i) => {
        const o = (frame * 1.5 + i * 25) % 75;
        return (
          <path
            key={i}
            d={`M${150 + i * 45} ${150 - o} q 20 -25 0 -50 q -20 -25 0 -50`}
            fill="none"
            stroke={theme.plumLight}
            strokeWidth={8}
            strokeLinecap="round"
            opacity={interpolate(o, [0, 20, 75], [0, 0.7, 0])}
          />
        );
      })}
      <path d="M90 170 L310 170 C 305 260, 260 300, 200 300 C 140 300, 95 260, 90 170 Z" fill={theme.plum} />
      <path d="M305 190 C 360 185, 365 250, 290 255" fill="none" stroke={theme.plum} strokeWidth={18} />
      <ellipse cx={200} cy={312} rx={150} ry={14} fill={theme.gold} />
      <path d="M180 215 c -12 -16 8 -28 20 -12 c 12 -16 32 -4 20 12 l -20 22 z" fill={theme.gold} />
    </svg>
  );
};

const Questions: React.FC = () => {
  const { frame, fps } = useT();
  const items = [
    { x: 170, y: 250, s: 1.5, c: theme.plum, d: 0 },
    { x: 290, y: 190, s: 1, c: theme.gold, d: 6 },
    { x: 330, y: 290, s: 0.7, c: theme.plumLight, d: 12 },
    { x: 70, y: 150, s: 0.7, c: theme.gold, d: 18 },
  ];
  return (
    <svg viewBox="0 0 400 320" style={{ width: 700 }}>
      {items.map((q, i) => {
        const p = spring({ frame: frame - q.d, fps, config: { damping: 9 } });
        const y = q.y + Math.sin((frame + i * 20) / 10) * 8;
        return (
          <text
            key={i}
            x={q.x}
            y={y}
            fontFamily={serif}
            fontStyle="italic"
            fontWeight={700}
            fontSize={150 * q.s}
            fill={q.c}
            textAnchor="middle"
            transform={`rotate(${Math.sin((frame + i * 9) / 14) * 10} ${q.x} ${y})`}
            opacity={p}
          >
            ?
          </text>
        );
      })}
    </svg>
  );
};

const Compass: React.FC = () => {
  const { frame } = useT();
  const rot = interpolate(frame, [0, 45, 60], [-540, 20, 0], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  return (
    <svg viewBox="0 0 400 400" style={{ width: 600 }}>
      <circle cx={200} cy={200} r={170} fill={theme.cream} stroke={theme.plum} strokeWidth={14} />
      <circle cx={200} cy={200} r={140} fill="none" stroke={theme.gold} strokeWidth={4} strokeDasharray="4 18" />
      {["N", "L", "S", "O"].map((l, i) => (
        <text
          key={l}
          x={200 + Math.sin((i * Math.PI) / 2) * 112}
          y={214 - Math.cos((i * Math.PI) / 2) * 112}
          textAnchor="middle"
          fontFamily={fontFamily}
          fontWeight={900}
          fontSize={36}
          fill={theme.plum}
        >
          {l}
        </text>
      ))}
      <g transform={`rotate(${rot} 200 200)`}>
        <path d="M200 70 L225 200 L175 200 Z" fill={theme.gold} />
        <path d="M200 330 L225 200 L175 200 Z" fill={theme.plum} />
        <circle cx={200} cy={200} r={14} fill={theme.plumDark} />
      </g>
    </svg>
  );
};

const Sprout: React.FC = () => {
  const { frame } = useT();
  const g = interpolate(frame, [0, 50], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const leaf = interpolate(frame, [30, 70], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return (
    <svg viewBox="0 0 400 360" style={{ width: 600 }}>
      <path d="M60 300 Q 200 260 340 300 L340 360 L60 360 Z" fill={theme.plum} />
      <path
        d="M200 290 C 200 230, 190 190, 200 130"
        stroke="#5f7d4a"
        strokeWidth={12}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={170}
        strokeDashoffset={170 * (1 - g)}
      />
      <g transform={`translate(200 150) scale(${leaf})`}>
        <path d="M0 0 C -30 -60, -110 -50, -120 -20 C -80 10, -30 10, 0 0 Z" fill="#7a9a5e" />
        <path d="M0 -10 C 30 -80, 110 -70, 115 -40 C 80 -5, 30 0, 0 -10 Z" fill="#8fb06f" />
      </g>
      <circle cx={200} cy={110} r={10 * leaf} fill={theme.gold} />
    </svg>
  );
};

const Path: React.FC = () => {
  const { frame } = useT();
  const g = interpolate(frame, [0, 45], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pick = interpolate(frame, [50, 70], [0, 1], clamp);
  return (
    <svg viewBox="0 0 400 360" style={{ width: 640 }}>
      <path d="M200 360 L200 220" stroke={theme.plum} strokeWidth={40} strokeLinecap="round" />
      <path
        d="M200 230 C 200 160, 90 150, 70 60"
        stroke={theme.plumLight}
        strokeWidth={34}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={260}
        strokeDashoffset={260 * (1 - g)}
        opacity={1 - pick * 0.6}
      />
      <path
        d="M200 230 C 200 160, 310 150, 330 60"
        stroke={theme.gold}
        strokeWidth={34}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={260}
        strokeDashoffset={260 * (1 - g)}
      />
      <circle cx={330} cy={50} r={22 * pick} fill={theme.gold} />
    </svg>
  );
};

const Hourglass: React.FC = () => {
  const { frame } = useT();
  const p = (frame % 90) / 90;
  return (
    <svg viewBox="0 0 300 400" style={{ width: 420 }}>
      <rect x={40} y={20} width={220} height={22} rx={8} fill={theme.plum} />
      <rect x={40} y={358} width={220} height={22} rx={8} fill={theme.plum} />
      <path d="M70 42 C 70 140, 140 170, 150 200 C 160 170, 230 140, 230 42 Z" fill="none" stroke={theme.plum} strokeWidth={8} />
      <path d="M70 358 C 70 260, 140 230, 150 200 C 160 230, 230 260, 230 358 Z" fill="none" stroke={theme.plum} strokeWidth={8} />
      <path d={`M${100 + p * 40} ${60 + p * 110} L${200 - p * 40} ${60 + p * 110} L150 195 Z`} fill={theme.gold} />
      <path d={`M150 ${350 - p * 90} L${95 - p * 0} 352 L205 352 Z`} fill={theme.gold} />
      <line x1={150} y1={200} x2={150} y2={350} stroke={theme.gold} strokeWidth={4} strokeDasharray="6 8" strokeDashoffset={-frame * 3} />
    </svg>
  );
};

const ARTS: Record<ArtName, React.FC> = {
  coracao: Heart,
  aneis: Rings,
  xicara: Cup,
  perguntas: Questions,
  bussola: Compass,
  semente: Sprout,
  caminho: Path,
  ampulheta: Hourglass,
  lampada: Bulb,
  cadeado: Lock,
  balanca: Scale,
  tempo: Weather,
  flor: Flower,
  casa: House,
  espelho: Mirror,
  maos: Hands,
};

// Cena de ilustração com texto "escrito na hora" sobre ela
export const ArtScene: React.FC<{ art: ArtName; note?: string }> = ({ art, note }) => {
  const { frame } = useT();
  const Comp = ARTS[art];
  const chars = note ? Math.floor(interpolate(frame, [8, 8 + note.length * 1.6], [0, note.length], clamp)) : 0;
  const zoom = interpolate(frame, [0, 150], [1, 1.08], clamp);
  // texto escrito sempre em uma linha, dentro da janela com margem
  const noteSize = note
    ? Math.min(74, fitText({ text: note, withinWidth: 880, fontFamily: serif, fontWeight: "700", fontStyle: "italic" } as Parameters<typeof fitText>[0]).fontSize)
    : 74;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 45%, #fffaf4 0%, ${theme.cream} 55%, #ead9c6 100%)`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ transform: `scale(${zoom})`, marginTop: note ? -70 : 0 }}>
        <Comp />
      </div>
      {note && (
        <div
          style={{
            position: "absolute",
            bottom: 50,
            fontFamily: serif,
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: noteSize,
            whiteSpace: "nowrap",
            color: theme.plum,
            textAlign: "center",
            width: "100%",
          }}
        >
          {note.slice(0, chars)}
          <span style={{ opacity: chars < note.length && frame % 10 < 5 ? 1 : 0, color: theme.gold }}>|</span>
          <svg
            width={Math.min(560, note.length * 34)}
            height={24}
            viewBox="0 0 200 24"
            preserveAspectRatio="none"
            style={{ position: "absolute", left: "50%", bottom: -18, transform: "translateX(-50%)" }}
          >
            <path
              d="M4 14 C 50 4, 120 22, 196 8"
              stroke={theme.gold}
              strokeWidth={6}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={220}
              strokeDashoffset={220 * (1 - interpolate(chars, [note.length * 0.8, note.length], [0, 1], clamp))}
            />
          </svg>
        </div>
      )}
    </AbsoluteFill>
  );
};
