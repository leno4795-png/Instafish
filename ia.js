// El Picadón · ¿Qué pez es? Reconoce la especie por la foto DENTRO del móvil (sin servidor y sin coste por uso).
// Modelo abierto de Fishial.ai v10.2 (licencia MIT, DINOv2 + ViT, 866 especies de todo el mundo, también de río y embalse),
// pasado a ONNX y cuantizado a 8 bits (93 MB). Se descarga una vez y queda guardado en el móvil (Cache API); después va sin cobertura.
// Se carga perezosamente desde index.html (iaAbre) igual que juego.js: si falla, el resto de la app no se entera.
(function(){
  const ORT_V = "1.31.1", CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@" + ORT_V + "/dist/";
  const VER = "10.2", MOD = "ia/peces10-q8.onnx?v=1", DAT = "ia/peces10.json?v=1", CACHE = "picadon-ia-2", PESO = 93393223;
  const H = 154, W = 434, T = 20;            // tamaño de entrada del modelo (pez en horizontal) y «temperatura» de los %
  const APR = "picadon-ia-aprende";           // lo que el usuario confirma: así se afina en su móvil
  let S = null, D = null, carga = null;

  async function bajar(url, prog){
    let c = null;
    try { c = await caches.open(CACHE); const r = await c.match(url); if (r) return new Uint8Array(await r.arrayBuffer()); } catch(e){ c = null; }
    const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status);
    const tot = +r.headers.get("content-length") || 0, rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; if (prog) prog(Math.min(.99, n / (tot > 1000000 ? tot : PESO))); }
    const b = new Uint8Array(n); let o = 0; for (const p of parts) { b.set(p, o); o += p.length; }
    try { if (c) await c.put(url, new Response(b)); } catch(e){}
    try { caches.delete("picadon-ia-1"); } catch(e){}   // el modelo pequeño de la primera versión ya no hace falta
    return b;
  }
  function yaBajado(){ return caches.open(CACHE).then(c => c.match(MOD)).then(r => !!r).catch(() => false); }

  // Especies que la app aprendió con fotos de capturas (las calcula el admin con «Enseñar a la IA»): Firestore ia/extra
  const EXK = "picadon-ia-extra";
  async function extras(fresco){
    let c = null; try { c = JSON.parse(localStorage.getItem(EXK) || "null"); } catch(e){}
    if (!fresco && c && Date.now() - c.t < 864e5) return dec(c.d);
    try {
      if (typeof db === "undefined" || !db) return dec(c && c.d);
      const s = await db.collection("ia").doc("extra").get(), d = s.exists ? s.data() : null;
      try { localStorage.setItem(EXK, JSON.stringify({t: Date.now(), d})); } catch(e){}
      return dec(d);
    } catch(e){ return dec(c && c.d); }
  }
  const b64f = s => { const r = Uint8Array.from(atob(s), ch => ch.charCodeAt(0)), f = new Float32Array(r.length); for (let i = 0; i < r.length; i++) f[i] = (r[i] > 127 ? r[i] - 256 : r[i]) / 127; return f; };
  function dec(d){
    if (!d || d.v !== VER || !Array.isArray(d.sp)) return [];   // centros de otro modelo no sirven
    return d.sp.filter(x => x && x.n && x.c).map(x => ({n: x.n, sci: x.sci || "", c: b64f(x.c)}));
  }

  function script(src){ return new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error("no carga " + src)); document.head.appendChild(s); }); }
  function cargar(prog){
    if (carga) return carga;
    carga = (async () => {
      if (!window.ort) await script(CDN + "ort.wasm.min.js");
      ort.env.wasm.wasmPaths = CDN; ort.env.wasm.numThreads = 1;
      const [m, d] = await Promise.all([bajar(MOD, prog), fetch(DAT).then(r => r.json())]);
      D = {sp: d.sp, dim: d.dim, cent: b64f(d.c), cl: d.cl, es: d.es || {}, alias: d.alias || {}, ex: await extras()};
      S = await ort.InferenceSession.create(m, {executionProviders: ["wasm"], graphOptimizationLevel: "all"});
    })();
    carga.catch(() => { carga = null; });
    return carga;
  }

  // Imagen (recorte r, girada si hace falta) → tensor 1x3x154x434 normalizado (como se entrenó: se estira al tamaño)
  function tensor(src, r, gira){
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d", {willReadFrequently: true});
    if (gira) { x.translate(W / 2, H / 2); x.rotate(-Math.PI / 2); x.drawImage(src, r[0], r[1], r[2], r[3], -H / 2, -W / 2, H, W); }
    else x.drawImage(src, r[0], r[1], r[2], r[3], 0, 0, W, H);
    const p = x.getImageData(0, 0, W, H).data, n = W * H, f = new Float32Array(3 * n), M = [.485, .456, .406], SD = [.229, .224, .225];
    for (let i = 0, j = 0; i < n; i++, j += 4) for (let k = 0; k < 3; k++) f[k * n + i] = (p[j + k] / 255 - M[k]) / SD[k];
    return new ort.Tensor("float32", f, [1, 3, H, W]);
  }
  function dims(src){ return [src.naturalWidth || src.videoWidth || src.width, src.naturalHeight || src.videoHeight || src.height]; }

  // Una pasada: parecido (coseno) con cada especie = media de la cabeza ArcFace y del centro «natural» más cercano
  async function pasada(src, r, gira){
    const o = await S.run({img: tensor(src, r, gira)}), e0 = o.emb.data, lg = o.logits.data, N = D.sp.length, X = D.ex || [];
    let nr = 0; for (let k = 0; k < D.dim; k++) nr += e0[k] * e0[k]; nr = Math.sqrt(nr) || 1;
    const e = Float32Array.from(e0, v => v / nr), nat = new Float32Array(N).fill(-1);
    for (let j = 0; j < D.cl.length; j++) { let s = 0; const b = j * D.dim; for (let k = 0; k < D.dim; k++) s += e[k] * D.cent[b + k]; const i = D.cl[j]; if (s > nat[i]) nat[i] = s; }
    const NT = N + X.length, cs = new Float32Array(NT); let mx = -9;
    for (let i = 0; i < N; i++) { cs[i] = (lg[i] / 64 + nat[i]) / 2; if (cs[i] > mx) mx = cs[i]; }
    for (let j = 0; j < X.length; j++) { let s = 0; for (let k = 0; k < D.dim; k++) s += e[k] * X[j].c[k]; cs[N + j] = s; if (s > mx) mx = s; }
    let z = 0; const p = new Float32Array(NT); for (let i = 0; i < NT; i++) { p[i] = Math.exp((cs[i] - mx) * T); z += p[i]; }
    let top = 0; for (let i = 0; i < NT; i++) { p[i] /= z; if (p[i] > top) top = p[i]; }
    return {p, top, e};
  }

  // Foto entera y, si duda, el centro (el modelo se entrenó con el pez recortado)
  async function puntua(src, todas){
    const [w, h] = dims(src), cand = [[[0, 0, w, h], false], [[w * .15, h * .15, w * .7, h * .7], false]];
    let best = null; const todos = [];
    for (const [r, g] of cand) {
      if (!todas && best && best.top >= .5) break;
      const x = await pasada(src, r, g); todos.push(x.e);
      if (!best || x.top > best.top) best = x;
    }
    return {sc: best.p, emb: best.e, todos};
  }

  // Especies de la app (nombre en español) + especies europeas que el modelo conoce y la app aún no tiene en su lista
  const sinA = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  function mapa(){
    const idx = new Map(D.sp.map((s, i) => [sinA(s), i])), vis = new Set(), L = [];
    const pon = (n, sci) => {
      const ks = [sinA(sci), ...((D.alias[sinA(sci)] || []).map(sinA))];   // parecidos: p. ej. barbos ibéricos → barbo europeo
      const is = ks.map(k => idx.get(k)).filter(i => i != null && !vis.has(i));
      if (!is.length) return; is.forEach(i => vis.add(i)); L.push([n, sci, is]);
    };
    for (const e of (typeof ESPECIES !== "undefined" ? ESPECIES : [])) pon(e[0], e[1]);
    for (const sci in D.es) pon(D.es[sci], sci);
    return L;
  }
  function aprendido(){ try { return JSON.parse(localStorage.getItem(APR) || "[]").filter(a => a.v === VER); } catch(e){ return []; } }

  async function reconoce(src){
    const {sc, emb} = await puntua(src), L = mapa(), N = D.sp.length;
    let res = L.map(([n, sci, is]) => ({n, sci, p: is.reduce((t, i) => t + sc[i], 0)}));
    (D.ex || []).forEach((x, j) => { const r = res.find(y => sinA(y.n) === sinA(x.n)); if (r) r.p += sc[N + j]; else res.push({n: x.n, sci: x.sci, p: sc[N + j]}); });
    // Lo que tú ya confirmaste antes: si esta foto se parece mucho a una tuya, esa especie sube (también especies que el modelo no trae)
    for (const a of aprendido()) {
      let s = 0; for (let k = 0; k < emb.length; k++) s += emb[k] * (a.e[k] / 127);
      if (s < .6) continue;
      let r = res.find(x => sinA(x.n) === sinA(a.n)); if (!r) { r = {n: a.n, sci: a.sci || "", p: 0}; res.push(r); }
      r.p += (s - .6) * 3;
    }
    // El % es lo seguro que está entre TODAS las especies del mundo que conoce (si duda, se nota)
    const z = Math.max(1, res.reduce((t, r) => t + r.p, 0));
    res.forEach(r => r.p = Math.min(.99, r.p / z)); res.sort((a, b) => b.p - a.p);
    return {top: res.slice(0, 3), emb};
  }

  // Al publicar con la especie elegida, se guarda (solo en este móvil) para afinar las siguientes
  function aprende(emb, n){
    if (!emb || !n) return;
    const e = Array.from(emb, v => Math.round(v * 127)), L = aprendido();
    L.push({v: VER, n, sci: (window.sciDe ? sciDe(n) : ""), e}); while (L.length > 100) L.shift();
    try { localStorage.setItem(APR, JSON.stringify(L)); } catch(e){}
  }

  // «Enseñar a la IA» (solo admin): con las fotos de capturas publicadas de cada especie de la app (también las que el modelo ya
  // conoce: así se acostumbra a las fotos de los pescadores, con el pez en la mano), calcula el «centro» de cada una y lo guarda
  // en Firestore ia/extra. Todos los móviles lo leen al reconocer.
  async function ensena(aviso){
    await cargar();
    const vis = new Set(), esp = [];
    for (const e of (typeof ESPECIES !== "undefined" ? ESPECIES : [])) { const k = sinA(e[1]); if (!vis.has(k)) { vis.add(k); esp.push(e); } }
    const nombres = k => (typeof ESPECIES !== "undefined" ? ESPECIES : []).filter(e => sinA(e[1]) === k).map(e => e[0]);   // Choco y Sepia son la misma
    const out = [], MAXF = 20, pausa = () => new Promise(r => setTimeout(r, 30));
    // Que el móvil no apague la pantalla a medias (si lo hace, el navegador congela la página)
    let lock = null; try { lock = await navigator.wakeLock.request("screen"); } catch(e){}
    const guarda = () => db.collection("ia").doc("extra").set({v: VER, sp: out, t: Date.now()});
    try {
    for (let q = 0; q < esp.length; q++) {
      const [n, sci] = esp[q], embs = []; let fotos = 0;
      for (const nm of nombres(sinA(sci))) {
        if (fotos >= MAXF) break;
        aviso(`${q + 1}/${esp.length} · ${n}: buscando fotos…`); await pausa();
        let snap; try { snap = await db.collection("posts").where("e", "==", nm).limit(MAXF + 10).get(); } catch(e){ continue; }
        for (const d of snap.docs) {
          if (fotos >= MAXF) break;
          const p = d.data(); if (p.k || !p.f || p.v) continue;
          aviso(`${q + 1}/${esp.length} · ${n}: foto ${fotos + 1}…`); await pausa();
          // Para aprender basta una pasada por foto (la foto entera): así va el doble de rápido en el móvil
          try { const im = new Image(); im.crossOrigin = "anonymous"; im.src = p.f; await im.decode(); const [w, h] = dims(im); const x = await pasada(im, [0, 0, w, h], false); embs.push(x.e); fotos++; } catch(e){}
        }
      }
      if (fotos < 3) continue;                      // con menos de 3 fotos no se fía
      const c = new Float32Array(D.dim); for (const e of embs) for (let k = 0; k < D.dim; k++) c[k] += e[k];
      let nr = 0; for (let k = 0; k < D.dim; k++) nr += c[k] * c[k]; nr = Math.sqrt(nr) || 1;
      let bin = ""; for (let k = 0; k < D.dim; k++) { const v = Math.max(-127, Math.min(127, Math.round(c[k] / nr * 127))); bin += String.fromCharCode(v < 0 ? v + 256 : v); }
      out.push({n, sci, c: btoa(bin), f: fotos});
      try { await guarda(); } catch(e){}           // se guarda tras cada especie: si se corta, lo aprendido no se pierde
    }
    await guarda();
    } finally { try { if (lock) lock.release(); } catch(e){} }
    D.ex = await extras(true);
    return out.map(x => x.n + " (" + x.f + " fotos)");
  }

  window.IA = {cargar, reconoce, aprende, yaBajado, ensena, PESO};
})();
