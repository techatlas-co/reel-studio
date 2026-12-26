// Reel studio: generic animated scene templates driven by the spec JSON + voice timings.
// Every text and every timing cue comes from the spec, so new reels need no code.
// Cues: sc.cues.<name> = a caption word (or start of one); the element appears when that word is spoken.
const S = window.SPEC, T = window.TIMES, EV = [];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const E = (x) => 1 - Math.pow(1 - cl(x), 3);
const EIO = (x) => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const B = (x) => { x = cl(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mk = (h, parent) => { const d = document.createElement('div'); d.innerHTML = h.trim(); const e = d.firstChild; parent && parent.appendChild(e); return e; };
const q = (r, s) => r.querySelector(s);
function tr(e, { x = 0, y = 0, s = 1, sx, sy, r = 0, o = 1, b = 0, rx = 0, ry = 0 } = {}) {
  e.style.transform = `perspective(1400px) translate(${x}px,${y}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${r}deg) scale(${sx ?? s},${sy ?? s})`;
  e.style.opacity = cl(o); e.style.filter = b > .2 ? `blur(${b}px)` : 'none';
}
function ent(e, t, t0, kind = 'up', d = .45, base = {}) {
  const p = (t - t0) / d, k = E(p), kb = B(p), o = cl(p * 3) * (base.o ?? 1);
  const m = { ...base };
  if (t < t0) { tr(e, { ...m, o: 0 }); return 0; }
  if (kind === 'up') tr(e, { ...m, y: (m.y || 0) + (1 - k) * 110, o });
  if (kind === 'down') tr(e, { ...m, y: (m.y || 0) - (1 - kb) * 260, o });
  if (kind === 'pop') tr(e, { ...m, s: (m.s || 1) * (.3 + .7 * kb), o });
  if (kind === 'slam') tr(e, { ...m, s: (m.s || 1) * (1 + 1.6 * (1 - k)), b: 24 * (1 - k), o });
  if (kind === 'left') tr(e, { ...m, x: (m.x || 0) - (1 - kb) * 700, o });
  if (kind === 'right') tr(e, { ...m, x: (m.x || 0) + (1 - kb) * 700, o });
  if (kind === 'flip') tr(e, { ...m, ry: (1 - kb) * -95, o });
  if (kind === 'tilt') tr(e, { ...m, y: (m.y || 0) + (1 - k) * 380, rx: (1 - k) * 38, o });
  return cl(p);
}
const ev = (t, type, g) => EV.push({ t: +t.toFixed(3), type, ...(g ? { g } : {}) });
const shakes = []; const shake = (t, a = 26) => shakes.push([t, a]);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const CURSOR = `<svg class="cursor" viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#0E0E10" stroke="#fff" stroke-width="1.6"/></svg>`;

document.getElementById('hd').textContent = S.handle;
if (S.avatar) { document.documentElement.style.setProperty('--avimg', `url(${S.avatar})`); document.body.classList.add('has-av'); }
const cam = document.getElementById('cam');

// ---------- background ----------
const bg = document.getElementById('bg');
const blobs = [['#2F5BFF', .20], ['#FFD60A', .30], ['#FF5E7E', .18]].map(([c]) => { const e = mk(`<div class="blob"></div>`, bg); e.style.background = c; return e; });
const fls = Array.from({ length: 16 }, (_, i) => { const e = mk(`<div class="fl">${'+○◆✦△'[i % 5]}</div>`, bg); return { e, x: rnd() * 1080, y: rnd() * 1920, v: 20 + rnd() * 40, r: rnd() * 360, w: (rnd() - .5) * 60, s: .6 + rnd() * .9 }; });
function drawBg(t) {
  blobs.forEach((e, i) => tr(e, { o: [.20, .30, .18][i], b: 120, x: [520, -260, 300][i] + Math.sin(t * .35 + i * 2) * 220, y: [-160, 620, 1300][i] + Math.cos(t * .28 + i) * 200, s: 1 + .15 * Math.sin(t * .5 + i) }));
  document.getElementById('grid').style.transform = `translateY(${-(t * 30) % 60}px)`;
  fls.forEach((f) => tr(f.e, { x: f.x + Math.sin(t * .6 + f.r) * 30, y: ((f.y - t * f.v) % 2000 + 2000) % 2000 - 60, r: f.r + t * f.w, s: f.s }));
}

// ---------- scene templates ----------
const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}.]/gu, '');
const TEMPLATES = {};

