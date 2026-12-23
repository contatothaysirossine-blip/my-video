"""Transcreve a fala de um vídeo e grava as palavras com tempo em JSON."""
import argparse
import json
import sys

from faster_whisper import WhisperModel

p = argparse.ArgumentParser()
p.add_argument("video")
p.add_argument("saida")
p.add_argument("--modelo", default="large-v3-turbo")
p.add_argument("--idioma", default="pt")
p.add_argument("--vocabulario", default=None)
a = p.parse_args()

modelo = WhisperModel(a.modelo, device="auto", compute_type="int8")
trechos, info = modelo.transcribe(
    a.video,
    language=None if a.idioma == "auto" else a.idioma,
    word_timestamps=True,
    vad_filter=True,
    beam_size=5,
    condition_on_previous_text=False,
    hotwords=a.vocabulario,
)

palavras = []
for trecho in trechos:
    for w in trecho.words or []:
        texto = w.word.strip()
        if not texto:
            continue
        # O Whisper às vezes divide "disse-me" ou "10%": junta de novo.
        if palavras and not w.word.startswith(" "):
            palavras[-1]["texto"] += texto
            palavras[-1]["fimMs"] = round(w.end * 1000)
        else:
            palavras.append(
                {"texto": texto, "inicioMs": round(w.start * 1000), "fimMs": round(w.end * 1000)}
            )
    print(f"  {min(trecho.end / max(info.duration, 0.1), 1):.0%}", file=sys.stderr, flush=True)

with open(a.saida, "w", encoding="utf-8") as f:
    json.dump(palavras, f, ensure_ascii=False)
