# Word start times for a known script, from Gemini listening to the audio.
# align(wav, words) -> [start seconds per word]  (monotonic, clamped to the file)
import base64, json, os, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(__file__)); import gvoice

def align(wav, words, dur):
    a = base64.b64encode(open(wav, "rb").read()).decode()
    numbered = " ".join(f"{i}:{w}" for i, w in enumerate(words))
    ask = ("This audio speaks exactly these words in order (index:word). For EVERY index give the time in seconds "
           "(3 decimals) when that word starts in the audio. Answer only JSON: {\"t\":[...]} with exactly "
           f"{len(words)} numbers.\n\n{numbered}")
    body = {"contents": [{"parts": [{"inlineData": {"mimeType": "audio/wav", "data": a}}, {"text": ask}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    for model in ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-flash-latest"] * 6:
        for i in range(1):
            try:
                req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                             data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": gvoice.key()})
                d = json.load(urllib.request.urlopen(req, timeout=180))
                t = json.loads(d["candidates"][0]["content"]["parts"][0]["text"])["t"]
                if len(t) != len(words): raise ValueError(f"{len(t)} times for {len(words)} words")
                out, last = [], 0.0
                for x in t: last = min(dur, max(last, float(x))); out.append(last)
                print("aligned with", model); return out
            except Exception as e:
                print(model, "align failed:", str(e)[:80], flush=True); time.sleep(20)
    return None
