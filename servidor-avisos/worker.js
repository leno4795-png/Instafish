// El Picadón · envío de notificaciones al móvil (Cloudflare Worker)
// Necesita un secreto llamado SA con el contenido del archivo JSON de la cuenta de servicio de Firebase.
const PROJECT = "instafish-dea74";
const API_KEY = "AIzaSyCdeQN52QXP2-T5NWKYwZ9OWz6SQDteEUg";
const ORIGIN = "https://picadon.casther.app";
const ORIGINS = [ORIGIN, "https://leno4795-png.github.io"];
const SITE = ORIGIN + "/";
const FS = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
const ACCION = {
  like: "ha dado me gusta a tu captura 🐟",
  follow: "ha empezado a seguirte",
  comment: "ha comentado tu captura",
  mention: "te ha etiquetado",
  share: "ha compartido tu captura",
  msg: "te ha enviado un mensaje",
  slike: "ha picado tu historia 🐟",
  creply: "ha respondido a tu comentario",
  linv: "te ha invitado a una liga 🏆",
  nuevo: "se ha registrado"
};
const CON_POST = ["like", "comment", "mention", "share", "creply"];
let cache = { t: "", exp: 0 };

const b64u = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const str = f => (f && f.stringValue) || "";
const ms = f => (f && f.timestampValue ? Date.parse(f.timestampValue) : 0);

async function accessToken(saStr) {
  if (cache.t && Date.now() < cache.exp) return cache.t;
  const sa = JSON.parse(saStr), now = Math.floor(Date.now() / 1000);
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ alg: "RS256", typ: "JWT" });
  const claim = enc({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600
  });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim)));
  const r = await (await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + head + "." + claim + "." + b64u(sig)
  })).json();
  if (!r.access_token) throw new Error("no hay acceso a Google: " + (r.error_description || r.error || "revisa el secreto SA"));
  cache = { t: r.access_token, exp: Date.now() + (r.expires_in - 120) * 1000 };
  return cache.t;
}

const fsFetch = (path, tk, init = {}) =>
  fetch(FS + path, { ...init, headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" } });

async function manejar(req, env) {
  const idt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!idt) throw new Error("sin sesión");
  const b = await req.json().catch(() => ({}));
  const to = String(b.to || ""), t = String(b.t || ""), pid = String(b.pid || "");
  if (!ACCION[t] || !/^[A-Za-z0-9]{20,40}$/.test(to) || !/^[A-Za-z0-9]{0,40}$/.test(pid)) throw new Error("datos no válidos");

  // 1) quién envía (se comprueba con Firebase, no con lo que diga la app)
  const who = await (await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + API_KEY, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: idt })
  })).json();
  const from = who.users && who.users[0] && who.users[0].localId;
  if (!from) throw new Error("sesión no válida");
  if (from === to) return { skip: "propio" };
  const tk = await accessToken(env.SA);

  // 2) que el hecho ocurrió de verdad (la app lo anota antes de pedir el aviso)
  if (t === "msg") {
    const r = await fsFetch("/chats/" + [from, to].sort().join("_"), tk);
    const f = r.ok ? ((await r.json()).fields || {}) : {};
    if (str(f.ls) !== from || Date.now() - ms(f.lastAt) > 120000) throw new Error("mensaje no verificado");
  } else {
    const r = await fsFetch("/users/" + to + ":runQuery", tk, {
      method: "POST",
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "notifs" }], orderBy: [{ field: { fieldPath: "c" }, direction: "DESCENDING" }], limit: 8 } })
    });
    const rows = r.ok ? (await r.json()).filter(x => x.document).map(x => x.document.fields || {}) : [];
    const mine = rows.filter(f => str(f.t) === t && str(f.from) === from && str(f.pid) === pid);
    if (!mine.length || Date.now() - ms(mine[0].c) > 120000) throw new Error("evento no verificado");
    if (mine.length > 1 && ms(mine[0].c) - ms(mine[1].c) < 600000) return { skip: "repetida" };
  }

  // 3) ¿quiere recibir este tipo de aviso?
  const ru = await fsFetch("/users/" + to, tk);
  const fu = ru.ok ? ((await ru.json()).fields || {}) : {};
  const np = (fu.np && fu.np.mapValue && fu.np.mapValue.fields) || {};
  if (np[t] && np[t].booleanValue === false) return { skip: "desactivado" };

  // 4) sus dispositivos
  const rt = await fsFetch("/users/" + to + "/tokens?pageSize=20", tk);
  const docs = rt.ok ? ((await rt.json()).documents || []) : [];
  if (!docs.length) return { sent: 0 };

  // 5) nombre de quien lo hizo y envío
  const rn = await fsFetch("/users/" + from, tk);
  const nombre = (rn.ok ? str(((await rn.json()).fields || {}).n) : "").slice(0, 40) || "Alguien";
  const link = SITE + (pid && CON_POST.includes(t) ? "?post=" + pid : "");
  let sent = 0;
  for (const d of docs) {
    const token = str((d.fields || {}).t);
    if (!token) continue;
    const r = await fetch("https://fcm.googleapis.com/v1/projects/" + PROJECT + "/messages:send", {
      method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token, notification: { title: "El Picadón", body: t === "nuevo" ? "🎉 Nuevo usuario registrado en El Picadón" : nombre + " " + ACCION[t] },
        webpush: { fcm_options: { link }, notification: { icon: SITE + "icon-192.png" } } } })
    });
    if (r.ok) sent++;
    else if (r.status === 404 || r.status === 400) await fetch("https://firestore.googleapis.com/v1/" + d.name, { method: "DELETE", headers: { Authorization: "Bearer " + tk } });
  }
  return { sent };
}

