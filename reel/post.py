# Posts ready reels to Instagram on a schedule (official Instagram API, unified login: system-user token on graph.facebook.com).
# Queue: reel/queue.json -> [{"id": "...", "at": "2026-12-26 09:00"}]  (times are India time)
# Needs in .env: IG_TOKEN (long-lived token) ; video + cover must be public URLs (we host them on the guide site).
# Usage: .venv/bin/python reel/post.py            -> posts every queued reel whose time has come
#        .venv/bin/python reel/post.py --dry      -> shows what would be posted, posts nothing
import datetime, json, os, sys, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), "..")
SITE = "https://techatlas-guides.igpage.workers.dev"          # where reel files are hosted (site/media/<id>.mp4)
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
DRY = "--dry" in sys.argv

def env(k):
    for line in open(os.path.join(ROOT, ".env")):
        if line.startswith(k + "="): return line.split("=", 1)[1].strip()

def call(method, path, **params):
    params["access_token"] = env("IG_TOKEN")
    data = urllib.parse.urlencode(params).encode()
    url = f"https://{env('IG_HOST') or 'graph.instagram.com'}/v23.0/{path}" + ("" if method == "POST" else "?" + data.decode())
    req = urllib.request.Request(url, data=data if method == "POST" else None, method=method)
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: sys.exit(f"Instagram said {e.code}: {e.read().decode()[:300]}")

def caption(rid):
    return open(os.path.join(ROOT, "out", rid, "post", "caption.txt"), encoding="utf-8").read().strip()

def publish(rid):
    cap = caption(rid)
    video, cover = f"{SITE}/media/{rid}.mp4", f"{SITE}/media/{rid}.jpg"
    if DRY: print(f"[dry] would post {rid}: {video}\n{cap[:120]}…"); return "dry"
    uid = env("IG_USER_ID")
    c = call("POST", f"{uid}/media", media_type="REELS", video_url=video, cover_url=cover, caption=cap, share_to_feed="true")
    for _ in range(60):                       # Instagram fetches and processes the video
        st = call("GET", c["id"], fields="status_code,status")
        if st.get("status_code") == "FINISHED": break
        if st.get("status_code") == "ERROR": sys.exit(f"Instagram could not process {rid}: {st}")
        time.sleep(10)
    p = call("POST", f"{uid}/media_publish", creation_id=c["id"])
    print("posted", rid, "->", p.get("id")); return p.get("id")

qpath = os.path.join(os.path.dirname(__file__), "queue.json")
queue = json.load(open(qpath))
now = datetime.datetime.now(IST)
for item in queue:
    if item.get("posted") or not item.get("at"): continue   # no time yet = waiting
    when = datetime.datetime.strptime(item["at"], "%Y-%m-%d %H:%M").replace(tzinfo=IST)
    if when > now and not DRY: continue
    item["posted"] = publish(item["id"])
    if not DRY: json.dump(queue, open(qpath, "w"), indent=1)
    break                                    # at most one reel per run, so posts stay spaced out
