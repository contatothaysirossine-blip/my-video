import React from "react";
import {
  AbsoluteFill,
  Easing,
  Html5Audio,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { lora, playfair } from "./fonts";

const ACCENT = "#B5552B"; // terracota
const GOLD = "#C9A46A";
const INK = "#2E2420";
const PAPER = "rgba(252, 249, 244, 0.95)";

type Section = { title: string; items: string[] };

const SECTIONS: Record<string, Section> = {
  d: {
    title: "Vitamina D",
    items: ["Dores musculares", "Desânimo", "Imunidade baixa"],
  },
  b12: {
    title: "Vitamina B12",
    items: ["Fraqueza e fadiga", "Memória ruim", "Baixa concentração", "Falta de ar"],
  },
  mg: {
    title: "Magnésio",
    items: ["Fraqueza muscular", "Cãibra", "Irritabilidade", "Intestino preso"],
  },
  zn: {
    title: "Zinco",
    items: ["Queda de cabelo", "Perda de paladar", "Imunidade baixa", "Unhas fracas"],
  },
  fe: {
    title: "Ferro",
    items: ["Cansaço", "Tontura", "Falta de ar ao esforço", "Falta de apetite"],
  },
};

const useEnter = (delay: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - delay,
    fps,
    config: { damping: 200, mass: 0.6 },
    durationInFrames: 18,
  });
};

const Card: React.FC<{
  section: Section;
  delay: number;
  width: number;
  from: "left" | "right";
}> = ({ section, delay, width, from }) => {
  const frame = useCurrentFrame();
  const p = useEnter(delay);
  const dx = (from === "right" ? 60 : -60) * (1 - p);
  const lineW = interpolate(frame, [delay + 6, delay + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div
      style={{
        width,
        background: PAPER,
        borderRadius: 26,
        padding: "22px 30px 24px 30px",
        boxShadow: "0 14px 40px rgba(20, 25, 35, 0.28)",
        opacity: p,
        transform: `translateX(${dx}px) scale(${0.96 + 0.04 * p})`,
        border: "1.5px solid rgba(201, 164, 106, 0.55)",
      }}
    >
      <div
        style={{
          fontFamily: playfair,
          fontWeight: 800,
          fontSize: 48,
          lineHeight: 1.1,
          color: ACCENT,
          letterSpacing: 0.3,
        }}
      >
        {section.title}
      </div>
      <div
        style={{
          height: 2.5,
          width: `${lineW * 70}px`,
          background: GOLD,
          margin: "12px 0 10px 0",
          borderRadius: 2,
        }}
      />
      {section.items.map((item, i) => {
        const ip = interpolate(frame, [delay + 8 + i * 4, delay + 20 + i * 4], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        return (
          <div
            key={item}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontFamily: lora,
              fontWeight: 500,
              fontSize: 35,
              lineHeight: 1.36,
              color: INK,
              opacity: ip,
              transform: `translateY(${(1 - ip) * 12}px)`,
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 9,
                background: ACCENT,
                flexShrink: 0,
                marginTop: 2,
              }}
            />
            {item}
          </div>
        );
      })}
    </div>
  );
};

const Title: React.FC = () => {
  const frame = useCurrentFrame();
  const p = useEnter(6);
  const p2 = interpolate(frame, [14, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <div
      style={{
        position: "absolute",
        top: 150,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: PAPER,
          borderRadius: 30,
          padding: "26px 48px 30px 48px",
          textAlign: "center",
          boxShadow: "0 16px 44px rgba(20, 25, 35, 0.3)",
          border: "1.5px solid rgba(201, 164, 106, 0.55)",
          opacity: p,
          transform: `translateY(${(1 - p) * -40}px)`,
        }}
      >
        <div
          style={{
            fontFamily: playfair,
            fontWeight: 700,
            fontSize: 58,
            lineHeight: 1.12,
            color: INK,
          }}
        >
          O que a falta de vitamina
        </div>
        <div
          style={{
            fontFamily: playfair,
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: 62,
            lineHeight: 1.15,
            color: ACCENT,
            opacity: p2,
            transform: `translateY(${(1 - p2) * 14}px)`,
          }}
        >
          faz no seu corpo
        </div>
      </div>
    </div>
  );
};

export const Vitaminas: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.05]);
  const start = Math.round(0.9 * fps);
  const step = Math.round(0.85 * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <OffthreadVideo src={staticFile("video.mp4")} muted />
      </AbsoluteFill>
      {/* leve vinheta para dar profundidade */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(10,18,30,0.28) 100%)",
        }}
      />
      <Html5Audio
        src={staticFile("music.mp3")}
        volume={(f) =>
          interpolate(f, [0, 8, durationInFrames - 30, durationInFrames], [0, 0.8, 0.8, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      <Title />

      <div
        style={{
          position: "absolute",
          top: 385,
          right: 36,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <Card section={SECTIONS.d} delay={start} width={470} from="right" />
        <Card section={SECTIONS.b12} delay={start + step} width={470} from="right" />
        <Card section={SECTIONS.mg} delay={start + step * 2} width={470} from="right" />
      </div>

      <div style={{ position: "absolute", top: 1350, left: 36 }}>
        <Card section={SECTIONS.zn} delay={start + step * 3} width={430} from="left" />
      </div>
      <div style={{ position: "absolute", top: 1350, right: 36 }}>
        <Card section={SECTIONS.fe} delay={start + step * 4} width={470} from="right" />
      </div>
    </AbsoluteFill>
  );
};
