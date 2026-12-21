// El Picadón · ¿Qué pez es? Reconoce la especie por la foto DENTRO del móvil (sin servidor y sin coste por uso).
// Modelo abierto de Fishial.ai (licencia MIT, ConvNeXt Tiny, 639 especies), pasado a ONNX y cuantizado a 8 bits (35 MB).
// Se descarga una vez y queda guardado en el móvil (Cache API); después funciona sin cobertura.
// Se carga perezosamente desde index.html (iaAbre) igual que juego.js: si falla, el resto de la app no se entera.
(function(){
  const ORT_V = "1.31.1", CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@" + ORT_V + "/dist/";
  const MOD = "ia/peces-q8.onnx?v=1", DAT = "ia/peces.json?v=1", CACHE = "picadon-ia-1", PESO = 34668592;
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
    return b;
  }
  function script(src){ return new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error("no carga " + src)); document.head.appendChild(s); }); }
  function yaBajado(){ return caches.open(CACHE).then(c => c.match(MOD)).then(r => !!r).catch(() => false); }

  function cargar(prog){
    if (carga) return carga;
    carga = (async () => {
      if (!window.ort) await script(CDN + "ort.wasm.min.js");
      ort.env.wasm.wasmPaths = CDN; ort.env.wasm.numThreads = 1;
      const [m, d] = await Promise.all([bajar(MOD, prog), fetch(DAT).then(r => r.json())]);
      const raw = Uint8Array.from(atob(d.c), ch => ch.charCodeAt(0)), cent = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i++) { const v = raw[i] > 127 ? raw[i] - 256 : raw[i]; cent[i] = v / 127; }
      D = {sp: d.sp, dim: d.dim, cent};
      S = await ort.InferenceSession.create(m, {executionProviders: ["wasm"], graphOptimizationLevel: "all"});
    })();
    carga.catch(() => { carga = null; });
    return carga;
  }

  // Imagen → tensor 1x3x224x224 normalizado (como se entrenó el modelo: se estira a 224x224)
  function tensor(src, r){
    const c = document.createElement("canvas"); c.width = c.height = 224;
    const x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(src, r[0], r[1], r[2], r[3], 0, 0, 224, 224);
    const p = x.getImageData(0, 0, 224, 224).data, f = new Float32Array(3 * 224 * 224), M = [.485, .456, .406], SD = [.229, .224, .225];
    for (let i = 0, j = 0; i < 224 * 224; i++, j += 4) for (let k = 0; k < 3; k++) f[k * 50176 + i] = (p[j + k] / 255 - M[k]) / SD[k];
    return new ort.Tensor("float32", f, [1, 3, 224, 224]);
  }
  function dims(src){ return [src.naturalWidth || src.videoWidth || src.width, src.naturalHeight || src.videoHeight || src.height]; }

  // Puntuación de cada especie: media de las dos cabezas del modelo + parecido con el centro de cada especie
  async function puntua(src){
    const [w, h] = dims(src), N = D.sp.length, tot = new Float32Array(N); let emb = null, best = -1;
    // Recortes: foto entera y centro. El modelo se entrenó con el pez recortado; si la foto lleva mucho fondo, el recorte ayuda.
    const rs = [[0, 0, w, h], [w * .15, h * .15, w * .7, h * .7]];
    for (const r of rs) {
      const o = await S.run({img: tensor(src, r)}), e = o.emb.data, a = o.arc.data, f = o.fc.data;
      const sim = new Float32Array(N); let mx = -9;
      for (let i = 0; i < N; i++) { let s = 0; const b = i * D.dim; for (let k = 0; k < D.dim; k++) s += e[k] * D.cent[b + k]; sim[i] = s; if (s > mx) mx = s; }
      let z = 0; for (let i = 0; i < N; i++) { sim[i] = Math.exp((sim[i] - mx) * 20); z += sim[i]; }
      const sc = new Float32Array(N); let top = 0;
      for (let i = 0; i < N; i++) { sc[i] = .4 * a[i] + .3 * f[i] + .3 * sim[i] / z; if (sc[i] > top) top = sc[i]; }
      // Nos quedamos con el recorte en el que el modelo lo tiene más claro
      if (top > best) { best = top; tot.set(sc); emb = Float32Array.from(e); }
    }
    return {sc: tot, emb};
  }

  // Especies de la app (nombre en español) que el modelo conoce
  const sinA = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  function mapa(){
    const idx = new Map(D.sp.map((s, i) => [sinA(s), i])), vis = new Set(), L = [];
    for (const e of (typeof ESPECIES !== "undefined" ? ESPECIES : [])) { const i = idx.get(sinA(e[1])); if (i != null && !vis.has(i)) { vis.add(i); L.push([e[0], e[1], i]); } }
    return L;
  }
  function aprendido(){ try { return JSON.parse(localStorage.getItem(APR) || "[]"); } catch(e){ return []; } }

  async function reconoce(src){
    const {sc, emb} = await puntua(src), L = mapa();
    let res = L.map(([n, sci, i]) => ({n, sci, p: sc[i]}));
    // Lo que tú ya confirmaste antes: si esta foto se parece mucho a una tuya, esa especie sube (también especies que el modelo no trae)
    for (const a of aprendido()) {
      let s = 0; for (let k = 0; k < emb.length; k++) s += emb[k] * (a.e[k] / 127);
      if (s < .8) continue;
      let r = res.find(x => sinA(x.n) === sinA(a.n)); if (!r) { r = {n: a.n, sci: a.sci || "", p: 0}; res.push(r); }
      r.p += (s - .8) * 2;
    }
    // Sin repartir de nuevo: el % es lo seguro que está el modelo entre TODAS sus especies (si duda, se nota)
    res.forEach(r => r.p = Math.min(.99, r.p)); res.sort((a, b) => b.p - a.p);
    return {top: res.slice(0, 3), emb};
  }

  // Al publicar con la especie elegida, se guarda (solo en este móvil) para afinar las siguientes
  function aprende(emb, n){
    if (!emb || !n) return;
    const e = Array.from(emb, v => Math.round(v * 127)), L = aprendido();
    L.push({n, sci: (window.sciDe ? sciDe(n) : ""), e}); while (L.length > 150) L.shift();
    try { localStorage.setItem(APR, JSON.stringify(L)); } catch(e){}
  }

  window.IA = {cargar, reconoce, aprende, yaBajado, PESO};
})();