TEMPLATES.hook = (sc, el, X) => {
  const { cue, st } = X;
  const hasFrom = !!sc.from;
  const ruko = mk(`<div class="mega" style="top:${hasFrom ? 300 : 360}px">${esc(sc.shout || 'WAIT!')}</div>`, el);
  const fromNum = hasFrom ? parseInt(String(sc.from).replace(/[^\d]/g, '')) : NaN, toNum = sc.to ? parseInt(String(sc.to).replace(/[^\d]/g, '')) : NaN;
  const prefix = hasFrom ? String(sc.from).match(/^[^\d]*/)[0] : '';
  const price = hasFrom ? mk(`<div class="price">${esc(prefix)}<span>${esc(String(sc.from).slice(prefix.length))}</span></div>`, el) : null;
  const strike = hasFrom ? mk(`<div id="strike" style="width:780px"></div>`, el) : null;
  const stamp = sc.stamp ? mk(`<div class="stampF" style="top:${hasFrom ? 560 : 640}px"><span>${esc(sc.stamp)}</span></div>`, el) : null;
  const emo = sc.emoji ? mk(`<div class="abs" style="left:720px;top:150px;font-size:150px">${sc.emoji}</div>`, el) : null;
  const chips = sc.chips ? mk(`<div class="steps3"${sc.stamp ? ' style="top:960px"' : ''}>${sc.chips.map((c) => `<span>${esc(c)}</span>`).join('')}${sc.chipsLabel ? `<b>${esc(sc.chipsLabel)}</b>` : ''}</div>`, el) : null;
  const tShrink = cue('shrink', 1), tFrom = cue('from', 4), tEmo = cue('emoji', 8), tStrike = cue('strike', 9), tStamp = cue('stamp', 11), tChips = cue('chips', 15);
  ev(st + .02, 'boom'); shake(st + .02, 34);
  if (price) { ev(tFrom, 'boom', .8); shake(tFrom, 28); ev(tStrike, 'swish'); }
  if (emo) ev(tEmo, 'pop');
  if (stamp) { ev(tStamp - .05, 'boom'); shake(tStamp, 36); ev(tStamp + .15, 'coin'); }
  if (chips) [...chips.children].forEach((_, j) => ev(tChips + j * .13, 'pop'));
  return (t) => {
    const up = price ? E((t - tShrink) / .45) : 0;
    ent(ruko, t, st, 'slam', .35, { y: -310 * up, s: 1 - .5 * up });
    if (price) {
      ent(price, t, tFrom, 'down', .5, { y: Math.sin(t * 3) * 6 });
      if (!isNaN(fromNum) && !isNaN(toNum)) {
        const v = t < tStrike + .1 ? fromNum : Math.round(fromNum + (toNum - fromNum) * E((t - tStrike - .1) / .55));
        q(price, 'span').textContent = v.toLocaleString('en-IN') + String(sc.from).replace(/^[^\d]*[\d,]+/, '');
      }
      price.style.color = stamp && t > tStamp ? '#0E0E1055' : '';
      tr(strike, { sx: E((t - tStrike) / .28), sy: 1, o: t > tStrike ? 1 : 0, r: -4 });
    }
    if (stamp) { if (t >= tStamp - .05) ent(stamp, t, tStamp - .05, 'slam', .3, { r: -10 + Math.sin(t * 4) * 2, s: 1 + .03 * Math.sin(t * 7) }); else tr(stamp, { o: 0 }); }
    if (emo) ent(emo, t, tEmo, 'pop', .4, { r: Math.sin(t * 6) * 12, y: Math.sin(t * 4) * 14 });
    if (chips) [...chips.children].forEach((c, j) => ent(c, t, tChips + j * .13, 'pop', .4, { y: Math.sin(t * 5 + j) * 8 }));
  };
};

const badge = (el, n, label) => mk(`<div class="badge"><i>${esc(n)}<span class="ring"></span></i>${esc(label ?? "STEP")}</div>`, el);
const drawBadge = (b, t, st) => { ent(b, t, st + .05, 'pop', .4); const rp = ((t - st) % 1.1) / 1.1; tr(q(b, '.ring'), { s: 1 + rp * .9, o: 1 - rp }); };

