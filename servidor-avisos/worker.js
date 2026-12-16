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

// ===== Premios del mes =====
// El día 1 (hora de Madrid) calcula los ganadores del mes anterior y los guarda en premios/{AAAA-MM}.
// Solo cuentan las capturas con la foto hecha en los 3 días antes de subirla (campo fd, lo pone la app).
const DIA = 864e5, TZ = "Europe/Madrid";
const madrid = d => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d).map(p => [p.type, p.value]));
const diaMadrid = ms => { const p = madrid(new Date(ms)); return p.year + p.month + p.day; };
// Medianoche del día 1 del mes (y, m) en Madrid, en ms
function inicioMes(y, m) {
  if (m > 12) { y++; m = 1; }
  const base = Date.UTC(y, m - 1, 1);
  return base - (+madrid(new Date(base)).hour) * 3600e3;
}
function mesAnterior(now) {
  const p = madrid(now), y = +p.year, m = +p.month;
  return m === 1 ? (y - 1) + "-12" : y + "-" + String(m - 1).padStart(2, "0");
}
const val = v => {
  if (!v) return undefined;
  if ("integerValue" in v) return +v.integerValue;
  if ("doubleValue" in v) return +v.doubleValue;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
  if ("mapValue" in v) return obj(v.mapValue.fields || {});
  return undefined;
};
const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val(v)]));
const enc = x => typeof x === "number" ? (Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x })
  : typeof x === "string" ? { stringValue: x } : typeof x === "boolean" ? { booleanValue: x }
  : x instanceof Date ? { timestampValue: x.toISOString() }
  : Array.isArray(x) ? { arrayValue: { values: x.map(enc) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, enc(v)])) } };
const DOC = "projects/" + PROJECT + "/databases/(default)/documents/";

async function postsEntre(tk, a, b) {
  const out = []; let cur = null;
  for (let pag = 0; pag < 200; pag++) {
    const q = { from: [{ collectionId: "posts" }], where: { compositeFilter: { op: "AND", filters: [
      { fieldFilter: { field: { fieldPath: "c" }, op: "GREATER_THAN_OR_EQUAL", value: { timestampValue: new Date(a).toISOString() } } },
      { fieldFilter: { field: { fieldPath: "c" }, op: "LESS_THAN", value: { timestampValue: new Date(b).toISOString() } } }] } },
      orderBy: [{ field: { fieldPath: "c" }, direction: "ASCENDING" }, { field: { fieldPath: "__name__" }, direction: "ASCENDING" }], limit: 300,
      select: { fields: ["uid", "c", "k", "kg", "kgl", "fd", "likes", "e"].map(fieldPath => ({ fieldPath })) } };
    if (cur) q.startAt = { values: cur, before: false };
    const r = await fsFetch(":runQuery", tk, { method: "POST", body: JSON.stringify({ structuredQuery: q }) });
    if (!r.ok) throw new Error("no se pudieron leer las publicaciones: " + r.status + " " + (await r.text()).slice(0, 150));
    const rows = (await r.json()).filter(x => x.document);
    rows.forEach(x => out.push({ id: x.document.name.split("/").pop(), ...obj(x.document.fields) }));
    if (rows.length < 300) break;
    const last = rows[rows.length - 1].document;
    cur = [last.fields.c, { referenceValue: last.name }];
  }
  return out;
}
async function todos(tk, col, mask) {
  const out = []; let pt = "";
  for (let i = 0; i < 50; i++) {
    const r = await fsFetch("/" + col + "?pageSize=300" + (mask ? "&mask.fieldPaths=" + mask : "") + (pt ? "&pageToken=" + encodeURIComponent(pt) : ""), tk);
    if (!r.ok) break;
    const j = await r.json();
    (j.documents || []).forEach(d => out.push({ id: d.name.split("/").pop(), ...obj(d.fields) }));
    if (!j.nextPageToken) break; pt = j.nextPageToken;
  }
  return out;
}
async function usuarios(tk, ids) {
  const U = {}; ids = [...new Set(ids)].filter(i => /^[A-Za-z0-9_-]{1,64}$/.test(i));
  for (let i = 0; i < ids.length; i += 100) {
    const r = await fsFetch(":batchGet", tk, { method: "POST", body: JSON.stringify({ documents: ids.slice(i, i + 100).map(x => DOC + "users/" + x), mask: { fieldPaths: ["n", "cr"] } }) });
    if (!r.ok) continue;
    for (const x of await r.json()) if (x.found) U[x.found.name.split("/").pop()] = obj(x.found.fields);
  }
  return U;
}

