import json, subprocess, re, sys
D = "/tmp/claude-0/s/049508380084/scratchpad"
plan = json.load(open(f"{D}/plan.json"))
words = [w for s in json.load(open(f"{D}/raw.json")) for w in s["words"]]
N = len(plan)

def dur(i):
    o = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{D}/seg/s{i:03d}.mov"], capture_output=True, text=True).stdout
    return float(o)
durs = [dur(i) for i in range(N)]
XF = 0.28
# dissolve joints (index of the shot that starts after the transition)
diss = set()
for i, p in enumerate(plan):
    if i and (p["card"] != plan[i-1]["card"] or abs(p["a"] - 14.43) < 0.05 or abs(p["a"] - 118.33) < 0.05):
        diss.add(i)
start = [0.0] * N
for i in range(1, N):
    start[i] = start[i-1] + durs[i-1] - (XF if i in diss else 0)
TOTAL = start[-1] + durs[-1]

def m(t):
    for i, p in enumerate(plan):
        if p["a"] - 0.02 <= t < p["b"]:
            return start[i] + t - p["a"], i
    return None, None

# ---------- ASS
def ts(t):
    t = max(0, t); h = int(t // 3600); mi = int(t % 3600 // 60); s = t % 60
    return f"{h}:{mi:02d}:{s:05.2f}"
hdr = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,70,&H00FFFFFF,&H00FFFFFF,&H90000000,&H00000000,-1,0,0,0,100,100,0,0,1,3,0,5,40,40,0,1
Style: HookA,Inter,60,&H00FFFFFF,&H00FFFFFF,&H80000000,&H00000000,-1,0,0,0,100,100,1,0,1,2.5,0,5,40,40,0,1
Style: HookB,Liberation Serif,104,&H00FFFFFF,&H00FFFFFF,&H80000000,&H00000000,0,-1,0,0,100,100,0,0,1,3,0,5,20,20,0,1
Style: CardA,Inter,58,&H00403A35,&H00403A35,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,40,40,0,1
Style: CardB,Inter,170,&H00201C1A,&H00201C1A,&H00000000,&H00000000,-1,0,0,0,100,100,-4,0,1,0,0,5,20,20,0,1
Style: Box,Inter,10,&H00000000,&H00000000,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: End,Inter,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,0,0,5,40,40,0,1
Style: EndB,Liberation Serif,92,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,-1,0,0,100,100,0,0,1,0,0,5,20,20,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
ev = []
blur = r"\blur4"
HOOK_END = start[1] - 0.05
ev.append(f"Dialogue: 2,{ts(0.05)},{ts(HOOK_END)},HookA,,0,0,0,,{{\\pos(540,1035)\\fad(250,250){blur}}}O mês de dezembro")
ev.append(f"Dialogue: 2,{ts(0.20)},{ts(HOOK_END)},HookB,,0,0,0,,{{\\pos(540,1140)\\fad(300,250){blur}}}pesa no casamento?")

ci = [i for i, p in enumerate(plan) if p["card"]][0]
c0, c1 = start[ci], start[ci] + durs[ci]
ev.append(f"Dialogue: 2,{ts(c0+0.15)},{ts(c1-0.1)},CardA,,0,0,0,,{{\\pos(540,215)\\fad(250,200)}}a chave está em fazer")
ev.append(f"Dialogue: 2,{ts(c0+0.35)},{ts(c1-0.1)},CardB,,0,0,0,,{{\\pos(540,365)\\fad(300,200)\\fscx96\\fscy96\\t(0,350,\\fscx100\\fscy100)}}Acordos")

# outro: speech ends ~129.9 in source
o0, _ = m(129.75)
ev.append(f"Dialogue: 1,{ts(o0)},{ts(TOTAL)},Box,,0,0,0,,{{\\pos(0,0)\\1a&HFF&\\t(0,600,\\1a&H50&)\\p1}}m 0 0 l 1080 0 1080 1920 0 1920{{\\p0}}")
ev.append(f"Dialogue: 2,{ts(o0+0.35)},{ts(TOTAL)},End,,0,0,0,,{{\\pos(540,880)\\fad(400,0)}}Siga para mais")
ev.append(f"Dialogue: 2,{ts(o0+0.55)},{ts(TOTAL)},EndB,,0,0,0,,{{\\pos(540,985)\\fad(450,0)}}dicas de casamento")

# word captions
ws = []
for w in words:
    t, i = m(w["s"] + 0.03)
    if t is None: continue
    if plan[i]["card"] or t < HOOK_END or t >= o0: continue
    te, _ = m(min(w["e"], plan[i]["b"] - 0.01))
    ws.append(dict(t=t, e=te if te else t + 0.3, w=w["w"].strip(), i=i))
chunks, cur = [], []
for k, w in enumerate(ws):
    cur.append(w)
    txt = " ".join(x["w"] for x in cur)
    nxt = ws[k+1] if k + 1 < len(ws) else None
    brk = (re.search(r"[,.?!]$", w["w"]) or len(cur) >= 3 or len(txt) >= 13 or nxt is None
           or nxt["i"] != w["i"] or nxt["t"] - w["e"] > 0.35
           or (nxt and len(txt + " " + nxt["w"]) > 17))
    if brk: chunks.append(cur); cur = []
for k, c in enumerate(chunks):
    s = c[0]["t"] - 0.04
    e = c[-1]["e"] + 0.12
    if k + 1 < len(chunks):
        ns = chunks[k+1][0]["t"] - 0.04
        e = ns if ns - e < 0.4 else e
    txt = " ".join(x["w"] for x in c)
    txt = re.sub(r"[,.!]+$", "", txt).replace("discursões", "discussões").lower()
    txt = txt.replace("x", "X") if txt.endswith(" x") else txt
    ev.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\pos(540,1240)\\fscx88\\fscy88\\t(0,90,\\fscx100\\fscy100)\\fad(40,0)}}{txt}")
