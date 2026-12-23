# Lets Claude "hear" a voice file: Gemini transcribes it with timestamps and rates the delivery.
# Usage: .venv/bin/python reel/hear.py FILE.wav
import base64, json, sys, urllib.request, os
sys.path.insert(0, os.path.dirname(__file__)); import gvoice
a = base64.b64encode(open(sys.argv[1], "rb").read()).decode()
ask = ("Transcribe this audio exactly (Roman letters), with [mm:ss] at each sentence. Then in 3 short lines: "
       "1) does it sound like a real excited human creator or flat robotic? score 1-10 for emotion, "
       "2) accent (Indian or not), 3) any extra words that should not be there, or long silences.")
body = {"contents": [{"parts": [{"inlineData": {"mimeType": "audio/wav", "data": a}}, {"text": ask}]}]}
import time
for model in ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-flash-latest"]:
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                 data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": gvoice.key()})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=120)); break
    except urllib.error.HTTPError as e:
        print(model, e.code, e.read().decode()[:150]); time.sleep(3)
print(d["candidates"][0]["content"]["parts"][0]["text"])
