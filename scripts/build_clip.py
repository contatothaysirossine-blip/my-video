"""Recorta um trecho da transcrição, remove pausas (jump cuts) e gera palavras
já na linha do tempo do reel. Uso: build_clip.py transcript.json inicio fim"""
import json, sys

GAP = 0.30   # pausas maiores que isso viram corte
PRE, POST = 0.06, 0.12


def words_in(tr, a, b):
    out = []
    for seg in tr:
        for w in seg["words"]:
            if w["s"] >= a - 0.01 and w["e"] <= b + 0.01:
                out.append(w)
    return out


def build(tr, a, b=None):
    """a,b = um trecho; ou a = lista de trechos [[ini, fim], ...] que serão emendados."""
    ranges = [[a, b]] if b is not None else a
    ws, bounds = [], []
    for ra, rb in ranges:
        for w in words_in(tr, ra, rb):
            ws.append(w)
            bounds.append((ra, rb))
    segs = []
    for w, (a, b) in zip(ws, bounds):
        s, e = max(a, w["s"] - PRE), min(b, w["e"] + POST)
        if segs and s - segs[-1][1] < GAP:
            segs[-1][1] = max(segs[-1][1], e)
        else:
            if segs and s < segs[-1][1]:
                s = segs[-1][1]
            segs.append([s, e])
    # mapeia tempos originais -> tempo do reel
    acc, mapped, offs = 0.0, [], []
    for s, e in segs:
        offs.append((s, e, acc))
        acc += round((e - s) * 30) / 30
    def m(t):
        for s, e, o in offs:
            if s - 0.001 <= t <= e + 0.001:
                return round(o + (t - s), 3)
        return None
    for w in ws:
        ms, me = m(w["s"]), m(w["e"])
        if ms is not None:
            mapped.append({"w": w["w"].strip(), "s": ms, "e": me if me else ms + 0.2})
    return [{"from": round(s, 3), "to": round(e, 3)} for s, e in segs], mapped, acc


if __name__ == "__main__":
    tr = json.load(open(sys.argv[1]))
    segs, words, total = build(tr, float(sys.argv[2]), float(sys.argv[3]))
    print(f"total {total:.2f}s  segmentos {len(segs)}")
    line = ""
    for w in words:
        line += f"{w['w']}[{w['s']:.1f}] "
    print(line)