TEMPLATES.prompt = (sc, el, X) => {
  const { cue, st, en } = X;
  const b = sc.step ? badge(el, sc.step, sc.stepLabel) : null;
  const ti = mk(`<div class="title" style="top:${b ? 130 : 20}px">${esc(sc.title)}</div>`, el);
  const url = sc.url || '';
  const win = mk(`<div class="card win abs" style="left:0;top:${b ? 300 : 190}px;width:920px"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><div class="url"><span></span></div></div>
    <div class="greet">${esc(sc.greet || 'What should we build today? ✨')}</div><div class="inbox"><span class="ty"></span><span class="caret"></span><div class="sendb">↑</div></div></div>`, el);
  const tu = cue('url', 2), t0 = cue('type', 4), t1 = en - .35, txt = sc.typed || '';
  for (let c = 3; c < txt.length; c += 3) ev(t0 + (t1 - t0) * c / txt.length, 'click', .7);
  for (let c = 0; c < url.length; c++) ev(tu + c * .05, 'click', .5);
  ev(en - .25, 'tap');
  return (t) => {
    if (b) drawBadge(b, t, st);
    ent(ti, t, st + .12, 'up');
    ent(win, t, st + .2, 'tilt', .6, { ry: Math.sin(t * 1.2) * 3 });
    q(win, '.url span').textContent = url.slice(0, cl(Math.floor((t - tu) / .05), 0, url.length));
    const n = Math.floor(cl((t - t0) / Math.max(.3, t1 - t0)) * txt.length);
    q(win, '.ty').textContent = txt.slice(0, n);
    q(win, '.caret').style.opacity = (n < txt.length || Math.floor(t * 3) % 2) ? 1 : 0;
    const press = t > en - .25 && t < en - .1; tr(q(win, '.sendb'), { s: press ? .85 : 1 + .06 * Math.sin(t * 8) * (n >= txt.length) });
  };
};

TEMPLATES.build = (sc, el, X) => {
  const { st, en, w, cue } = X;
  const s = sc.site || {};
  const ti = mk(`<div class="title" style="top:0"></div>`, el);
  const win = mk(`<div class="card win abs" style="left:0;top:150px;width:800px"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div>
    <div class="site"><div class="nav">${s.icon || '✨'} ${esc(s.name)}<em>${esc(s.nav || 'Home · About · Contact')}</em></div>
    <div class="hero"><span class="em">${s.hero || '🚀'}</span><div><h3>${esc(s.name)}</h3><p>${esc(s.tag)}</p></div></div>
    ${(s.items || []).map(([em, n, p]) => `<div class="item"><span>${em}</span>${esc(n)}<b>${esc(p)}</b></div>`).join('')}
    ${s.button ? `<div class="wa">${esc(s.button)}</div>` : ''}</div></div>`, el);
  const lines = sc.code || ['<section class="hero">', '  <h1>…</h1>', '</section>'];
  const code = mk(`<div class="code"><div class="h">✦ ${esc(sc.codeLabel || 'Claude is writing…')}</div><div class="ln">${lines.map(esc).join('<br>')}</div></div>`, el);
  const parts = [q(win, '.nav'), q(win, '.hero'), ...win.querySelectorAll('.item'), q(win, '.wa')].filter(Boolean);
  const last = cue('done', w.length - 2);
  const at = parts.map((_, j) => w[0] + .1 + (last - w[0] - .1) * j / Math.max(1, parts.length - 1));
  const sparks = [[60, 260], [760, 520], [40, 820], [740, 900]].map(([x, y]) => mk(`<div class="spark" style="left:${x}px;top:${y}px">✨</div>`, el));
  at.forEach((x) => ev(x, 'pop', .8)); ev(last, 'ding', .6);
  return (t) => {
    ent(ti, t, st + .05, 'up');
    ti.textContent = t > last ? (sc.titleDone || 'Done! ✅') : (sc.title || 'Building').replace(/[.…]+$/, '') + '.'.repeat(1 + Math.floor(t * 4) % 3);
    ent(win, t, st + .05, 'pop', .5, { rx: Math.sin(t * .9) * 4, ry: Math.sin(t * 1.3) * 6 });
    parts.forEach((p, j) => ent(p, t, at[j], j === 1 ? 'pop' : (j % 2 ? 'right' : 'left'), .4));
    const em = q(win, '.em'); if (em) tr(em, { y: Math.abs(Math.sin(t * 5)) * -22, r: Math.sin(t * 5) * 8 });
    const wa = q(win, '.wa'); if (wa && t > at[at.length - 1]) tr(wa, { s: 1 + .04 * Math.sin(t * 10) });
    ent(code, t, st + .25, 'right', .5, { r: 3 });
    q(code, '.ln').style.transform = `translateY(${-cl((t - st - .3) / Math.max(1, en - st)) * Math.max(0, lines.length * 34 - 220)}px)`;
    sparks.forEach((sp, j) => ent(sp, t, at[Math.min(at.length - 1, j + 2)], 'pop', .35, { r: t * 90, s: .8 + .3 * Math.sin(t * 6 + j) }));
  };
};

