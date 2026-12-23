# Reel studio (free, one command)

Makes a ready-to-post Instagram Reel: expressive Hinglish voice, animated scenes, word-by-word captions, music, sound effects, cover and caption.
Cost: ₹0 (Gemini free tier + this laptop). One reel ≈ 1 voice request + 1 timing request + ~10 min render.

## Make a new reel
```bash
cd ~/NewB/igpage
./make.sh new "topic in plain words" KEYWORD https://official-page-1 https://official-page-2
```
- The writer reads ONLY the pages you give (official help docs / company blog) and writes the script.
- It prints **FACTS TO CHECK**. Open `reel/reels/<id>.json`, read `facts`, fix anything wrong, then run `./make.sh build reel/reels/<id>.json` if you edited it.
- Finished files: `out/<id>/post/` → `reel.mp4`, `cover.jpg`, `caption.txt` (caption + hashtags + music credit), `sources.txt`.

Other commands:
- `./make.sh build reel/reels/<id>.json` — rebuild after editing text (keeps the same voice take).
- `./make.sh revoice reel/reels/<id>.json` — new voice take (uses 1 free voice request).

## Settings for every reel: `reel/reels/_page.json`
- `handle`: the Instagram handle shown on screen (**set this once the account exists**).
- `gvoice`: voice ID. `anchor` = `voice_4odsvkv7f02c` (picked by blind AI panel + acoustic scoring, see `out/voice-design/scores.json`). Other designed voices are in `reel/voices.json`.
- `music`: track in `reel/music/` (Kevin MacLeod, CC BY 4.0 — the credit line is added to the caption automatically). Delete the field to use the built-in synth beat.

## Scene types (in the script JSON)
| type | what it shows |
|---|---|
| `hook` | big shout, number that counts down (e.g. ₹20,000 → ₹0), stamp, emoji, step chips |
| `prompt` | browser + someone typing a prompt, key sounds |
| `build` | a website/app assembling itself + scrolling code |
| `publish` | cursor clicks a button, ripples + confetti, link copied, live phone |
| `list` | numbered checklist, current item glows |
| `compare` | "Galat vs Sahi" cards, wrong one crossed out |
| `truth` | honest good ✓ / limit ✕ cards + "Checked <date> · source" |
| `cta` | guide cover, Follow → Following, comment typed, DM notification, "Follow + Comment KEYWORD" |

`cues` in each scene = the spoken word at which each animation fires (must be a word from that scene's `cap`).

## Files
- `reel/voice_g.py` voice (Gemini, style per scene) · `reel/align.py` word timings · `reel/studio.js|html` animation templates
- `reel/render.mjs` frames → MP4 · `reel/audio.py` music + sound effects · `reel/package.py` post folder
- `reel/write_spec.py` script writer · `reel/voicescore.py` voice scoring · `reel/hear.py` lets the AI listen to a file
- Sounds: `reel/sfx/` (Kenney, CC0). Key: `.env` (private, never commit or share).

## Limits (free tier)
- ~10 voice requests/day per voice model (2 models) → several reels a day. Resets 1:30 pm IST.
- Google servers sometimes say "busy" (503): scripts wait and retry; word timing falls back to an estimate if needed.
- Google Search grounding is not free → always pass official URLs to `new`.

## Added 24 Dec 2026
- **Page settings** `reel/reels/_page.json`: handle (@techatlas.co), avatar (`reel/assets/avatar.jpg`), music, and `voiceStyle` (the friendly persona added to every scene's voice direction). Every reel uses these automatically.
- **Language rule**: only the spoken words (`cap`) are Hinglish. Every on-screen label and the Instagram caption are English (the script writer follows this).
- **Faster render**: `render.mjs` uses up to 4 browser pages at once.
- **Guide site** `site/`: home page + one folder per guide (`site/guides/<name>/index.html`), shared `style.css` + `guide.js` (tick boxes, copy buttons). Deploy: `npx wrangler pages deploy site --project-name techatlas-guides`.
- **Posting**: `package.py` also copies the reel and cover to `site/media/` (public link Instagram downloads from). `reel/queue.json` lists reels in order with `at` (India time). `reel/post.py` posts the next due reel (needs `IG_TOKEN` in `.env`). `--dry` shows what it would post.
- **Each reel needs a guide**: keyword → guide page. Add it to `queue.json` with the guide path.
