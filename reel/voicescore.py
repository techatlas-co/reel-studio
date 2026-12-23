# Scores candidate voices: (1) acoustic measures, (2) blind Gemini listening panel (3 shuffled rounds).
# Usage: .venv/bin/python reel/voicescore.py DIR name1 name2 ...   (files DIR/<name>.wav)
import base64, json, os, random, sys, time, urllib.request, wave
import numpy as np
sys.path.insert(0, os.path.dirname(__file__)); import gvoice

D, names = sys.argv[1], sys.argv[2:]
WORDS = 27  # words in the test lines

def load(p):
    with wave.open(p) as w:
        sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
        if w.getnchannels() == 2: x = x.reshape(-1, 2).mean(1)
    return x, sr

def acoustic(p):
    x, sr = load(p); fl, hop = int(.04 * sr), int(.01 * sr)
    frames = np.lib.stride_tricks.sliding_window_view(x, fl)[::hop]
    rms = np.sqrt((frames ** 2).mean(1)); thr = max(rms.max() * .08, 1e-4); voiced = rms > thr
    f0 = []
    for fr, v in zip(frames, voiced):
        if not v: continue
        fr = fr - fr.mean(); ac = np.correlate(fr, fr, "full")[fl - 1:]
        lo, hi = int(sr / 300), int(sr / 70)
        k = lo + np.argmax(ac[lo:hi])
        if ac[k] > .35 * ac[0]: f0.append(sr / k)
    f0 = np.array(f0)
    spec = np.abs(np.fft.rfft(frames[voiced] * np.hanning(fl), axis=1)); fr = np.fft.rfftfreq(fl, 1 / sr)
    cent = float((spec * fr).sum() / spec.sum())
    low = float(spec[:, (fr > 100) & (fr < 500)].sum() / spec[:, (fr > 100) & (fr < 4000)].sum())  # warmth share
    st = 12 * np.log2(f0 / np.median(f0)) if len(f0) else np.array([0])
    speech = voiced.sum() * .01; total = len(x) / sr
    return {"pitch_hz": round(float(np.median(f0)), 1), "expression_semitones": round(float(st.std()), 2),
            "words_per_sec": round(WORDS / speech, 2), "brightness_hz": round(cent), "warmth": round(low, 3),
            "pause_share": round(1 - speech / total, 2), "loudness_var_db": round(float(np.std(20 * np.log10(rms[voiced] + 1e-9))), 2)}

def panel():
    labels = {n: chr(65 + i) for i, n in enumerate(names)}  # blind labels
    audio = {n: base64.b64encode(open(f"{D}/{n}.wav", "rb").read()).decode() for n in names}
    scores = {n: [] for n in names}
    for r in range(3):
        order = names[:]; random.Random(r).shuffle(order)
        parts = []
        for n in order: parts += [{"text": f"Voice {labels[n]}:"}, {"inlineData": {"mimeType": "audio/wav", "data": audio[n]}}]
        parts.append({"text": "Blind casting for an Indian Hinglish Instagram tech-tips page whose viewers must TRUST the speaker as an expert. "
                      "Rate each voice 1-10 on: trust, expertise (sounds like he knows a lot), attractive_timbre (rich, pleasant, not thin or nasal), "
                      "engagement (would stop scrolling), naturalness (10 = fully human, 1 = robotic), indian_accent (10 = natural Indian Hinglish). "
                      "Use the full scale and be strict; voices must differ. Answer JSON only: {\"A\":{\"trust\":..,...},...}"})
        body = {"contents": [{"parts": parts}], "generationConfig": {"responseMimeType": "application/json", "temperature": .2}}
        for m in ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.7-flash"] * 8:
            try:
                req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", data=json.dumps(body).encode(),
                                             headers={"Content-Type": "application/json", "x-goog-api-key": gvoice.key()})
                d = json.loads(json.load(urllib.request.urlopen(req, timeout=240))["candidates"][0]["content"]["parts"][0]["text"])
                for n in names: scores[n].append(d[labels[n]])
                print(f"round {r+1}: {m}"); break
            except Exception as e:
                print(f"round {r+1}: {m} failed {str(e)[:60]}", flush=True); time.sleep(20)
    return scores

ac = {n: acoustic(f"{D}/{n}.wav") for n in names}
pn = panel()
json.dump({"acoustic": ac, "panel": pn}, open(f"{D}/scores.json", "w"), indent=1)
print(json.dumps(ac, indent=1))
for n in names:
    if pn[n]:
        avg = {k: round(np.mean([r[k] for r in pn[n]]), 1) for k in pn[n][0]}
        print(n, avg)
