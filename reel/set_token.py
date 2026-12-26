# Saves the Instagram token into .env without showing it on screen or in chat.
# Usage: .venv/bin/python reel/set_token.py   (paste the token when asked, press Enter)
import getpass, json, os, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV = os.path.join(ROOT, ".env")

tok = getpass.getpass("Paste the Instagram token (hidden), then press Enter: ").strip()
def get(host, fields):
    url = "https://%s/v23.0/me?" % host + urllib.parse.urlencode({"fields": fields, "access_token": tok})
    return json.load(urllib.request.urlopen(url, timeout=20))

me, host = None, None
for h, f in (("graph.instagram.com", "user_id,username,account_type"), ("graph.facebook.com", "id,name")):
    try:
        me, host = get(h, f), h
        break
    except Exception:
        pass
if not me:
    raise SystemExit("Token did not work. Copy it again from the Meta page and retry.")

lines = [l for l in open(ENV).read().splitlines() if not l.startswith(("IG_TOKEN=", "IG_USER_ID=", "IG_HOST="))]
lines += ["IG_TOKEN=" + tok, "IG_USER_ID=" + str(me.get("user_id", me.get("id", ""))), "IG_HOST=" + host]
open(ENV, "w").write("\n".join(lines) + "\n")
os.chmod(ENV, 0o600)
print("Saved. Connected to %s (%s)." % (me.get("username") or me.get("name"), host))
