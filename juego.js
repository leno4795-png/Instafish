/* La Picada · Juego de pesca
   Se carga solo cuando abres el juego desde el menú. Todo se guarda en tu dispositivo. */
(function () {
"use strict";
if (window.LPG) return;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const kg = w => (w < 10 ? w.toFixed(2) : w < 100 ? w.toFixed(1) : Math.round(w)).toString().replace(".", ",") + " kg";

// ============================================================ DATOS
const HORAS = ["Amanecer", "Día", "Atardecer", "Noche"], HORAS_EM = ["🌅", "☀️", "🌇", "🌙"];
const TIEMPOS = [["Soleado", "☀️", 1], ["Nublado", "☁️", 1.15], ["Lluvia", "🌧️", 1.1], ["Viento", "💨", .9]];
const MAREAS = [["Marea subiendo", 1.25], ["Pleamar", .95], ["Marea bajando", 1.1], ["Bajamar", .7]];

const BAITS = {
  lombriz:    {n: "Lombriz", em: "🪱", kind: "c", price: 0, lvl: 1},
  maiz:       {n: "Maíz", em: "🌽", kind: "c", price: 25, pack: 10, lvl: 1},
  mosca:      {n: "Mosca artificial", em: "🪰", kind: "l", price: 90, lvl: 2},
  cucharilla: {n: "Cucharilla", em: "🥄", kind: "l", price: 140, lvl: 2},
  gamba:      {n: "Gamba", em: "🦐", kind: "c", price: 45, pack: 10, lvl: 4},
  vinilo:     {n: "Señuelo de vinilo", em: "🪝", kind: "l", price: 300, lvl: 4},
  sardina:    {n: "Sardina", em: "🐟", kind: "c", price: 50, pack: 10, lvl: 5},
  vivo:       {n: "Cebo vivo", em: "🐠", kind: "c", price: 110, pack: 10, lvl: 6},
  calamar:    {n: "Calamar", em: "🦑", kind: "c", price: 70, pack: 10, lvl: 8}
};
const RODS = [
  {n: "Telescópica básica", em: "🎣", cap: 3, reel: 1.0, range: .85, price: 0, lvl: 1, d: "Para empezar. Aguanta bien peces de hasta 3 kg."},
  {n: "Spinning ligera", em: "🎣", cap: 6, reel: 1.15, range: .95, price: 450, lvl: 3, d: "Ligera y rápida. Hasta 6 kg."},
  {n: "Surfcasting 4,2 m", em: "🎣", cap: 12, reel: 1.05, range: 1.2, price: 1500, lvl: 6, d: "Lanza muy lejos. Aguanta 12 kg."},
  {n: "Carbono pro", em: "🎣", cap: 28, reel: 1.3, range: 1.1, price: 4500, lvl: 10, d: "Fuerte y rápida. Hasta 28 kg."},
  {n: "Caña de altura", em: "🎣", cap: 130, reel: 1.55, range: 1.15, price: 14000, lvl: 14, d: "Para peces enormes. Hasta 130 kg."}
];

// a: peso mín-máx (kg) · r: rareza · f: fuerza · j: salta · z: zona [cerca,medio,lejos] · t: hora [amanecer,día,atardecer,noche] · b: cebos
const FISH = {
  trucha:    {n: "Trucha común", sc: "Salmo trutta", a: [.2, 3.5], r: 1, f: .8, j: 1, pr: 40, min: .12, c: ["#6a7d49", "#efe6b8", "#c0392b"], sh: "fus", h: .2, z: [.6, 1.4, .6], t: [1.5, .8, 1.4, .4], b: {mosca: 2, cucharilla: 1.6, lombriz: 1.2, vinilo: .6}, tip: "Necesita agua fría y bien oxigenada: es un indicador de ríos sanos."},
  barbo:     {n: "Barbo común", sc: "Luciobarbus bocagei", a: [.4, 6], r: 1, f: .9, pr: 18, min: .25, c: ["#7c6f3f", "#e1d5a3", "#a07a36"], sh: "fus", h: .19, z: [.8, 1.3, .8], t: [1, 1, 1, 1.3], b: {maiz: 1.9, lombriz: 1.5, gamba: .5}, tip: "Vive pegado al fondo y busca comida removiendo la grava con sus barbillas."},
  cacho:     {n: "Cacho", sc: "Squalius pyrenaicus", a: [.1, 1.2], r: 1, f: .45, pr: 14, c: ["#7a8b6a", "#e9e9de", "#d96b2b"], sh: "fus", h: .2, z: [1.5, 1, .4], t: [1, 1.4, 1.2, .5], b: {mosca: 1.9, maiz: 1.2, lombriz: 1.2, cucharilla: 1.1}, tip: "Muy oportunista: sube a la superficie a por los insectos."},
  carpa:     {n: "Carpa común", sc: "Cyprinus carpio", a: [1.5, 22], r: 2, f: 1.1, pr: 16, c: ["#8b7a3a", "#e8d78d", "#b9792c"], sh: "alto", h: .3, z: [1, 1.4, .6], t: [.8, 1, 1, 1.4], b: {maiz: 2.3, lombriz: 1, gamba: .4}, tip: "Puede vivir más de 30 años y es muy desconfiada."},
  anguila:   {n: "Anguila europea", sc: "Anguilla anguilla", a: [.2, 1.6], r: 3, f: .6, pr: 60, prot: 1, c: ["#3c4a32", "#c9c27a", "#3c4a32"], sh: "largo", h: .06, z: [1.3, 1, .5], t: [.2, .2, .8, 2.2], b: {lombriz: 2.1, gamba: 1}, tip: "Nace en el mar de los Sargazos y remonta nuestros ríos. Está en peligro crítico de extinción: devuélvela."},
  lucio:     {n: "Lucio", sc: "Esox lucius", a: [1, 14], r: 3, f: 1.3, j: 1, pr: 26, min: .6, c: ["#4f6b3a", "#d8d9a0", "#8c7d2c"], sh: "lucio", h: .14, z: [.7, 1.2, 1], t: [1.2, .8, 1.4, .4], b: {vinilo: 2.1, cucharilla: 1.7, vivo: 2.3}, tip: "Depredador emboscador: espera quieto entre la vegetación y ataca con una arrancada explosiva."},
  salmon:    {n: "Salmón atlántico", sc: "Salmo salar", a: [2, 9], r: 4, f: 1.5, j: 1, pr: 70, prot: 1, c: ["#5d7186", "#dfe6ea", "#b44b4b"], sh: "fus", h: .21, z: [.4, 1, 1.5], t: [1.4, .7, 1.4, .5], b: {mosca: 1.9, cucharilla: 1.9}, tip: "Remonta el río donde nació para desovar. Su pesca está muy regulada."},

  bass:      {n: "Black bass", sc: "Micropterus salmoides", a: [.3, 5.5], r: 2, f: 1, j: 1, pr: 30, c: ["#4a6a33", "#e1e4b4", "#2f4a22"], sh: "alto", h: .24, z: [1.3, 1.2, .6], t: [1.4, .7, 1.3, .6], b: {vinilo: 2.3, cucharilla: 1.4, vivo: 1.4}, tip: "Llegó de Norteamérica y es muy combativo: salta fuera del agua al clavarse el anzuelo."},
  lucioperca:{n: "Lucioperca", sc: "Sander lucioperca", a: [.5, 9], r: 3, f: 1, pr: 34, c: ["#6c7b5a", "#e8e6c9", "#46503a"], sh: "lucio", h: .16, z: [.5, 1.2, 1.2], t: [1.2, .6, 1.5, 1.2], b: {vinilo: 2, vivo: 2.1, cucharilla: .8}, tip: "Sus grandes ojos ven muy bien con poca luz: al amanecer y al atardecer pica mejor."},
  perca:     {n: "Perca", sc: "Perca fluviatilis", a: [.1, 1.5], r: 1, f: .5, pr: 20, c: ["#5a7a3a", "#e6e0a0", "#d9492b"], sh: "alto", h: .24, z: [1.5, 1, .5], t: [1, 1.1, 1.2, .5], b: {lombriz: 1.9, cucharilla: 1.6, vinilo: 1.4}, tip: "Va en grupos: si pica una, suele haber más."},
  siluro:    {n: "Siluro", sc: "Silurus glanis", a: [5, 70], r: 4, f: 1.7, pr: 12, c: ["#3d3f36", "#a9a58a", "#2c2d26"], sh: "siluro", h: .16, z: [.3, .8, 1.5], t: [.5, .3, 1, 2.2], b: {vivo: 2.3, calamar: 1.5, sardina: 1}, tip: "El mayor pez de agua dulce de Europa: puede superar los 2 metros."},

  dorada:    {n: "Dorada", sc: "Sparus aurata", a: [.4, 4.5], r: 2, f: .85, pr: 45, min: .2, c: ["#9ba7ad", "#eef1f0", "#d9a526"], sh: "alto", h: .3, z: [.7, 1.3, 1], t: [1, 1.2, 1.2, .9], b: {gamba: 1.9, lombriz: 1.4, sardina: .8}, tip: "Con sus dientes planos tritura moluscos. Nace macho y con los años cambia a hembra."},
  lubina:    {n: "Lubina", sc: "Dicentrarchus labrax", a: [.5, 8], r: 3, f: 1.15, j: 1, pr: 50, min: .45, c: ["#7f8d95", "#eef0ee", "#4b5a62"], sh: "fus", h: .21, z: [.5, 1.3, 1.3], t: [1.4, .6, 1.4, 1.2], b: {vinilo: 1.9, sardina: 1.8, calamar: 1.4, gamba: 1.2}, tip: "Pica mejor con oleaje y espuma, cuando el mar remueve el fondo y saca comida."},
  sargo:     {n: "Sargo común", sc: "Diplodus sargus", a: [.15, 1.4], r: 1, f: .55, pr: 30, min: .15, c: ["#aab2b4", "#eceeea", "#2f3436"], sh: "alto", h: .31, z: [1.4, 1, .4], t: [1, 1.3, 1.1, .6], b: {gamba: 1.6, lombriz: 1.9}, tip: "Vive pegado a rocas y espigones y raspa el fondo con sus dientes."},
  lenguado:  {n: "Lenguado", sc: "Solea solea", a: [.3, 2], r: 2, f: .5, pr: 70, min: .25, c: ["#8a7a5c", "#e8dfc8", "#5c503a"], sh: "plano", h: .22, z: [1, 1.3, .8], t: [.8, .6, 1, 1.7], b: {lombriz: 1.9, gamba: 1.4}, tip: "Pez plano que se camufla en la arena y sale a comer de noche."},
  salmonete: {n: "Salmonete de roca", sc: "Mullus surmuletus", a: [.1, .6], r: 1, f: .4, pr: 55, c: ["#d96a5b", "#f4e1d6", "#a8382d"], sh: "fus", h: .2, z: [1.4, 1, .5], t: [1.2, 1, 1, .8], b: {gamba: 1.6, lombriz: 1.9}, tip: "Rastrea el fondo con dos barbillas que tiene bajo la boca."},
  raya:      {n: "Raya", sc: "Raja clavata", a: [2, 14], r: 3, f: 1.4, pr: 14, c: ["#8d7f66", "#e9e2d0", "#5d5340"], sh: "raya", h: .6, z: [.3, .8, 1.5], t: [.8, .6, 1, 1.7], b: {sardina: 2.1, calamar: 1.8}, tip: "No es un pez óseo: su esqueleto es de cartílago, como el de los tiburones."},

  caballa:   {n: "Caballa", sc: "Scomber scombrus", a: [.2, 1.2], r: 1, f: .65, pr: 14, c: ["#2d6f86", "#e6f0f2", "#1b4a5a"], sh: "fus", h: .17, z: [.4, 1.3, 1.2], t: [1.3, 1, 1.3, .5], b: {cucharilla: 1.6, sardina: 1.3, vinilo: 1.4, gamba: 1}, tip: "Forma grandes bancos y es muy rica en omega-3."},
  jurel:     {n: "Jurel", sc: "Trachurus trachurus", a: [.2, 1], r: 1, f: .6, pr: 12, c: ["#6a8a96", "#e3eaea", "#3a5560"], sh: "fus", h: .18, z: [.5, 1.3, 1.1], t: [1.2, 1, 1.3, .6], b: {cucharilla: 1.4, sardina: 1.4, gamba: 1.1, vinilo: 1.2}, tip: "Tiene una línea de escudos óseos a lo largo de la cola."},
  mujol:     {n: "Mújol", sc: "Chelon labrosus", a: [.5, 4], r: 2, f: .9, j: 1, pr: 20, min: .3, c: ["#7d8b8b", "#eeeeea", "#4f5a5a"], sh: "fus", h: .19, z: [1.4, 1, .5], t: [1, 1.2, 1, .5], b: {maiz: 1.7, lombriz: 1.1, gamba: .5}, tip: "Muy desconfiado: salta por encima del sedal al verse atrapado."},
  pulpo:     {n: "Pulpo común", sc: "Octopus vulgaris", a: [.5, 6], r: 2, f: 1, pr: 38, c: ["#a95b45", "#d9a58e", "#7a3a2a"], sh: "pulpo", h: .3, z: [1.6, .9, .3], t: [.7, .5, 1, 2], b: {calamar: 1.9, gamba: 1.4, sardina: .8}, tip: "Tiene tres corazones y sangre azul. Es de los invertebrados más inteligentes."},
  calamar:   {n: "Calamar", sc: "Loligo vulgaris", a: [.2, 2], r: 2, f: .6, pr: 40, c: ["#d8bdb0", "#f2e6df", "#a8584e"], sh: "calamar", h: .18, z: [.8, 1.4, .8], t: [.5, .3, 1.3, 2.3], b: {vinilo: 2.1, gamba: .8, calamar: .6}, tip: "Se pesca de noche con señuelos tipo egi y suelta tinta para escapar."},
  morena:    {n: "Morena", sc: "Muraena helena", a: [1, 6], r: 3, f: 1.3, pr: 10, c: ["#5a4a2a", "#cdbb7a", "#2f2615"], sh: "largo", h: .08, z: [1.8, .8, .2], t: [.3, .3, 1, 2], b: {sardina: 2.1, calamar: 1.6}, tip: "Vive en grietas y tiene una segunda mandíbula dentro de la garganta."},
  palometon: {n: "Palometón", sc: "Lichia amia", a: [1, 15], r: 3, f: 1.5, j: 1, pr: 30, c: ["#6a8190", "#eef0ee", "#44606f"], sh: "fus", h: .22, z: [.3, 1.2, 1.4], t: [1.3, .8, 1.4, .8], b: {vinilo: 2.1, cucharilla: 1.6, vivo: 1.8}, tip: "Rápido y potente: se lanza sobre los bancos de pequeños peces."},

  bonito:    {n: "Bonito del Atlántico", sc: "Sarda sarda", a: [1, 6], r: 2, f: 1.1, j: 1, pr: 20, c: ["#2a5b82", "#e4eef2", "#1c3d58"], sh: "atun", h: .2, z: [.2, 1, 1.5], t: [1.3, 1, 1.3, .4], b: {cucharilla: 1.9, vinilo: 1.6, sardina: 1.4}, tip: "Veloz y rayado como un pequeño atún. Va en bancos."},
  lampuga:   {n: "Lampuga", sc: "Coryphaena hippurus", a: [2, 18], r: 3, f: 1.3, j: 1, pr: 28, c: ["#3e9a74", "#f1e07a", "#2b6e8f"], sh: "lampuga", h: .26, z: [.3, 1.1, 1.4], t: [1.2, 1.2, 1.2, .4], b: {vinilo: 1.9, sardina: 1.5, calamar: 1.4}, tip: "Brilla con colores intensos y crece muy rápido."},
  merluza:   {n: "Merluza", sc: "Merluccius merluccius", a: [1, 8], r: 2, f: .9, pr: 34, min: .2, c: ["#8c97a0", "#eceff0", "#4f5a63"], sh: "lucio", h: .16, z: [.3, 1.3, 1.1], t: [.8, .5, 1, 2], b: {sardina: 1.8, calamar: 1.8, gamba: 1}, tip: "De noche sube desde el fondo siguiendo a sus presas."},
  denton:    {n: "Dentón", sc: "Dentex dentex", a: [1, 10], r: 3, f: 1.3, pr: 60, min: .5, c: ["#7b8fa6", "#e8edf0", "#b25a63"], sh: "alto", h: .27, z: [.3, 1.2, 1.3], t: [1.3, .8, 1.3, .8], b: {vivo: 2, calamar: 1.9, sardina: 1.5, vinilo: 1.2}, tip: "Gran depredador de roca. Muy codiciado por su carne."},
  mero:      {n: "Mero", sc: "Epinephelus marginatus", a: [4, 40], r: 4, f: 1.6, pr: 40, prot: 1, c: ["#7b6a4a", "#d7c79e", "#4d412a"], sh: "alto", h: .3, z: [.1, 1.1, 1.2], t: [.9, .8, 1, 1.3], b: {vivo: 2.2, calamar: 1.9, sardina: 1.3}, tip: "Muy longevo y de crecimiento lento. En muchas zonas del Mediterráneo su captura está vedada."},
  atun:      {n: "Atún rojo", sc: "Thunnus thynnus", a: [25, 220], r: 4, f: 1.8, pr: 16, prot: 1, c: ["#1f3f66", "#dfe7ee", "#e0b020"], sh: "atun", h: .24, z: [.1, .9, 1.6], t: [1.2, .9, 1.2, .7], b: {vivo: 2.2, sardina: 2, calamar: 1.8}, tip: "Puede cruzar el Atlántico y su pesca recreativa está muy regulada."},
  espada:    {n: "Pez espada", sc: "Xiphias gladius", a: [20, 140], r: 4, f: 1.9, j: 1, pr: 26, prot: 1, c: ["#3b4f68", "#dce2e8", "#26384d"], sh: "espada", h: .18, z: [.1, .8, 1.6], t: [.8, .3, 1.2, 2], b: {calamar: 2.3, vivo: 2}, tip: "Su espada sirve para aturdir a sus presas. De día baja a gran profundidad."}
};
const JUNK = [["una bota vieja", "👢"], ["una lata", "🥫"], ["una bolsa de plástico", "🛍️"], ["un trozo de red abandonada", "🕸️"], ["una botella", "🍾"]];

const SPOTS = {
  rio:     {n: "Río", em: "🏞️", lvl: 1, fresh: 1, cur: 1, d: "Agua con corriente: trucha, barbo y cacho.", fish: {trucha: 30, barbo: 22, cacho: 22, carpa: 12, anguila: 6, lucio: 6, salmon: 2}},
  pantano: {n: "Pantano", em: "🌾", lvl: 3, fresh: 1, d: "Aguas tranquilas con cañas: black bass, perca y carpa.", fish: {bass: 28, lucioperca: 14, perca: 22, carpa: 18, lucio: 8, siluro: 4}},
  playa:   {n: "Playa (surfcasting)", em: "🏖️", lvl: 5, d: "Lanza lejos: dorada, lubina, lenguado y salmonete.", fish: {dorada: 24, lubina: 16, sargo: 12, lenguado: 16, salmonete: 18, raya: 6}},
  espigon: {n: "Espigón", em: "🗼", lvl: 8, d: "Muchas especies junto a las piedras, sobre todo de noche.", fish: {sargo: 18, dorada: 12, lubina: 10, caballa: 16, jurel: 12, mujol: 14, pulpo: 8, calamar: 8, morena: 4, palometon: 3}},
  roca:    {n: "Costa rocosa (spinning)", em: "🪨", lvl: 10, d: "Aguas bravas: lubina, palometón y dentón a señuelo.", fish: {lubina: 20, palometon: 10, denton: 5, sargo: 14, pulpo: 10, morena: 8, caballa: 10, calamar: 8}},
  barco:   {n: "Embarcación (altura)", em: "⛵", lvl: 14, deep: 1, d: "Mar abierto: bonito, lampuga y los grandes.", fish: {bonito: 24, lampuga: 16, merluza: 14, denton: 10, mero: 6, atun: 4, espada: 3, caballa: 8}}
};
const NIVEL_XP = l => Math.round(40 * Math.pow(l, 1.45));
const NSP = Object.keys(SPOTS);

// ============================================================ ESTADO
const KEY = "lpg1";
let S = null;
function nuevo(){ return {v: 1, lvl: 1, xp: 0, coins: 120, rod: 0, rods: [0], stock: {lombriz: 999, maiz: 10}, lures: {}, bait: "lombriz", spot: "rio", tod: 1, book: {}, st: {casts: 0, catches: 0, rel: 0, kg: 0}, daily: null, snd: true, seen: false}; }
function cargar(){ try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); S = j && j.v === 1 ? Object.assign(nuevo(), j) : nuevo(); } catch (e) { S = nuevo(); } if (!SPOTS[S.spot]) S.spot = "rio"; }
function guardar(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

// ============================================================ LÓGICA
function rollBite(spot, bait, zone, tod, wx, tide){
  const sp = SPOTS[spot], lis = [];
  let tot = 0;
  for (const id in sp.fish){
    const f = FISH[id], w = sp.fish[id] * (f.b[bait] || .15) * f.z[zone] * f.t[tod];
    lis.push([id, w]); tot += w;
  }
  let rate = clamp(tot / 110, .4, 2.2) * TIEMPOS[wx][2] * (sp.fresh || sp.deep ? 1 : MAREAS[tide][1]);
  let junk = Math.random() < .07 + (rate < .7 ? .1 : 0);
  let id = null;
  if (!junk){ let r = Math.random() * tot; for (const [i, w] of lis){ r -= w; if (r <= 0){ id = i; break; } } id = id || lis[lis.length - 1][0]; }
  return {id, junk, wait: rnd(4, 9) / rate, rate};
}
function rollPeso(f){ const q = Math.pow(Math.random(), 2.5 - .15 * f.r); return f.a[0] + (f.a[1] - f.a[0]) * q; }

// --- combate (puro, para poder probarlo)
function newFight(f, w, rod){
  return {f, w, rod, load: w / rod.cap, dist: rnd(.82, 1), T: .3, stam: 1, st: "rest", tt: rnd(1, 1.8), pull: .12, slack: 0, hook: 1, over: 0, t: 0, tel: "", jumpT: 0};
}
function stepFight(x, dt, reel){
  x.t += dt; x.tt -= dt;
  const lf = Math.min(x.load, 1.8), fr = x.f.f;
  const tire = x.stam < .25 ? .35 + .65 * x.stam / .25 : 1;
  if (x.st === "rest" && x.tt <= 0){ x.st = x.f.j && Math.random() < .35 ? "telj" : "tel"; x.tt = .5; x.tel = x.st === "telj" ? "salta" : "tira"; }
  else if ((x.st === "tel" || x.st === "telj") && x.tt <= 0){
    if (x.st === "tel"){ x.st = "run"; x.tt = rnd(.9, 1.7) * (.8 + .35 * fr); x.pull = clamp((.5 + .28 * fr + .22 * Math.min(lf, 1.5)) * (.6 + .4 * x.stam), .25, 1.15) * tire; }
    else { x.st = "jump"; x.tt = .8; x.pull = .55 * tire; x.jumpT = 0; }
    x.tel = "";
  } else if ((x.st === "run" || x.st === "jump") && x.tt <= 0){ x.st = "rest"; x.tt = rnd(1.1, 2.3) * (1 + (1 - x.stam) * .8); x.pull = .12; }
  // tensión
  const target = reel ? .3 + .8 * x.pull * (.55 + .45 * lf) : .05 + .24 * x.pull * (.55 + .45 * lf);
  x.T += (target - x.T) * (1 - Math.exp(-3.6 * dt));
  // distancia y cansancio
  if (reel){
    x.dist -= x.rod.reel * .1 * (1 - .85 * x.pull * (.6 + .4 * Math.min(lf, 1.4))) * (1 + (1 - x.stam) * .5) * dt;
    x.stam -= dt * ((x.T > .42 && x.T < .95 ? .085 : .03) * (x.pull > .3 ? 1.35 : .7));
  } else {
    x.dist += (.035 + .05 * x.pull) * fr * dt; x.stam -= dt * .012;
  }
  x.dist = clamp(x.dist, 0, 1.05); x.stam = clamp(x.stam, 0, 1);
  // anzuelo en los saltos
  if (x.st === "jump"){ if (reel) x.hook -= dt * 1.5; else x.hook = Math.min(1, x.hook + dt * .5); x.jumpT += dt; }
  // resultados
  if (x.T > 1.12) return "snap";
  if (x.T > 1){ x.over += dt; if (x.over > .28) return "snap"; } else x.over = Math.max(0, x.over - dt);
  if (x.T < .12 && x.dist > .12){ x.slack += dt; if (x.slack > 1.7) return "slack"; } else x.slack = Math.max(0, x.slack - dt * .6);
  if (x.hook <= 0) return "off";
  if (x.dist >= 1.04) return "lost";
  if (x.dist <= .03) return "win";
  return null;
}
// jugador de prueba: reacciona con retraso, suelta si la tensión sube
function simular(id, rodI, n, reac){
  const f = FISH[id], rod = RODS[rodI], res = {win: 0, snap: 0, slack: 0, off: 0, lost: 0, tim: 0, to: 0};
  for (let i = 0; i < n; i++){
    const x = newFight(f, rollPeso(f), rod); let reel = true, t = 0, out = null, wait = 0, hold = true;
    while (!out && t < 240){
      const dt = .05; t += dt;
      const peligro = x.T > .8 || x.tel || x.st === "run" && x.pull > .55 || x.st === "jump";
      wait = Math.max(0, wait - dt);
      if (peligro && hold && wait <= 0){ wait = reac; hold = false; }
      if (!peligro && !hold && wait <= 0 && x.T < .62){ hold = true; wait = reac * .5; }
      const react = (peligro ? !hold : hold);
      out = stepFight(x, dt, wait > 0 ? (peligro ? hold : hold) : hold);
    }
    res[out || "to"]++; res.tim += t;
  }
  res.tim = +(res.tim / n).toFixed(1); return res;
}

// ============================================================ SONIDO
let AC = null;
function audio(){ if (!S.snd) return null; try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { return null; } return AC; }
function tono(f, d, tipo, vol, f2){
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = tipo || "sine"; o.frequency.value = f; if (f2) o.frequency.linearRampToValueAtTime(f2, a.currentTime + d);
  g.gain.value = vol || .08; g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + d); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + d);
}
function ruido(d, vol, hp){
  const a = audio(); if (!a) return; const n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), g = a.createGain(), fl = a.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = hp || 1200; g.gain.value = vol || .12;
  s.buffer = b; s.connect(fl); fl.connect(g); g.connect(a.destination); s.start();
}
const SND = {
  splash: () => ruido(.35, .16, 900), ping: () => { tono(880, .12, "triangle", .1); setTimeout(() => tono(1320, .18, "triangle", .1), 90); },
  tick: () => tono(1700 + Math.random() * 200, .03, "square", .02), snap: () => { ruido(.2, .2, 3000); tono(300, .25, "sawtooth", .08, 90); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tono(f, .22, "triangle", .1), i * 110)), lvl: () => [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tono(f, .25, "triangle", .1), i * 90)),
  err: () => tono(220, .25, "sawtooth", .06, 140), coin: () => { tono(1200, .08, "square", .05); setTimeout(() => tono(1600, .14, "square", .05), 70); }
};

