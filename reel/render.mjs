// Renders one reel: page.html + spec + voice timings -> frames (headless Chrome) -> MP4 with voice and small sound effects.
// Usage (nvm prefix needed): node reel/render.mjs reel/reels/<id>.json [--preview 1,8,16,22,30,38]
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import os from "os";
import { spawn, execFileSync } from "child_process";
const { chromium } = createRequire("/home/vj/EcomJ/tools/x.js")("playwright");

const specPath = path.resolve(process.argv[2]);
const pi = process.argv.indexOf("--preview");
const preview = pi > 0 ? process.argv[pi + 1].split(",").map(Number) : null;
const page = JSON.parse(fs.readFileSync(path.join(path.dirname(specPath), "_page.json"), "utf8"));
const spec = { ...page, ...JSON.parse(fs.readFileSync(specPath, "utf8")), handle: page.handle, avatar: page.avatar };
const root = path.resolve(path.dirname(specPath), "..");
const work = path.resolve(root, "..", "out", spec.id);
const times = JSON.parse(fs.readFileSync(path.join(work, "timings.json"), "utf8"));
const FPS = 30, N = Math.ceil(times.total * FPS);

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await p.addInitScript(([s, t]) => { window.SPEC = s; window.TIMES = t; }, [spec, times]);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("file://" + path.join(root, spec.page || "studio.html"));
await p.evaluate(() => document.fonts.ready);
if (errs.length) { console.error(errs); process.exit(1); }

if (preview) {
  for (const s of preview) {
    await p.evaluate((t) => window.render(t), s);
    await p.screenshot({ path: path.join(work, `prev-${s}.jpg`), type: "jpeg", quality: 85 });
  }
  await p.evaluate(() => window.renderCover());
  await p.screenshot({ path: path.join(work, "prev-cover.jpg"), type: "jpeg", quality: 85 });
  console.log("preview frames in", work); await b.close(); process.exit(0);
}

// sound: page reports its effect times; audio.py makes the beat + effects (all original)
fs.writeFileSync(path.join(work, "events.json"), JSON.stringify(await p.evaluate(() => window.EVENTS)));
execFileSync("/home/vj/NewB/igpage/.venv/bin/python", [path.join(root, "audio.py"), work, spec.music ? path.join(root, spec.music) : "", String(spec.musicStart || 0)], { stdio: "inherit" });

await p.evaluate(() => window.renderCover());
await p.screenshot({ path: path.join(work, "cover.jpg"), type: "jpeg", quality: 92 });
const out = path.join(work, `${spec.id}.mp4`);
const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
  "-i", path.join(work, "voice.wav"), "-i", path.join(work, "sfx.wav"), "-i", path.join(work, "music.wav"),
  "-filter_complex", "[1:a]aformat=channel_layouts=stereo,volume=1.6,asplit=2[v][vs];[3:a][vs]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=250[m];[v][2:a][m]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
  "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
  "-r", String(FPS), "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });

// several pages render frames at once (render(t) depends only on t); frames are written to ffmpeg in order
const W = Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2)));
const pages = [p];
for (let i = 1; i < W; i++) {
  const q = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await q.addInitScript(([s, t]) => { window.SPEC = s; window.TIMES = t; }, [spec, times]);
  q.on("pageerror", (e) => errs.push(e.message));
  await q.goto("file://" + path.join(root, spec.page || "studio.html"));
  await q.evaluate(() => document.fonts.ready);
  pages.push(q);
}
const t0 = Date.now(), done = new Map();
let next = 0, written = 0;
const flush = async () => {
  while (done.has(written)) {
    const buf = done.get(written); done.delete(written); written++;
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (written % 150 === 0) process.stdout.write(`frame ${written}/${N}\n`);
  }
};
let flushing = Promise.resolve();
await Promise.all(pages.map(async (pg) => {
  while (true) {
    const f = next++; if (f >= N) break;
    while (done.size > 120) await new Promise((r) => setTimeout(r, 20));   // keep memory small
    await pg.evaluate((t) => window.render(t), f / FPS);
    done.set(f, await pg.screenshot({ type: "jpeg", quality: 92 }));
    flushing = flushing.then(flush);
  }
}));
await flushing; await flush();
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await b.close();
console.log("done", out, ((Date.now() - t0) / 1000).toFixed(0) + "s", errs.length ? errs : "");