// mes = "AAAA-MM" (premios del mes) o "AAAA" (premios del año)
async function calcularPremios(env, mes, hasta) {
  const anual = mes.length === 4, tk = await accessToken(env.SA), y = +mes.slice(0, 4), m = anual ? 1 : +mes.slice(5, 7);
  const a = inicioMes(y, m), b = Math.min(anual ? inicioMes(y + 1, 1) : inicioMes(y, m + 1), hasta || Infinity);
  const P = await postsEntre(tk, a, b);
  const ban = new Set((await todos(tk, "bans", "c")).map(d => d.id));
  const ok = p => p.uid && p.uid !== BOT && !ban.has(p.uid) && typeof p.fd === "number" && p.c && p.fd >= p.c - 3 * DIA && p.fd <= p.c + DIA;
  const cap = p => ok(p) && !["f", "tip", "limp"].includes(p.k);
  const C = P.filter(cap), Lm = P.filter(p => ok(p) && p.k === "limp" && p.kgl > 0);
  const top = (M, n = 3) => Object.values(M).sort((x, z) => z.v - x.v || z.t - x.t).slice(0, n);

  // 🎣 Pescador del mes: capturas (máx. 3 por día); a igualdad, más kilos
  const dia = {}, M1 = {};
  for (const p of C) {
    const k = p.uid + diaMadrid(p.c); dia[k] = (dia[k] || 0) + 1; if (dia[k] > 3) continue;
    const g = M1[p.uid] = M1[p.uid] || { u: p.uid, v: 0, t: 0, pid: "", best: -1 };
    g.v++; g.t += Math.min(+p.kg || 0, 200); if ((+p.kg || 0) > g.best) { g.best = +p.kg || 0; g.pid = p.id; }
  }
  // 🐟 Pieza del mes: la captura con más kilos (máx. 200 kg, por si alguien escribe un disparate)
  const M2 = {};
  for (const p of C) { const kg = +p.kg || 0; if (kg <= 0 || kg > 200) continue; const g = M2[p.uid]; if (!g || kg > g.v) M2[p.uid] = { u: p.uid, v: kg, t: -p.c, pid: p.id, e: String(p.e || "").slice(0, 40) }; }
  // ❤️ Captura más picada: me gusta de cuentas con más de 7 días, sin contarse a uno mismo
  const lk = new Set(); C.forEach(p => (p.likes || []).forEach(x => lk.add(String(x))));
  let mail = {}; if ([...lk].some(x => x.includes("@"))) (await todos(tk, "emails", "e")).forEach(d => { if (d.e) mail[String(d.e).toLowerCase()] = d.id; });
  const quien = x => x.includes("@") ? mail[x.toLowerCase()] || "" : x;
  const U = await usuarios(tk, [...lk].map(quien).filter(Boolean));
  const vale = (u, autor) => u && u !== autor && !ban.has(u) && U[u] && (!U[u].cr || U[u].cr <= b - 7 * DIA);
  const M3 = {};
  for (const p of C) { const n = new Set((p.likes || []).map(x => quien(String(x))).filter(u => vale(u, p.uid))).size; if (!n) continue; const g = M3[p.uid]; if (!g || n > g.v) M3[p.uid] = { u: p.uid, v: n, t: -p.c, pid: p.id }; }
  // 💚 Guardián del mar: kilos de basura (máx. 100 kg por limpieza)
  const M4 = {};
  for (const p of Lm) { const g = M4[p.uid] = M4[p.uid] || { u: p.uid, v: 0, t: 0, pid: p.id, best: 0 }; const kg = Math.min(+p.kgl || 0, 100); g.v = Math.round((g.v + kg) * 10) / 10; if (kg > g.best) { g.best = kg; g.pid = p.id; } }

  // Del año se guardan 4 por categoría (podio de 3 + reserva por si el administrador quita a alguien)
  const n = anual ? 4 : 3, cats = { cap: top(M1, n).filter(g => g.v >= 2), pie: top(M2, n), lik: top(M3, n).filter(g => g.v >= 2), lim: top(M4, n) };
  const ids = Object.values(cats).flat().map(g => g.u), N = await usuarios(tk, ids);
  for (const k of Object.keys(cats)) {
    cats[k] = cats[k].map(g => ({ u: g.u, n: String((N[g.u] && N[g.u].n) || "Pescador").slice(0, 30), v: g.v, pid: g.pid || "", ...(g.e ? { e: g.e } : {}) }));
    if (!cats[k].length) delete cats[k];
  }
  const gan = [...new Set(Object.values(cats).flatMap(L => L.slice(0, anual ? 3 : 1).map(g => g.u)))];
  return { mes, cats, gan, n: P.length, validas: C.length };
}