// ============================================================ DIBUJO
let cv, cx, W = 360, H = 640, DPR = 1, raf = 0, tPrev = 0, T0 = 0;
const SKY = [
  [["#27345f", "#c96a5c", "#ffcf94"], .5], [["#2b8bd1", "#7cc2ef", "#cdeeff"], .8], [["#2f2556", "#d9573f", "#ffb36a"], .5], [["#030816", "#0a1d3f", "#14356a"], .2]
];
function waterY(){ return Math.round(H * .34); }
function geo(){ const wy = waterY(); return {wy, shore: W * .27, rod: [W * .3, wy - H * .15], floor: H - 188, bx0: W * .4, bx1: W * .93}; }

function nube(x, y, s, al){ cx.globalAlpha = al; cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(x, y, 14 * s, 0, 7); cx.arc(x + 16 * s, y - 6 * s, 17 * s, 0, 7); cx.arc(x + 34 * s, y, 13 * s, 0, 7); cx.arc(x + 17 * s, y + 5 * s, 15 * s, 0, 7); cx.fill(); cx.globalAlpha = 1; }

function dibujaFondo(t){
  const g = geo(), sp = SPOTS[S.spot], tod = S.tod, night = tod === 3;
  const [c1, c2, c3] = SKY[tod][0];
  let gr = cx.createLinearGradient(0, 0, 0, g.wy); gr.addColorStop(0, c1); gr.addColorStop(.6, c2); gr.addColorStop(1, c3); cx.fillStyle = gr; cx.fillRect(0, 0, W, g.wy + 2);
  if (night){ cx.fillStyle = "#fff"; for (let i = 0; i < 46; i++){ const sx = (i * 97.3) % W, sy = (i * 53.7) % (g.wy * .8); cx.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * .9 + i)); cx.fillRect(sx, sy, 1.6, 1.6); } cx.globalAlpha = 1; }
  // sol / luna
  const sx = tod === 0 ? W * .78 : tod === 1 ? W * .62 : tod === 2 ? W * .18 : W * .75, sy = tod === 0 || tod === 2 ? g.wy - 38 : tod === 1 ? 70 : 78;
  if (night){ cx.fillStyle = "#f4f1da"; cx.beginPath(); cx.arc(sx, sy, 20, 0, 7); cx.fill(); cx.fillStyle = "#0a1d3f"; cx.beginPath(); cx.arc(sx + 8, sy - 4, 17, 0, 7); cx.fill(); }
  else { const rg = cx.createRadialGradient(sx, sy, 4, sx, sy, 70); rg.addColorStop(0, "rgba(255,244,200,.95)"); rg.addColorStop(.3, "rgba(255,214,120,.45)"); rg.addColorStop(1, "rgba(255,200,120,0)"); cx.fillStyle = rg; cx.fillRect(sx - 80, sy - 80, 160, 160); cx.fillStyle = "#fff6d6"; cx.beginPath(); cx.arc(sx, sy, 15, 0, 7); cx.fill(); }
  const cl = night ? .12 : S.wx === 1 || S.wx === 2 ? .85 : .45;
  nube((t * 6) % (W + 120) - 60, g.wy * .26, 1.1, cl); nube((t * 4 + 200) % (W + 120) - 60, g.wy * .46, .8, cl * .8); nube((t * 3 + 90) % (W + 120) - 60, g.wy * .14, .7, cl * .7);
  if (S.wx === 2 || S.wx === 1){ cx.fillStyle = "rgba(60,70,90,.28)"; cx.fillRect(0, 0, W, g.wy); }
  // paisaje lejano
  const dark = night ? .35 : tod === 1 ? 1 : .7, mix = (r, gg, b) => `rgb(${Math.round(r * dark)},${Math.round(gg * dark)},${Math.round(b * dark)})`;
  const s = S.spot;
  cx.fillStyle = mix(60, 98, 84);
  if (s === "rio" || s === "pantano"){
    cx.beginPath(); cx.moveTo(0, g.wy); for (let x = 0; x <= W; x += 20) cx.lineTo(x, g.wy - 28 - 20 * Math.sin(x * .02 + 1) - 10 * Math.sin(x * .05)); cx.lineTo(W, g.wy); cx.fill();
    cx.fillStyle = mix(38, 74, 56); cx.beginPath(); cx.moveTo(0, g.wy); for (let x = 0; x <= W; x += 14) cx.lineTo(x, g.wy - 12 - 9 * Math.sin(x * .04 + 3)); cx.lineTo(W, g.wy); cx.fill();
    if (s === "pantano"){ cx.fillStyle = mix(150, 150, 150); cx.fillRect(W * .58, g.wy - 26, W * .42, 26); cx.fillStyle = mix(120, 120, 120); for (let i = 0; i < 9; i++) cx.fillRect(W * .6 + i * 17, g.wy - 26, 3, 26); }
    else { cx.fillStyle = mix(30, 62, 44); for (let i = 0; i < 9; i++){ const tx = W * .55 + i * 22, th = 22 + (i * 7) % 18; cx.beginPath(); cx.moveTo(tx, g.wy - 8); cx.lineTo(tx + 9, g.wy - 8 - th); cx.lineTo(tx + 18, g.wy - 8); cx.fill(); } }
  } else if (s === "playa"){
    cx.fillStyle = mix(215, 190, 140); cx.beginPath(); cx.moveTo(W * .5, g.wy); cx.quadraticCurveTo(W * .75, g.wy - 26, W, g.wy - 8); cx.lineTo(W, g.wy); cx.fill();
    for (let i = 0; i < 4; i++){ cx.fillStyle = mix(236 - i * 8, 232 - i * 8, 220); cx.fillRect(W * .62 + i * 24, g.wy - 20 - (i % 2) * 6, 16, 14); cx.fillStyle = mix(190, 70, 50); cx.beginPath(); cx.moveTo(W * .62 + i * 24 - 2, g.wy - 20 - (i % 2) * 6); cx.lineTo(W * .62 + i * 24 + 8, g.wy - 28 - (i % 2) * 6); cx.lineTo(W * .62 + i * 24 + 18, g.wy - 20 - (i % 2) * 6); cx.fill(); }
  } else if (s === "espigon"){
    cx.fillStyle = mix(120, 120, 126); cx.beginPath(); cx.moveTo(W * .4, g.wy); for (let x = W * .4; x <= W; x += 14) cx.lineTo(x, g.wy - 6 - 3 * Math.sin(x * .3)); cx.lineTo(W, g.wy); cx.fill();
    cx.fillStyle = mix(235, 235, 235); cx.fillRect(W * .86, g.wy - 56, 14, 52); cx.fillStyle = mix(200, 50, 40); cx.fillRect(W * .86, g.wy - 44, 14, 9); cx.fillRect(W * .86, g.wy - 24, 14, 9); cx.fillStyle = mix(60, 60, 70); cx.fillRect(W * .855, g.wy - 62, 17, 8);
    if (night){ const lg = cx.createRadialGradient(W * .88, g.wy - 58, 2, W * .88, g.wy - 58, 60); lg.addColorStop(0, "rgba(255,240,150,.8)"); lg.addColorStop(1, "rgba(255,240,150,0)"); cx.fillStyle = lg; cx.fillRect(W * .6, g.wy - 120, W * .4, 120); }
  } else if (s === "roca"){
    cx.fillStyle = mix(78, 76, 82); cx.beginPath(); cx.moveTo(W * .5, g.wy); cx.lineTo(W * .58, g.wy - 54); cx.lineTo(W * .64, g.wy - 30); cx.lineTo(W * .7, g.wy - 66); cx.lineTo(W * .8, g.wy - 20); cx.lineTo(W * .88, g.wy - 44); cx.lineTo(W, g.wy - 10); cx.lineTo(W, g.wy); cx.fill();
  } else if (s === "barco"){
    cx.fillStyle = mix(250, 250, 250); for (let i = 0; i < 3; i++){ const gx = (t * 18 + i * 140) % (W + 60) - 30, gy = 40 + i * 28 + Math.sin(t * 2 + i) * 4; cx.strokeStyle = night ? "#778" : "#fff"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(gx - 8, gy); cx.quadraticCurveTo(gx - 4, gy - 6, gx, gy); cx.quadraticCurveTo(gx + 4, gy - 6, gx + 8, gy); cx.stroke(); }
  }
}

