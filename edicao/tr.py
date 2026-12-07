import sys, json
from faster_whisper import WhisperModel
m = WhisperModel("medium", device="cpu", compute_type="int8")
for name in sys.argv[1:]:
    import numpy as np, wave; wf=wave.open(name+".wav"); a=np.frombuffer(wf.readframes(wf.getnframes()),dtype=np.int16).astype(np.float32)/32768
    segs,_ = m.transcribe(a, language="pt", word_timestamps=True, vad_filter=False, condition_on_previous_text=False)
    out=[]
    for s in segs:
        out.append({"start":s.start,"end":s.end,"text":s.text,"words":[{"s":w.start,"e":w.end,"w":w.word,"p":w.probability} for w in s.words]})
        print(name, f"[{s.start:.2f}-{s.end:.2f}] {s.text}", flush=True)
    json.dump(out, open(name+".json","w"), ensure_ascii=False)