const NOM_PREM = { cap: "Pescador del mes", pie: "Pieza del mes", lik: "Captura más picada", lim: "Guardián del mar" };
const MES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
async function avisar(tk, to, body) {
  const rt = await fsFetch("/users/" + to + "/tokens?pageSize=20", tk);
  const docs = rt.ok ? ((await rt.json()).documents || []) : [];
  for (const d of docs) {
    const token = str((d.fields || {}).t); if (!token) continue;
    await fetch("https://fcm.googleapis.com/v1/projects/" + PROJECT + "/messages:send", {
      method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token, notification: { title: "El Picadón", body }, webpush: { fcm_options: { link: SITE }, notification: { icon: SITE + "icon-192.png" } } } })
    }).catch(() => {});
  }
}
// ===== «Mañana pica en tu sitio» (Pesca Pro): la app deja en users.pm la mejor franja de mañana; aquí solo se avisa.
async function mananaPica(env) {
  const tk = await accessToken(env.SA), man = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const q = { from: [{ collectionId: "users" }], where: { fieldFilter: { field: { fieldPath: "pm.d" }, op: "EQUAL", value: { stringValue: man } } },
    select: { fields: [{ fieldPath: "pm" }, { fieldPath: "np" }] }, limit: 400 };
  const r = await fsFetch(":runQuery", tk, { method: "POST", body: JSON.stringify({ structuredQuery: q }) });
  if (!r.ok) return { error: r.status };
  const rows = (await r.json()).filter(x => x.document); let n = 0;
  const hh = h => String(h % 24).padStart(2, "0");
  for (const x of rows) {
    const f = obj(x.document.fields), pm = f.pm || {};
    if ((f.np && f.np.pica === false) || pm.ini == null) continue;
    await avisar(tk, x.document.name.split("/").pop(), `🎣 Mañana pica en ${String(pm.n || "tu punto").slice(0, 40)}: lo mejor, de ${hh(pm.ini)} a ${hh(pm.fin)} h`); n++;
  }
  return { avisados: n };
}
async function premiosSiToca(env) {
  const now = new Date(); if (madrid(now).day !== "01") return { skip: "no es día 1" };
  const mes = mesAnterior(now), tk = await accessToken(env.SA);
  if ((await fsFetch("/premios/" + mes, tk)).ok) return { ya: true };
  const R = await calcularPremios(env, mes);
  const w = await fsFetch("/premios?documentId=" + mes, tk, { method: "POST", body: JSON.stringify({ fields: { mes: enc(mes), cats: enc(R.cats), gan: enc(R.gan), c: enc(new Date()) } }) });
  if (w.status === 409) return { ya: true };
  if (!w.ok) throw new Error("no se pudieron guardar los premios: " + w.status);
  const mn = MES_ES[+mes.slice(5, 7) - 1];
  for (const [k, L] of Object.entries(R.cats)) await avisar(tk, L[0].u, "🏆 ¡Enhorabuena! Eres el " + NOM_PREM[k] + " de " + mn + " en El Picadón").catch(() => {});
  return { guardado: mes, gan: R.gan.length };
}