function colAgua(){
  const sp = SPOTS[S.spot], base = sp.fresh ? (S.spot === "rio" ? [38, 118, 122] : [44, 104, 82]) : sp.deep ? [14, 70, 130] : [24, 106, 150];
  const k = [1, 1, .85, .3][S.tod] * (S.wx === 1 || S.wx === 2 ? .85 : 1);
  return base.map(v => Math.round(v * k));
}
function dibujaAgua(t){
  const g = geo(), c = colAgua(), sp = SPOTS[S.spot], wy = g.wy;
  const gr = cx.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, `rgb(${c[0] + 30},${c[1] + 40},${c[2] + 40})`); gr.addColorStop(.35, `rgb(${c[0]},${c[1]},${c[2]})`); gr.addColorStop(1, `rgb(${Math.round(c[0] * .35)},${Math.round(c[1] * .35)},${Math.round(c[2] * .45)})`);
  cx.fillStyle = gr; cx.fillRect(0, wy, W, H - wy);
  // rayos de luz
  if (S.tod !== 3){ cx.save(); cx.globalAlpha = S.wx === 0 ? .13 : .06; cx.fillStyle = "#fff"; for (let i = 0; i < 5; i++){ const x0 = W * .3 + i * 62 + Math.sin(t * .4 + i) * 12; cx.beginPath(); cx.moveTo(x0, wy); cx.lineTo(x0 + 26, wy); cx.lineTo(x0 - 30 + 46, wy + 300); cx.lineTo(x0 - 50 + 20, wy + 300); cx.fill(); } cx.restore(); }
  // corriente
  if (sp.cur){ cx.strokeStyle = "rgba(255,255,255,.12)"; cx.lineWidth = 1.2; for (let i = 0; i < 16; i++){ const y = wy + 24 + ((i * 41) % 190), x = ((t * 46 * (1 + (i % 3) * .3) + i * 63) % (W + 60)) - 30; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 26, y + Math.sin(i) * 2); cx.stroke(); } }
  // fondo
  const fl = g.floor, sh = g.shore;
  cx.beginPath();
  if (S.spot === "barco"){ cx.moveTo(sh, H); cx.lineTo(sh, H); }
  else if (S.spot === "playa"){ cx.moveTo(sh - 20, wy + 6); cx.bezierCurveTo(W * .4, wy + 70, W * .6, fl - 70, W, fl - 20); cx.lineTo(W, H); cx.lineTo(sh - 20, H); }
  else if (S.spot === "espigon"){ cx.moveTo(sh, wy); cx.lineTo(sh + 6, fl - 40); cx.lineTo(sh + 60, fl - 8); cx.lineTo(W, fl - 22); cx.lineTo(W, H); cx.lineTo(sh, H); }
  else if (S.spot === "roca"){ cx.moveTo(sh, wy); cx.lineTo(sh + 20, wy + 70); for (let x = sh + 20; x <= W; x += 22) cx.lineTo(x, fl - 30 + 24 * Math.sin(x * .09)); cx.lineTo(W, H); cx.lineTo(sh, H); }
  else if (S.spot === "pantano"){ cx.moveTo(sh, wy + 4); cx.quadraticCurveTo(sh + 40, fl - 40, W * .6, fl - 24); cx.lineTo(W, fl - 40); cx.lineTo(W, H); cx.lineTo(sh, H); }
  else { cx.moveTo(sh, wy + 4); cx.quadraticCurveTo(sh + 30, fl - 90, W * .5, fl - 50); cx.quadraticCurveTo(W * .75, fl - 10, W, fl - 36); cx.lineTo(W, H); cx.lineTo(sh, H); }
  const fc = S.spot === "playa" ? [196, 176, 130] : S.spot === "pantano" ? [78, 70, 52] : S.spot === "rio" ? [110, 104, 92] : S.spot === "barco" ? [10, 30, 56] : [88, 90, 96], fk = [1, 1, .8, .3][S.tod] * .6;
  cx.fillStyle = `rgb(${Math.round(fc[0] * fk)},${Math.round(fc[1] * fk)},${Math.round(fc[2] * fk)})`; if (S.spot !== "barco") cx.fill();
  // plantas y piedras
  if (S.spot !== "barco"){ cx.strokeStyle = S.spot === "playa" ? "rgba(60,100,70,.0)" : "rgba(40,110,60,.6)"; cx.lineWidth = 2.4; for (let i = 0; i < 12; i++){ const x = sh + 40 + i * ((W - sh - 40) / 12), y = fl - 18 - (S.spot === "playa" ? 0 : 0); const bx = Math.sin(t * 1.4 + i) * 5; cx.beginPath(); cx.moveTo(x, y + 18); cx.quadraticCurveTo(x + bx, y - 2, x + bx * 1.6, y - 28); cx.stroke(); } }
  // burbujas
  cx.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 9; i++){ const bx = sh + 40 + (i * 53) % (W - sh - 40), by = H - ((t * 24 + i * 77) % (H - wy)); if (by > wy + 6) { cx.beginPath(); cx.arc(bx + Math.sin(t + i) * 3, by, 1.6 + (i % 3), 0, 7); cx.fill(); } }
  // superficie
  const amp = S.wx === 3 ? 3.4 : S.wx === 2 ? 2.6 : S.spot === "pantano" ? .8 : sp.fresh ? 1.2 : 2;
  cx.fillStyle = `rgba(${c[0] + 80},${c[1] + 90},${c[2] + 90},.55)`; cx.beginPath(); cx.moveTo(0, wy + 8);
  for (let x = 0; x <= W; x += 8) cx.lineTo(x, wy + Math.sin(x * .045 + t * 1.8) * amp + Math.sin(x * .02 - t) * amp * .6); cx.lineTo(W, wy + 8); cx.fill();
  cx.strokeStyle = "rgba(255,255,255,.55)"; cx.lineWidth = 1.2; cx.beginPath(); for (let x = 0; x <= W; x += 8){ const y = wy + Math.sin(x * .045 + t * 1.8) * amp + Math.sin(x * .02 - t) * amp * .6; x ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke();
  if (S.tod === 3){ const mg = cx.createLinearGradient(W * .75, wy, W * .75, wy + 160); mg.addColorStop(0, "rgba(244,241,218,.35)"); mg.addColorStop(1, "rgba(244,241,218,0)"); cx.fillStyle = mg; for (let i = 0; i < 7; i++){ cx.fillRect(W * .75 - 24 + Math.sin(t * 2 + i) * 5, wy + 6 + i * 20, 48 - i * 4, 3); } }
}

