# Original sound made here, nothing licensed: an upbeat 116 bpm beat + sound effects at the
# times the page reports (events.json). Writes out/<id>/music.wav and sfx.wav.
# Usage: .venv/bin/python reel/audio.py out/<id>
import json, sys, os, wave
import numpy as np

SR = 48000
work = sys.argv[1]
T = json.load(open(os.path.join(work, "timings.json")))
EV = json.load(open(os.path.join(work, "events.json")))
N = int((T["total"] + 0.5) * SR)
rng = np.random.default_rng(7)

def write(name, x):
    x = np.clip(x, -1, 1)
    with wave.open(os.path.join(work, name), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.stack([x, x], 1) if x.ndim == 1 else x
        w.writeframes((st * 32767).astype(np.int16).tobytes())

def env(n, a, d):  # attack/decay envelope in seconds
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def lowpass(x, c):  # one-pole lowpass, cutoff array or float (0..1)
    y = np.zeros_like(x); c = np.broadcast_to(c, x.shape); v = 0.0
    for i in range(len(x)): v += c[i] * (x[i] - v); y[i] = v
    return y

def add(buf, at, x, g=1.0):
    i = int(at * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(x)); buf[i:j] += g * x[: j - i]

def reverb(x, wet=.25):  # small room: decaying echo taps (returns the wet part only)
    y = np.zeros(len(x))
    for d, g in ((1557, .78), (1617, .76), (1491, .77), (1422, .75), (2277, .6)):
        for k in range(1, 7):
            off = d * k
            if off < len(x): y[off:] += x[: len(x) - off] * g ** k
    return y * wet / 5

# ---------------- music: a real track if given (argv[2], optional start seconds argv[3]), else synthesised ----------------
TRACK = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
if TRACK:
    import subprocess
    off = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
    raw = subprocess.run(["ffmpeg", "-v", "error", "-stream_loop", "-1", "-ss", str(off), "-i", TRACK, "-t", str(N / SR), "-f", "f32le",
                          "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    mus = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)
    if len(mus) < N: mus = np.vstack([mus, np.zeros((N - len(mus), 2))])
    mus = mus[:N]; fi, fo = int(.3 * SR), int(1.4 * SR)
    mus[:fi] *= np.linspace(0, 1, fi)[:, None]; mus[-fo:] *= np.linspace(1, 0, fo)[:, None]
    write("music.wav", mus / (np.abs(mus).max() or 1) * .5)
else:
    # ---------------- music (stereo) ----------------
    bpm = 112; beat = 60 / bpm
    def lp_fast(x, c):  # vectorised-ish one-pole via scipy-free cumulative trick: fall back to loop on short buffers
        return lowpass(x, c)
    def reverb(x, wet=.25):  # small room: decaying echo taps (returns the wet part only)
        y = np.zeros(len(x))
        for d, g in ((1557, .78), (1617, .76), (1491, .77), (1422, .75), (2277, .6)):
            for k in range(1, 7):
                off = d * k
                if off < len(x): y[off:] += x[: len(x) - off] * g ** k
        return y * wet / 5
    ML, MR = np.zeros(N), np.zeros(N)
    def addst(at, x, g=1.0, pan=0.0):
        add(ML, at, x, g * (1 - max(0, pan))); add(MR, at, x, g * (1 + min(0, pan)))
    def kick():
        n = int(.35 * SR); t = np.arange(n) / SR
        f = 44 + 120 * np.exp(-t * 30); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8)
        return np.tanh(x * 1.8) * .8
    def clap():
        n = int(.25 * SR); x = rng.standard_normal(n); x = x - lowpass(x, .2)
        e = sum(env(n, .001, .012) * (np.arange(n) >= int(k * .011 * SR)) for k in range(3)) + env(n, .002, .08)
        return x * e * .16
    def hat(open_=False):
        n = int((.16 if open_ else .05) * SR); x = rng.standard_normal(n); x = x - lowpass(x, .7)
        return x * env(n, .001, .06 if open_ else .014) * .09
    chords = {"Am": [220, 261.6, 329.6, 440], "F": [174.6, 220, 261.6, 349.2], "C": [196, 261.6, 329.6, 392], "G": [196, 246.9, 293.7, 392]}
    roots = {"Am": 55.0, "F": 43.65, "C": 65.41, "G": 49.0}
    prog = ["Am", "F", "C", "G"]
    def pad(fs, d):
        n = int(d * SR); t = np.arange(n) / SR
        x = sum(((2 * ((f * dt * t) % 1) - 1)) for f in fs for dt in (0.997, 1.003)) / (2 * len(fs))
        x = lowpass(x, .035) * np.minimum(1, t / .25) * np.minimum(1, (d - t) / .3)
        return x * .5
    def bass(f, d):
        n = int(d * SR); t = np.arange(n) / SR
        x = np.tanh(2.2 * sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 5)))
        return lowpass(x, .06) * env(n, .003, .18) * .42
    def pluck(f, d=.25):
        n = int(d * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * env(n, .001, .09) * .07
    K, C, H, HO = kick(), clap(), hat(), hat(True)
    bars = int(T["total"] / (4 * beat)) + 2
    pump = np.ones(N)
    for bar in range(bars):
        ch = prog[bar % 4]; tb = bar * 4 * beat
        pd = pad(chords[ch], 4 * beat + .2); addst(tb, pd, .9, -.35); addst(tb + .012, pd, .9, .35)
        for b in range(4):
            t0 = tb + b * beat
            addst(t0, K)
            i0 = int(t0 * SR); L = min(N - i0, int(beat * SR))
            if L > 0: pump[i0:i0 + L] = np.minimum(pump[i0:i0 + L], .35 + .65 * np.minimum(1, np.arange(L) / (.22 * SR)))
            if b in (1, 3): addst(t0, C, 1, .1)
            for k in range(4):
                sw = .018 if k % 2 else 0
                addst(t0 + k * beat / 4 + sw, HO if k == 2 else H, .9 if k % 2 == 0 else .55, .3 if k % 2 else -.2)
            pat = [1, 0, 1, 1] if b % 2 == 0 else [1, 1, 0, 1]
            for k in range(4):
                if pat[k]: addst(t0 + k * beat / 4, bass(roots[ch] * (2 if k == 3 else 1), beat / 4))
            if bar >= 1:
                arp = chords[ch]
                for k in range(4): addst(t0 + k * beat / 4, pluck(arp[(b * 4 + k) % 4] * 2), 1, -.5 + (k % 2))
    # pump everything except the kick, add room, fade
    kickL, kickR = np.zeros(N), np.zeros(N)
    for b in range(bars * 4): add(kickL, b * beat, K); add(kickR, b * beat, K)
    ML = (ML - kickL) * pump + kickL; MR = (MR - kickR) * pump + kickR
    ML = ML + reverb(ML, .18); MR = MR + reverb(MR, .18)
    fi = int(.5 * SR); fo = int(1.4 * SR)
    for X in (ML, MR): X[:fi] *= np.linspace(0, 1, fi); X[-fo:] *= np.linspace(1, 0, fo)
    pk = max(np.abs(ML).max(), np.abs(MR).max()) or 1
    write("music.wav", np.stack([ML, MR], 1) / pk * .55)

# ---------------- sound effects (stereo; real CC0 UI sounds where they fit) ----------------
SL, SR_ = np.zeros(N), np.zeros(N)
def sample(name):
    with wave.open(os.path.join(os.path.dirname(__file__), "sfx", name + ".wav")) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
def put(at, x, g=1.0, pan=0.0):
    if x.ndim == 2: add(SL, at, x[:, 0], g); add(SR_, at, x[:, 1], g); return
    add(SL, at, x, g * (1 - max(0, pan))); add(SR_, at, x, g * (1 + min(0, pan)))
def whoosh(d=.45):
    n = int(d * SR); x = rng.standard_normal(n); t = np.linspace(0, 1, n)
    y = lowpass(x, .015 + .3 * np.sin(np.pi * t) ** 2) * np.sin(np.pi * t) ** 1.5
    pan = np.linspace(-.8, .8, n)
    return np.stack([y * (1 - np.maximum(0, pan)), y * (1 + np.minimum(0, pan))], 1) * 1.1
def boom():
    n = int(1.1 * SR); t = np.arange(n) / SR; f = 36 + 100 * np.exp(-t * 16)
    x = np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.5))
    hit = lowpass(rng.standard_normal(n), .25) * np.exp(-t * 40) * 1.2
    y = x + hit; y = y + reverb(y, .3)
    return y * .55
