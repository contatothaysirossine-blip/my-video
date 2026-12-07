import json, subprocess, os, re
D = "/tmp/claude-0/s/049508380084/scratchpad"
SRC = f"{D}/dl/raw.mov"
SEG = f"{D}/seg"; os.makedirs(SEG, exist_ok=True)
FPS = 30

words = [w for s in json.load(open(f"{D}/raw.json")) for w in s["words"]]
sil = [tuple(map(float, l.split())) for l in open(f"{D}/sil.txt") if len(l.split()) == 2]
END = 131.818

# --- keep intervals: complement of silences, keep a little air around speech
PRE, POST = 0.07, 0.14
removes = []
for a, b in sil:
    ra, rb = a + POST, b - PRE
    if a <= 0.01: ra = 0.0
    if b >= END - 0.05: rb = END; ra = a + 1.6   # keep tail for the outro
    if rb - ra > 0.12: removes.append((ra, rb))
removes.append((24.06, 26.82))          # stumble "Encerramento de o..."
removes.sort()
keep, cur = [], 0.0
for ra, rb in removes:
    if ra > cur: keep.append([cur, ra])
    cur = max(cur, rb)
if cur < END: keep.append([cur, END])
keep = [k for k in keep if k[1] - k[0] > 0.2]

# --- split long intervals at a sentence/phrase boundary (pure punch-in, no content lost)
def split(a, b):
    if b - a < 5.0: return [[a, b]]
    best, bd = None, 9e9
    for i, w in enumerate(words[:-1]):
        if a + 1.6 < w["e"] < b - 1.6 and re.search(r"[,.?!]$", w["w"].strip()):
            t = (w["e"] + words[i + 1]["s"]) / 2
            d = abs(t - (a + b) / 2)
            if d < bd: best, bd = t, d
    if best is None: return [[a, b]]
    return split(a, best) + split(best, b)
shots = []
for a, b in keep: shots += split(a, b)
# frame-align
shots = [[round(a * FPS) / FPS, round(b * FPS) / FPS] for a, b in shots]

# --- per-shot look
ZOOMS = [1.0, 1.2, 1.08, 1.32]
CARD = (61.0, 65.0)        # "Você torna melhor o seu casamento quando você faz acordos"
BW = [(6.4, 8.0), (14.3, 15.9), (98.0, 99.2)]
def in_rng(a, b, rng): return any(a < y and b > x and (min(b, y) - max(a, x)) > 0.5 * (b - a) for x, y in rng)

FOCUS = {"abraco": 0.25}
SPLITS = {8.23: "abraco", 40.93: "presentes", 47.20: "brinde", 69.80: "conversa", 111.97: "lareira"}
GRADE = "colorbalance=rs=0.03:bs=-0.04:rm=0.03:bm=-0.03:rh=0.01:bh=-0.02,eq=contrast=1.07:saturation=1.06:gamma=0.98,vignette=PI/7"
plan = []
zi = 0
for i, (a, b) in enumerate(shots):
    card = in_rng(a, b, [CARD])
    bw = in_rng(a, b, BW)
    z = 1.0 if card else ZOOMS[zi % len(ZOOMS)]
    if not card: zi += 1
    if i == 0: z = 1.12
    img = next((f for t, f in SPLITS.items() if abs(a - t) < 0.05), None)
    if img: z = 1.12
    settle = (not card and not bw and not img and i > 0 and i % 3 == 1)
    plan.append(dict(a=a, b=b, z=z, card=card, bw=bw, img=img, settle=settle))

