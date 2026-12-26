// Tech Atlas DM bot (Cloudflare Worker, free plan).
// Comment a keyword -> private DM with an "I'm following" button -> we check the follow -> guide link (or ask again).
// Any comment counts: the guide is the one for that reel (or the keyword typed).
// Gets comments two ways: Meta webhook (instant) and a 10-minute check of the latest reels (backup).
// Secrets: IG_TOKEN, VERIFY_TOKEN, APP_SECRET (optional, checks webhook signatures). KV: STATE (handled comment ids).

const HOST = "https://graph.facebook.com/v23.0";
const SITE = "https://techatlas-guides.igpage.workers.dev";
const GUIDES = {
  WEBSITE: { title: "Put your Claude website online", path: "/guides/own-domain/" },
  DATA:    { title: "Your Instagram data + AI prompts", path: "/guides/instagram-data/" },
  PROMPT:  { title: "The 4-part prompt formula + 20 prompts", path: "/guides/prompts/" },
};
const HANDLE = "@techatlas.co";
const PUBLIC_REPLIES = ["Sent! Check your DMs 📩", "Done, it's in your DMs ✅", "Check your inbox 📩", "Sent you the guide ✨"];

const findKeyword = (text = "") => {
  const words = text.toUpperCase().match(/[A-Z]+/g) || [];
  return Object.keys(GUIDES).find(k => words.includes(k));
};

async function api(env, method, path, body) {
  const url = new URL(HOST + "/" + path);
  const init = { method, headers: {} };
  if (method === "GET") {
    for (const [k, v] of Object.entries(body || {})) url.searchParams.set(k, v);
    url.searchParams.set("access_token", env.IG_TOKEN);
  } else {
    init.headers["content-type"] = "application/json";
    init.headers["authorization"] = "Bearer " + env.IG_TOKEN;
    init.body = JSON.stringify(body);
  }
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) console.log("API error", method, path, JSON.stringify(j.error || j));
  return { ok: r.ok, ...j };
}

const send = (env, recipient, message) =>
  api(env, "POST", `${env.IG_USER_ID}/messages`, { recipient, message });

const followButton = (kw) => ({
  attachment: { type: "template", payload: {
    template_type: "button",
    text: `Hi! 👋 Your free guide "${GUIDES[kw].title}" is ready.\n\nGuides are for followers only. Follow ${HANDLE}, then tap the button below 👇`,
    buttons: [{ type: "postback", title: "I'm following ✅", payload: "CHK:" + kw }],
  } },
});

const notYet = (kw) => ({
  attachment: { type: "template", payload: {
    template_type: "button",
    text: `Hmm, it looks like you're not following ${HANDLE} yet 🙂\n\nTap Follow on our profile, then tap the button again.`,
    buttons: [{ type: "postback", title: "I'm following ✅", payload: "CHK:" + kw }],
  } },
});

const guideMsg = (kw) => ({
  attachment: { type: "template", payload: {
    template_type: "button",
    text: `Thanks for following! 🙌 Here is your guide: "${GUIDES[kw].title}". Simple steps, no tech skills needed.`,
    buttons: [{ type: "web_url", title: "Open the guide", url: SITE + GUIDES[kw].path }],
  } },
});

// Which guide belongs to which reel: queue.json (reel id -> keyword) + KV posted:<reel id> = Instagram media id.
async function mediaKeyword(env, mediaId) {
  if (!mediaId) return null;
  const queue = await (await fetch(SITE + "/media/queue.json", { cf: { cacheTtl: 300 } })).json().catch(() => []);
  for (const q of queue) if ((await env.STATE.get("posted:" + q.id)) === mediaId) return q.keyword;
  return null;
}

// One comment (any text): dedupe, private DM with follow button, short public reply.
// The guide is the keyword in the comment if there is one, else the guide of the reel it was left on.
async function onComment(env, c, mediaId) {
  if (!c?.id || c.from?.id === env.IG_USER_ID || c.parent_id) return; // skip our own replies and reply threads
  const kw = findKeyword(c.text) || await mediaKeyword(env, mediaId || c.media?.id);
  if (!kw) return;
  if (await env.STATE.get("c:" + c.id)) return;
  await env.STATE.put("c:" + c.id, kw, { expirationTtl: 60 * 60 * 24 * 30 });
  let r = await send(env, { comment_id: c.id }, followButton(kw));
  // Meta sometimes answers "unexpected error" (code 2) even though the DM went out: treat it as sent.
  if (!r.ok && r.error?.code === 2) r = { ok: true };
  if (!r.ok) // some accounts can't get buttons in a first private reply: fall back to plain text
    r = await send(env, { comment_id: c.id }, { text: `Hi! 👋 Your free guide "${GUIDES[kw].title}" is ready. Follow ${HANDLE}, then reply ${kw} here and the link comes to you.` });
  if (r.ok) await api(env, "POST", `${c.id}/replies`, { message: PUBLIC_REPLIES[Math.floor(Math.random() * PUBLIC_REPLIES.length)] });
}