function dibujaOrilla(t){
  const g = geo(), wy = g.wy, sh = g.shore, s = S.spot, k = [1, 1, .8, .35][S.tod];
  const rgb = (r, gg, b) => `rgb(${Math.round(r * k)},${Math.round(gg * k)},${Math.round(b * k)})`;
  if (s === "barco"){
    cx.fillStyle = rgb(120, 78, 44); cx.beginPath(); cx.moveTo(0, wy - 6); cx.lineTo(sh + 10, wy - 6); cx.lineTo(sh - 6, wy + 62); cx.lineTo(0, wy + 62); cx.fill();
    cx.fillStyle = rgb(236, 236, 230); cx.fillRect(0, wy + 18, sh + 2, 12); cx.fillStyle = rgb(30, 70, 120); cx.fillRect(0, wy + 36, sh - 3, 6);
    cx.strokeStyle = "rgba(0,0,0,.25)"; cx.lineWidth = 1; for (let x = 0; x < sh; x += 16){ cx.beginPath(); cx.moveTo(x, wy - 6); cx.lineTo(x, wy + 2); cx.stroke(); }
    cx.fillStyle = rgb(210, 210, 205); cx.fillRect(sh - 40, wy - 78, 6, 72); cx.beginPath(); cx.moveTo(sh - 37, wy - 78); cx.lineTo(sh - 2, wy - 60); cx.lineTo(sh - 37, wy - 50); cx.fill();
    return;
  }
  const top = s === "playa" ? wy - 4 : wy - 2;
  cx.beginPath();
  if (s === "playa"){ cx.fillStyle = rgb(226, 204, 150); cx.moveTo(0, wy - 8); cx.lineTo(sh - 20, wy - 8); cx.quadraticCurveTo(sh, wy, sh + 10, wy + 18); cx.lineTo(sh + 14, H); cx.lineTo(0, H); cx.fill();
    cx.fillStyle = "rgba(255,255,255,.55)"; const fz = (Math.sin(t * 1.3) + 1) * 4; cx.beginPath(); cx.ellipse(sh + 2 + fz, wy + 8, 12 + fz, 3, 0, 0, 7); cx.fill(); }
  else if (s === "espigon"){ cx.fillStyle = rgb(150, 150, 156); cx.fillRect(0, wy - 12, sh + 6, H); cx.fillStyle = rgb(176, 176, 182); cx.fillRect(0, wy - 12, sh + 6, 10);
    cx.strokeStyle = "rgba(0,0,0,.22)"; cx.lineWidth = 1; for (let y = wy; y < H; y += 26){ cx.beginPath(); cx.moveTo(0, y); cx.lineTo(sh + 6, y); cx.stroke(); } for (let i = 0; i < 6; i++){ cx.beginPath(); cx.moveTo(i * 28 + (Math.floor((i) % 2) * 12), wy - 2); cx.lineTo(i * 28 + (i % 2) * 12, H); cx.stroke(); }
    cx.fillStyle = rgb(110, 112, 118); for (let i = 0; i < 5; i++){ cx.beginPath(); cx.arc(sh + 8 + i * 4, wy + 120 + i * 40, 10, 0, 7); cx.fill(); } }
  else if (s === "roca"){ cx.fillStyle = rgb(92, 88, 92); cx.moveTo(0, wy - 24); cx.lineTo(sh * .55, wy - 30); cx.lineTo(sh * .8, wy - 6); cx.lineTo(sh + 14, wy + 12); cx.lineTo(sh + 6, wy + 64); cx.lineTo(sh + 24, wy + 110); cx.lineTo(sh + 10, H); cx.lineTo(0, H); cx.fill();
    cx.fillStyle = rgb(120, 116, 118); cx.beginPath(); cx.moveTo(0, wy - 24); cx.lineTo(sh * .55, wy - 30); cx.lineTo(sh * .62, wy - 22); cx.lineTo(0, wy - 8); cx.fill();
    const sp2 = (Math.sin(t * 1.2) + 1) / 2; cx.fillStyle = "rgba(255,255,255," + (.3 + .3 * sp2) + ")"; for (let i = 0; i < 5; i++){ cx.beginPath(); cx.arc(sh + 8 + (i * 7) % 20, wy - 6 - sp2 * (10 + i * 5), 2 + i % 2, 0, 7); cx.fill(); } }
  else { cx.fillStyle = rgb(s === "rio" ? 74 : 86, s === "rio" ? 112 : 120, s === "rio" ? 58 : 60); cx.moveTo(0, wy - 10); cx.lineTo(sh - 24, wy - 10); cx.quadraticCurveTo(sh, wy - 6, sh + 8, wy + 8); cx.lineTo(sh + 6, H); cx.lineTo(0, H); cx.fill();
    cx.fillStyle = rgb(112, 86, 56); cx.beginPath(); cx.moveTo(0, wy + 22); cx.lineTo(sh + 6, wy + 22); cx.lineTo(sh + 6, H); cx.lineTo(0, H); cx.fill();
    cx.strokeStyle = rgb(60, 100, 50); cx.lineWidth = 1.6; const ha = s === "pantano" ? 24 : 12; for (let x = 4; x < sh - 18; x += 7){ cx.beginPath(); cx.moveTo(x, wy - 8); cx.lineTo(x + Math.sin(t * 1.5 + x) * 3, wy - 8 - ha - (x * 7) % 12); cx.stroke(); } }
}

function dibujaPescador(bend){
  const g = geo(), wy = g.wy, sh = g.shore, k = [1, 1, .85, .45][S.tod], x = S.spot === "barco" ? sh * .5 : sh * .46, y = wy - (S.spot === "playa" ? 8 : 12);
  const c = (r, gg, b) => `rgb(${Math.round(r * k)},${Math.round(gg * k)},${Math.round(b * k)})`;
  cx.fillStyle = c(40, 60, 78); cx.fillRect(x - 9, y - 36, 18, 36); cx.fillStyle = c(210, 160, 120); cx.beginPath(); cx.arc(x, y - 46, 8, 0, 7); cx.fill();
  cx.fillStyle = c(40, 60, 78); cx.fillRect(x - 8, y - 2, 6, 14); cx.fillRect(x + 2, y - 2, 6, 14);
  cx.fillStyle = c(240, 138, 36); cx.beginPath(); cx.ellipse(x, y - 52, 11, 4, 0, 0, 7); cx.fill(); cx.fillRect(x - 7, y - 59, 14, 8);
  // caña
  const hx = x + 10, hy = y - 30, tip = rodTip(bend);
  cx.lineCap = "round"; cx.strokeStyle = c(44, 36, 28); cx.lineWidth = 2.6; cx.beginPath(); cx.moveTo(hx - 12, hy + 8); cx.lineTo(hx, hy); cx.quadraticCurveTo((hx + tip[0]) / 2, (hy + tip[1]) / 2 - 4 + bend * 6, tip[0], tip[1]); cx.stroke();
  cx.strokeStyle = c(210, 160, 120); cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x + 5, y - 28); cx.lineTo(hx, hy); cx.stroke();
  cx.fillStyle = c(190, 190, 195); cx.beginPath(); cx.arc(hx + 4, hy + 4, 4.5, 0, 7); cx.fill();
}
function rodTip(bend){ const g = geo(), x = (S.spot === "barco" ? g.shore * .5 : g.shore * .46); return [x + 10 + W * .22, g.wy - 12 - 30 - H * .105 + (bend || 0) * 14]; }

// --- peces
function pez(c, x, y, len, f, dir, ph, al, sil){
  c.save(); c.translate(x, y); c.scale(dir, 1); c.globalAlpha = al == null ? 1 : al;
  const k = f.sh, L = len / 2, Hh = len * (f.h || .2) / 2, col = sil ? [sil, sil, sil] : f.c, sw = Math.sin(ph) * Hh * .55;
  const grad = (a, b) => { const g = c.createLinearGradient(0, -Hh, 0, Hh); g.addColorStop(0, a); g.addColorStop(.62, a); g.addColorStop(1, b); return g; };
  if (k === "pulpo"){
    c.fillStyle = col[0]; c.beginPath(); c.ellipse(L * .35, -Hh * .1, L * .5, Hh * 1.1, -.25, 0, 7); c.fill();
    c.strokeStyle = col[0]; c.lineWidth = Math.max(2, len * .06); c.lineCap = "round";
    for (let i = 0; i < 6; i++){ const oy = (i - 2.5) * Hh * .34; c.beginPath(); c.moveTo(L * .1, oy); c.quadraticCurveTo(-L * .5, oy + Math.sin(ph + i) * Hh * .8, -L * 1.05, oy + Math.cos(ph * .8 + i * 1.3) * Hh * .9); c.stroke(); }
    if (!sil){ c.fillStyle = "#f7efe0"; c.beginPath(); c.arc(L * .55, -Hh * .35, len * .05, 0, 7); c.fill(); c.fillStyle = "#222"; c.beginPath(); c.arc(L * .57, -Hh * .35, len * .025, 0, 7); c.fill(); }
    c.restore(); return;
  }
  if (k === "calamar"){
    c.fillStyle = col[0]; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L * .2, -Hh * 1.2, L * .45, -Hh * .5); c.lineTo(L * .45, Hh * .5); c.quadraticCurveTo(-L * .2, Hh * 1.2, -L, 0); c.fill();
    c.beginPath(); c.moveTo(-L * .85, 0); c.lineTo(-L * 1.1, -Hh * 1.1 + sw); c.lineTo(-L * .55, -Hh * .3); c.moveTo(-L * .85, 0); c.lineTo(-L * 1.1, Hh * 1.1 + sw); c.lineTo(-L * .55, Hh * .3); c.fill();
    c.strokeStyle = col[0]; c.lineWidth = Math.max(1.5, len * .035); c.lineCap = "round"; for (let i = 0; i < 5; i++){ const oy = (i - 2) * Hh * .3; c.beginPath(); c.moveTo(L * .45, oy); c.quadraticCurveTo(L * .75, oy + Math.sin(ph + i) * 3, L * 1.05, oy * 1.2); c.stroke(); }
    if (!sil){ c.fillStyle = col[2]; for (let i = 0; i < 7; i++){ c.beginPath(); c.arc(-L * .6 + i * L * .17, Math.sin(i * 2) * Hh * .35, len * .012, 0, 7); c.fill(); } c.fillStyle = "#111"; c.beginPath(); c.arc(L * .36, -Hh * .15, len * .03, 0, 7); c.fill(); }
    c.restore(); return;
  }
  if (k === "largo"){
    const n = 16, r0 = Hh * 1.2;
    for (let i = 0; i < n; i++){ const t = i / (n - 1), px = L - t * len * 1.02, py = Math.sin(ph + t * 5) * Hh * 1.4 * (t * .9 + .1), rr = r0 * (1 - Math.abs(t - .3) * .65);
      c.fillStyle = sil ? col[0] : (i % 3 === 0 && f.c[2] !== f.c[0] ? col[2] : col[0]); c.beginPath(); c.arc(px, py, Math.max(1.2, rr), 0, 7); c.fill(); }
    if (!sil){ c.fillStyle = "#fff"; c.beginPath(); c.arc(L - len * .06, -r0 * .25, Math.max(1, len * .014), 0, 7); c.fill(); }
    c.restore(); return;
  }
  if (k === "raya"){
    c.fillStyle = col[0]; c.beginPath(); c.moveTo(L, 0); c.quadraticCurveTo(L * .2, -Hh * 1.3 + sw * .5, -L * .55, -Hh * .15); c.lineTo(-L * 1.0, sw * .5); c.lineTo(-L * .55, Hh * .15); c.quadraticCurveTo(L * .2, Hh * 1.3 + sw * .5, L, 0); c.fill();
    c.strokeStyle = col[0]; c.lineWidth = Math.max(1.4, len * .018); c.beginPath(); c.moveTo(-L * .5, 0); c.quadraticCurveTo(-L * .9, sw, -L * 1.2, -sw * .6); c.stroke();
    if (!sil){ c.fillStyle = col[2]; for (let i = 0; i < 8; i++){ c.beginPath(); c.arc(-L * .3 + (i % 4) * L * .22, ((i / 4 | 0) - .5) * Hh * .9, len * .016, 0, 7); c.fill(); } c.fillStyle = "#111"; c.beginPath(); c.arc(L * .5, -Hh * .3, len * .02, 0, 7); c.fill(); }
    c.restore(); return;
  }
  // cuerpo fusiforme
  const hh = k === "plano" ? Hh * .8 : Hh, ext = k === "lucio" || k === "siluro" ? 1.04 : 1;
  c.fillStyle = sil ? col[0] : grad(col[0], col[1]);
  c.beginPath(); c.moveTo(L * ext, 0);
  if (k === "siluro"){ c.bezierCurveTo(L * .8, -hh * .9, L * .3, -hh * 1.1, -L * .5, -hh * .3); c.lineTo(-L * .9, -hh * .12); c.lineTo(-L * .9, hh * .12); c.lineTo(-L * .5, hh * .4); c.bezierCurveTo(L * .3, hh * 1.0, L * .8, hh * .9, L * ext, 0); }
  else if (k === "alto" || k === "lampuga"){ c.bezierCurveTo(L * .7, -hh * 1.0, L * .05, -hh * 1.3, -L * .5, -hh * .4); c.lineTo(-L * .72, -hh * .2); c.lineTo(-L * .72, hh * .2); c.lineTo(-L * .5, hh * .45); c.bezierCurveTo(L * .05, hh * 1.2, L * .7, hh * .9, L * ext, 0); }
  else { c.bezierCurveTo(L * .75, -hh * .95, L * .05, -hh * 1.2, -L * .55, -hh * .3); c.lineTo(-L * .75, -hh * .16); c.lineTo(-L * .75, hh * .16); c.lineTo(-L * .55, hh * .3); c.bezierCurveTo(L * .05, hh * 1.15, L * .75, hh * .85, L * ext, 0); }
  c.closePath(); c.fill();
  // cola
  c.fillStyle = sil ? col[0] : (k === "atun" || k === "bonito" || k === "espada" ? col[0] : col[2]);
  c.beginPath(); const tx = k === "alto" || k === "lampuga" ? -L * .7 : k === "siluro" ? -L * .88 : -L * .73;
  if (k === "atun" || k === "espada") { c.moveTo(tx, 0); c.quadraticCurveTo(tx - L * .15, -hh * .7 + sw, tx - L * .42, -hh * 1.25 + sw); c.quadraticCurveTo(tx - L * .26, sw * .5, tx - L * .42, hh * 1.25 + sw); c.quadraticCurveTo(tx - L * .15, hh * .7 + sw, tx, 0); }
  else { c.moveTo(tx, 0); c.lineTo(tx - L * .4, -hh * .85 + sw); c.lineTo(tx - L * .28, sw * .5); c.lineTo(tx - L * .4, hh * .85 + sw); }
  c.fill();
  if (!sil){
    // aleta dorsal y pectoral
    c.fillStyle = col[2]; c.globalAlpha *= .85; c.beginPath(); c.moveTo(L * .25, -hh * 1.0); c.quadraticCurveTo(-L * .1, -hh * 1.9 - (k === "lampuga" ? hh : 0), -L * .5, -hh * .6); c.fill();
    c.beginPath(); c.moveTo(L * .2, hh * .4); c.lineTo(-L * .05, hh * .95 + sw * .2); c.lineTo(L * .02, hh * .3); c.fill(); c.globalAlpha = al == null ? 1 : al;
    // detalles por especie
    if (k === "plano"){ c.fillStyle = col[2]; for (let i = 0; i < 6; i++){ c.beginPath(); c.arc(-L * .4 + i * L * .2, Math.sin(i * 3) * hh * .4, len * .02, 0, 7); c.fill(); } }
    if (f.n === "Trucha común"){ c.fillStyle = "#a02a2a"; for (let i = 0; i < 6; i++){ c.beginPath(); c.arc(-L * .3 + i * L * .17, -hh * .15 + (i % 2) * hh * .35, len * .013, 0, 7); c.fill(); } }
    if (f.n === "Lubina" || f.n === "Sargo común"){ c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = Math.max(1, len * .012); for (let i = 0; i < (f.n === "Sargo común" ? 5 : 0); i++){ c.beginPath(); c.moveTo(L * .35 - i * L * .17, -hh * .85); c.lineTo(L * .35 - i * L * .17, hh * .7); c.stroke(); } }
    if (f.n === "Atún rojo" || f.n === "Bonito del Atlántico"){ c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = Math.max(1, len * .012); for (let i = 0; i < 5; i++){ c.beginPath(); c.moveTo(L * .2 - i * L * .14, -hh * .85); c.lineTo(L * .05 - i * L * .14, -hh * .1); c.stroke(); } c.fillStyle = col[2]; for (let i = 0; i < 5; i++){ c.beginPath(); c.moveTo(-L * .45 - i * L * .06, -hh * .3); c.lineTo(-L * .5 - i * L * .06, -hh * .75); c.lineTo(-L * .52 - i * L * .06, -hh * .3); c.fill(); } }
    if (k === "siluro"){ c.strokeStyle = col[0]; c.lineWidth = Math.max(1.4, len * .015); c.lineCap = "round"; for (const s of [-1, 1]) for (const o of [0, .25]){ c.beginPath(); c.moveTo(L * .95, s * hh * .2 * (o + .6)); c.quadraticCurveTo(L * 1.15, s * hh * (.6 + o), L * 1.3, s * hh * (.5 + o) + Math.sin(ph) * 2); c.stroke(); } }
    if (k === "espada"){ c.strokeStyle = "#b8c4cc"; c.lineWidth = Math.max(2, len * .025); c.lineCap = "round"; c.beginPath(); c.moveTo(L, 0); c.lineTo(L + len * .32, -len * .005); c.stroke(); }
    if (k === "lampuga"){ c.fillStyle = "#f4e570"; c.beginPath(); c.ellipse(-L * .1, hh * .25, L * .55, hh * .35, 0, 0, 7); c.fill(); }
    if (f.n === "Dorada"){ c.fillStyle = "#e0b02a"; c.beginPath(); c.ellipse(L * .5, -hh * .55, len * .035, len * .025, -.4, 0, 7); c.fill(); }
    // ojo y branquia
    c.fillStyle = "#f5f5f0"; c.beginPath(); c.arc(L * .6, -hh * .16, Math.max(1.8, len * .036), 0, 7); c.fill(); c.fillStyle = "#101418"; c.beginPath(); c.arc(L * .62, -hh * .16, Math.max(1, len * .02), 0, 7); c.fill();
    c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = Math.max(1, len * .012); c.beginPath(); c.arc(L * .38, 0, hh * .8, -1.1, 1.1); c.stroke();
  }
  c.restore();
}
function tallaPx(w, f){ const t = clamp(Math.log(1 + w) / Math.log(1 + f.a[1]), .1, 1); return clamp(f.a[1] > 60 ? 54 + 62 * t : 30 + 52 * t, 28, 120); }

