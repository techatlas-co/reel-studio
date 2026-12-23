# Expressive Gemini voice for a whole reel in ONE request (fits the free daily limit).
# Each scene gets its own acting direction; a <long pause> between scenes lets us cut them apart.
# Captions: words spread over the voiced parts of each scene by length.
# Writes out/<id>/voice.wav + timings.json (same format as voice.py).
# Usage: .venv/bin/python reel/voice_g.py reel/reels/<id>.json   (delete out/<id>/gfull.wav to re-voice)
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__)); import gvoice

GAP = 0.10
SPOKEN = {"claude.ai": "claude dot ai"}

def dur(p): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).decode())
def silences(p, d, noise=-36):
    o = subprocess.run(["ffmpeg", "-i", p, "-af", f"silencedetect=noise={noise}dB:d={d}", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", o)]; en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", o)]
    return list(zip(st, en + [dur(p)] * (len(st) - len(en))))

spec = json.load(open(sys.argv[1]))
work = os.path.abspath(os.path.join(os.path.dirname(sys.argv[1]), "..", "..", "out", spec["id"]))
os.makedirs(work, exist_ok=True)
caps = [[w.split("|")[0] for w in sc["cap"].split()] for sc in spec["scenes"]]
def spoken(ws): return " ".join(SPOKEN.get(w.rstrip(".,!?"), w.rstrip(".,!?")) + w[len(w.rstrip(".,!?")):] for w in ws)
PERSONA = spec.get("voiceStyle") or json.load(open(os.path.join(os.path.dirname(__file__), "reels", "_page.json"))).get("voiceStyle", "")
def style(g):  # scene emotion first, then the page's one friendly persona (old per-scene persona tails are dropped)
    g = re.split(r"\.?\s*Hinglish with a natural", g)[0].strip().rstrip(".")
    return (g + ". " + PERSONA).strip()
items = [((sc.get("gtags", "") + " " + spoken(c)).strip() + (" <long pause>" if i < len(caps) - 1 else ""), style(sc["gstyle"]))
         for i, (sc, c) in enumerate(zip(spec["scenes"], caps))]
full = os.path.join(work, "gfull.wav")
if not os.path.exists(full):
    gvoice.speak(full, spec.get("gvoice", "Fenrir"), items)
D = dur(full)
# scene cuts from word start times (Gemini listens to the known script)
import align as AL
flat = [w for c in caps for w in c]
at = AL.align(full, flat, D)
n = len(caps)
if not at:  # servers busy: estimate word starts from the voiced parts of the file (less exact, never blocks)
    print("alignment unavailable -> estimating word times from pauses")
    segs, last = [], 0.0
    for s0, e0 in silences(full, .08, -36):
        if s0 > last + .02: segs.append((last, s0))
        last = e0
    if D > last + .02: segs.append((last, D))
    voiced = sum(e - s for s, e in segs); wts = [len(w) + 2 for w in flat]; tot = sum(wts); acc = 0.0; at = []
    for wt in wts:
        x = acc / tot * voiced; acc += wt
        for s0, e0 in segs:
            if x <= e0 - s0: at.append(s0 + x); break
            x -= e0 - s0
        else: at.append(D)
firsts, k = [], 0
for c in caps: firsts.append(at[k]); k += len(c)
bounds = [0.0] + [max(0.0, x - .12) for x in firsts[1:]] + [D]
t, scenes, parts, k0 = 0.0, [], [], 0
for i in range(n):
    a, b = bounds[i], bounds[i + 1]
    # find where speech really starts/ends inside [a, b] so word times stay exact
    tmp = os.path.join(work, f"raw{i}.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(a), "-t", str(b - a), "-i", full, "-ac", "1", tmp], check=True)
    sl = silences(tmp, .05, -40); L = b - a
    lead = sl[0][1] if sl and sl[0][0] <= .02 else 0.0
    tail = sl[-1][0] if sl and sl[-1][1] >= L - .02 else L
    lead = max(0.0, lead - .03); tail = min(L, tail + .08)
    seg = os.path.join(work, f"s{i}.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(a + lead), "-t", str(tail - lead), "-i", full,
                    "-af", "aresample=48000,afade=t=in:d=0.01", "-ac", "1", seg], check=True)
    os.remove(tmp)
    d = dur(seg); z = a + lead
    ws = caps[i]; st_ = [min(d, max(0.0, at[k0 + j] - z)) for j in range(len(ws))]
    for j in range(1, len(st_)): st_[j] = max(st_[j], st_[j - 1] + .06)
    words = [{"w": w, "s": round(t + st_[j], 3), "e": round(t + (st_[j + 1] if j + 1 < len(ws) else d), 3)} for j, w in enumerate(ws)]
    k0 += len(ws)
    scenes.append({"start": round(t, 3), "end": round(t + d + GAP, 3), "words": words})
    parts.append(seg); t += d + GAP
    print(f"scene {i}: {d:.2f}s, {len(ws) / d:.1f} words/s")
gap = os.path.join(work, "gap.wav")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", str(GAP), gap], check=True)
with open(os.path.join(work, "list.txt"), "w") as f:
    for p in parts: f.write(f"file '{p}'\nfile '{gap}'\n")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(work, "list.txt"),
                "-c:a", "pcm_s16le", os.path.join(work, "voice.wav")], check=True)
total = round(t + 1.6, 3)
json.dump({"scenes": scenes, "total": total}, open(os.path.join(work, "timings.json"), "w"), indent=1)
print("voice ok", total, "s")