async function follows(env, igsid) {
  const u = await api(env, "GET", igsid, { fields: "is_user_follow_business" });
  return u.is_user_follow_business === true;
}

// A DM event: button tap (postback / quick reply) or a typed keyword.
async function onMessage(env, m) {
  const who = m.sender?.id;
  if (!who || who === env.IG_USER_ID || m.message?.is_echo) return;
  const payload = m.postback?.payload || m.message?.quick_reply?.payload || "";
  const kw = payload.startsWith("CHK:") ? payload.slice(4) : findKeyword(m.message?.text);
  if (!kw || !GUIDES[kw]) return;
  const ok = await follows(env, who);
  await send(env, { id: who }, ok ? guideMsg(kw) : (payload ? notYet(kw) : followButton(kw)));
  if (ok) await env.STATE.put("sent:" + who + ":" + kw, "1", { expirationTtl: 60 * 60 * 24 * 365 });
}

async function checkSignature(req, body, env) {
  if (!env.APP_SECRET) return true;
  const sig = (req.headers.get("x-hub-signature-256") || "").replace("sha256=", "");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, "0")).join("");
  return hex === sig;
}

// Backup: look at comments on the 3 newest reels.
async function poll(env) {
  const media = await api(env, "GET", `${env.IG_USER_ID}/media`, { fields: "id", limit: "3" });
  for (const md of media.data || []) {
    const cm = await api(env, "GET", `${md.id}/comments`, { fields: "id,text,from,timestamp,parent_id", limit: "50" });
    for (const c of cm.data || []) await onComment(env, c, md.id);
  }
}

// Auto-posting: site/media/queue.json lists reels with India-time slots. One reel per slot:
// run 1 creates the Instagram upload, a later run publishes it once Instagram has processed the video.
async function postDue(env) {
  const queue = await (await fetch(SITE + "/media/queue.json", { cf: { cacheTtl: 60 } })).json().catch(() => []);
  const nowIST = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  for (const q of queue) {
    if (!q.at || q.at > nowIST || await env.STATE.get("posted:" + q.id)) continue;
    const ctr = await env.STATE.get("ctr:" + q.id);
    if (!ctr) {
      const caption = await (await fetch(`${SITE}/media/${q.id}.txt`)).text();
      const c = await api(env, "POST", `${env.IG_USER_ID}/media`, {
        media_type: "REELS", video_url: `${SITE}/media/${q.id}.mp4`, cover_url: `${SITE}/media/${q.id}.jpg`,
        caption, share_to_feed: true });
      if (c.id) await env.STATE.put("ctr:" + q.id, c.id, { expirationTtl: 60 * 60 * 20 });
      return; // one upload at a time
    }
    const st = await api(env, "GET", ctr, { fields: "status_code" });
    if (st.status_code === "FINISHED") {
      const p = await api(env, "POST", `${env.IG_USER_ID}/media_publish`, { creation_id: ctr });
      if (p.id) { await env.STATE.put("posted:" + q.id, p.id); console.log("posted", q.id, p.id); }
    } else if (st.status_code === "ERROR" || st.status_code === "EXPIRED") {
      console.log("upload failed, will retry", q.id, JSON.stringify(st));
      await env.STATE.delete("ctr:" + q.id);
    }
    return;
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.get("hub.mode") === "subscribe") {
      return url.searchParams.get("hub.verify_token") === env.VERIFY_TOKEN
        ? new Response(url.searchParams.get("hub.challenge"))
        : new Response("forbidden", { status: 403 });
    }
    if (req.method === "POST") {
      const body = await req.text();
      if (!(await checkSignature(req, body, env))) return new Response("bad signature", { status: 401 });
      const data = JSON.parse(body || "{}");
      ctx.waitUntil((async () => {
        for (const e of data.entry || []) {
          for (const ch of e.changes || []) if (ch.field === "comments") await onComment(env, ch.value);
          for (const m of e.messaging || []) await onMessage(env, m);
        }
      })().catch(err => console.log("handler error", err.stack)));
      return new Response("ok");
    }
    return new Response("Tech Atlas DM bot is running.");
  },
  async scheduled(evt, env, ctx) { ctx.waitUntil(Promise.all([poll(env), postDue(env)])); },
};
