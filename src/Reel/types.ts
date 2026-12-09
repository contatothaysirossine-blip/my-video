import type { ArtName } from "./Art";

export type Word = { w: string; s: number; e: number };
export type Segment = { from: number; to: number }; // segundos no vídeo original

// Uma "cena" do reel (tempos em segundos na linha do tempo do reel)
export type Beat = {
  s: number;
  e: number;
  // face   = rosto em tela cheia com zoom + palavra gigante
  // window = fundo escuro, Flávia numa janela arredondada + legenda embaixo
  // art    = fundo escuro, ilustração animada na janela + legenda embaixo
  mode: "face" | "window" | "art";
  art?: ArtName;
  note?: string; // texto "escrito na hora" sobre a ilustração
};

export type Clip = {
  id: string;
  hook: string; // título de topo; trechos entre *asteriscos* ficam dourados
  segments: Segment[];
  words: Word[]; // tempos já na linha do tempo do reel (s)
  beats: Beat[];
  emphasis?: string[];
};
