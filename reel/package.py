# Makes the "ready to post" folder: reel.mp4, cover.jpg, caption.txt (caption + hashtags + music credit + sources).
# Usage: .venv/bin/python reel/package.py reel/reels/<id>.json
import json, os, shutil, subprocess, sys
spec = json.load(open(sys.argv[1]))
work = os.path.abspath(os.path.join(os.path.dirname(sys.argv[1]), "..", "..", "out", spec["id"]))
post = os.path.join(work, "post"); os.makedirs(post, exist_ok=True)
T = json.load(open(os.path.join(work, "timings.json")))
shutil.copy(os.path.join(work, spec["id"] + ".mp4"), os.path.join(post, "reel.mp4"))
shutil.copy(os.path.join(work, "cover.jpg"), os.path.join(post, "cover.jpg"))  # clean cover rendered by render.mjs
cap = spec.get("caption") or f"Comment {spec['keyword']} for the full guide 📩"
tags = " ".join(spec.get("hashtags", []))
txt = f"{cap}\n\n{tags}\n\n{spec.get('musicCredit', '')}\n"
open(os.path.join(post, "caption.txt"), "w").write(txt)
open(os.path.join(post, "sources.txt"), "w").write(f"Checked: {spec.get('checked')}\n" + "\n".join(spec.get("sources", [])) + "\n\n" + "\n".join(spec.get("facts", [])) + "\n")
# copy for hosting on the guide site (Instagram fetches the video from a public link; Pages allows up to 25 MB a file)
media = os.path.join(os.path.dirname(__file__), "..", "site", "media"); os.makedirs(media, exist_ok=True)
shutil.copy(os.path.join(post, "reel.mp4"), os.path.join(media, spec["id"] + ".mp4"))
shutil.copy(os.path.join(post, "cover.jpg"), os.path.join(media, spec["id"] + ".jpg"))
shutil.copy(os.path.join(post, "caption.txt"), os.path.join(media, spec["id"] + ".txt"))   # the DM bot posts with this caption
mb = os.path.getsize(os.path.join(post, "reel.mp4")) / 1e6
if mb > 24: print(f"WARNING: reel is {mb:.1f} MB, above the 25 MB hosting limit")
print("ready to post ->", post)
