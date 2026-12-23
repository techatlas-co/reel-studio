# Writes a new reel script (spec JSON) from a topic, using free Gemini (url_context reads the given official pages).
# Usage: .venv/bin/python reel/write_spec.py "topic in plain words" KEYWORD URL [URL ...]
#   URLs = official pages with the facts (help docs, company blog). The writer uses ONLY these pages.
# Output: reel/reels/<id>.json  (read the "sources" and "facts" before posting)
import datetime, json, os, re, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(__file__)); import gvoice

topic = sys.argv[1]; keyword = (sys.argv[2] if len(sys.argv) > 2 else "GUIDE").upper(); urls = sys.argv[3:]
if not urls: sys.exit("give 1-3 official source URLs after the keyword")
base = json.load(open(os.path.join(os.path.dirname(__file__), "reels", "_page.json")))
example = json.load(open(os.path.join(os.path.dirname(__file__), "reels", "website-free.json")))
for k in ("gvoice", "gvoiceName", "music", "musicStart", "musicCredit", "handle", "checked", "sources", "id", "caption", "hashtags"): example.pop(k, None)
NL = "\n"
today = datetime.date.today().strftime("%-d %b %Y")

PROMPT = f"""You write 30-38 second Instagram Reel scripts for an Indian Hinglish tech-tips page. Viewers must TRUST every fact.
Topic: {topic}
Comment keyword: {keyword}
Today: {today}

STEP 1. Read these official pages and use ONLY facts stated there (never invent features, prices, menu names or limits; if unsure, leave it out):
{NL.join(urls)}
STEP 2. Write the reel as JSON exactly in the schema of the example below. Rules:
- LANGUAGE: only "cap" (spoken words) is Hinglish. EVERY on-screen field (title, titleDone, codeLabel, greet, toast, doc, labels, items text, good, bad, guide, dmText, dmLink, chips, chipsLabel, stamp, shout) and the Instagram caption are in clear, premium ENGLISH. Exception: "typed" may be what a real Indian user types.
- "cap" of each scene = the exact spoken words in Hinglish (Hindi in Roman letters + English tech words), short punchy sentences, natural creator style ("Ruko!", "Arre", "Dekho"). Total 85-110 words across all scenes.
- 5 to 7 scenes. First scene type "hook" (shock + promise in the first 2 seconds). Last scene type "cta" which must contain the words "Follow karo, comment karo {keyword}" and say the guide comes "seedha DM mein".
- Allowed scene types and their fields:
  hook: shout, from (optional big number like "₹20,000" or "5 ghante"), to (optional, e.g. "₹0"), stamp (1 word), emoji, chips (list), chipsLabel, cues{{shrink,from,emoji,strike,stamp,chips}}
  prompt: step, title, url, greet, typed (what the user types/pastes), cues{{url,type}}
  build: title, titleDone, codeLabel, code (6-12 short lines), site{{icon,name,tag,nav,hero,items:[[emoji,name,value]],button}}, cues{{done}}
  publish: step, title, doc, button, link, toast, phone{{emoji,name,button,badge}}, cues{{click,link,toast,live}}
  list: title, items:[{{icon,text,cue}}] (3-5 items, text under 40 chars)
  compare: title, wrong{{label,text}}, right{{label,text}}, cues{{wrong,cross,right}}
  truth: title, good, chips (optional list), bad, source (domain), cues{{good,chips,bad,source,shake}}  (always include one honest limit)
  cta: guide (2 short lines), guideSub, dmText, dmLink, cues{{follow,comment,keyword}}
- Every cue value MUST be a word that appears in that scene's "cap" (the first letters of it). Cues decide when animations fire.
- Each scene also gets "gstyle": a short acting direction for the voice (emotion + pace + which words to stress), friendly and warm, like talking to a friend. Do not describe accent or persona (added automatically).
- Top level fields: "id" (kebab-case), "keyword": "{keyword}", "checked": "{today}", "sources": [the URLs above that you used], "facts": [each fact used, one line, with its source URL],
  "caption": Instagram caption (English, calm and premium, 3-6 short lines, ends with 'Comment {keyword} and the full guide comes to your DM.'), "hashtags": 8-12 relevant hashtags.
Example of the exact format (different topic):
{json.dumps(example, ensure_ascii=False)}

Answer with ONLY the JSON object."""

body = {"contents": [{"parts": [{"text": PROMPT}]}], "tools": [{"url_context": {}}], "generationConfig": {"temperature": .7}}
for m in ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-flash-latest"] * 4:
    try:
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json", "x-goog-api-key": gvoice.key()})
        d = json.load(urllib.request.urlopen(req, timeout=300))
        txt = "".join(p.get("text", "") for p in d["candidates"][0]["content"]["parts"])
        spec = json.loads(re.search(r"\{.*\}", txt, re.S).group(0)); break
    except Exception as e:
        print(m, "failed:", str(e)[:100]); time.sleep(15)
else:
    sys.exit("writer failed, try again later")

# checks: cues must exist in captions, word count, first/last scene types
probs = []
for i, sc in enumerate(spec["scenes"]):
    caps = [re.sub(r"[^\w.]", "", w.lower()) for w in sc["cap"].split()]
    for k, v in (sc.get("cues") or {}).items():
        if v and not any(c.startswith(re.sub(r"[^\w.]", "", str(v).lower())) for c in caps): probs.append(f"scene {i} cue {k}='{v}' not in words")
n = sum(len(sc["cap"].split()) for sc in spec["scenes"])
if spec["scenes"][0]["type"] != "hook" or spec["scenes"][-1]["type"] != "cta": probs.append("first must be hook, last cta")
spec.update({k: v for k, v in base.items() if k not in spec or k in ("handle", "gvoice", "gvoiceName", "music", "musicStart", "musicCredit")})
out = os.path.join(os.path.dirname(__file__), "reels", spec["id"] + ".json")
json.dump(spec, open(out, "w"), ensure_ascii=False, indent=1)
print("wrote", out, f"({n} words, {len(spec['scenes'])} scenes)")
print("FACTS TO CHECK:"); [print(" -", f) for f in spec.get("facts", [])]
if probs: print("WARNINGS (fix in the JSON):"); [print(" -", p) for p in probs]
