# Gemini expressive voice (Interactions API). Style goes in speech_metadata.style (never spoken);
# text stays the exact words + vocal tags like <gasp> <laugh> <short pause>.
# Free tier: about 10 requests/day per model. Key from igpage/.env (never printed).
import base64, json, os, sys, time, urllib.request

MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]  # first one with quota left wins

def key():
    for line in open(os.path.join(os.path.dirname(__file__), "..", ".env")):
        if line.startswith("GEMINI_API_KEY="): return line.split("=", 1)[1].strip()

def speak(out, voice, items, models=None):
    """items: [(text, style)] -> one WAV with all parts in order."""
    for model in (models or MODELS):
        body = {"model": model,
                "input": [{"type": "user_input", "content": [
                    {"type": "text", "text": t, "annotations": [{"type": "speech_metadata", "style": s}]} for t, s in items]}],
                "response_format": {"type": "audio"},
                "generation_config": {"speech_config": [{"voice": voice}]}}
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/interactions", data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json", "x-goog-api-key": key()})
        for i in range(3):
            try:
                d = json.load(urllib.request.urlopen(req, timeout=300))
                data = b"".join(base64.b64decode(c["data"]) for st in d["steps"] for c in st.get("content", []) if c.get("type") == "audio")
                open(out, "wb").write(data); print("voice model:", model); return out
            except urllib.error.HTTPError as e:
                msg = e.read().decode()[:200]
                if e.code == 429: print(model, "quota used up today"); break
                if e.code in (500, 503) and i < 2: time.sleep(10); continue
                sys.exit(f"{model} HTTP {e.code}: {msg}")
    sys.exit("no voice model with free quota left today")