TEMPLATES.publish = (sc, el, X) => {
  const { st, cue } = X;
  const b = sc.step ? badge(el, sc.step, sc.stepLabel) : null;
  const ti = mk(`<div class="title" style="top:130px">${esc(sc.title)}</div>`, el);
  const card = mk(`<div class="card abs" style="left:0;top:300px;width:920px;height:330px"><div class="pub"><span class="doc">${esc(sc.doc)}</span><span class="btn">${esc(sc.button || 'Publish')}</span></div></div>`, el);
  const rips = [0, 1, 2].map(() => mk(`<div class="rip"></div>`, el));
  const lnk = mk(`<div class="lnk" style="top:470px">🔗 <span>${esc(sc.link)}</span></div>`, el);
  const toast = mk(`<div class="toast" style="top:660px">${esc(sc.toast || 'Link copied ✓')}</div>`, el);
  const conf = Array.from({ length: 46 }, (_, j) => { const e = mk(`<div class="conf"></div>`, el); e.style.background = ['#2F5BFF', '#FFD60A', '#FF5E7E', '#12A150', '#8A5BFF'][j % 5]; const a = rnd() * Math.PI * 2, v = 600 + rnd() * 900; return { e, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 700, r: rnd() * 720 - 360 }; });
  const ph = sc.phone || {};
  const phone = mk(`<div class="phone" style="top:400px"><div class="scr"><div class="live">● ${esc(ph.badge || 'LIVE')}</div><div style="padding:110px 30px 0;font-size:120px;text-align:center">${ph.emoji || '🌍'}</div><div style="text-align:center;font-weight:900;font-size:46px;padding:0 20px">${esc(ph.name || '')}</div>${ph.button ? `<div style="margin:24px 30px;background:#1FAF5A;color:#fff;font-weight:900;font-size:30px;text-align:center;padding:18px;border-radius:18px">${esc(ph.button)}</div>` : ''}</div></div>`, el);
  const faces = (sc.faces || ['👩', '🧑‍💻', '👨‍🍳', '👵']).map((f, j) => mk(`<div class="face" style="left:${[80, 720, 60, 730][j % 4]}px;top:${[460, 520, 820, 860][j % 4]}px">${f}</div>`, el));
  const cur = mk(CURSOR, el);
  const click = cue('click', 3), tl = cue('link', 4), tt = cue('toast', 5), tlive = cue('live', 7);
  ev(click, 'tap'); ev(click + .03, 'pop'); ev(click + .08, 'ding', .7); ev(tt, 'pop'); ev(tlive, 'whoosh', .7);
  faces.forEach((_, j) => ev(tlive + .25 + j * .22, 'pop', .7));
  return (t) => {
    const mv = E((t - tlive) / .5);
    if (b) { drawBadge(b, t, st); b.style.opacity = cl(+b.style.opacity) * (1 - mv); }
    ent(ti, t, st + .12, 'up', .45, { o: 1 - mv, y: -80 * mv });
    ent(card, t, st + .2, 'tilt', .55, { y: -300 * mv, s: 1 - .25 * mv });
    const btn = q(card, '.btn'); const bb = btn.getBoundingClientRect(), eb = el.getBoundingClientRect();
    const press = t > click && t < click + .15; btn.style.transform = `scale(${press ? .9 : 1})`;
    const cx0 = 120, cy0 = 1000, cx1 = bb.left - eb.left + bb.width * .55, cy1 = bb.top - eb.top + bb.height * .5;
    const k = EIO((t - (click - .75)) / .7);
    tr(cur, { x: cx0 + (cx1 - cx0) * k + Math.sin(k * Math.PI) * 120, y: cy0 + (cy1 - cy0) * k, s: press ? .85 : 1, o: t < click + .9 ? cl((t - st - .3) * 4) : 1 - cl((t - click - .9) * 4) });
    rips.forEach((r, j) => { const p = (t - click - j * .12) / .6; r.style.left = (cx1 - 60) + 'px'; r.style.top = (cy1 - 60) + 'px'; r.style.width = r.style.height = '120px'; tr(r, { s: .3 + p * 2.6, o: p > 0 && p < 1 ? 1 - p : 0 }); });
    conf.forEach((c) => { const d = t - click; if (d < 0 || d > 1.6) { c.e.style.opacity = 0; return; } tr(c.e, { x: cx1 + c.vx * d * .9, y: cy1 + c.vy * d + 1500 * d * d, r: c.r * d * 2, o: 1 - d / 1.6 }); });
    ent(lnk, t, tl, 'up', .4, { y: -300 * mv, s: 1 - .25 * mv, o: 1 - mv });
    ent(toast, t, tt, 'pop', .35, { o: 1 - mv });
    ent(phone, t, tlive, 'tilt', .55, { y: Math.sin(t * 2) * 10, ry: Math.sin(t * 1.4) * 8 });
    q(phone, '.live').style.opacity = Math.floor(t * 2.5) % 2 ? 1 : .35;
    faces.forEach((f, j) => ent(f, t, tlive + .25 + j * .22, 'pop', .4, { y: Math.sin(t * 3 + j) * 12 }));
  };
};

