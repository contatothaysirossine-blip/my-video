"""Gera src/Reel/clips.json a partir de scripts/clips_config.json + transcrição."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from build_clip import build

here = os.path.dirname(__file__)
cfg_name = sys.argv[1] if len(sys.argv) > 1 else "clips_config.json"
cfg = json.load(open(os.path.join(here, cfg_name)))
transcripts = {}
out = []
for c in cfg:
    tname = c.get("transcript", "transcript.json")
    if tname not in transcripts:
        transcripts[tname] = json.load(open(os.path.join(here, tname)))
    tr = transcripts[tname]
    rng = c["range"]
    segs, words, total = build(tr, rng) if isinstance(rng[0], list) else build(tr, *rng)
    # junta pedaços tipo "segunda" + "-feira"
    merged = []
    for w in words:
        if merged and w["w"].startswith("-"):
            merged[-1]["w"] += w["w"]
            merged[-1]["e"] = w["e"]
        else:
            merged.append(w)
    words = merged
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
        if len(b) > 3 and b[3]:
            beat["note"] = b[3]
        if len(b) > 4:  # lista: [s, "list", título, None, [[texto, at, ok], ...]]
            beat["title"] = b[2]
            del beat["art"]
            beat["items"] = [{"t": t, "at": at, "ok": ok} for t, at, ok in b[4]]
        beats.append(beat)
    clip = {"id": c["id"], "hook": c["hook"], "segments": segs, "words": words,
            "beats": beats, "emphasis": c["emphasis"]}
    if "source" in c:
        clip["source"] = c["source"]
        clip["aspect"] = c["aspect"]
    out.append(clip)
    print(c["id"], f"{total:.1f}s + encerramento 8.9s = {total + 8.9:.1f}s")
out_name = sys.argv[2] if len(sys.argv) > 2 else "clips.json"
json.dump(out, open(os.path.join(here, "..", "src", "Reel", out_name), "w"), ensure_ascii=False, indent=1)
