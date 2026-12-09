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
  // quote  = fundo bege, frase em destaque escrita palavra a palavra + Flávia numa bolha
  // list   = checklist com itens que entram no tempo da fala
  mode: "face" | "window" | "art" | "quote" | "list";
  items?: { t: string; at: number; ok?: boolean }[]; // itens do checklist (at = segundos no reel)
  title?: string; // título do checklist
  art?: ArtName;
  note?: string; // texto "escrito na hora" sobre a ilustração
};

export type Clip = {
  id: string;
  source?: string; // arquivo em public/ (padrão: longo.mp4)
  aspect?: number; // largura/altura do vídeo original
  hook: string; // título de topo; trechos entre *asteriscos* ficam dourados
  segments: Segment[];
  words: Word[]; // tempos já na linha do tempo do reel (s)
  beats: Beat[];
  emphasis?: string[];
};