TEMPLATES.truth = (sc, el, X) => {
  const { st, cue } = X;
  const ti = mk(`<div class="title" style="top:30px">${esc(sc.title || 'The honest part 👇')}</div>`, el);
  const g = mk(`<div class="card tcard" style="top:210px"><span class="ic" style="background:var(--green)">✓</span>${esc(sc.good)}</div>`, el);
  const chips = sc.chips ? mk(`<div class="chips" style="top:440px">${sc.chips.map((x) => `<span>${esc(x)}</span>`).join('')}</div>`, el) : null;
  const r = mk(`<div class="card tcard" style="top:${chips ? 600 : 470}px"><span class="ic" style="background:var(--red)">✕</span>${esc(sc.bad)}</div>`, el);
  const src = mk(`<div class="src" style="top:900px">✓ Checked ${esc(S.checked)} · ${esc(sc.source || '')}</div>`, el);
  const tg = cue('good', 0), tc = cue('chips', 1), tb = cue('bad', 6), ts = cue('source', 9), tsh = cue('shake', 12);
  ev(tg + .05, 'ding', .6); if (chips) [...chips.children].forEach((_, j) => ev(tc + j * .15, 'pop', .6)); ev(tb, 'buzz'); shake(tsh, 18); ev(ts, 'swish', .6);
  return (t) => {
    ent(ti, t, st + .05, 'up');
    ent(g, t, tg, 'flip', .5, { y: Math.sin(t * 2) * 5 });
    if (chips) [...chips.children].forEach((c, j) => ent(c, t, tc + j * .15, 'pop', .35));
    const sh = t > tsh && t < tsh + .4 ? Math.sin(t * 90) * 14 * (1 - (t - tsh) / .4) : 0;
    ent(r, t, tb, 'flip', .5, { x: sh });
    ent(src, t, ts, 'up', .4);
  };
};

// numbered checklist: items pop on their cue word (or evenly), the current one glows
TEMPLATES.list = (sc, el, X) => {
  const { st, en, w, cue } = X;
  const ti = mk(`<div class="title" style="top:10px">${esc(sc.title)}</div>`, el);
  const items = (sc.items || []).map((it, j) => mk(`<div class="card litem" style="top:${190 + j * 175}px"><span class="ln">${j + 1}</span><span class="li">${it.icon || ''}</span><span class="lt">${esc(it.text)}</span></div>`, el));
  const at = items.map((_, j) => (sc.items[j].cue ? cue('', 0, sc.items[j].cue) : w[0] + (en - st - .8) * (j + .3) / items.length));
  at.forEach((x) => { ev(x, 'pop'); ev(x + .05, 'tap', .5); });
  return (t) => {
    ent(ti, t, st + .05, 'up');
    let on = -1; at.forEach((x, j) => { if (t >= x) on = j; });
    items.forEach((it, j) => { ent(it, t, at[j], 'left', .45, { s: j === on ? 1.03 : 1 }); it.classList.toggle('on', j === on); });
  };
};