// ============================================================ PARTÍCULAS
let parts = [], rings = [];
function salpica(x, y, n, v){ for (let i = 0; i < n; i++) parts.push({x, y, vx: rnd(-1, 1) * (v || 60), vy: -rnd(.6, 1.4) * (v || 60) * 1.4, l: rnd(.5, 1), a: 1}); rings.push({x, y, r: 2, l: 1}); }
function dibujaParts(dt){
  const g = geo();
  for (const p of parts){ p.vy += 360 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 1.4; }
  parts = parts.filter(p => p.l > 0 && p.y < g.wy + 4);
  cx.fillStyle = "rgba(255,255,255,.8)"; for (const p of parts){ cx.globalAlpha = clamp(p.l, 0, 1); cx.beginPath(); cx.arc(p.x, p.y, 2, 0, 7); cx.fill(); } cx.globalAlpha = 1;
  for (const r of rings){ r.r += 36 * dt; r.l -= dt * 1.1; } rings = rings.filter(r => r.l > 0);
  cx.strokeStyle = "#fff"; cx.lineWidth = 1.3; for (const r of rings){ cx.globalAlpha = clamp(r.l, 0, 1) * .6; cx.beginPath(); cx.ellipse(r.x, r.y + 1, r.r, r.r * .24, 0, 0, 7); cx.stroke(); } cx.globalAlpha = 1;
}
function dibujaLluvia(t){
  if (S.wx !== 2) return; cx.strokeStyle = "rgba(200,220,255,.45)"; cx.lineWidth = 1; const g = geo();
  for (let i = 0; i < 70; i++){ const x = (i * 53.3 + t * 90) % (W + 40) - 20, y = ((i * 37.7) + t * 520) % (H * .9); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 5, y + 14); cx.stroke(); if (y > g.wy - 4 && y < g.wy + 6) { cx.beginPath(); cx.ellipse(x, g.wy + 2, 4, 1.2, 0, 0, 7); cx.stroke(); } }
}

// ============================================================ JUEGO (estados)
let GS = null, FL = null, ambient = [], msgT = 0, uiHidden = false;
function inicioSesion(){
  S.wx = Math.random() < .45 ? 0 : Math.random() < .5 ? 1 : Math.random() < .6 ? 2 : 3; S.tide = Math.floor(Math.random() * 4);
}
function resetEstado(){ GS = {m: "idle", t: 0, pw: 0, pdir: 1, bx: 0, d: .5, zone: 1, bite: null, shadow: null, nib: [], hint: false, win: 1.25, fish: null}; FL = null; if (!S.wx && S.wx !== 0) inicioSesion(); montaAmbiente(); }
function montaAmbiente(){
  const g = geo(), sp = SPOTS[S.spot], ids = Object.keys(sp.fish); ambient = [];
  for (let i = 0; i < 9; i++){ const f = FISH[pick(ids)]; ambient.push({f, x: rnd(g.shore + 40, W), y: rnd(g.wy + 50, g.floor - 20), v: rnd(10, 28) * (Math.random() < .5 ? -1 : 1), s: rnd(.45, .85) * Math.min(1, tallaPx(f.a[1] * .1, f) / 60) * 1.2, ph: rnd(0, 6)}); }
}
function bobberX(){ const g = geo(); return g.bx0 + GS.d * (g.bx1 - g.bx0); }
function msg(t, cls, ms){ const m = $("jgMsg"); m.textContent = t; m.className = "jg-msg show " + (cls || ""); msgT = ms || 1.6; }
function ocultaMsg(){ const m = $("jgMsg"); if (m) m.className = "jg-msg"; }

function lanzar(power){
  const g = geo(), rod = RODS[S.rod]; GS.d = clamp(power * rod.range, .06, 1); GS.zone = GS.d < .34 ? 0 : GS.d < .67 ? 1 : 2; GS.bx = bobberX();
  GS.m = "vuelo"; GS.t = 0; S.st.casts++;
}
function empiezaEspera(){
  const g = geo(); GS.m = "wait"; GS.t = 0; GS.hint = false;
  GS.bite = rollBite(S.spot, curBait(), GS.zone, S.tod, S.wx, S.tide);
  GS.nib = GS.bite.junk ? [] : [GS.bite.wait - 2.4, GS.bite.wait - 1.2].filter(v => v > 1);
  GS.shadow = null;
  if (GS.bite.id){ const f = FISH[GS.bite.id]; GS.sh = {f, w: rollPeso(f), y: g.wy + rnd(50, Math.max(70, g.floor - g.wy - 60)), side: Math.random() < .5 ? -1 : 1}; if (SPOTS[S.spot].deep) GS.sh.y = g.wy + rnd(90, g.floor - g.wy - 40); }
  salpica(GS.bx, g.wy, 10, 55); SND.splash(); ruido(.08, .05, 3000);
  msg("Espera a que pique…", "", 1.4);
  uiMain();
}
function curBait(){ return S.stock[S.bait] > 0 || (BAITS[S.bait] && BAITS[S.bait].kind === "l" && S.lures[S.bait]) ? S.bait : "lombriz"; }
function consume(){ const b = BAITS[S.bait]; if (b && b.kind === "c" && S.bait !== "lombriz"){ S.stock[S.bait] = Math.max(0, (S.stock[S.bait] || 0) - 1); if (!S.stock[S.bait]){ S.bait = "lombriz"; msg("Se te acabó el cebo: vuelves a la lombriz", "", 2.2); } } guardar(); chips(); }
function recoger(){ GS.m = "idle"; GS.sh = null; msg("", "", 0); ocultaMsg(); uiMain(); }
function ferrar(){
  if (GS.m === "wait"){ SND.err(); msg("¡Demasiado pronto! Espera a que pique", "bad", 1.8); GS.m = "idle"; GS.sh = null; uiMain(); return; }
  if (GS.m !== "bite") return;
  const b = GS.bite; consume();
  if (b.junk){ const j = pick(JUNK); GS.m = "basura"; GS.t = 0; GS.junk = j; SND.splash(); return; }
  const f = FISH[b.id], w = GS.sh.w; FL = newFight(f, w, RODS[S.rod]); FL.fx = bobberX(); FL.fy = geo().wy + 60; FL.bx = GS.bx; FL.w0 = FL.dist; FL.reel = false; FL.dx = 0;
  GS.m = "fight"; GS.t = 0; ocultaMsg(); SND.ping(); uiMain();
  const cl = w / RODS[S.rod].cap; msg(w < f.a[0] + (f.a[1] - f.a[0]) * .15 ? "¡Pieza pequeña!" : w > f.a[0] + (f.a[1] - f.a[0]) * .6 ? "¡Es ENORME!" : "¡Buena pieza!", "", 1.6);
}
function finLucha(res){
  const f = FL.f;
  if (res === "win"){ GS.m = "land"; GS.t = 0; SND.win(); salpica(FL.fx, geo().wy, 16, 80); ocultaMsg(); return; }
  const m = {snap: "¡Se rompió el sedal! Suelta carrete cuando tire", slack: "Sedal flojo: se soltó el pez", off: "Se soltó del anzuelo al saltar. ¡Suelta cuando salte!", lost: "El pez se llevó todo el sedal"}[res];
  SND.snap(); msg(m, "bad", 2.6); FL = null; GS.m = "idle"; GS.sh = null; uiMain();
}

// --- captura
function aceptaCaptura(guardada){
  const f = FL.f, w = FL.w, ok = w >= (f.min || 0) && !f.prot, bk = S.book[GS.bite.id] || {n: 0, best: 0, rel: 0};
  const rec = w > bk.best; bk.n++; bk.best = Math.max(bk.best, w); S.book[GS.bite.id] = bk;
  let coins = 0, xp = Math.round(12 + 10 * f.r + Math.min(60, w * 3));
  if (guardada){ if (ok) coins = Math.max(3, Math.round(w * f.pr)); else { coins = -Math.min(S.coins, 40 + S.lvl * 10); } }
  else { xp = Math.round(xp * 1.6); bk.rel++; S.st.rel++; }
  S.coins = Math.max(0, S.coins + coins); S.st.catches++; S.st.kg += w;
  dailyProg("catch", 1); dailyProg("kg", w); if (!guardada) dailyProg("rel", 1); dailyProg("sp", 1, GS.bite.id); dailyProg("spot", 1, S.spot);
  ganaXp(xp); guardar(); head();
  return {coins, xp, rec, ok};
}
function ganaXp(x){
  S.xp += x; let up = 0;
  while (S.xp >= NIVEL_XP(S.lvl)){ S.xp -= NIVEL_XP(S.lvl); S.lvl++; up++; S.coins += 40 * S.lvl; }
  if (up){ SND.lvl(); setTimeout(() => nivelPanel(), 400); }
}
function novedades(l){
  const r = []; for (const id in SPOTS) if (SPOTS[id].lvl === l) r.push("📍 Nuevo sitio: " + SPOTS[id].n);
  RODS.forEach(x => { if (x.lvl === l && x.price) r.push("🎣 Caña disponible: " + x.n); }); for (const id in BAITS) if (BAITS[id].lvl === l && BAITS[id].price) r.push(BAITS[id].em + " Cebo disponible: " + BAITS[id].n);
  return r;
}