// ===== Premios del año =====
// El 1 de enero se calculan los del año anterior (premios/{AAAA}) con estado "revision" y se avisa al administrador.
// A los 2 días, si el administrador no ha quitado a nadie por trampa, cada ganador recibe 1 año de Pesca Pro gratis.
// Podio: 1º 1 año de Pro, 2º 6 meses, 3º 3 meses (si alguien sale en varios puestos, se queda con el mejor)
const ADMIN = "G6o5FWpb1YXPEXLmpSMBH6u4e5i1", REVISION = 2 * DIA, PRO_PODIO = [365 * DIA, 182 * DIA, 91 * DIA], PRO_TXT = ["1 año", "6 meses", "3 meses"], MEDALLA = ["🥇", "🥈", "🥉"];
const NOM_ANIO = { cap: "Pescador del año", pie: "Pieza del año", lik: "Captura más picada del año", lim: "Guardián del mar del año" };
async function premiosAnioSiToca(env) {
  const now = new Date(), p = madrid(now); if (p.day !== "01" || p.month !== "01") return { skip: "no es 1 de enero" };
  const anio = String(+p.year - 1); if (+anio < 2027) return { skip: "el primer año con premios es 2027" };
  const tk = await accessToken(env.SA);
  if ((await fsFetch("/premios/" + anio, tk)).ok) return { ya: true };
  const R = await calcularPremios(env, anio);
  const w = await fsFetch("/premios?documentId=" + anio, tk, { method: "POST", body: JSON.stringify({ fields: {
    mes: enc(anio), anual: enc(true), cats: enc(R.cats), gan: enc(R.gan), estado: enc("revision"), pro: enc(new Date(Date.now() + REVISION)), c: enc(new Date()) } }) });
  if (w.status === 409) return { ya: true };
  if (!w.ok) throw new Error("no se pudieron guardar los premios del año: " + w.status);
  await avisar(tk, ADMIN, "👑 Premios del año " + anio + " listos. Revísalos en la app: el Pro gratis se activa en 2 días.").catch(() => {});
  return { guardado: anio, gan: R.gan.length };
}
async function activarProAnual(env) {
  const tk = await accessToken(env.SA), anio = String(+madrid(new Date()).year - 1);
  const r = await fsFetch("/premios/" + anio, tk); if (!r.ok) return { skip: "sin premios del año" };
  const d = obj((await r.json()).fields);
  // "activando" = un intento anterior se cortó a medias: se reintenta cada día (los que ya tienen el premio se saltan)
  if (!["revision", "activando"].includes(d.estado) || !d.pro || Date.now() < d.pro) return { skip: d.estado || "esperando" };
  const marca = e => fsFetch("/premios/" + anio + "?updateMask.fieldPaths=estado", tk, { method: "PATCH", body: JSON.stringify({ fields: { estado: enc(e) } }) });
  if (d.estado === "revision" && !(await marca("activando")).ok) throw new Error("no se pudo marcar el premio");
  const mejor = {};
  for (const [k, L] of Object.entries(d.cats || {})) (L || []).slice(0, 3).forEach((g, i) => { if (g && g.u && (!mejor[g.u] || i < mejor[g.u].i)) mejor[g.u] = { i, k }; });
  for (const [u, m] of Object.entries(mejor)) {
    const pr = await fsFetch("/pro/" + u, tk), ant = pr.ok ? obj((await pr.json()).fields) : {};
    if (!pr.ok && pr.status !== 404) throw new Error("no se pudo leer el Pro de " + u + ": " + pr.status);
    if (ant.premio === anio) continue;
    const base = Math.max(Date.now(), ant.hasta && ant.hasta > Date.now() ? ant.hasta : 0);
    const wr = await fsFetch("/pro/" + u + "?updateMask.fieldPaths=hasta&updateMask.fieldPaths=premio", tk, { method: "PATCH", body: JSON.stringify({ fields: { hasta: enc(new Date(base + PRO_PODIO[m.i])), premio: enc(anio) } }) });
    if (!wr.ok) throw new Error("no se pudo dar Pro a " + u + ": " + wr.status);
  }
  await marca("activado");
  for (const [u, m] of Object.entries(mejor)) await avisar(tk, u, MEDALLA[m.i] + " ¡Enhorabuena! " + (m.i ? "Has quedado " + (m.i + 1) + "º en " : "Eres el ") + NOM_ANIO[m.k] + " " + anio + " en El Picadón. Tienes " + PRO_TXT[m.i] + " de Pesca Pro gratis.").catch(() => {});
  return { activado: anio, ganadores: Object.keys(mejor).length };
}

