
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
    const base = c0.slice(0, c0.lastIndexOf("/") + 1), V = { wave_height: ["VHM0"], wave_period: ["VTPK"], wave_direction: ["VMDR", "dir"] };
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
