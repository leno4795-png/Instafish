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
  // Solo el administrador: recalcular ahora «Cómo va el mes» (sin esperar a las 8)
  if (b.accion === "rankingVivo") {
    const yo = await (await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + API_KEY, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: idt })
    })).json();
    if (!(yo.users && yo.users[0] && yo.users[0].localId === ADMIN)) throw new Error("solo el administrador");
    return await rankingVivo(env);
  }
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
const FD_ANTES = [Date.UTC(2026, 10, 30, 23), Date.UTC(2026, 11, 15)]; // 1-dic-2026 00:00 Madrid → 15-dic-2026
// Me gusta «fijos»: cada mañana se apunta qué me gusta tiene cada captura del mes (premios/0likes: m[pid][quien] = [primera vez, última vez]).
// Uno que se ha visto puesto 24 h o más sigue contando para «Captura más picada» aunque luego lo quiten (así nadie gana quitando me gustas a última hora).
async function leerLikes(tk, mes) {
  const r = await fsFetch("/premios/0likes", tk); if (!r.ok) return {};
  const d = obj((await r.json()).fields); return d.mes === mes && d.m ? d.m : {};
}
const likesFijos = m => Object.fromEntries(Object.entries(m || {}).map(([pid, L]) => [pid, Object.entries(L || {}).filter(([, t]) => Array.isArray(t) && t[1] - t[0] >= 23 * 3600e3).map(([x]) => x)]));
async function calcularPremios(env, mes, hasta, conYo) {
  const anual = mes.length === 4, tk = await accessToken(env.SA), y = +mes.slice(0, 4), m = anual ? 1 : +mes.slice(5, 7);
  const a = inicioMes(y, m), b = Math.min(anual ? inicioMes(y + 1, 1) : inicioMes(y, m + 1), hasta || Infinity);
  const P = await postsEntre(tk, a, b);
  const fijos = anual ? {} : likesFijos(await leerLikes(tk, mes).catch(() => ({})));
  for (const p of P) { const F = fijos[p.id]; if (F && F.length) p.likes = [...new Set([...(p.likes || []).map(String), ...F])]; }
  const ban = new Set((await todos(tk, "bans", "c")).map(d => d.id));
  // Las capturas de diciembre de 2026 subidas antes de que la app guardara la fecha de la foto (15-dic) cuentan igual (lo pidió Oscar para probar)
  const antesFd = p => typeof p.fd !== "number" && p.c >= FD_ANTES[0] && p.c < FD_ANTES[1];
  const ok = p => p.uid && p.uid !== BOT && !ban.has(p.uid) && p.c && (antesFd(p) || (typeof p.fd === "number" && p.fd >= p.c - 3 * DIA && p.fd <= p.c + DIA));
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
  // Para «Cómo va el mes»: puesto y valor de cada pescador en cada premio (yo[uid][cat] = [puesto, valor])
  let yo;
  if (conYo) { yo = {}; for (const [k, M] of Object.entries({ cap: M1, pie: M2, lik: M3, lim: M4 })) top(M, 1500).forEach((g, i) => { (yo[g.u] = yo[g.u] || {})[k] = [i + 1, g.v]; }); }
  return { mes, cats, gan, n: P.length, validas: C.length, ...(yo ? { yo } : {}), ...(conYo ? { likesAhora: Object.fromEntries(C.map(p => [p.id, (p.likes || []).map(String)])) } : {}) };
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

// Ranking «Cómo va el mes»: cada mañana se guarda en premios/0vivo (sin `gan`, así no da medallas ni cuenta como premio)
async function rankingVivo(env) {
  const p = madrid(new Date()), mes = p.year + "-" + p.month, tk = await accessToken(env.SA);
  const R = await calcularPremios(env, mes, Date.now(), true);
  // Apuntar los me gusta de hoy (para los «fijos» de 24 h)
  const m = await leerLikes(tk, mes).catch(() => ({})), ahora = Date.now();
  for (const [pid, L] of Object.entries(R.likesAhora || {})) for (const x of L) { const k = (m[pid] = m[pid] || {}); k[x] = [Array.isArray(k[x]) ? k[x][0] : ahora, ahora]; }
  const wl = await fsFetch("/premios/0likes", tk, { method: "PATCH", body: JSON.stringify({ fields: { mes: enc(mes), m: enc(m), c: enc(new Date()) } }) });
  if (!wl.ok) throw new Error("no se pudieron apuntar los me gusta: " + wl.status);
  const w = await fsFetch("/premios/0vivo", tk, { method: "PATCH", body: JSON.stringify({ fields: { mes: enc(mes), cats: enc(R.cats), yo: enc(R.yo), vivo: enc(true), c: enc(new Date()) } }) });
  if (!w.ok) throw new Error("no se pudo guardar el ranking del mes: " + w.status);
  return { vivo: mes, validas: R.validas };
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

// ===== Tiempo gratis también para uso comercial (mientras la app no pague Open-Meteo)
// La app pide con el MISMO formato que Open-Meteo a /tiempo/forecast y /tiempo/marine (un punto por petición) y aquí se contesta
// igual que Open-Meteo, pero con datos de:
//   - MET Norway (viento, lluvia, temperatura, presión). Licencia CC BY 4.0: hay que citarlo. Pide User-Agent con contacto y caché.
//   - NASA POWER (horas pasadas: el tiempo de una captura de otro día). Dominio público.
//   - Copernicus Marine, modelos IBI (olas, marea y temperatura del agua; de Canarias a Baleares y el Cantábrico). Gratis citando a Copernicus.
//     Fuera de esa zona, las olas salen de NOAA WaveWatch III (PacIOOS ERDDAP, dominio público; no cubre el Mediterráneo).
// Lo que no dan gratis: rachas (se estiman: viento × 1,35) y probabilidad de lluvia (se estima por la lluvia prevista).
const UA = "ElPicadon/1.0 (+https://picadon.casther.app)";
const MEM = new Map();
async function cacheJ(url, ttl) {
  const c = MEM.get(url); if (c && c.t > Date.now()) return c.j;
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(url.split("?")[0] + " " + r.status);
  const j = await r.json();
  if (MEM.size > 400) MEM.delete(MEM.keys().next().value);
  MEM.set(url, { t: Date.now() + ttl * 1000, j }); return j;
}
const HORA = 36e5, R4 = x => Math.round(x * 1e4) / 1e4;
function zonaHoraria(lat, lon) {
  if (lat > 26 && lat < 30.5 && lon > -19 && lon < -12.5) return "Atlantic/Canary";
  if (lat > 36.8 && lat < 42.2 && lon > -9.7 && lon < (lat < 38.2 ? -7.45 : lat < 39.7 ? -7.05 : lat < 41.95 ? -6.6 : -8.2) && !(lat > 41.87 && lon > -8.9)) return "Europe/Lisbon";
  if (lat > 32.3 && lat < 33.3 && lon > -17.5 && lon < -16) return "Atlantic/Madeira";
  if (lat > 49.8 && lat < 61 && lon > -11 && lon < 1.8) return "Europe/London";
  return "Europe/Madrid";
}
function desfase(tz, ms) { // minutos que va la hora local por delante de UTC
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 6e4) * 6e4) / 6e4);
}
// rejilla de horas como la de Open-Meteo (desde las 00:00 locales de hoy, o de start_date)
function rejilla(q, lat, lon) {
  const tz = zonaHoraria(lat, lon), now = Date.now(), off = desfase(tz, now), loc = ms => new Date(ms + off * 6e4).toISOString();
  let t0, n;
  const sd = q.get("start_date"), ed = q.get("end_date"), fh = +q.get("forecast_hours") || 0;
  if (sd && /^\d{4}-\d\d-\d\d$/.test(sd)) {
    const e = ed && /^\d{4}-\d\d-\d\d$/.test(ed) ? ed : sd;
    t0 = Date.parse(sd + "T00:00:00Z") - off * 6e4; n = Math.max(1, Math.min(31, Math.round((Date.parse(e) - Date.parse(sd)) / 864e5) + 1)) * 24;
  } else if (fh) { t0 = Math.floor(now / HORA) * HORA; n = Math.min(fh, 240); }
  else { t0 = Date.parse(loc(now).slice(0, 10) + "T00:00:00Z") - off * 6e4; n = Math.max(1, Math.min(10, +q.get("forecast_days") || 7)) * 24; }
  const T = []; for (let i = 0; i < n; i++) T.push(t0 + i * HORA);
  return { tz, off, T, txt: T.map(t => loc(t).slice(0, 16)), loc };
}
const lista = (q, k) => (q.get(k) || "").split(",").map(s => s.trim()).filter(Boolean);
const VUNI = { kmh: 3.6, kn: 1.943844, ms: 1, mph: 2.236936 };
function interp(P, t, k) { // P ordenado por t; lineal; antes del primero = primero; después del último = null
  if (!P.length || t > P[P.length - 1].t) return null;
  if (t <= P[0].t) return P[0][k];
  let i = 1; while (P[i].t < t) i++;
  const a = P[i - 1], b = P[i], f = (t - a.t) / (b.t - a.t);
  return a[k] == null || b[k] == null ? (f < .5 ? a[k] : b[k]) : a[k] + (b[k] - a[k]) * f;
}
const probLluvia = mm => mm == null ? null : mm < 0.05 ? 0 : Math.min(90, Math.round(35 + mm * 25));
async function metNoruega(lat, lon) {
  const j = await cacheJ(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${R4(lat)}&lon=${R4(lon)}`, 1800);
  const P = [], LL = new Map();
  for (const s of j.properties.timeseries) {
    const t = Date.parse(s.time), d = s.data.instant.details, rad = (d.wind_from_direction || 0) * Math.PI / 180, v = d.wind_speed;
    P.push({ t, T: d.air_temperature, p: d.air_pressure_at_sea_level, v, u: v == null ? null : -v * Math.sin(rad), w: v == null ? null : -v * Math.cos(rad), g: d.wind_speed_of_gust == null ? null : d.wind_speed_of_gust });
    const h1 = s.data.next_1_hours, h6 = s.data.next_6_hours;
    if (h1 && h1.details && h1.details.precipitation_amount != null) LL.set(t, h1.details.precipitation_amount);
    else if (h6 && h6.details && h6.details.precipitation_amount != null) for (let k = 0; k < 6; k++) if (!LL.has(t + k * HORA)) LL.set(t + k * HORA, h6.details.precipitation_amount / 6);
  }
  return { P, LL };
}
async function nasaPower(lat, lon, t0, t1) {
  const f = ms => new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");
  const j = await cacheJ(`https://power.larc.nasa.gov/api/temporal/hourly/point?parameters=T2M,WS10M,WD10M,PS,PRECTOTCORR&community=RE&longitude=${R4(lon)}&latitude=${R4(lat)}&start=${f(t0)}&end=${f(t1)}&format=JSON&time-standard=UTC`, 86400);
  const A = j.properties.parameter, z = (j.geometry.coordinates || [])[2] || 0, O = new Map(), ok = x => x == null || x <= -900 ? null : x;
  for (const k of Object.keys(A.T2M || {})) {
    const t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10)), T = ok(A.T2M[k]), ps = ok(A.PS[k]);
    O.set(t, { T, v: ok(A.WS10M[k]), dir: ok(A.WD10M && A.WD10M[k]), p: ps == null ? null : Math.round(ps * 10 * Math.exp(z / (29.27 * ((T == null ? 15 : T) + 273.15))) * 10) / 10, ll: ok(A.PRECTOTCORR[k]) });
  }
  return O;
}
// salida y puesta del sol (ecuación del amanecer), en ms UTC
function sol(lat, lon, fecha) {
  const rad = Math.PI / 180, n = Math.round(Date.parse(fecha + "T12:00:00Z") / 864e5 + 2440587.5 - 2451545.0 + 0.0008), Js = n - lon / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lam = (M + C + 180 + 102.9372) % 360, Jt = 2451545.0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
  const sd = Math.sin(lam * rad) * Math.sin(23.4397 * rad), cd = Math.cos(Math.asin(sd));
  const cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * cd);
  if (cw > 1 || cw < -1) return [null, null];
  const w = Math.acos(cw) / rad / 360, ms = J => (J - 2440587.5) * 864e5;
  return [ms(Jt - w), ms(Jt + w)];
}
async function tiempoPrevision(q) {
  const lat = +q.get("latitude"), lon = +q.get("longitude");
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("coordenadas no válidas");
  const G = rejilla(q, lat, lon), now = Date.now(), K = VUNI[q.get("wind_speed_unit")] || VUNI.kmh;
  const pide = new Set([...lista(q, "hourly"), ...lista(q, "current")]);
  const pasado = G.T[0] < now - 2 * HORA && q.get("start_date"), futuro = G.T[G.T.length - 1] >= now - HORA;
  const [met, pw] = await Promise.all([futuro ? metNoruega(lat, lon) : null, pasado ? nasaPower(lat, lon, G.T[0], Math.min(G.T[G.T.length - 1], now)).catch(() => null) : null]);
  const r1 = x => x == null ? null : Math.round(x * 10) / 10;
  const hora = t => {
    const o = pw && t < now - HORA ? pw.get(t) : null;
    if (o) return { T: o.T, p: o.p, v: o.v, dir: o.dir, g: null, ll: o.ll };
    if (!met || t < now - 2 * HORA && pasado) return null;
    const P = met.P, u = interp(P, t, "u"), w = interp(P, t, "w"), v = interp(P, t, "v");
    return { T: interp(P, t, "T"), p: interp(P, t, "p"), v, dir: u == null ? null : (Math.atan2(-u, -w) * 180 / Math.PI + 360) % 360, g: interp(P, t, "g"), ll: met.LL.has(t) ? met.LL.get(t) : (t < P[0].t ? met.LL.get(P[0].t) ?? null : null) };
  };
  const H = G.T.map(hora), col = f => H.map(x => x == null ? null : f(x));
  const hourly = { time: G.txt };
  const VAR = {
    temperature_2m: x => r1(x.T), pressure_msl: x => r1(x.p), wind_speed_10m: x => x.v == null ? null : r1(x.v * K),
    wind_direction_10m: x => x.dir == null ? null : Math.round(x.dir), wind_gusts_10m: x => x.v == null ? null : r1((x.g != null ? x.g : x.v * 1.35) * K),
    precipitation: x => x.ll == null ? null : r1(x.ll), rain: x => x.ll == null ? null : r1(x.ll), precipitation_probability: x => probLluvia(x.ll),
  };
  for (const k of lista(q, "hourly")) if (VAR[k]) hourly[k] = col(VAR[k]);
  const out = { latitude: lat, longitude: lon, timezone: G.tz, utc_offset_seconds: G.off * 60, hourly, fuente: "MET Norway" + (pw ? " + NASA POWER" : "") };
  if (lista(q, "current").length) {
    const t = Math.floor(now / HORA) * HORA, x = hora(t) || {}, c = { time: G.loc(t).slice(0, 16), interval: 3600 };
    for (const k of lista(q, "current")) if (VAR[k]) c[k] = x.v === undefined ? null : VAR[k](x);
    out.current = c;
  }
  if (lista(q, "daily").length) {
    const dias = [...new Set(G.txt.map(s => s.slice(0, 10)))], S = dias.map(d => sol(lat, lon, d)), f = ms => ms == null ? null : G.loc(ms).slice(0, 16);
    out.daily = { time: dias };
    if (lista(q, "daily").includes("sunrise")) out.daily.sunrise = S.map(s => f(s[0]));
    if (lista(q, "daily").includes("sunset")) out.daily.sunset = S.map(s => f(s[1]));
  }
  return out;
}
// --- mar
const ERD = "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ww3_global.json";
async function olasWW3(lat, lon, t0, t1) {
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z", L = x => ((x % 360) + 360) % 360;
  const caja = async (d) => {
    const la = `[(${(lat - d).toFixed(2)}):(${(lat + d).toFixed(2)})]`, lo0 = L(lon - d), lo1 = L(lon + d);
    const lons = lo0 <= lo1 ? [[lo0, lo1]] : [[lo0, 359.5], [0, lo1]], tt = `[(${iso(t0)}):(${iso(t1)})][0]`;
    const R = await Promise.all(lons.map(([a, b]) => cacheJ(`${ERD}?${["Thgt", "Tper", "Tdir"].map(v => v + tt + la + `[(${a.toFixed(2)}):(${b.toFixed(2)})]`).join(",")}`, 3600).catch(() => null)));
    return R.filter(Boolean).flatMap(r => r.table.rows);
  };
  let rows = await caja(0.24); // la celda más cercana (rejilla de 0,5°)
  if (!rows.some(r => r[4] != null)) rows = await caja(0.6); // en la orilla: la celda de mar de al lado
  const C = new Map();
  for (const r of rows) { const k = r[2] + "," + r[3]; if (!C.has(k)) C.set(k, { la: r[2], lo: r[3], m: new Map() }); C.get(k).m.set(Date.parse(r[0]), r); }
  let best = null, bd = 1e9;
  for (const c of C.values()) { if (![...c.m.values()].some(r => r[4] != null)) continue;
    const dl = c.lo > 180 ? c.lo - 360 : c.lo, dd = (c.la - lat) ** 2 + ((dl - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (dd < bd) { bd = dd; best = c; } }
  return best ? best.m : null;
}
// Copernicus Marine (IBI: de Canarias a Baleares, 0,027°): se lee punto a punto con GetFeatureInfo del WMTS público.
// La versión del conjunto de datos (…_202611) cambia de vez en cuando: se busca la más nueva en su catálogo STAC.
const CMEMS = "https://wmts.marine.copernicus.eu/teroWmts", STAC = "https://stac.marine.copernicus.eu/metadata/";
const IBI = { ola: ["IBI_ANALYSISFORECAST_WAV_005_005", "cmems_mod_ibi_wav_anfc_0.027deg_PT1H-i_"], fis: ["IBI_ANALYSISFORECAST_PHY_005_001", "cmems_mod_ibi_phy_anfc_0.027deg-2D_PT1H-m_"] };
const dentroIBI = (lat, lon) => lat > 26.2 && lat < 55.9 && lon > -18.9 && lon < 4.95;
async function capaIBI(tipo, vari) {
  const [prod, pre] = IBI[tipo];
  let ds = pre + (tipo === "ola" ? "202611" : "202411");
  try { const j = await cacheJ(STAC + prod + "/product.stac.json", 43200), v = (j.links || []).map(l => (l.href || "").split("/")[0]).filter(h => h.startsWith(pre) && /^\d{6}$/.test(h.slice(pre.length))).sort(); if (v.length) ds = v[v.length - 1]; } catch (e) {}
  return prod + "/" + ds + "/" + vari;
}
async function cmemsValor(capa, lat, lon, ms) {
  const z = 8, td = 180 / 2 ** z, x = (lon + 180) / td, y = (90 - lat) / td, col = Math.floor(x), row = Math.floor(y);
  const u = `${CMEMS}?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetFeatureInfo&LAYER=${encodeURIComponent(capa)}&TILEMATRIXSET=EPSG:4326&TILEMATRIX=${z}&TILEROW=${row}&TILECOL=${col}&I=${Math.floor((x - col) * 256)}&J=${Math.floor((y - row) * 256)}&INFOFORMAT=application/json&time=${new Date(ms).toISOString().slice(0, 19)}Z`;
  const j = await cacheJ(u, 6 * 3600), f = j.features && j.features[0], v = f && f.properties ? f.properties.value : null;
  return typeof v === "number" && isFinite(v) ? v : null;
}
const PUNTOMAR = new Map();
async function puntoDeMar(capa, lat, lon, ms) { // si el punto cae en tierra (orilla), el punto de mar más cercano
  const k = capa.split("/")[0] + lat.toFixed(3) + "," + lon.toFixed(3); if (PUNTOMAR.has(k)) return PUNTOMAR.get(k);
  for (const [a, b] of [[0, 0], [.03, 0], [-.03, 0], [0, .03], [0, -.03], [.06, 0], [0, -.06]]) {
    const v = await cmemsValor(capa, lat + a, lon + b, ms).catch(() => null);
    if (v != null) { const p = [lat + a, lon + b]; PUNTOMAR.set(k, p); return p; }
  }
  PUNTOMAR.set(k, null); return null;
}
function catmull(X, Y, t) { // X tiempos crecientes con hueco fijo
  if (!X.length || t < X[0] || t > X[X.length - 1]) return null;
  let i = Math.min(X.length - 2, Math.floor((t - X[0]) / (X[1] - X[0])));
  if (i < 0) return Y[0];
  const y = k => Y[Math.max(0, Math.min(Y.length - 1, k))], f = (t - X[i]) / (X[i + 1] - X[i]);
  const p0 = y(i - 1), p1 = y(i), p2 = y(i + 1), p3 = y(i + 2);
  if ([p0, p1, p2, p3].some(v => v == null)) return p1 == null || p2 == null ? null : p1 + (p2 - p1) * f;
  return 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}
// serie horaria a partir de muestras cada `paso` horas (el worker gratis admite 50 peticiones: se reparte el cupo)
async function serieIBI(capa, pm, T, paso, modo) {
  const X = []; for (let t = Math.floor(T[0] / (paso * HORA)) * paso * HORA - paso * HORA; t <= T[T.length - 1] + paso * HORA; t += paso * HORA) X.push(t);
  const Y = await Promise.all(X.map(t => cmemsValor(capa, pm[0], pm[1], t).catch(() => null)));
  if (modo === "dir") return T.map(t => { const k = Math.round((t - X[0]) / (paso * HORA)); return Y[k] == null ? null : Math.round(Y[k]); });
  return T.map(t => catmull(X, Y, t));
}
async function tiempoMar(q) {
  const lat = +q.get("latitude"), lon = +q.get("longitude");
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("coordenadas no válidas");
  const G = rejilla(q, lat, lon), now = Date.now(), pide = new Set([...lista(q, "hourly"), ...lista(q, "current")]);
  const hourly = { time: G.txt }, out = { latitude: lat, longitude: lon, timezone: G.tz, utc_offset_seconds: G.off * 60, hourly };
  const ahora = Math.floor(now / HORA) * HORA, ibi = dentroIBI(lat, lon) && q.get("fuente") !== "ww3";
  const OLAS = ["wave_height", "wave_period", "wave_direction"].filter(k => pide.has(k));
  const mar = pide.has("sea_level_height_msl"), sstQ = pide.has("sea_surface_temperature");
  // cupo del worker gratis: 50 subpeticiones. La marea (solo 3 días, cada 3 h) gasta 27; ~10 para buscar el punto de mar y el catálogo.
  // La app pide olas y marea por separado, así que cada parte tiene su cupo.
  const marIBI = mar && dentroIBI(lat, lon), nw = ibi ? OLAS.length : 0, horas = (G.T[G.T.length - 1] - G.T[0]) / HORA, cupo = Math.max(8, 38 - (marIBI ? 27 : 0));
  let paso = 3; while (nw && nw * (horas / paso + 3) > cupo) paso *= 2;
  const r2 = v => v == null ? null : Math.round(v * 100) / 100;
  const tareas = [];
  if (OLAS.length && ibi) tareas.push((async () => {
    const c0 = await capaIBI("ola", "VHM0"), pm = await puntoDeMar(c0, lat, lon, ahora); if (!pm) return;
    const base = c0.slice(0, c0.lastIndexOf("/") + 1), V = { wave_height: ["VHM0"], wave_period: ["VTM10"], wave_direction: ["VMDR", "dir"] };
    await Promise.all(OLAS.map(async k => { const S = await serieIBI(base + V[k][0], pm, G.T, paso, V[k][1]); hourly[k] = S.map(v => V[k][1] ? v : r2(v)); }));
    out.fuente_olas = "Copernicus Marine IBI";
  })());
  else if (OLAS.length) tareas.push(olasWW3(lat, lon, G.T[0], G.T[G.T.length - 1]).catch(() => null).then(W => {
    const w = (t, i) => { if (!W) return null; const r = W.get(t) || W.get(t - HORA) || W.get(t + HORA); return r && r[i] != null ? r2(r[i]) : null; };
    const I = { wave_height: 4, wave_period: 5, wave_direction: 6 };
    for (const k of OLAS) hourly[k] = G.T.map(t => { const v = w(t, I[k]); return v == null ? null : k === "wave_direction" ? Math.round(v) : v; });
    out.fuente_olas = "NOAA WaveWatch III";
  }));
  let sst = null;
  if ((mar || sstQ) && dentroIBI(lat, lon)) tareas.push((async () => {
    const c0 = await capaIBI("fis", "zos"), pm = await puntoDeMar(c0, lat, lon, ahora); if (!pm) return;
    const base = c0.slice(0, c0.lastIndexOf("/") + 1), sub = [];
    if (sstQ) sub.push(cmemsValor(base + "thetao", pm[0], pm[1], ahora).catch(() => null).then(v => { sst = v; }));
    if (mar) sub.push(serieIBI(c0, pm, G.T.filter(t => t < G.T[0] + 72 * HORA), 3, null).then(S => {
      const ok = S.filter(v => v != null), med = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 0;
      hourly.sea_level_height_msl = G.T.map((t, i) => S[i] == null ? null : r2(S[i] - med)); // la marea, solo 3 días
    }));
    await Promise.all(sub);
  })());
  await Promise.all(tareas);
  for (const k of OLAS) if (!hourly[k]) hourly[k] = G.T.map(() => null);
  if (mar && !hourly.sea_level_height_msl) hourly.sea_level_height_msl = G.T.map(() => null);
  const s1 = sst == null ? null : Math.round(sst * 10) / 10;
  if (lista(q, "hourly").includes("sea_surface_temperature")) hourly.sea_surface_temperature = G.T.map(() => s1);
  if (lista(q, "current").length) out.current = { time: G.loc(ahora).slice(0, 16), interval: 3600, sea_surface_temperature: s1 };
  return out;
}

export default {
  async fetch(req, env) {
    const og = req.headers.get("Origin"), cors = { "Access-Control-Allow-Origin": ORIGINS.includes(og) ? og : ORIGIN, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    // Tiempo gratis (formato Open-Meteo): /tiempo/forecast y /tiempo/marine
    if (req.method === "GET" && /^\/tiempo\/(forecast|marine)$/.test(new URL(req.url).pathname)) {
      const u = new URL(req.url), h = { ...cors, "Content-Type": "application/json" };
      try {
        const j = u.pathname.endsWith("marine") ? await tiempoMar(u.searchParams) : await tiempoPrevision(u.searchParams);
        return new Response(JSON.stringify(j), { headers: { ...h, "Cache-Control": "public, max-age=900" } });
      } catch (e) { return new Response(JSON.stringify({ error: true, reason: String((e && e.message) || e) }), { status: 502, headers: h }); }
    }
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
    ctx.waitUntil(publicarConsejo(env)); ctx.waitUntil(premiosSiToca(env).catch(() => {}).then(() => premiosAnioSiToca(env)).catch(() => {}).then(() => activarProAnual(env)).catch(() => {}).then(() => rankingVivo(env)));
  }
};