// ============================================================ RETOS DIARIOS
function hoy(){ const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function semilla(s){ let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function daily(){
  if (S.daily && S.daily.d === hoy()) return S.daily;
  const R = semilla(hoy() + S.lvl), libres = NSP.filter(id => SPOTS[id].lvl <= S.lvl), sp = libres[Math.floor(R() * libres.length)], ids = Object.keys(SPOTS[sp].fish), fid = ids[Math.floor(R() * ids.length)], m = [];
  const n1 = 3 + Math.floor(R() * 4), n2 = 4 + Math.floor(R() * 5);
  m.push({k: "catch", n: n1 + 2, c: 60 + n1 * 12, x: 40 + n1 * 8, t: `Captura ${n1 + 2} peces`});
  m.push({k: "sp", id: fid, n: 1, c: 90 + FISH[fid].r * 30, x: 60 + FISH[fid].r * 20, t: `Captura ${/^[aeiouáéíóú]/i.test(FISH[fid].n) ? "un" : "un/a"} ${FISH[fid].n}`});
  m.push(R() < .5 ? {k: "rel", n: 2 + Math.floor(R() * 2), c: 80, x: 70, t: "Suelta peces (pesca y suelta)"} : {k: "spot", id: sp, n: n2 - 1, c: 100, x: 60, t: `Pesca ${n2 - 1} peces en ${SPOTS[sp].n}`});
  m.forEach(x => { x.p = 0; x.cl = false; }); S.daily = {d: hoy(), m}; guardar(); return S.daily;
}
function dailyProg(k, n, id){ const d = daily(); d.m.forEach(m => { if (m.cl) return; if (m.k === k && (!m.id || m.id === id)) m.p = Math.min(m.n, m.p + n); if (k === "kg" && m.k === "kg") m.p = Math.min(m.n, m.p + n); }); }

// ============================================================ INTERFAZ
function css(){
  if ($("jgcss")) return; const s = document.createElement("style"); s.id = "jgcss";
  s.textContent = `
#jg{position:fixed;inset:0;z-index:100;max-width:480px;margin:auto;background:#06141d;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:inherit;overflow:hidden}
#jg.hidden{display:none}
#jg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#jg button{font-family:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.jg-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:8px;padding:calc(8px + var(--st,0px)) 10px 8px;background:linear-gradient(rgba(3,12,18,.78),transparent);z-index:3}
.jg-ic{flex:none;width:40px;height:40px;border-radius:12px;border:1px solid rgba(43,192,208,.5);background:rgba(8,34,48,.75);color:#fff;font-size:19px;cursor:pointer}
.jg-lv{flex:1;min-width:0}.jg-lv b{font-size:14px;display:block;text-shadow:0 1px 3px #000}.jg-lv i{display:block;height:7px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden;margin-top:3px}.jg-lv u{display:block;height:100%;width:0;background:linear-gradient(90deg,#2bc0d0,#f08a24);text-decoration:none;transition:width .4s}
.jg-co{flex:none;background:rgba(8,34,48,.75);border:1px solid rgba(240,138,36,.55);border-radius:14px;padding:6px 11px;font-size:15px}
.jg-cond{position:absolute;top:calc(58px + var(--st,0px));left:0;right:0;text-align:center;font-size:12.5px;z-index:2;text-shadow:0 1px 3px #000;pointer-events:none;opacity:.95}
.jg-cond span{background:rgba(3,12,18,.55);border-radius:12px;padding:3px 10px;display:inline-block;margin:0 2px}
.jg-msg{position:absolute;left:12px;right:12px;top:30%;text-align:center;font-weight:800;font-size:22px;text-shadow:0 2px 8px #000,0 0 18px #000;opacity:0;transition:opacity .2s;pointer-events:none;z-index:4}
.jg-msg.show{opacity:1}.jg-msg.bad{color:#ff8a80}.jg-msg.warn{color:#ffd166;font-size:30px;letter-spacing:.04em}.jg-msg.big{color:#fff;font-size:34px}
.jg-bar{position:absolute;left:0;right:0;bottom:0;padding:26px 12px calc(10px + var(--sb,0px));background:linear-gradient(transparent,rgba(3,12,18,.92) 28%);z-index:3}
.jg-chips{display:flex;gap:7px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:none;touch-action:pan-x}.jg-chips::-webkit-scrollbar{display:none}
.jg-chip{flex:none;border:1.5px solid rgba(43,192,208,.45);background:rgba(8,34,48,.8);color:#fff;border-radius:14px;padding:6px 10px;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:5px}
.jg-chip.on{border-color:#f08a24;background:rgba(240,138,36,.25);box-shadow:0 0 10px rgba(240,138,36,.4)}.jg-chip small{opacity:.8}
.jg-main{display:block;width:100%;border:0;border-radius:20px;padding:17px 10px;font-size:21px;font-weight:800;letter-spacing:.05em;color:#06222f;background:linear-gradient(135deg,#2bc0d0,#7ee3ee);box-shadow:0 6px 18px rgba(43,192,208,.35);cursor:pointer;touch-action:none}
.jg-main.on{transform:scale(.98);filter:brightness(1.1)}.jg-main.bad{background:linear-gradient(135deg,#ff6b5e,#ff9a8a);color:#3a0904;animation:jgp .35s infinite alternate}.jg-main.or{background:linear-gradient(135deg,#f08a24,#ffc16a);color:#3a2000}
.jg-main.sm{font-size:16px;padding:13px 10px;background:rgba(8,34,48,.85);color:#fff;border:1.5px solid rgba(43,192,208,.5);box-shadow:none}
@keyframes jgp{from{transform:scale(1)}to{transform:scale(1.04)}}
.jg-nav{display:flex;gap:7px;margin-top:9px}.jg-nav button{flex:1;border:1px solid rgba(43,192,208,.35);background:rgba(8,34,48,.8);color:#cfeaf0;border-radius:13px;padding:9px 2px;font-size:12.5px;cursor:pointer}
.jg-nav.off{visibility:hidden;pointer-events:none}
.jg-pan{position:absolute;inset:0;z-index:10;background:rgba(4,18,27,.97);overflow-y:auto;padding:calc(12px + var(--st,0px)) 14px calc(24px + var(--sb,0px));touch-action:pan-y}
.jg-pan.hidden{display:none}
.jg-ph{display:flex;align-items:center;gap:10px;margin-bottom:12px}.jg-ph h2{flex:1;font-size:21px;margin:0}
.jg-card{border:1px solid rgba(43,192,208,.3);background:rgba(15,53,71,.65);border-radius:16px;padding:12px;margin-bottom:10px}
.jg-card.on{border-color:#f08a24;box-shadow:0 0 14px rgba(240,138,36,.3)}.jg-card.lock{opacity:.5}
.jg-r{display:flex;align-items:center;gap:10px}.jg-r>div{flex:1;min-width:0}.jg-r b{display:block;font-size:15.5px}.jg-r small{display:block;opacity:.8;font-size:12.5px;line-height:1.35}
.jg-btn{border:0;border-radius:12px;padding:10px 14px;font-weight:700;font-size:14px;color:#06222f;background:linear-gradient(135deg,#2bc0d0,#7ee3ee);cursor:pointer;flex:none}
.jg-btn.or{background:linear-gradient(135deg,#f08a24,#ffc16a);color:#3a2000}.jg-btn.gh{background:rgba(255,255,255,.12);color:#fff}.jg-btn:disabled{opacity:.4}.jg-btn.w{width:100%;margin-top:8px;padding:13px;font-size:16px}
.jg-tabs{display:flex;gap:8px;margin-bottom:10px}.jg-tabs button{flex:1;border:1px solid rgba(43,192,208,.4);background:rgba(8,34,48,.8);color:#fff;border-radius:12px;padding:10px;font-weight:700;cursor:pointer}.jg-tabs button.on{background:#2bc0d0;color:#06222f}
.jg-pbar{height:8px;background:rgba(255,255,255,.14);border-radius:6px;overflow:hidden;margin-top:6px}.jg-pbar i{display:block;height:100%;background:linear-gradient(90deg,#2bc0d0,#f08a24)}
.jg-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.jg-grid .jg-card{margin:0;padding:8px;text-align:center}
.jg-res{text-align:center}.jg-res canvas{position:static!important;width:100%!important;height:150px!important;border-radius:14px;background:linear-gradient(#2a8fd6,#0e4b6e)}
.jg-res h2{margin:10px 0 0;font-size:25px}.jg-res .sc{opacity:.75;font-style:italic;font-size:13px}.jg-res .kg{font-size:34px;font-weight:800;color:#ffd166;margin:4px 0}
.jg-tag{display:inline-block;border-radius:10px;padding:3px 9px;font-size:12px;font-weight:700;margin:2px;background:rgba(240,138,36,.25);color:#ffd9a8}.jg-tag.bad{background:rgba(255,107,94,.25);color:#ffb3ab}.jg-tag.ok{background:rgba(43,192,208,.25);color:#aef0f6}
.jg-tip{font-size:13px;opacity:.9;line-height:1.4;margin:8px 4px}
.jg-two{display:flex;gap:8px;margin-top:10px}.jg-two .jg-btn{flex:1;padding:14px 6px;font-size:14.5px}
`;
  document.head.appendChild(s);
}
function build(){
  if ($("jg")) return;
  const d = document.createElement("div"); d.id = "jg"; d.className = "hidden"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Juego de pesca");
  d.innerHTML = `<canvas id="jgc"></canvas>
<div class="jg-top"><button class="jg-ic" id="jgX" aria-label="Salir">‹</button><div class="jg-lv"><b id="jgLv">Nivel 1</b><i><u id="jgXp"></u></i></div><div class="jg-co">🪙 <b id="jgCo">0</b></div><button class="jg-ic" id="jgSnd" aria-label="Sonido">🔊</button></div>
<div class="jg-cond" id="jgCond"></div><div class="jg-msg" id="jgMsg"></div>
<div class="jg-bar"><div class="jg-chips" id="jgChips"></div><button class="jg-main" id="jgMain">LANZAR</button><div class="jg-nav" id="jgNav"><button data-a="spot">📍 Sitio</button><button data-a="shop">🛒 Tienda</button><button data-a="book">📖 Libro</button><button data-a="daily">🎯 Retos</button></div></div>
<div class="jg-pan hidden" id="jgPan"></div>`;
  document.body.appendChild(d);
  cv = $("jgc"); cx = cv.getContext("2d");
  $("jgX").onclick = () => window.__jgBack ? window.__jgBack() : api.back();
  $("jgSnd").onclick = () => { S.snd = !S.snd; $("jgSnd").textContent = S.snd ? "🔊" : "🔇"; guardar(); };
  $("jgNav").onclick = e => { const a = e.target.closest("button"); if (a) panel(a.dataset.a); };
  const mb = $("jgMain"), dn = e => { e.preventDefault(); mainDown(); mb.classList.add("on"); }, up = e => { e.preventDefault(); mainUp(); mb.classList.remove("on"); };
  mb.addEventListener("pointerdown", dn); mb.addEventListener("pointerup", up); mb.addEventListener("pointercancel", up); mb.addEventListener("pointerleave", e => { if (mb.classList.contains("on")) up(e); }); mb.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("keydown", teclaDown); document.addEventListener("keyup", teclaUp);
  window.addEventListener("resize", ajusta); document.addEventListener("visibilitychange", () => { if (document.hidden) parar(); else if (api.isOpen()) arranca(); });
}
function teclaDown(e){ if (!api.isOpen() || e.repeat) return; if (e.code === "Space"){ e.preventDefault(); if (!$("jgPan").classList.contains("hidden")) return; mainDown(); $("jgMain").classList.add("on"); } else if (e.key === "Escape") api.back(); }
function teclaUp(e){ if (!api.isOpen()) return; if (e.code === "Space"){ e.preventDefault(); mainUp(); $("jgMain").classList.remove("on"); } }

function head(){
  if (!$("jgLv")) return; $("jgLv").textContent = "Nivel " + S.lvl; $("jgXp").style.width = Math.round(100 * S.xp / NIVEL_XP(S.lvl)) + "%"; $("jgCo").textContent = S.coins.toLocaleString("es-ES");
  const sp = SPOTS[S.spot]; $("jgCond").innerHTML = `<span>${sp.em} ${esc(sp.n)}</span><span>${HORAS_EM[S.tod]} ${HORAS[S.tod]}</span><span>${TIEMPOS[S.wx][1]} ${TIEMPOS[S.wx][0]}</span>` + (sp.fresh || sp.deep ? "" : `<span>🌊 ${MAREAS[S.tide][0]}</span>`);
}
function chips(){
  const el = $("jgChips"); if (!el) return; let h = "";
  for (const id in BAITS){ const b = BAITS[id], tiene = b.kind === "l" ? S.lures[id] : (S.stock[id] || 0) > 0; if (!tiene) continue;
    h += `<button class="jg-chip${S.bait === id ? " on" : ""}" data-b="${id}">${b.em} ${esc(b.n)}${b.kind === "c" && id !== "lombriz" ? ` <small>×${S.stock[id]}</small>` : ""}</button>`; }
  el.innerHTML = h; el.onclick = e => { const c = e.target.closest(".jg-chip"); if (!c || GS.m !== "idle") return; S.bait = c.dataset.b; guardar(); chips(); };
}
function uiMain(){
  const mb = $("jgMain"), m = GS.m; mb.className = "jg-main"; $("jgNav").classList.toggle("off", m !== "idle"); $("jgChips").style.visibility = m === "idle" ? "" : "hidden";
  if (m === "idle") mb.textContent = "MANTÉN PARA LANZAR";
  else if (m === "charge") { mb.textContent = "SUELTA PARA LANZAR"; mb.classList.add("or"); }
  else if (m === "wait") mb.textContent = "FERRAR";
  else if (m === "bite") { mb.textContent = "¡FERRAR!"; mb.classList.add("bad"); }
  else if (m === "fight") { mb.textContent = "MANTÉN: CARRETE"; mb.classList.add("or"); }
  else { mb.textContent = "…"; mb.classList.add("sm"); }
  if (m === "wait"){ mb.classList.add("sm"); mb.textContent = "FERRAR"; }
  $("jgRec") || null;
}
let esperaBtn = null;
function mainDown(){
  if (!$("jgPan").classList.contains("hidden") || !GS) return; audio();
  if (GS.m === "idle"){ GS.m = "charge"; GS.pw = 0; GS.pdir = 1; uiMain(); }
  else if (GS.m === "wait" || GS.m === "bite") ferrar();
  else if (GS.m === "fight" && FL) { FL.reel = true; }
}
function mainUp(){
  if (!GS) return;
  if (GS.m === "charge") lanzar(Math.max(.12, GS.pw));
  else if (GS.m === "fight" && FL) FL.reel = false;
}

// ============================================================ PANELES
function panel(a){
  const p = $("jgPan"); p.classList.remove("hidden");
  if (a === "spot") pSitio(); else if (a === "shop") pTienda("rods"); else if (a === "book") pLibro(); else if (a === "daily") pRetos(); else if (a === "help") pAyuda();
}
function cierraPanel(){ $("jgPan").classList.add("hidden"); $("jgPan").innerHTML = ""; if (GS) uiMain(); head(); chips(); }
const hdr = (t) => `<div class="jg-ph"><h2>${t}</h2><button class="jg-btn gh" onclick="LPG.cp()">✕ Cerrar</button></div>`;
function pSitio(){
  let h = hdr("📍 Elige dónde pescar");
  h += `<div class="jg-card"><b>Hora del día</b><div class="jg-chips" style="padding:8px 0 0">` + HORAS.map((n, i) => `<button class="jg-chip${S.tod === i ? " on" : ""}" onclick="LPG.setTod(${i})">${HORAS_EM[i]} ${n}</button>`).join("") + `</div><small style="opacity:.8">Cada pez prefiere unas horas: los de noche (anguila, pulpo, calamar) casi no pican de día.</small></div>`;
  for (const id of NSP){ const s = SPOTS[id], lock = s.lvl > S.lvl;
    h += `<div class="jg-card${S.spot === id ? " on" : ""}${lock ? " lock" : ""}"><div class="jg-r"><span style="font-size:32px">${s.em}</span><div><b>${esc(s.n)}</b><small>${esc(s.d)}</small></div>` + (lock ? `<span class="jg-tag">🔒 Nivel ${s.lvl}</span>` : S.spot === id ? `<span class="jg-tag ok">Aquí</span>` : `<button class="jg-btn" onclick="LPG.go('${id}')">Ir</button>`) + `</div></div>`; }
  $("jgPan").innerHTML = h;
}
function pTienda(tab){
  let h = hdr("🛒 Tienda") + `<div class="jg-card" style="text-align:center">🪙 <b style="font-size:20px">${S.coins.toLocaleString("es-ES")}</b></div><div class="jg-tabs"><button class="${tab === "rods" ? "on" : ""}" onclick="LPG.shop('rods')">🎣 Cañas</button><button class="${tab === "baits" ? "on" : ""}" onclick="LPG.shop('baits')">🪱 Cebos y señuelos</button></div>`;
  if (tab === "rods") RODS.forEach((r, i) => {
    const tiene = S.rods.includes(i), usa = S.rod === i, lock = r.lvl > S.lvl;
    h += `<div class="jg-card${usa ? " on" : ""}${lock && !tiene ? " lock" : ""}"><div class="jg-r"><span style="font-size:30px">${r.em}</span><div><b>${esc(r.n)}</b><small>${esc(r.d)}<br>Recogida ×${r.reel} · Alcance ×${r.range}</small></div>` +
      (usa ? `<span class="jg-tag ok">En uso</span>` : tiene ? `<button class="jg-btn" onclick="LPG.useRod(${i})">Usar</button>` : lock ? `<span class="jg-tag">🔒 Nv ${r.lvl}</span>` : `<button class="jg-btn or" ${S.coins < r.price ? "disabled" : ""} onclick="LPG.buyRod(${i})">🪙 ${r.price.toLocaleString("es-ES")}</button>`) + `</div></div>`; });
  else for (const id in BAITS){
    const b = BAITS[id]; if (!b.price) continue; const lock = b.lvl > S.lvl, lure = b.kind === "l", tiene = lure && S.lures[id];
    h += `<div class="jg-card${lock ? " lock" : ""}"><div class="jg-r"><span style="font-size:30px">${b.em}</span><div><b>${esc(b.n)}</b><small>${lure ? "Señuelo: se usa siempre, no se gasta" : "Pack de " + b.pack + " · tienes " + (S.stock[id] || 0)}</small></div>` +
      (tiene ? `<span class="jg-tag ok">Comprado</span>` : lock ? `<span class="jg-tag">🔒 Nv ${b.lvl}</span>` : `<button class="jg-btn or" ${S.coins < b.price ? "disabled" : ""} onclick="LPG.buyBait('${id}')">🪙 ${b.price}</button>`) + `</div></div>`; }
  $("jgPan").innerHTML = h;
}
function pLibro(){
  const tot = Object.keys(FISH).length, got = Object.keys(S.book).length;
  let h = hdr("📖 Libro de capturas") + `<div class="jg-card"><b>${got} de ${tot} especies</b><div class="jg-pbar"><i style="width:${100 * got / tot}%"></i></div><small>Pescadas: ${S.st.catches} · Soltadas: ${S.st.rel} · Total: ${kg(S.st.kg)}</small></div>`;
  for (const id of NSP){ const s = SPOTS[id]; h += `<h3 style="margin:14px 2px 8px;font-size:15px">${s.em} ${esc(s.n)}</h3><div class="jg-grid">`;
    for (const fid in s.fish){ const f = FISH[fid], b = S.book[fid];
      h += `<div class="jg-card" ${b ? `onclick="LPG.ficha('${fid}')" style="cursor:pointer"` : ""}><canvas width="120" height="60" data-f="${fid}" data-s="${b ? 0 : 1}" style="width:100%;height:54px"></canvas><b style="font-size:13.5px;display:block">${b ? esc(f.n) : "???"}</b><small style="opacity:.75;font-size:11.5px">${b ? "Récord " + kg(b.best) + " · ×" + b.n : "Aún sin capturar"}</small></div>`; }
    h += "</div>"; }
  $("jgPan").innerHTML = h; $("jgPan").querySelectorAll("canvas[data-f]").forEach(c => { const f = FISH[c.dataset.f], g = c.getContext("2d"); pez(g, 60, 30, 78, f, 1, 0, 1, c.dataset.s === "1" ? "#102a38" : null); });
}
function pFicha(fid){
  const f = FISH[fid], b = S.book[fid] || {n: 0, best: 0, rel: 0};
  $("jgPan").innerHTML = hdr(esc(f.n)) + `<div class="jg-card jg-res"><canvas width="360" height="150"></canvas><div class="sc">${esc(f.sc)}</div><div class="kg">${kg(b.best)}</div><div>${"★".repeat(f.r)}${"☆".repeat(4 - f.r)} · Pescadas ×${b.n} · Soltadas ×${b.rel}</div>` +
    (f.prot ? `<span class="jg-tag bad">⚠ Especie protegida o regulada</span>` : "") + (f.min ? `<span class="jg-tag">📏 Talla mínima ~${kg(f.min)}</span>` : "") + `<p class="jg-tip">${esc(f.tip)}</p></div><button class="jg-btn w" onclick="LPG.panel('book')">‹ Volver al libro</button>`;
  const c = $("jgPan").querySelector("canvas"), g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, "#2a8fd6"); gr.addColorStop(1, "#0e4b6e"); g.fillStyle = gr; g.fillRect(0, 0, 360, 150); pez(g, 180, 78, Math.min(250, tallaPx(b.best || f.a[0], f) * 2.2), f, 1, 0, 1);
}
function pRetos(){
  const d = daily(); let h = hdr("🎯 Retos de hoy") + `<small style="display:block;margin:0 2px 10px;opacity:.8">Se renuevan cada día. Completa los tres para ganar monedas y experiencia.</small>`;
  d.m.forEach((m, i) => { const hecho = m.p >= m.n;
    h += `<div class="jg-card"><div class="jg-r"><div><b>${esc(m.t)}</b><small>Premio: 🪙 ${m.c} · ⭐ ${m.x} XP</small><div class="jg-pbar"><i style="width:${100 * m.p / m.n}%"></i></div><small>${Math.floor(m.p)} / ${m.n}</small></div>` +
      (m.cl ? `<span class="jg-tag ok">Cobrado</span>` : hecho ? `<button class="jg-btn or" onclick="LPG.claim(${i})">Cobrar</button>` : "") + `</div></div>`; });
  $("jgPan").innerHTML = h;
}
function pAyuda(){
  $("jgPan").innerHTML = hdr("🎣 Cómo se juega") + `<div class="jg-card"><b>1 · Lanza</b><small>Mantén pulsado “Lanzar”: la barra sube y baja. Suelta para lanzar. Cerca, en medio o lejos: cada pez prefiere una zona.</small></div>
<div class="jg-card"><b>2 · Espera y observa</b><small>Verás la sombra del pez acercarse. Cuanto más grande, más pesa. Con el cebo correcto y a la hora adecuada pica antes.</small></div>
<div class="jg-card"><b>3 · ¡Ferra!</b><small>Cuando el flotador se hunda y salga “¡PICA!”, pulsa “Ferrar” rápido. Si lo haces antes de tiempo, se asusta.</small></div>
<div class="jg-card"><b>4 · Cansa al pez</b><small>Mantén “Carrete” para recoger. Si la tensión llega a la zona roja, <b>suelta</b> o se rompe el sedal. Cuando salga “¡TIRA!” o “¡SALTA!”, suelta el botón. Con el sedal flojo mucho rato, se escapa.</small></div>
<div class="jg-card"><b>5 · Pesca responsable</b><small>Si es pequeño o está protegido, suéltalo: ganas más experiencia. Si te quedas uno por debajo de la talla mínima o protegido, te ponen multa. ¡Y si pescas basura, recógela!</small></div>
<button class="jg-btn w" onclick="LPG.cp()">¡A pescar!</button>`;
}
function resultado(){
  const f = FL.f, w = FL.w, prot = f.prot, peq = w < (f.min || 0), pr = Math.max(3, Math.round(w * f.pr));
  $("jgPan").classList.remove("hidden");
  $("jgPan").innerHTML = `<div class="jg-card jg-res"><div style="font-size:13px;opacity:.8" id="jgNew"></div><canvas width="360" height="150"></canvas><h2>${esc(f.n)}</h2><div class="sc">${esc(f.sc)}</div><div class="kg">${kg(w)}</div>` +
    (prot ? `<span class="jg-tag bad">⚠ Especie protegida o regulada: devuélvela</span>` : "") + (peq ? `<span class="jg-tag bad">📏 Por debajo de la talla mínima: devuélvelo</span>` : "") + (!prot && !peq ? `<span class="jg-tag ok">✔ Talla legal</span>` : "") +
    `<p class="jg-tip">${esc(f.tip)}</p></div><div class="jg-two"><button class="jg-btn gh" onclick="LPG.keep(1)">${prot || peq ? "Quedármelo (multa)" : "Quedármelo 🪙 +" + pr}</button><button class="jg-btn or" onclick="LPG.keep(0)">Soltarlo ✨ XP ×1,6</button></div>`;
  const c = $("jgPan").querySelector("canvas"), g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, "#2a8fd6"); gr.addColorStop(1, "#0e4b6e"); g.fillStyle = gr; g.fillRect(0, 0, 360, 150);
  pez(g, 180, 80, Math.min(250, tallaPx(w, f) * 2.2), f, 1, 0, 1); if (!S.book[GS.bite.id]) $("jgNew").textContent = "🆕 ¡Nueva especie para tu libro!";
}
function nivelPanel(){
  if (!$("jgPan")) return; const nv = novedades(S.lvl), prev = $("jgPan").classList.contains("hidden") ? "" : $("jgPan").innerHTML;
  const aviso = document.createElement("div"); aviso.className = "jg-pan"; aviso.style.zIndex = 12; aviso.innerHTML = `<div class="jg-card jg-res" style="margin-top:20%"><div style="font-size:50px">🏆</div><h2>¡Nivel ${S.lvl}!</h2><p class="jg-tip">Premio: 🪙 ${40 * S.lvl}</p>${nv.map(x => `<div class="jg-tag ok" style="display:block;margin:6px 0">${esc(x)}</div>`).join("")}<button class="jg-btn w" id="jgLvOk">¡Genial!</button></div>`;
  $("jg").appendChild(aviso); $("jgLvOk").onclick = () => aviso.remove(); head();
}