// ===== Cuenta oficial "La Picada": un consejo al día =====
// Los consejos viven en consejos.json (en GitHub): se pueden cambiar sin tocar este código.
const BOT = "lapicada";
let ultimoDia = "";
const sv = v => ({ stringValue: String(v) });
// Ficha informativa del día desde Wikipedia (texto y foto reales, con fuente). Si falla, se usa un consejo de consejos.json.
const DIA_TIPO = ["consejo", "especie", "curiosidad", "consejo", "especie", "tecnica", "especie"]; // domingo..sábado
const CAT = { especie: ["🐟", "Especie del día"], curiosidad: ["🌊", "Curiosidad del mar"], tecnica: ["🪢", "Técnica y equipo"] };
function recorta(x, max) {
  x = String(x || "").replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  if (x.length <= max) return x;
  const c = x.slice(0, max), i = Math.max(c.lastIndexOf(". "), c.lastIndexOf("; "));
  return i > 120 ? c.slice(0, i + 1) : c.replace(/\s+\S*$/, "") + "…";
}
async function fichaWiki(titulo) {
  const r = await fetch("https://es.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(titulo.replace(/ /g, "_")), { headers: { "User-Agent": "LaPicada/1.0 (https://leno4795-png.github.io/Instafish/)", "Accept": "application/json" }, redirect: "follow" });
  if (!r.ok) return null;
  const j = await r.json();
  if (j.type !== "standard" || !j.extract || j.extract.length < 80) return null;
  let img = j.originalimage && j.originalimage.source, w = (j.originalimage && j.originalimage.width) || 0;
  if (!img || !/^https:\/\/upload\.wikimedia\.org\//.test(img)) return null;
  if (w > 1000 && j.thumbnail && j.thumbnail.source) img = j.thumbnail.source.replace(/\/\d+px-/, "/960px-");
  else if (w > 1600) return null;
  const page = j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page;
  return { ti: j.title, tx: recorta(j.extract, 330), f: img, src: page || "", fu: "Wikipedia" };
}
async function fichaDelDia(hoy, forzado) {
  const d = Math.floor(Date.now() / 864e5), tipo = forzado || DIA_TIPO[new Date().getUTCDay()];
  if (tipo === "consejo") return null;
  const F = await (await fetch(SITE + "fichas.json?d=" + hoy)).json();
  const L = F[tipo === "especie" ? "especies" : tipo === "curiosidad" ? "curiosidades" : "tecnicas"];
  if (!Array.isArray(L) || !L.length) return null;
  for (let k = 0; k < 8; k++) {
    try { const f = await fichaWiki(L[(d + k) % L.length]); if (f) return { ...f, em: CAT[tipo][0], cat: CAT[tipo][1] }; } catch (e) {}
  }
  return null;
}
async function publicarConsejo(env, forzado) {
  const hoy = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  if (!forzado && ultimoDia === hoy) return { ya: true };
  const tk = await accessToken(env.SA), H = { Authorization: "Bearer " + tk, "Content-Type": "application/json" };
  const id = "tip_" + hoy + (forzado ? "_" + forzado : "");
  const ex = await fetch(FS + "/posts/" + id, { headers: H });
  if (ex.ok) { if (!forzado) ultimoDia = hoy; return { ya: true }; }
  let t = null;
  try { t = await fichaDelDia(hoy, forzado); } catch (e) { t = null; }
  if (!t) {
    const L = await (await fetch(SITE + "consejos.json?d=" + hoy)).json();
    if (!Array.isArray(L) || !L.length) throw new Error("consejos.json vacío");
    t = L[Math.floor(Date.now() / 864e5) % L.length];
  }
  // 1) la cuenta oficial (se crea o se refresca; no toca seguidores ni otros datos)
  const campos = ["n", "nl", "nh", "b", "av", "of"].map(f => "updateMask.fieldPaths=" + f).join("&");
  const u = await fetch(FS + "/users/" + BOT + "?" + campos, { method: "PATCH", headers: H, body: JSON.stringify({ fields: {
    n: sv("La Picada"), nl: sv("la picada"), nh: sv("lapicada"), b: sv("Cuenta oficial. Consejos y novedades para pescadores."),
    av: sv(SITE + "icon-192.png"), of: { booleanValue: true } } }) });
  if (!u.ok) throw new Error("no se pudo crear la cuenta oficial: " + u.status);
  // 2) el consejo de hoy (id fijo: si se repite la orden, no se duplica)
  const p = await fetch(FS + "/posts?documentId=" + id, { method: "POST", headers: H, body: JSON.stringify({ fields: {
    uid: sv(BOT), u: sv("La Picada"), k: sv("tip"), em: sv(t.em || "💡"), cat: sv(t.cat || "Consejo del día"), ti: sv(t.ti), tx: sv(t.tx),
    ...(t.f ? { f: sv(t.f), src: sv(t.src || ""), fu: sv(t.fu || "") } : {}),
    likes: { arrayValue: { values: [] } }, pub: { booleanValue: true }, c: { timestampValue: new Date().toISOString() } } }) });
  if (p.status === 409) { if (!forzado) ultimoDia = hoy; return { ya: true }; }
  if (!p.ok) throw new Error("no se pudo publicar: " + p.status + " " + (await p.text()).slice(0, 120));
  if (!forzado) ultimoDia = hoy;
  return { publicado: t.ti, foto: !!t.f };
}

export default {
  async fetch(req, env) {
    const og = req.headers.get("Origin"), cors = { "Access-Control-Allow-Origin": ORIGINS.includes(og) ? og : ORIGIN, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method === "GET" && new URL(req.url).pathname === "/publicar") {
      try { return new Response(JSON.stringify(await publicarConsejo(env, ["especie", "curiosidad", "tecnica"].includes(new URL(req.url).searchParams.get("tipo")) ? new URL(req.url).searchParams.get("tipo") : "")), { headers: { "Content-Type": "application/json" } }); }
      catch (e) { return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 500, headers: { "Content-Type": "application/json" } }); }
    }
    if (req.method !== "POST") return new Response("El Picadón push: funcionando", { headers: cors });
    if (!ORIGINS.includes(og)) return new Response("origen no permitido", { status: 403, headers: cors });
    try {
      return new Response(JSON.stringify(await manejar(req, env)), { headers: { ...cors, "Content-Type": "application/json" } });
    } catch (e) {
      return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(publicarConsejo(env)); }
};