def render(i, p):
    out = f"{SEG}/s{i:03d}.mov"
    dur = p["b"] - p["a"]
    z = p["z"]
    if z == 1.0:
        v = "scale=1080:1920:flags=lanczos"
    else:
        W, H = round(1080 * z / 2) * 2, round(1920 * z / 2) * 2
        cx, cy = 0.5, 0.42
        v = f"scale={W}:{H}:flags=lanczos,crop=1080:1920:{int(W*cx-540)}:{int(min(max(H*cy-1920*0.42,0),H-1920))}"
    v += "," + GRADE
    if p["bw"]:
        v += ",hue=s=0,eq=contrast=1.12:brightness=0.01"
    if p["settle"]:
        v += (",zoompan=z='1.07-0.07*(1-pow(1-min(in/10\\,1)\\,3))':x='iw/2-iw/zoom/2':y='ih*0.42-ih/zoom*0.42'"
              f":d=1:s=1080x1920:fps={FPS}")
    extra_in = []
    if p["img"]:
        nf = int(round(dur * FPS)) + 2
        TOPH = 900
        extra_in = ["-loop", "1", "-framerate", str(FPS), "-t", f"{dur:.4f}", "-i", f"{D}/img/{p['img']}.jpg"]
        v = (f"[0:v]{v},crop=1080:1020:0:330[bot];"
             f"[1:v]scale=2160:{TOPH*2}:force_original_aspect_ratio=increase:flags=lanczos,crop=2160:{TOPH*2}:(iw-2160)*{FOCUS.get(p['img'], 0.5)}:(ih-{TOPH*2})*0.4,"
             f"zoompan=z='1.0+0.06*on/{nf}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x{TOPH}:fps={FPS},"
             f"colorbalance=rs=0.02:bs=-0.03,eq=saturation=0.95:contrast=1.03,setsar=1[top];"
             f"color=c=0xEFE9E1:s=1080x8:r={FPS}[ln];"
             f"[top][ln][bot]vstack=3,crop=1080:1920:0:0,trim=duration={dur:.4f},format=yuv420p[v]")
    elif p["card"]:
        # cream card on top, video in rounded frame below
        TOP, R = 560, 64
        v = (f"{v},crop=1080:{1920-TOP}:0:60,format=yuva420p,"
             f"geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':"
             f"a='if(lt(Y,{R})*lt(X,{R}),if(lte(hypot({R}-X,{R}-Y),{R}),255,0),if(lt(Y,{R})*gt(X,{1080-R}),if(lte(hypot(X-{1080-R},{R}-Y),{R}),255,0),255))'[fg];"
             f"color=c=0xEFE9E1:s=1080x1920:r={FPS}:d={dur}[bg];[bg][fg]overlay=0:{TOP}:shortest=1")
        v = "[0:v]" + v + ",format=yuv420p[v]"
    else:
        v = "[0:v]" + v + ",format=yuv420p[v]"
    af = f"[0:a]afade=t=in:d=0.012,afade=t=out:st={dur-0.015:.3f}:d=0.015[a]"
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{p['a']:.4f}", "-t", f"{dur:.4f}", "-i", SRC] + extra_in + [
           "-filter_complex", v + ";" + af, "-map", "[v]", "-map", "[a]", "-r", str(FPS),
           "-c:v", "libx264", "-preset", "fast", "-crf", "8", "-pix_fmt", "yuv420p",
           "-c:a", "pcm_s16le", "-ar", "48000", out]
    subprocess.run(cmd, check=True)
    return out

if __name__ == "__main__":
    import sys
    from concurrent.futures import ThreadPoolExecutor
    json.dump(plan, open(f"{D}/plan.json", "w"), indent=1)
    for i, p in enumerate(plan):
        print(i, f"{p['a']:.2f}-{p['b']:.2f} ({p['b']-p['a']:.2f}s) z={p['z']} bw={p['bw']} card={p['card']} img={p['img']} settle={p['settle']}")
    print("total", sum(p["b"] - p["a"] for p in plan))
    if "render" in sys.argv:
        with ThreadPoolExecutor(2) as ex:
            todo = [(i, p) for i, p in enumerate(plan) if "changed" not in sys.argv or p["img"] or p["settle"]]
            list(ex.map(lambda ip: render(*ip), todo))