open(f"{D}/subs.ass", "w").write(hdr + "\n".join(ev) + "\n")

# ---------- filter graph
inputs = []
for i in range(N): inputs += ["-i", f"{D}/seg/s{i:03d}.mov"]
blocks, b = [], [0]
for i in range(1, N):
    if i in diss: blocks.append(b); b = [i]
    else: b.append(i)
blocks.append(b)
fc = []
for k, bl in enumerate(blocks):
    fc.append("".join(f"[{i}:v][{i}:a]" for i in bl) + f"concat=n={len(bl)}:v=1:a=1[bv{k}][ba{k}]")
v, a, L = "bv0", "ba0", sum(durs[i] for i in blocks[0])
for k in range(1, len(blocks)):
    fc.append(f"[{v}][bv{k}]xfade=transition=fade:duration={XF}:offset={L-XF:.4f}[xv{k}]")
    fc.append(f"[{a}][ba{k}]acrossfade=d={XF}:c1=tri:c2=tri[xa{k}]")
    v, a = f"xv{k}", f"xa{k}"
    L = L - XF + sum(durs[i] for i in blocks[k])
fc.append(f"[{v}]ass={D}/subs.ass,fade=t=in:st=0:d=0.15,fade=t=out:st={TOTAL-0.5:.3f}:d=0.5,format=yuv420p[vo]")
AUD = "loudnorm=I=-14:TP=-1.5:LRA=9"
fc.append(f"[{a}]highpass=f=75,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=1.5,{AUD},afade=t=out:st={TOTAL-0.6:.3f}:d=0.6,aresample=48000[ao]")
out = f"/home/user/my-video/video_editado.mp4"
cmd = ["ffmpeg", "-v", "error", "-stats", "-y"] + inputs + ["-filter_complex", ";".join(fc), "-map", "[vo]", "-map", "[ao]",
       "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30",
       "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
       "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", out]
print("total", TOTAL, "blocks", [len(x) for x in blocks], "diss", sorted(diss))
if "--dry" not in sys.argv:
    subprocess.run(cmd, check=True)