// galat vs sahi: wrong card slams in and gets crossed, right card lands with a ding
TEMPLATES.compare = (sc, el, X) => {
  const { st, cue } = X;
  const ti = mk(`<div class="title" style="top:10px">${esc(sc.title || 'Wrong vs Right')}</div>`, el);
  const wr = mk(`<div class="card ccard wrong" style="top:200px"><span class="tag">❌ ${esc(sc.wrong?.label || 'WRONG')}</span><div>${esc(sc.wrong?.text)}</div><i class="x"></i></div>`, el);
  const ri = mk(`<div class="card ccard right" style="top:560px"><span class="tag">${esc(sc.right?.icon || '✅')} ${esc(sc.right?.label || 'RIGHT')}</span><div>${esc(sc.right?.text)}</div></div>`, el);
  const tw = cue('wrong', 0), tx = cue('cross', 3), trr = cue('right', 6);
  ev(tw, 'whoosh', .6); ev(tx, 'buzz'); shake(tx, 16); ev(trr, 'whoosh', .6); ev(trr + .3, 'ding', .7);
  return (t) => {
    ent(ti, t, st + .05, 'up');
    ent(wr, t, tw, 'left', .45, { o: t > trr ? .55 : 1, s: t > trr ? .94 : 1 });
    tr(q(wr, '.x'), { sx: E((t - tx) / .3), sy: 1, o: t > tx ? 1 : 0, r: -6 });
    ent(ri, t, trr, 'right', .5, { y: Math.sin(t * 2.5) * 6 });
  };
};

