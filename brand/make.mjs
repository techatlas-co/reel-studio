// Makes the page's profile picture + highlight covers as PNGs (free, no tools needed).
// Run: node brand/make.mjs   -> brand/out/*.png
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const { chromium } = createRequire("/home/vj/EcomJ/tools/x.js")("playwright");
const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "out");
fs.mkdirSync(dir, { recursive: true });

const Y = "#FACC15", B = "#2563EB", BD = "#1D4ED8", K = "#0B0B0F", W = "#FFFFFF";
const sparkle = (cx, cy, r, fill, stroke = "", sw = 0) =>
  `<path d="M${cx} ${cy - r} C${cx + r * .18} ${cy - r * .18} ${cx + r * .18} ${cy - r * .18} ${cx + r} ${cy}
   C${cx + r * .18} ${cy + r * .18} ${cx + r * .18} ${cy + r * .18} ${cx} ${cy + r}
   C${cx - r * .18} ${cy + r * .18} ${cx - r * .18} ${cy + r * .18} ${cx - r} ${cy}
   C${cx - r * .18} ${cy - r * .18} ${cx - r * .18} ${cy - r * .18} ${cx} ${cy - r}Z"
   fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : ""}/>`;

// Profile picture: "Yantrika" mark. Ink ground, cream yantra ring + diamond, faceted yellow 4-point star (the AI sparkle).
const N = "#0E1220", C = "#F4EBD9", Y2 = "#E0A800", BL = "#3B82F6";
const star = (cx, cy, r, k, light, dark) => { // curved, faceted 4-point sparkle; k = fatness
  const pts = [[0, -1], [1, 0], [0, 1], [-1, 0]], d = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  let out = "";
  for (let i = 0; i < 4; i++) {
    const [tx, ty] = pts[i], a = d[(i + 3) % 4], b = d[i], T = `${cx + tx * r} ${cy + ty * r}`;
    const f = (q, col) => `<path d="M${T} Q${cx + (tx * .12 + q[0] * .04) * r} ${cy + (ty * .12 + q[1] * .04) * r} ${cx + q[0] * r * k} ${cy + q[1] * r * k} L${cx} ${cy} Z" fill="${col}"/>`;
    out += f(a, light) + f(b, dark);
  }
  return out;
};
const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
 <rect width="1080" height="1080" fill="${N}"/>
 <circle cx="540" cy="540" r="335" fill="none" stroke="${C}" stroke-width="12" opacity=".9"/>
 <circle cx="540" cy="540" r="300" fill="none" stroke="${C}" stroke-width="4" opacity=".35"/>
 <polygon points="540,240 840,540 540,840 240,540" fill="none" stroke="${C}" stroke-width="6" opacity=".45"/>
 ${star(540, 540, 300, 0.21, Y, Y2)}
 ${star(770, 318, 56, 0.2, C, "#CFC3AC")}
</svg>`;

// Highlight covers: blue, one thick white icon in the centre (shown as a circle).
const icons = {
  "start-here": `<path d="M470 820 L470 1100 L700 960 Z" fill="${C}" stroke="${C}" stroke-width="40" stroke-linejoin="round"/>`,
  "free-guides": `<path d="M300 830 Q420 790 540 840 L540 1110 Q420 1060 300 1100 Z M780 830 Q660 790 540 840 L540 1110 Q660 1060 780 1100 Z"
     fill="none" stroke="${C}" stroke-width="44" stroke-linejoin="round"/>`,
  "dm-kaise": `<path d="M330 800 H750 Q790 800 790 840 V1030 Q790 1070 750 1070 H520 L410 1150 L430 1070 H330 Q290 1070 290 1030 V840 Q290 800 330 800Z"
     fill="none" stroke="${C}" stroke-width="44" stroke-linejoin="round"/>
     <text x="540" y="1010" font-family="Archivo Black, Arial Black, sans-serif" font-size="190" font-weight="900" fill="${Y}" text-anchor="middle">?</text>`,
  "tools": `<path d="M650 790 a120 120 0 0 0 -150 150 L330 1110 l60 60 L560 1000 a120 120 0 0 0 150 -150 l-80 80 -70 -20 -20 -70 z"
     fill="none" stroke="${C}" stroke-width="44" stroke-linejoin="round"/>`,
};
const cover = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
 <defs>
  <radialGradient id="bg" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#1B2FC9"/><stop offset=".55" stop-color="#0B1680"/><stop offset="1" stop-color="#050A3D"/></radialGradient>
  <linearGradient id="orb" x1="0" x2="1"><stop offset="0" stop-color="#7C5CFF"/><stop offset=".55" stop-color="#E879F9"/><stop offset="1" stop-color="#FFB347"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 </defs>
 <rect width="1080" height="1920" fill="url(#bg)"/>
 <ellipse cx="540" cy="960" rx="360" ry="120" fill="none" stroke="url(#orb)" stroke-width="16" transform="rotate(-18 540 960)" filter="url(#glow)" opacity=".95"/>
 <g filter="url(#glow)">${icons[k].replaceAll(C, "#FFFFFF").replaceAll(Y, "#FFFFFF")}</g></svg>`;

// Preview: avatar in circles at real sizes on light + dark, plus covers.
const circ = (s, bg) => `<div style="background:${bg};padding:14px;display:inline-block">
  <img src="data:image/svg+xml;base64,${Buffer.from(avatar).toString("base64")}" style="width:${s}px;height:${s}px;border-radius:50%;display:block"></div>`;
const preview = `<body style="margin:0;font:14px sans-serif;background:#ddd">
 <div style="display:flex;align-items:center;gap:6px">${[220, 110, 40, 32].map(s => circ(s, "#fff")).join("")}${[110, 40].map(s => circ(s, "#000")).join("")}</div>
 <div style="display:flex;gap:16px;padding:14px;background:#fff">${Object.keys(icons).map(k => `<div style="text-align:center">
  <img src="data:image/svg+xml;base64,${Buffer.from(cover(k)).toString("base64")}" style="width:90px;height:90px;object-fit:cover;border-radius:50%;border:3px solid #ddd"><br>${k}</div>`).join("")}</div></body>`;

const b = await chromium.launch();
const p = await b.newPage();
const shot = async (svg, w, h, file) => {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<body style="margin:0">${svg}</body>`);
  await p.screenshot({ path: path.join(dir, file), clip: { x: 0, y: 0, width: w, height: h } });
};
await shot(avatar, 1080, 1080, "profile-picture.png");
for (const k of Object.keys(icons)) await shot(cover(k), 1080, 1920, `highlight-${k}.png`);
await p.setViewportSize({ width: 820, height: 400 });
await p.setContent(preview);
await p.screenshot({ path: path.join(dir, "preview.png"), fullPage: true });
await b.close();
console.log("done", dir);
