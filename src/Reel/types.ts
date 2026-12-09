export type Word = { w: string; s: number; e: number };
export type Segment = { from: number; to: number }; // segundos no vídeo original
export type Clip = {
  id: string;
  hook: string; // título de topo; trechos entre *asteriscos* ficam dourados
  segments: Segment[];
  words: Word[]; // tempos já na linha do tempo do reel (s)
  emphasis?: string[]; // palavras que ganham destaque extra
};