// ============================================================ BUCLE
function ajusta(){
  if (!cv) return; DPR = Math.min(2.5, window.devicePixelRatio || 1); const r = $("jg").getBoundingClientRect(); W = Math.max(280, Math.round(r.width)); H = Math.max(420, Math.round(r.height));
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0); if (GS) montaAmbiente();
}
function arranca(){ cancelAnimationFrame(raf); tPrev = performance.now(); raf = requestAnimationFrame(frame); }
function parar(){ cancelAnimationFrame(raf); }
function frame(now){
  const dt = Math.min(.05, (now - tPrev) / 1000); tPrev = now; T0 += dt; update(dt); draw(dt); raf = requestAnimationFrame(frame);
}
function update(dt){
  if (!GS) return; GS.t += dt;
  if (msgT > 0){ msgT -= dt; if (msgT <= 0) ocultaMsg(); }
  const g = geo();
  if (GS.m === "charge"){ GS.pw += GS.pdir * dt * .9; if (GS.pw >= 1){ GS.pw = 1; GS.pdir = -1; } if (GS.pw <= 0){ GS.pw = 0; GS.pdir = 1; } }
  else if (GS.m === "vuelo"){ if (GS.t >= .65) empiezaEspera(); }
  else if (GS.m === "wait"){
    const b = GS.bite;
    if (GS.t >= b.wait){ if (b.junk){ GS.m = "bite"; GS.t = 0; GS.winT = 1.6; uiMain(); msg("¡Algo pica!", "warn", 1.2); SND.ping(); } else { GS.m = "bite"; GS.t = 0; GS.winT = GS.win; uiMain(); msg("¡PICA!", "warn", GS.win); SND.ping(); try { navigator.vibrate && navigator.vibrate(140); } catch (e) {} salpica(GS.bx, g.wy, 6, 40); } }
    else if (GS.t > 16 && !GS.hint){ GS.hint = true; msg("No pica… prueba otro cebo, otra distancia o otra hora", "", 3); }
    else if (GS.t > 28){ recoger(); msg("Nada por aquí. Recoge y vuelve a lanzar", "", 2.2); }
    for (const n of GS.nib) if (GS.t >= n && GS.t < n + dt){ salpica(GS.bx, g.wy, 3, 25); tono(520, .05, "sine", .03); }
  }
  else if (GS.m === "bite"){ if (GS.t >= GS.winT){ consume(); GS.m = "idle"; GS.sh = null; msg("Se llevó el cebo…", "bad", 1.8); SND.err(); uiMain(); } }
  else if (GS.m === "basura"){ if (GS.t >= .9){ GS.m = "idle"; GS.sh = null; S.coins += 2; ganaXp(8); guardar(); head(); msg(`Has sacado ${GS.junk[0]} ${GS.junk[1]}: ¡el río te lo agradece! +8 XP`, "", 2.8); uiMain(); } }
  else if (GS.m === "fight" && FL){
    const prev = FL.st, res = stepFight(FL, dt, FL.reel);
    if (FL.tel && !FL._tm){ FL._tm = 1; msg(FL.tel === "salta" ? "¡SALTA! ¡SUELTA!" : "¡TIRA! ¡SUELTA!", "warn", .55); tono(300, .12, "sawtooth", .05); }
    if (!FL.tel) FL._tm = 0;
    if (FL.reel && Math.random() < dt * 16) SND.tick();
    if (FL.st === "jump" && prev !== "jump"){ salpica(FL.fx, g.wy, 12, 80); SND.splash(); }
    if (res) finLucha(res);
  }
  else if (GS.m === "land"){ if (GS.t >= 1.1){ GS.m = "result"; uiMain(); resultado(); } }
  // peces ambientales
  for (const a of ambient){ a.x += a.v * dt; a.ph += dt * 6; if (a.x < g.shore + 30) a.v = Math.abs(a.v); if (a.x > W - 10) a.v = -Math.abs(a.v); }
}
function draw(dt){
  cx.clearRect(0, 0, W, H); const g = geo(), t = T0;
  dibujaFondo(t); dibujaAgua(t);
  // peces ambientales (siluetas)
  for (const a of ambient){ pez(cx, a.x, a.y, 38 * a.s * 1.3, a.f, a.v > 0 ? 1 : -1, a.ph, .35, "#06202d"); }
  dibujaOrilla(t);
  let bend = 0;
  if (GS.m === "fight" && FL) bend = clamp(FL.T, 0, 1.2);
  // sombra del pez que se acerca
  if (GS.m === "wait" && GS.sh && !GS.bite.junk){ const p = clamp((GS.t - (GS.bite.wait - 3.4)) / 3.2, 0, 1); if (p > 0){ const sx = GS.bx + GS.sh.side * 140 * (1 - p), sy = lerp(GS.sh.y, g.wy + 22, p * p * .85), s = tallaPx(GS.sh.w, GS.sh.f), wob = Math.sin(T0 * 7) * 3; pez(cx, sx, sy + wob, s, GS.sh.f, -GS.sh.side, T0 * 9, .55 * Math.min(1, p * 2), "#04141d"); } }
  if (GS.m === "bite" && GS.sh && !GS.bite.junk) pez(cx, GS.bx + 4, g.wy + 26, tallaPx(GS.sh.w, GS.sh.f), GS.sh.f, -GS.sh.side, T0 * 14, .6, "#04141d");
  // lanzamiento
  const tip = rodTip(bend);
  if (GS.m === "charge"){ const pw = GS.pw; dibujaPescador(-pw * .4); medidor(pw); }
  else dibujaPescador(bend);
  let bx = GS.bx || bobberX(), by = g.wy;
  if (GS.m === "vuelo"){ const p = clamp(GS.t / .65, 0, 1); bx = lerp(tip[0], GS.bx, p); by = lerp(tip[1], g.wy, p) - Math.sin(p * Math.PI) * 90; linea(tip, [bx, by], .2); boya(bx, by, 0, false); }
  else if (GS.m === "wait" || GS.m === "bite" || GS.m === "basura"){
    let dip = 0; if (GS.m === "wait") for (const n of GS.nib){ const e = GS.t - n; if (e >= 0 && e < .35) dip = Math.sin(e / .35 * Math.PI) * 4; }
    if (GS.m === "bite") dip = 11 + Math.sin(T0 * 30) * 2.5; if (GS.m === "basura") dip = 6 + Math.sin(T0 * 12) * 4;
    const sag = 1 - Math.min(1, dip / 8); linea(tip, [bx, g.wy + dip], .25 + .1 * Math.sin(T0 * 2)); boya(bx, g.wy + dip - 1, dip, GS.m === "bite");
  }
  else if (GS.m === "fight" && FL){
    const dist = clamp(FL.dist, 0, 1.05), fx = lerp(g.shore + 36, FL.bx + 24, dist), run = FL.st === "run" ? 1 : 0, jump = FL.st === "jump";
    let fy = g.wy + 46 + (1 - Math.min(1, dist)) * 10 + Math.sin(T0 * (run ? 14 : 4)) * (run ? 8 : 4) + FL.stam * 20;
    if (jump){ const p = clamp(FL.jumpT / .7, 0, 1); fy = g.wy - Math.sin(p * Math.PI) * 78 + 10; }
    FL.fx = fx; FL.fy = fy;
    const dir = -1, s = tallaPx(FL.w, FL.f), col = FL.T > 1 ? "#ff5a4a" : FL.T > .8 ? "#ffd166" : "rgba(255,255,255,.9)";
    linea(tip, [fx + dir * s * .48, fy], 1 - clamp(FL.T / .8, 0, 1) * 1, col, FL.T);
    pez(cx, fx, fy, s, FL.f, dir, T0 * (run ? 22 : 10), 1);
    medidorTension(FL);
  }
  else if (GS.m === "land" || GS.m === "result"){
    const p = clamp(GS.t / 1.1, 0, 1), s = tallaPx(FL.w, FL.f), x0 = FL.fx, y0 = g.wy - 10, x1 = tip[0] - 6, y1 = tip[1] + 22, x = lerp(x0, x1, p), y = lerp(y0, y1, p) - Math.sin(p * Math.PI) * 60;
    linea(tip, [x, y - 4], 1); pez(cx, x, y, s * (1 - p * .25), FL.f, -1, T0 * 20, 1);
    if (p === 1 && GS.t < 1.2 && Math.random() < .3) salpica(x, g.wy, 1, 20);
  }
  dibujaParts(dt); dibujaLluvia(t);
  if (S.tod === 3){ cx.fillStyle = "rgba(2,8,20,.28)"; cx.fillRect(0, 0, W, H); } else if (S.tod === 0 || S.tod === 2){ cx.fillStyle = S.tod === 0 ? "rgba(255,150,100,.07)" : "rgba(255,110,60,.09)"; cx.fillRect(0, 0, W, H); }
}
function linea(a, b, sag, col, T){
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + sag * 24; cx.strokeStyle = col || "rgba(255,255,255,.85)"; cx.lineWidth = T > .8 ? 1.8 : 1.2; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.quadraticCurveTo(mx, my, b[0], b[1]); cx.stroke();
}
function boya(x, y, dip, bite){
  const night = S.tod === 3; if (night){ const gl = cx.createRadialGradient(x, y - 6, 1, x, y - 6, 22); gl.addColorStop(0, "rgba(120,255,140,.8)"); gl.addColorStop(1, "rgba(120,255,140,0)"); cx.fillStyle = gl; cx.fillRect(x - 24, y - 30, 48, 48); }
  cx.fillStyle = "#f2f2ee"; cx.beginPath(); cx.ellipse(x, y - 3, 4.6, 7, 0, 0, 7); cx.fill(); cx.fillStyle = bite ? "#ff3b30" : "#e53935"; cx.beginPath(); cx.ellipse(x, y - 8, 4.6, 4, 0, Math.PI, 0); cx.fill(); cx.fillStyle = "#222"; cx.fillRect(x - .8, y - 15, 1.6, 7);
  if (dip > 8 && Math.random() < .18) salpica(x, geo().wy, 2, 24);
}
function medidor(pw){
  const g = geo(), w = 190, x = W / 2 - w / 2, y = g.wy - H * .17 - 24; cx.fillStyle = "rgba(0,0,0,.55)"; cx.fillRect(x - 3, y - 3, w + 6, 16); cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(x, y, w, 10);
  const zs = [["#2bc0d0", 0], ["#7ee37e", .34], ["#f08a24", .67]]; zs.forEach(([c, a], i) => { cx.fillStyle = c; cx.globalAlpha = .28; cx.fillRect(x + a * w, y, (i === 2 ? 1 - a : .33) * w, 10); }); cx.globalAlpha = 1;
  cx.fillStyle = "#fff"; cx.fillRect(x, y, w * pw, 10); cx.font = "700 11px sans-serif"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText("CERCA", x + w * .17, y - 6); cx.fillText("MEDIO", x + w * .5, y - 6); cx.fillText("LEJOS", x + w * .83, y - 6); cx.textAlign = "left";
}
function medidorTension(f){
  const x = W - 36, y0 = 128 + 0, h = Math.min(190, H * .3), top = y0 + (H > 700 ? 20 : 0), tmax = 1.2;
  cx.fillStyle = "rgba(0,0,0,.5)"; cx.fillRect(x - 8, top - 22, 30, h + 44);
  const seg = (a, b, c) => { cx.fillStyle = c; cx.fillRect(x, top + h * (1 - b / tmax), 14, h * ((b - a) / tmax)); };
  seg(0, .12, "#6b7a99"); seg(.12, .42, "#2f7a5a"); seg(.42, .8, "#4cd07a"); seg(.8, 1, "#f1c40f"); seg(1, 1.2, "#e74c3c");
  const ny = top + h * (1 - clamp(f.T, 0, tmax) / tmax); cx.fillStyle = "#fff"; cx.beginPath(); cx.moveTo(x - 5, ny); cx.lineTo(x - 1, ny - 5); cx.lineTo(x - 1, ny + 5); cx.fill(); cx.fillRect(x - 1, ny - 1.5, 17, 3);
  cx.font = "700 10px sans-serif"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText("TENSIÓN", x + 7, top - 8); cx.textAlign = "left";
  // distancia
  const bw = Math.min(250, W * .6), bx = W / 2 - bw / 2, by = 92 + 0; cx.fillStyle = "rgba(0,0,0,.5)"; cx.fillRect(bx - 4, by - 3, bw + 8, 14); cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(bx, by, bw, 8);
  cx.fillStyle = "#2bc0d0"; cx.fillRect(bx, by, bw * clamp(1 - f.dist, 0, 1), 8); cx.font = "700 10px sans-serif"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText("ACERCA EL PEZ", W / 2, by + 24); cx.textAlign = "left";
  // cansancio
  cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(bx, by + 30, bw, 4); cx.fillStyle = "#f08a24"; cx.fillRect(bx, by + 30, bw * f.stam, 4); cx.font = "600 9px sans-serif"; cx.fillStyle = "#ffd9a8"; cx.textAlign = "center"; cx.fillText("ENERGÍA DEL PEZ", W / 2, by + 46); cx.textAlign = "left";
}