TEMPLATES.cta = (sc, el, X) => {
  const { st, w, cue } = X;
  const kw = S.keyword;
  const book = mk(`<div class="book" style="top:60px"><span class="rib">${esc(sc.ribbon || 'FREE GUIDE')}</span><h4>${(sc.guide || ['Free guide']).map(esc).join('<br>')}</h4><p>${esc(sc.guideSub || `₹0 · step-by-step · checked ${S.checked}`)}</p></div>`, el);
  const prof = mk(`<div class="card prof" style="top:420px"><span class="av"><i></i></span><span class="nm">${esc(S.handle)}</span><span class="fbtn">Follow</span></div>`, el);
  const cbar = mk(`<div class="card cbar" style="top:590px"><span style="font-size:60px">💬</span><div class="in"><span class="ph">Add a comment…</span></div><span style="font-size:56px;color:var(--blue);font-weight:900">↑</span></div>`, el);
  const cb = mk(`<div class="cbubble" style="top:760px"><span style="width:84px;height:84px;border-radius:50%;background:linear-gradient(135deg,#FFB86B,#FF5E7E)"></span><span class="tx">${esc(kw)}</span></div>`, el);
  const notif = mk(`<div class="notif"><div class="r1"><span style="font-size:40px">📩</span>${esc(S.handle)} · now</div><div class="r2">${esc(sc.dmText || 'Here is your free guide 👇')}</div><div class="lc">📘 ${esc(sc.dmLink || (sc.guide || []).join(' '))} ↗</div></div>`, el);
  const fin = mk(`<div class="final" style="top:690px"><div style="font-weight:900;font-size:64px;margin-bottom:16px">Follow + Comment</div><span class="kw">${esc(kw)}</span><span class="arrow">👇</span></div>`, el);
  const hearts = Array.from({ length: 8 }, (_, j) => mk(`<div class="abs" style="font-size:56px">${j % 2 ? '💙' : '✨'}</div>`, el));
  const cur = mk(CURSOR, el);
  const tFol = cue('follow', 9), tCom = cue('comment', 11), tKw = cue('keyword', 13, kw);
  const tf = tFol + .25, tc0 = tCom + .3, tc1 = Math.max(tc0 + .4, tKw + .25);
  const kwi = w.findIndex((x) => x >= tKw - .01); const tn = Math.max(tc1 + .35, w[Math.min(w.length - 1, kwi + 1)] || tc1 + .4);
  ev(st + .05, 'riser', .5); ev(st + .1, 'pop'); ev(tf, 'tap'); ev(tf + .05, 'ding', .5);
  for (let c = 0; c < kw.length; c++) ev(tc0 + (tc1 - tc0) * c / kw.length, 'click', .8);
  ev(tc1 + .05, 'tap'); ev(tc1 + .1, 'pop'); ev(tn, 'buzz'); ev(tn + .05, 'ding'); shake(tn, 16); ev(tn + 1.4, 'boom', .6);
  return (t) => {
    const sh = E((t - tFol) / .5), hide = E((t - tn - 1.3) / .4);
    ent(book, t, st + .05, 'tilt', .6, { o: cl(1 - E((t - tn) / .25) + E((t - tn - 1.3) / .4)), y: -40 * sh + Math.sin(t * 2) * 10, s: (1 - .32 * sh) * (1 + .25 * hide), ry: Math.sin(t * 1.5) * 10, rx: Math.sin(t * 1.1) * 4 });
    ent(prof, t, tFol - .15, 'up', .4, { o: 1 - hide, y: -hide * 60 });
    const fol = t > tf; const fb = q(prof, '.fbtn');
    fb.textContent = fol ? 'Following ✓' : 'Follow'; fb.style.background = fol ? '#E4E2DC' : ''; fb.style.color = fol ? 'var(--ink)' : '';
    tr(fb, { s: t > tf && t < tf + .15 ? .9 : 1 + (fol ? 0 : .04 * Math.sin(t * 9)) });
    hearts.forEach((h, j) => { const d = t - tf; const a = j / 8 * Math.PI * 2; if (d < 0 || d > 1) { h.style.opacity = 0; return; } h.style.left = '760px'; h.style.top = '440px'; tr(h, { x: Math.cos(a) * 220 * E(d * 1.5), y: Math.sin(a) * 160 * E(d * 1.5) - 80 * d, s: .6 + d, o: 1 - d }); });
    ent(cbar, t, tCom - .1, 'up', .4, { o: 1 - hide, y: -hide * 60 });
    const n = Math.floor(cl((t - tc0) / (tc1 - tc0)) * kw.length);
    q(cbar, '.in').innerHTML = n ? esc(kw.slice(0, n)) + '<span class="caret"></span>' : '<span class="ph">Add a comment…</span>';
    ent(cb, t, tc1 + .1, 'pop', .4, { o: 1 - hide });
    ent(notif, t, tn, 'down', .5, { x: t > tn && t < tn + .5 ? Math.sin(t * 80) * 10 : 0, o: 1 - E((t - tn - 1.3) / .3) });
    ent(fin, t, tn + 1.4, 'pop', .5, { y: -260 });
    tr(q(fin, '.kw'), { s: 1 + .05 * Math.sin(t * 7) }); tr(q(fin, '.arrow'), { y: Math.abs(Math.sin(t * 5)) * 30 });
    const fbR = fb.getBoundingClientRect(), eR = el.getBoundingClientRect();
    const fx = fbR.left - eR.left + fbR.width * .5, fy = fbR.top - eR.top + fbR.height * .5;
    const k1 = EIO((t - (tf - .6)) / .55), k2 = EIO((t - (tc1 - .5)) / .45);
    const x = 300 + (fx - 300) * k1 + (820 - fx) * k2, y = 1000 + (fy - 1000) * k1 + (640 - fy) * k2;
    tr(cur, { x, y, s: (t > tf && t < tf + .15) || (t > tc1 && t < tc1 + .15) ? .85 : 1, o: cl((t - tf + .7) * 4) * (1 - cl((t - tc1 - .5) * 4)) });
  };
};

// ---------- build scenes ----------
const scenes = S.scenes.map((sc, i) => {
  const el = mk(`<div class="scene"></div>`, cam);
  const words = T.scenes[i].words, w = words.map((x) => x.s), st = T.scenes[i].start, en = T.scenes[i].end;
  // cue(name, fallbackIndex[, literal]): time of the first caption word starting with sc.cues[name] (or literal)
  const cue = (name, k, literal) => {
    const c = literal ?? sc.cues?.[name];
    if (c != null && c !== '') { const n = norm(c); const j = words.findIndex((x) => norm(x.w).startsWith(n)); if (j >= 0) return w[j]; }
    return w[Math.min(Math.max(0, k), w.length - 1)] ?? st;
  };
  if (i > 0) ev(st, 'whoosh');
  const draw = (TEMPLATES[sc.type] || TEMPLATES.list)(sc, el, { st, en, w, cue, i });
  return { el, draw, st, en };
});