def riser(d=.9):
    n = int(d * SR); t = np.linspace(0, 1, n)
    x = lowpass(rng.standard_normal(n), .01 + .35 * t ** 2) * t ** 2.2
    return x * .45
SMP = {"click": ["tick_001", "tick_002", "tick_004"], "tap": ["click_002"], "pop": ["drop_001", "drop_002", "drop_003", "drop_004"],
       "ding": ["confirmation_002"], "buzz": ["error_004"], "coin": ["confirmation_001"], "spark": ["glass_002"]}
cache = {k: [sample(v) for v in vs] for k, vs in SMP.items()}
cnt = {}
for e in EV:
    k, g, at = e["type"], e.get("g", 1.0), e["t"]
    c = cnt[k] = cnt.get(k, -1) + 1
    if k in cache:
        x = cache[k][c % len(cache[k])]
        put(at, x, g * {"click": .55, "tap": .9, "pop": .8, "ding": .7, "buzz": .6, "coin": .7}.get(k, .8), [-.25, .25][c % 2] if k in ("pop", "click") else 0)
    elif k in ("whoosh", "swish"): put(at - (.3 if k == "whoosh" else .15), whoosh(.45 if k == "whoosh" else .28), g * (.8 if k == "whoosh" else .55))
    elif k == "boom": put(at, boom(), g)
    elif k == "riser": put(at - .9, riser(), g)
write("sfx.wav", np.stack([SL, SR_], 1) * .8)
print("audio ok", len(EV), "effects")