// ============================================================ API
const api = {
  isOpen: () => !!$("jg") && !$("jg").classList.contains("hidden"),
  open(){
    cargar(); css(); build(); inicioSesion(); $("jg").classList.remove("hidden"); ajusta(); resetEstado(); head(); chips(); uiMain(); $("jgSnd").textContent = S.snd ? "🔊" : "🔇"; arranca(); daily();
    if (!S.seen){ S.seen = true; guardar(); panel("help"); }
  },
  close(){ parar(); guardar(); if ($("jg")) $("jg").classList.add("hidden"); $("jgPan") && ($("jgPan").innerHTML = "", $("jgPan").classList.add("hidden")); FL = null; if (GS) GS.m = "idle"; },
  back(){
    if (!$("jg")) return false;
    if (!$("jgPan").classList.contains("hidden")){ if (GS && GS.m === "result") return true; cierraPanel(); return true; }
    if (GS && (GS.m === "fight")) { msg("Primero termina la lucha 🎣", "bad", 1.4); return true; }
    this.close(); if (window.__jgSalir) window.__jgSalir(); return true;
  },
  cp: () => cierraPanel(), panel: a => panel(a),
  setTod: i => { S.tod = i; guardar(); head(); pSitio(); montaAmbiente(); },
  go: id => { if (SPOTS[id].lvl > S.lvl) return; S.spot = id; inicioSesion(); guardar(); resetEstado(); head(); cierraPanel(); msg(SPOTS[id].em + " " + SPOTS[id].n, "big", 1.4); },
  shop: t => pTienda(t),
  buyRod: i => { const r = RODS[i]; if (S.coins < r.price || r.lvl > S.lvl) return; S.coins -= r.price; S.rods.push(i); S.rod = i; guardar(); SND.coin(); head(); pTienda("rods"); },
  useRod: i => { S.rod = i; guardar(); pTienda("rods"); },
  buyBait: id => { const b = BAITS[id]; if (S.coins < b.price || b.lvl > S.lvl) return; S.coins -= b.price; if (b.kind === "l") { S.lures[id] = 1; S.bait = id; } else S.stock[id] = (S.stock[id] || 0) + b.pack; guardar(); SND.coin(); head(); pTienda("baits"); },
  ficha: id => pFicha(id),
  claim: i => { const m = daily().m[i]; if (!m || m.cl || m.p < m.n) return; m.cl = true; S.coins += m.c; ganaXp(m.x); guardar(); SND.coin(); head(); pRetos(); },
  keep(g){
    const r = aceptaCaptura(!!g); const f = FL.f; $("jgPan").classList.add("hidden"); $("jgPan").innerHTML = "";
    if (g){ if (r.coins >= 0) { SND.coin(); msg(`+${r.coins} 🪙 · +${r.xp} XP${r.rec ? " · ¡Récord!" : ""}`, "", 2.4); } else { SND.err(); msg(`Multa de ${-r.coins} 🪙 por quedártelo (${f.prot ? "especie protegida" : "talla mínima"})`, "bad", 3.2); } }
    else { SND.win(); msg(`Soltado ✨ +${r.xp} XP${r.rec ? " · ¡Récord!" : ""}`, "", 2.4); }
    FL = null; GS.m = "idle"; GS.sh = null; uiMain(); chips();
  },
  _dbg: {get S(){ return S; }, get GS(){ return GS; }, get FL(){ return FL; }, FISH, SPOTS, RODS, BAITS, newFight, stepFight, simular, rollBite, rollPeso, lanzar, ferrar, finLucha, daily, pez, draw: () => { update(0); draw(0); }, ajusta, resetEstado, head, chips, uiMain, empiezaEspera, mainDown, mainUp, panel, update, nivelPanel, ganaXp}
};
window.LPG = api;
})();
