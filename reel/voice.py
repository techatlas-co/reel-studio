# Voice for one reel (free Edge neural voice). One take per scene keeps natural flow;
# word timings from the voice are mapped 1:1 onto the Latin caption words.
# Writes out/<id>/voice.wav and timings.json {scenes:[{start,end,words:[{w,s,e}]}], total}
# Usage: .venv/bin/python reel/voice.py reel/reels/<id>.json
import asyncio, json, subprocess, sys, os

GAP = 0.12

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", p]).decode().strip())

async def main(spec_path):
    import edge_tts
    spec = json.load(open(spec_path))
    work = os.path.abspath(os.path.join(os.path.dirname(spec_path), "..", "..", "out", spec["id"]))
    os.makedirs(work, exist_ok=True)
    t, scenes, parts = 0.0, [], []
    for i, sc in enumerate(spec["scenes"]):
        mp3 = os.path.join(work, f"s{i}.mp3")
        c = edge_tts.Communicate(sc["say"], spec["voice"], rate=spec.get("rate", "+0%"),
                                 pitch=spec.get("pitch", "+0Hz"), boundary="WordBoundary")
        wb = []
        with open(mp3, "wb") as f:
            async for ch in c.stream():
                if ch["type"] == "audio": f.write(ch["data"])
                elif ch["type"] == "WordBoundary": wb.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7))
        a, b = max(0, wb[0][0] - 0.04), wb[-1][1] + 0.12
        wav = os.path.join(work, f"s{i}.wav")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(a), "-t", str(b - a), "-i", mp3,
                        "-ar", "48000", "-ac", "1", "-af", "afade=t=out:st=%f:d=0.06" % (b - a - 0.06), wav], check=True)
        d = dur(wav)
        # caption token "word|n" covers n voice words (e.g. claude.ai is read as claude . ai)
        cap = [(w.split("|")[0], int(w.split("|")[1]) if "|" in w else 1) for w in sc["cap"].split()]
        need = sum(n for _, n in cap)
        if need != len(wb):
            print(f"scene {i}: captions need {need} voice words, voice has {len(wb)} -> spread by position")
        words, k = [], 0
        for j, (w, n) in enumerate(cap):
            if need == len(wb):
                s, e = wb[k][0], wb[k + n - 1][1]; k += n
            else:
                q = round(j * (len(wb) - 1) / max(1, len(cap) - 1)); s, e = wb[q]
            words.append({"w": w, "s": round(t + s - a, 3), "e": round(t + e - a, 3)})
        scenes.append({"start": round(t, 3), "end": round(t + d + GAP, 3), "words": words})
        parts.append(wav); t += d + GAP
    sil = os.path.join(work, "gap.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", str(GAP), sil], check=True)
    lst = os.path.join(work, "list.txt")
    with open(lst, "w") as f:
        for p in parts: f.write(f"file '{p}'\nfile '{sil}'\n")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c:a", "pcm_s16le",
                    os.path.join(work, "voice.wav")], check=True)
    total = round(t + 1.6, 3)
    json.dump({"scenes": scenes, "total": total}, open(os.path.join(work, "timings.json"), "w"), indent=1)
    print("voice ok", total, "s")

asyncio.run(main(sys.argv[1]))