// ---------- captions ----------
const capEl = document.getElementById('cap');
const chunks = [];
T.scenes.forEach((s) => { let c = []; s.words.forEach((w, j) => { c.push(w); if (/[.,?!]$/.test(w.w) || c.length === 3 || j === s.words.length - 1) { chunks.push(c); c = []; } }); });
let shownChunk = -1, spans = [];
function drawCap(t) {
  let ci = -1; chunks.forEach((c, i) => { if (t >= c[0].s - .05) ci = i; });
  const last = chunks[chunks.length - 1];
  if (ci < 0 || t > last[last.length - 1].e + .6) { capEl.style.opacity = 0; return; }
  capEl.style.opacity = 1;
  if (ci !== shownChunk) { shownChunk = ci; capEl.innerHTML = ''; spans = chunks[ci].map((w) => mk(`<span>${esc(w.w.replace(/[.,]$/, ''))}</span>`, capEl)); }
  const c = chunks[ci]; const p = (t - c[0].s + .05) / .18;
  tr(capEl, { s: .85 + .15 * B(p), y: (1 - E(p)) * 30 });
  spans.forEach((s, j) => { const on = t >= c[j].s - .03; s.className = on && (j === c.length - 1 || t < c[j + 1].s - .03) ? 'on' : ''; s.style.opacity = on ? 1 : .55; tr(s, { s: s.className ? 1.08 : 1, r: s.className ? (j % 2 ? 2 : -2) : 0 }); });
}

window.EVENTS = EV.sort((a, b) => a.t - b.t);
let FORCE0 = false;
window.coverTime = () => Math.max(...EV.filter((e) => e.t <= T.scenes[0].end + .01).map((e) => e.t), .5) + .9;
window.renderCover = () => { FORCE0 = true; window.render(window.coverTime()); capEl.style.opacity = 0; FORCE0 = false; };
// long titles shrink to one line (never overlap the cards under them); chip rows shrink to fit the width
document.querySelectorAll('.title').forEach((el) => {
  if (!el.textContent.trim()) return;
  el.style.whiteSpace = 'nowrap'; let fs = 96;
  while (el.scrollWidth > 920 && fs > 60) { fs -= 4; el.style.fontSize = fs + 'px'; el.style.letterSpacing = (-fs / 32) + 'px'; }
  if (el.scrollWidth > 920) el.style.whiteSpace = 'normal';
});
document.querySelectorAll('.stampF span').forEach((el) => { let fs = 150; while (el.offsetWidth > 820 && fs > 70) { fs -= 6; el.style.fontSize = fs + 'px'; } });
document.querySelectorAll('.steps3').forEach((el) => { let k = 1; while (el.scrollWidth > 920 && k > .5) { k -= .05; el.style.transform = `scale(${k})`; el.style.transformOrigin = 'center'; } });
window.render = (t) => {
  drawBg(t);
  document.querySelector('#prog i').style.width = (100 * cl(t / T.total)) + '%';
  let cur = 0; scenes.forEach((s, i) => { if (t >= s.st) cur = i; });
  if (FORCE0) cur = 0;
  scenes.forEach((s, i) => {
    if (FORCE0) { s.el.style.display = i ? 'none' : ''; if (!i) { s.draw(t); tr(s.el, {}); } return; }
    const out = t - s.en, inn = t - s.st;
    if (i > cur || (i < cur && out > .32)) { s.el.style.display = 'none'; return; }
    s.el.style.display = '';
    s.draw(t);
    const ko = i < cur ? E(out / .32) : 0, ki = i > 0 ? E(inn / .32) : 1;
    const push = 1 + .035 * cl(inn / (s.en - s.st));
    tr(s.el, { s: (i < cur ? 1 + .25 * ko : .82 + .18 * ki) * push, b: 14 * ko + 10 * (1 - ki), o: i < cur ? 1 - ko : ki });
  });
  let sx = 0, sy = 0; shakes.forEach(([t0, a]) => { const d = t - t0; if (d > 0 && d < .6) { const k = a * Math.exp(-d * 9); sx += Math.sin(d * 60) * k; sy += Math.cos(d * 47) * k * .7; } });
  cam.style.transform = `translate(${sx}px,${sy}px) rotate(${Math.sin(t * .7) * .4 + sx * .03}deg)`;
  drawCap(t);
};
window.render(0);