export default {
  async fetch(req, env) {
    const og = req.headers.get("Origin"), cors = { "Access-Control-Allow-Origin": ORIGINS.includes(og) ? og : ORIGIN, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method === "GET" && new URL(req.url).pathname === "/publicar") {
      try { return new Response(JSON.stringify(await publicarConsejo(env, ["especie", "curiosidad", "tecnica"].includes(new URL(req.url).searchParams.get("tipo")) ? new URL(req.url).searchParams.get("tipo") : "")), { headers: { "Content-Type": "application/json" } }); }
      catch (e) { return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 500, headers: { "Content-Type": "application/json" } }); }
    }
    // Vista previa de los premios de un mes (no guarda nada; la usa el admin desde la app)
    if (req.method === "GET" && new URL(req.url).pathname === "/premios") {
      const mes = new URL(req.url).searchParams.get("mes") || "";
      if (!/^20\d\d(-(0[1-9]|1[0-2]))?$/.test(mes)) return new Response(JSON.stringify({ error: "mes no válido" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
      try { return new Response(JSON.stringify(await calcularPremios(env, mes, Date.now())), { headers: { ...cors, "Content-Type": "application/json" } }); }
      catch (e) { return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } }); }
    }
    if (req.method !== "POST") return new Response("El Picadón push: funcionando", { headers: cors });
    if (!ORIGINS.includes(og)) return new Response("origen no permitido", { status: 403, headers: cors });
    try {
      return new Response(JSON.stringify(await manejar(req, env)), { headers: { ...cors, "Content-Type": "application/json" } });
    } catch (e) {
      return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    }
  },
  async scheduled(event, env, ctx) {
    // 23:10 UTC = primeros minutos del día en Madrid: si es día 1, premios del mes. A las 07:00 se reintenta por si falló.
    // El 1 de enero también se calculan los premios del año; el Pro de los ganadores se activa a las 07:00 tras 2 días de revisión.
    if (event.cron === "0 17 * * *") { ctx.waitUntil(mananaPica(env).catch(() => {})); return; } // 18:00 en Madrid (19:00 en verano)
    if (event.cron === "10 23 * * *") { ctx.waitUntil(premiosSiToca(env).catch(() => {}).then(() => premiosAnioSiToca(env))); return; }
    ctx.waitUntil(publicarConsejo(env)); ctx.waitUntil(premiosSiToca(env).catch(() => {}).then(() => premiosAnioSiToca(env)).catch(() => {}).then(() => activarProAnual(env)));
  }
};