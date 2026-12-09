"""Gera src/Reel/clips.json a partir de scripts/clips_config.json + transcrição."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from build_clip import build

here = os.path.dirname(__file__)
tr = json.load(open(os.path.join(here, "transcript.json")))
cfg = json.load(open(os.path.join(here, "clips_config.json")))
out = []
for c in cfg:
    segs, words, total = build(tr, *c["range"])
    # correções de transcrição (incluindo pares de palavras)
    for wrong, right in c.get("fix", {}).items():
        parts = wrong.split()
        for i in range(len(words) - len(parts) + 1):
            if [w["w"].lower().strip(".,?!") for w in words[i:i + len(parts)]] == parts:
                rp = right.split()
                for j, w in enumerate(words[i:i + len(parts)]):
                    w["w"] = rp[j] if j < len(rp) else w["w"]
                if len(rp) > len(parts):
                    words[i + len(parts) - 1]["w"] += " " + " ".join(rp[len(parts):])
    beats = []
    for i, b in enumerate(c["beats"]):
        e = c["beats"][i + 1][0] if i + 1 < len(c["beats"]) else total
        beat = {"s": b[0], "e": e, "mode": b[1]}
        if len(b) > 2:
            beat["art"] = b[2]
        if len(b) > 3:
            beat["note"] = b[3]
        beats.append(beat)
    out.append({"id": c["id"], "hook": c["hook"], "segments": segs, "words": words,
                "beats": beats, "emphasis": c["emphasis"]})
    print(c["id"], f"{total:.1f}s + encerramento 8.9s = {total + 8.9:.1f}s")
json.dump(out, open(os.path.join(here, "..", "src", "Reel", "clips.json"), "w"), ensure_ascii=False, indent=1)
