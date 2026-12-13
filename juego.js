/* El Picadón · Juego de pesca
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
  calamar:    {n: "Calamar", em: "🦑", kind: "c", price: 70, pack: 10, lvl: 8},
  egi:        {n: "Egi (jibiera)", em: "🍤", kind: "l", price: 220, lvl: 8, eg: 1}
};
const RODS = [
  {n: "Telescópica básica", em: "🎣", cap: 3, reel: 1.0, range: .85, price: 0, lvl: 1, d: "Para empezar. Aguanta bien peces de hasta 3 kg."},
  {n: "Spinning ligera", em: "🎣", cap: 6, reel: 1.15, range: .95, price: 450, lvl: 3, d: "Ligera y rápida. Hasta 6 kg."},
  {n: "Surfcasting 4,2 m", em: "🎣", cap: 12, reel: 1.05, range: 1.2, price: 1500, lvl: 6, d: "Lanza muy lejos. Aguanta 12 kg."},
  {n: "Carbono pro", em: "🎣", cap: 28, reel: 1.3, range: 1.1, price: 4500, lvl: 10, d: "Fuerte y rápida. Hasta 28 kg."},
  {n: "Caña de altura", em: "🎣", cap: 130, reel: 1.55, range: 1.15, price: 14000, lvl: 14, d: "Para peces enormes. Hasta 130 kg."},
  {n: "Caña oceánica", em: "🎣", cap: 320, reel: 1.75, range: 1.2, price: 40000, lvl: 18, d: "Para los gigantes de altamar. Hasta 320 kg."},
  {n: "Caña leyenda", em: "🎣", cap: 900, reel: 1.95, range: 1.3, price: 120000, lvl: 24, d: "La mejor del mundo. Hasta 900 kg."}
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
  pulpo:     {n: "Pulpo común", sc: "Octopus vulgaris", a: [.5, 6], r: 2, f: 1, pr: 38, c: ["#a95b45", "#d9a58e", "#7a3a2a"], sh: "pulpo", h: .3, z: [1.6, .9, .3], t: [.7, .5, 1, 2], b: {egi: .5, calamar: 1.9, gamba: 1.4, sardina: .8}, tip: "Tiene tres corazones y sangre azul. Es de los invertebrados más inteligentes."},
  calamar:   {n: "Calamar", sc: "Loligo vulgaris", a: [.2, 2], r: 2, f: .6, pr: 40, c: ["#d8bdb0", "#f2e6df", "#a8584e"], sh: "calamar", h: .18, z: [.8, 1.4, .8], t: [.5, .3, 1.3, 2.3], b: {egi: 3.4}, tip: "Se pesca de noche con señuelos tipo egi y suelta tinta para escapar."},
  sepia:     {n: "Sepia", sc: "Sepia officinalis", a: [.3, 3.5], r: 2, f: .7, pr: 36, c: ["#b49a7c", "#e9dcc6", "#6b4f35"], sh: "calamar", h: .2, z: [1.2, 1.2, .5], t: [.6, .5, 1.2, 2], b: {egi: 2.8}, tip: "Se acerca a la costa a desovar. Suelta tinta marrón y su hueso interior (jibión) es el que se da a los pájaros."},
  morena:    {n: "Morena", sc: "Muraena helena", a: [1, 6], r: 3, f: 1.3, pr: 10, c: ["#5a4a2a", "#cdbb7a", "#2f2615"], sh: "largo", h: .08, z: [1.8, .8, .2], t: [.3, .3, 1, 2], b: {sardina: 2.1, calamar: 1.6}, tip: "Vive en grietas y tiene una segunda mandíbula dentro de la garganta."},
  palometon: {n: "Palometón", sc: "Lichia amia", a: [1, 15], r: 3, f: 1.5, j: 1, pr: 30, c: ["#6a8190", "#eef0ee", "#44606f"], sh: "fus", h: .22, z: [.3, 1.2, 1.4], t: [1.3, .8, 1.4, .8], b: {vinilo: 2.1, cucharilla: 1.6, vivo: 1.8}, tip: "Rápido y potente: se lanza sobre los bancos de pequeños peces."},

  bonito:    {n: "Bonito del Atlántico", sc: "Sarda sarda", a: [1, 6], r: 2, f: 1.1, j: 1, pr: 20, c: ["#2a5b82", "#e4eef2", "#1c3d58"], sh: "atun", h: .2, z: [.2, 1, 1.5], t: [1.3, 1, 1.3, .4], b: {cucharilla: 1.9, vinilo: 1.6, sardina: 1.4}, tip: "Veloz y rayado como un pequeño atún. Va en bancos."},
  lampuga:   {n: "Lampuga", sc: "Coryphaena hippurus", a: [2, 18], r: 3, f: 1.3, j: 1, pr: 28, c: ["#3e9a74", "#f1e07a", "#2b6e8f"], sh: "lampuga", h: .26, z: [.3, 1.1, 1.4], t: [1.2, 1.2, 1.2, .4], b: {vinilo: 1.9, sardina: 1.5, calamar: 1.4}, tip: "Brilla con colores intensos y crece muy rápido."},
  merluza:   {n: "Merluza", sc: "Merluccius merluccius", a: [1, 8], r: 2, f: .9, pr: 34, min: .2, c: ["#8c97a0", "#eceff0", "#4f5a63"], sh: "lucio", h: .16, z: [.3, 1.3, 1.1], t: [.8, .5, 1, 2], b: {sardina: 1.8, calamar: 1.8, gamba: 1}, tip: "De noche sube desde el fondo siguiendo a sus presas."},
  denton:    {n: "Dentón", sc: "Dentex dentex", a: [1, 10], r: 3, f: 1.3, pr: 60, min: .5, c: ["#7b8fa6", "#e8edf0", "#b25a63"], sh: "alto", h: .27, z: [.3, 1.2, 1.3], t: [1.3, .8, 1.3, .8], b: {vivo: 2, calamar: 1.9, sardina: 1.5, vinilo: 1.2}, tip: "Gran depredador de roca. Muy codiciado por su carne."},
  mero:      {n: "Mero", sc: "Epinephelus marginatus", a: [4, 40], r: 4, f: 1.6, pr: 40, prot: 1, c: ["#7b6a4a", "#d7c79e", "#4d412a"], sh: "alto", h: .3, z: [.1, 1.1, 1.2], t: [.9, .8, 1, 1.3], b: {vivo: 2.2, calamar: 1.9, sardina: 1.3}, tip: "Muy longevo y de crecimiento lento. En muchas zonas del Mediterráneo su captura está vedada."},
  atun:      {n: "Atún rojo", sc: "Thunnus thynnus", a: [25, 220], r: 4, f: 1.8, pr: 16, prot: 1, c: ["#1f3f66", "#dfe7ee", "#e0b020"], sh: "atun", h: .24, z: [.1, .9, 1.6], t: [1.2, .9, 1.2, .7], b: {vivo: 2.2, sardina: 2, calamar: 1.8}, tip: "Puede cruzar el Atlántico y su pesca recreativa está muy regulada."},
  rabil:     {n: "Atún de aleta amarilla", sc: "Thunnus albacares", a: [8, 110], r: 3, f: 1.7, j: 1, pr: 18, c: ["#2b5f86", "#e8eef0", "#e6c21e"], sh: "atun", h: .22, z: [.1, .9, 1.6], t: [1.3, 1, 1.2, .5], b: {sardina: 2, vivo: 2, calamar: 1.6, vinilo: .8}, tip: "Rapidísimo y fuerte: aletas amarillas y fondo azul eléctrico."},
  marrajo:   {n: "Marrajo dientuso", sc: "Isurus oxyrinchus", a: [30, 320], r: 4, f: 2, j: 1, pr: 14, prot: 1, c: ["#28455f", "#d5dde3", "#1a2d40"], sh: "atun", h: .25, z: [.1, .8, 1.7], t: [1, .6, 1.2, 1.6], b: {vivo: 2.4, sardina: 1.8, calamar: 1.4}, tip: "El tiburón más veloz del mar. Especie en peligro: devuélvelo siempre."},
  marlin:    {n: "Marlín azul", sc: "Makaira nigricans", a: [60, 420], r: 4, f: 2.2, j: 1, pr: 22, prot: 1, c: ["#1c3f6e", "#dfe7ee", "#0f2646"], sh: "espada", h: .19, z: [.05, .7, 1.8], t: [1, 1.2, 1.1, .7], b: {vivo: 2.5, calamar: 2}, tip: "El gigante de los océanos: saltos de película y peleas de horas."},
  espada:    {n: "Pez espada", sc: "Xiphias gladius", a: [20, 140], r: 4, f: 1.9, j: 1, pr: 26, prot: 1, c: ["#3b4f68", "#dce2e8", "#26384d"], sh: "espada", h: .18, z: [.1, .8, 1.6], t: [.8, .3, 1.2, 2], b: {calamar: 2.3, vivo: 2}, tip: "Su espada sirve para aturdir a sus presas. De día baja a gran profundidad."}
};
const JUNK = [["una bota vieja", "👢"], ["una lata", "🥫"], ["una bolsa de plástico", "🛍️"], ["un trozo de red abandonada", "🕸️"], ["una botella", "🍾"]];

const SPOTS = {
  rio:     {n: "Río", em: "🏞️", lvl: 1, fresh: 1, cur: 1, d: "Agua con corriente: trucha, barbo y cacho.", fish: {trucha: 30, barbo: 22, cacho: 22, carpa: 12, anguila: 6, lucio: 6, salmon: 2}},
  pantano: {n: "Pantano", em: "🌾", lvl: 3, fresh: 1, d: "Aguas tranquilas con cañas: black bass, perca y carpa.", fish: {bass: 28, lucioperca: 14, perca: 22, carpa: 18, lucio: 8, siluro: 4}},
  playa:   {n: "Playa (surfcasting)", em: "🏖️", lvl: 5, d: "Lanza lejos: dorada, lubina, lenguado y salmonete.", fish: {dorada: 24, lubina: 16, sargo: 12, lenguado: 16, salmonete: 18, raya: 6, sepia: 6, calamar: 4}},
  espigon: {n: "Espigón", em: "🗼", lvl: 8, d: "Muchas especies junto a las piedras, sobre todo de noche.", fish: {sargo: 18, dorada: 12, lubina: 10, caballa: 16, jurel: 12, mujol: 14, pulpo: 8, calamar: 8, sepia: 8, morena: 4, palometon: 3}},
  roca:    {n: "Costa rocosa (spinning)", em: "🪨", lvl: 10, d: "Aguas bravas: lubina, palometón y dentón a señuelo.", fish: {lubina: 20, palometon: 10, denton: 5, sargo: 14, pulpo: 10, morena: 8, caballa: 10, calamar: 8, sepia: 6}},
  abismo:  {n: "Altamar profundo (gigantes)", em: "🌊", lvl: 18, deep: 1, like: "barco", d: "Aguas de más de mil metros: atunes enormes, marrajos y marlines. Solo para cañas fuertes.", fish: {rabil: 18, atun: 12, espada: 9, marrajo: 7, marlin: 4, lampuga: 8, mero: 5, bonito: 8, merluza: 6, calamar: 8}},
  barco:   {n: "Embarcación (altura)", em: "⛵", lvl: 14, deep: 1, d: "Mar abierto: bonito, lampuga y los grandes.", fish: {bonito: 24, lampuga: 16, merluza: 14, denton: 10, mero: 6, atun: 4, espada: 3, caballa: 8, calamar: 7, sepia: 4}}
};
const NIVEL_XP = l => Math.round(40 * Math.pow(l, 1.45) * (l > 14 ? 1 + (l - 14) * .35 : 1));
const NSP = Object.keys(SPOTS);

// ============================================================ ESTADO
const KEY = "lpg1";
let S = null;
function nuevo(){ return {v: 1, lvl: 1, xp: 0, coins: 120, rod: 0, rods: [0], stock: {lombriz: 999, maiz: 10}, lures: {}, bait: "lombriz", spot: "rio", tod: 1, book: {}, st: {casts: 0, catches: 0, rel: 0, kg: 0}, daily: null, snd: true, seen: false}; }
function cargar(){ try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); S = j && j.v === 1 ? Object.assign(nuevo(), j) : nuevo(); } catch (e) { S = nuevo(); } if (!SPOTS[S.spot]) S.spot = "rio"; }
function guardar(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} subeNube(); }

// ============================================================ LÓGICA
function rollBite(spot, bait, zone, tod, wx, tide){
  const sp = SPOTS[spot], lis = [];
  let tot = 0;
  const solo = BAITS[bait] && BAITS[bait].eg;
  for (const id in sp.fish){
    if (!FISH[id].b[bait]) continue;
    const f = FISH[id], w = sp.fish[id] * f.b[bait] * f.z[zone] * f.t[tod];
    lis.push([id, w]); tot += w;
  }
  let rate = clamp(tot / 110, .4, 2.2) * TIEMPOS[wx][2] * (sp.fresh || sp.deep ? 1 : MAREAS[tide][1]);
  if (solo) rate = Math.max(rate, .85);
  if (!lis.length) return {id: null, junk: true, wait: rnd(9, 16), rate: .5, nada: true};
  let junk = Math.random() < .07 + (rate < .7 ? .1 : 0);
  let id = null;
  if (!junk){ let r = Math.random() * tot; for (const [i, w] of lis){ r -= w; if (r <= 0){ id = i; break; } } id = id || lis[lis.length - 1][0]; }
  return {id, junk, wait: rnd(4, 9) / rate, rate};
}
function rollPeso(f){ const q = Math.pow(Math.random(), 2.5 - .15 * f.r), w = f.a[0] + (f.a[1] - f.a[0]) * q; return f.r >= 3 && Math.random() < .02 ? f.a[1] * (1.02 + Math.random() * .18) : w; }

// --- combate (puro, para poder probarlo)
function newFight(f, w, rod){
  return {f, w, rod, load: w / rod.cap, dist: rnd(.82, 1), T: .3, stam: 1, st: "rest", tt: rnd(1, 1.8), pull: .12, slack: 0, hook: 1, over: 0, t: 0, tel: "", jumpT: 0};
}
function stepFight(x, dt, reel){
  const rv = reel === true ? 1 : reel === false || !reel ? 0 : clamp(+reel, 0, 1.15), d0 = x.dist;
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
  const target = lerp(.05 + .24 * x.pull * (.55 + .45 * lf), .3 + .8 * x.pull * (.55 + .45 * lf), Math.min(1, rv));
  x.T += (target - x.T) * (1 - Math.exp(-3.6 * dt));
  // distancia y cansancio
  x.dist -= x.rod.reel * .1 * (1 - .85 * x.pull * (.6 + .4 * Math.min(lf, 1.4))) * (1 + (1 - x.stam) * .5) * rv * dt;
  x.dist += (.035 + .05 * x.pull) * fr * (.7 + .45 * Math.min(lf, 1.6)) * Math.max(0, 1 - rv) * dt;
  x.stam -= dt * (rv * ((x.T > .42 && x.T < .95 ? .085 : .03) * (x.pull > .3 ? 1.35 : .7)) + (1 - Math.min(1, rv)) * .012);
  x.dist = clamp(x.dist, 0, 1.05); x.stam = clamp(x.stam, 0, 1); x.vd = dt > 0 ? (x.dist - d0) / dt : 0;
  // anzuelo en los saltos
  if (x.st === "jump"){ if (rv > .5) x.hook -= dt * 1.5 * rv; else x.hook = Math.min(1, x.hook + dt * .5); x.jumpT += dt; }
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
  jerk: () => { ruido(.07, .1, 2600); tono(640, .08, "triangle", .06, 1050); }, err: () => tono(220, .25, "sawtooth", .06, 140), coin: () => { tono(1200, .08, "square", .05); setTimeout(() => tono(1600, .14, "square", .05), 70); }
};

// ============================================================ DIBUJO
let cv, cx, W = 360, H = 640, DPR = 1, raf = 0, tPrev = 0, T0 = 0;
const SKY = [
  [["#27345f", "#c96a5c", "#ffcf94"], .5], [["#2b8bd1", "#7cc2ef", "#cdeeff"], .8], [["#2f2556", "#d9573f", "#ffb36a"], .5], [["#030816", "#0a1d3f", "#14356a"], .2]
];
// ---- fotos reales (fondos y caña). Si no cargan, se usa el dibujo de siempre
const LIKE = id => (SPOTS[id] && SPOTS[id].like) || id;
const HZ_FOTO = {rio: .342, pantano: .35, playa: .346, espigon: .347, roca: .34, barco: .366};
const FOTO = {spot: "", img: null, ok: false}, ROD = {img: null, ok: false, tried: false, a: 0};
function cargaFoto(){
  if (!ROD.tried){ ROD.tried = true; const r = new Image(); r.onload = () => { ROD.img = r; ROD.ok = true; }; r.src = "img/jg-cana.webp"; }
  if (!S || FOTO.spot === S.spot) return;
  const sp = S.spot; FOTO.spot = sp; FOTO.ok = false;
  const im = new Image(); im.onload = () => { if (FOTO.spot === sp){ FOTO.img = im; FOTO.ok = true; } }; im.onerror = () => {}; im.src = "img/jg-" + LIKE(sp) + ".jpg";
}
function fotoRect(){
  const im = FOTO.img, sc = Math.max(W / im.width, H / im.height), dw = im.width * sc, dh = im.height * sc, hf = HZ_FOTO[LIKE(S.spot)] || .35;
  const dy = clamp(H * .36 - hf * dh, H - dh, 0);
  return {x: (W - dw) / 2, y: dy, w: dw, h: dh, wy: Math.round(dy + hf * dh)};
}
function geo(){ return {wy: FOTO.ok && FOTO.spot === S.spot ? fotoRect().wy : Math.round(H * .36)}; }
function dibujaFoto(t){
  const r = fotoRect(); cx.drawImage(FOTO.img, r.x, r.y, r.w, r.h);
  // brillos que se mueven sobre el agua
  const wy = r.wy; cx.save(); cx.lineCap = "round";
  for (let i = 0; i < 18; i++){
    const q = (i * .0613 + .04) % 1, y = wy + 14 + (H * .56 - 14) * Math.pow(q, 1.5), sc = (y - wy) / (H * .6), len = 14 + 70 * sc, x = ((i * 97.3 + t * (6 + (i % 5) * 3) * (.4 + sc)) % (W + 120)) - 60;
    cx.strokeStyle = `rgba(255,255,255,${(.05 + .05 * Math.sin(t * 1.3 + i * 2.1)) * (S.tod === 3 ? .4 : 1)})`; cx.lineWidth = .8 + sc * 1.3; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + len, y + Math.sin(t + i) * 1.2); cx.stroke();
  }
  cx.restore();
}
const RTIP = [.395, .049], RPIV = [.80, .97];
function rodGeom(){ const w = W * .8, h = w * ROD.img.height / ROD.img.width; return {w, h, x0: W - w + 8, y0: H - h + 26}; }
function tipFoto(bend, ph){
  const g = rodGeom(); ROD.a = -.07 * bend + .10 * ph + Math.sin(T0 * 1.1) * .004;
  const px = g.x0 + RPIV[0] * g.w, py = g.y0 + RPIV[1] * g.h, tx = g.x0 + RTIP[0] * g.w - px, ty = g.y0 + RTIP[1] * g.h - py, c = Math.cos(ROD.a), sn = Math.sin(ROD.a);
  return [px + tx * c - ty * sn, py + tx * sn + ty * c];
}
function dibujaCanaFoto(){
  const g = rodGeom(), px = g.x0 + RPIV[0] * g.w, py = g.y0 + RPIV[1] * g.h;
  cx.save(); cx.translate(px, py); cx.rotate(ROD.a); cx.drawImage(ROD.img, g.x0 - px, g.y0 - py, g.w, g.h); cx.restore();
}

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
  const s = LIKE(S.spot);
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
  const sp = SPOTS[S.spot], base = sp.fresh ? (S.spot === "rio" ? [38, 118, 122] : [52, 100, 70]) : sp.deep ? [14, 70, 130] : [24, 106, 150];
  const k = [1, 1, .85, .3][S.tod] * (S.wx === 1 || S.wx === 2 ? .85 : 1);
  return base.map(v => Math.round(v * k));
}
const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
// perspectiva: d = 0 (a tus pies) … 1 (lo más lejos). lat = -1 … 1
function proj(d, lat){
  const hy = geo().wy, yN = H * .7, yF = hy + H * .035, y = lerp(yN, yF, Math.pow(clamp(d, 0, 1), .62)), s = (y - hy) / (yN - hy);
  return {x: W / 2 + lat * W * .6 * s, y, s, v: .42 + .58 * Math.pow(s, .8)};
}
function sunX(){ return [W * .78, W * .62, W * .18, W * .75][S.tod]; }

function dibujaAgua(t){
  const hy = geo().wy, c = colAgua(), sp = SPOTS[S.spot], sky = hexRgb(SKY[S.tod][0][2]), night = S.tod === 3;
  const gr = cx.createLinearGradient(0, hy, 0, H);
  gr.addColorStop(0, mixc(sky, c, .5)); gr.addColorStop(.18, mixc(sky, c, .72)); gr.addColorStop(.5, `rgb(${c[0]},${c[1]},${c[2]})`); gr.addColorStop(1, `rgb(${Math.round(c[0] * .6)},${Math.round(c[1] * .62)},${Math.round(c[2] * .68)})`);
  cx.fillStyle = gr; cx.fillRect(0, hy, W, H - hy);
  // fondo visible a tus pies (aguas someras)
  if (!sp.deep && S.spot !== "roca" && S.spot !== "espigon"){
    const fc = S.spot === "playa" ? [196, 176, 130] : S.spot === "pantano" ? [78, 70, 52] : [110, 104, 92], fk = [1, 1, .8, .3][S.tod], g2 = cx.createLinearGradient(0, H * .62, 0, H);
    g2.addColorStop(0, `rgba(${fc[0] * fk | 0},${fc[1] * fk | 0},${fc[2] * fk | 0},0)`); g2.addColorStop(1, `rgba(${fc[0] * fk | 0},${fc[1] * fk | 0},${fc[2] * fk | 0},.5)`); cx.fillStyle = g2; cx.fillRect(0, H * .62, W, H * .38);
  }
  // reflejos del sol / luna
  if (S.wx !== 2){
    const sx = sunX(); cx.fillStyle = night ? "#dfe8ff" : "#fff6d6";
    for (let j = 0; j < 90; j++){
      const z = Math.pow((j * .6180339) % 1, 1.6), y = hy + 3 + (H * .5) * z, s = z * 1.4 + .05, x = sx + Math.sin(j * 12.9 + t * (.7 + (j % 5) * .1)) * (6 + 120 * s) * (.4 + (j % 7) / 9);
      cx.globalAlpha = (night ? .35 : .55) * (.4 + .6 * Math.abs(Math.sin(t * 2 + j))) * (1 - z * .7); cx.fillRect(x, y, 3 + 30 * s, 1 + 1.6 * s);
    }
    cx.globalAlpha = 1;
  }
  // olas en perspectiva
  const amp = S.wx === 3 ? 1.8 : S.wx === 2 ? 1.4 : S.spot === "pantano" ? .3 : sp.fresh ? .6 : 1.2, sea = !sp.fresh;
  for (let i = 1; i <= 30; i++){
    const z = i / 30, y = hy + (H - hy) * Math.pow(z, 2.1), s = (y - hy) / (H - hy);
    cx.strokeStyle = night ? "rgba(170,200,255,1)" : "rgba(255,255,255,1)"; cx.globalAlpha = (.05 + .22 * s) * (S.wx === 0 ? 1 : .75); cx.lineWidth = .6 + 1.8 * s; cx.beginPath();
    for (let x = -10; x <= W + 10; x += 10){ const yy = y + Math.sin(x * (.045 / (.25 + s)) + t * (sea ? 1.2 : .9) + i * 1.7) * amp * (.3 + 3.2 * s) + Math.sin(x * .013 - t * .5 + i) * amp * s * 2; x < 0 ? cx.moveTo(x, yy) : cx.lineTo(x, yy); }
    cx.stroke();
  }
  cx.globalAlpha = 1;
  // corriente (río)
  if (sp.cur){ cx.strokeStyle = "rgba(255,255,255,.2)"; for (let i = 0; i < 22; i++){ const z = ((i * .137) % 1), y = hy + (H - hy) * Math.pow(z, 2), s = z, x = ((t * (14 + 90 * s) + i * 83) % (W + 80)) - 40; cx.lineWidth = .8 + 1.4 * s; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 8 - 46 * s, y + Math.sin(i) * 1.4); cx.stroke(); } }
  // destellos pequeños
  cx.fillStyle = night ? "#cfe0ff" : "#ffffff"; for (let j = 0; j < 150; j++){ const z = Math.pow((j * .7548) % 1, 1.7), y = hy + 6 + (H * .62) * z, s = z * 1.2 + .06, x = ((j * 137.5) % W), a = Math.max(0, Math.sin(t * (1.3 + (j % 7) * .25) + j * 2.1)); if (a < .55) continue; cx.globalAlpha = (a - .55) * (night ? .5 : .85) * (.3 + s); cx.fillRect(x, y, 2 + 9 * s, .8 + 1.2 * s); } cx.globalAlpha = 1;
  // crestas de espuma que llegan a la orilla (mar)
  if (sea && !sp.deep && S.spot !== "roca"){ for (let k = 0; k < 5; k++){ const z = ((t * .075 + k / 5) % 1), y = hy + (H * .83 - hy) * Math.pow(z, 1.7), s = (y - hy) / (H * .83 - hy), xc = (k * 137.7) % W; cx.strokeStyle = "#fff"; cx.globalAlpha = Math.sin(z * Math.PI) * .5; cx.lineWidth = .8 + 2.4 * s; cx.beginPath(); cx.moveTo(xc - 30 - 140 * s, y + 4 * s); cx.quadraticCurveTo(xc, y - 5 * s, xc + 30 + 140 * s, y + 3 * s); cx.stroke(); } cx.globalAlpha = 1; }
  if (sp.deep){ for (let k = 0; k < 7; k++){ const z = ((t * .05 + k / 7) % 1), y = hy + (H * .8 - hy) * Math.pow(z, 1.5), s = (y - hy) / (H * .8 - hy), xc = (k * 191.3) % W; cx.strokeStyle = "#fff"; cx.globalAlpha = Math.sin(z * Math.PI) * .22; cx.lineWidth = 1 + 2 * s; cx.beginPath(); cx.moveTo(xc - 20 - 80 * s, y); cx.quadraticCurveTo(xc, y - 4 * s, xc + 20 + 80 * s, y); cx.stroke(); } cx.globalAlpha = 1; }
}

function reeds(x, y, n, h, t, col, spread){
  cx.strokeStyle = col; cx.lineCap = "round";
  for (let i = 0; i < n; i++){ const bx = x + (i - n / 2) * (spread || 6), lean = Math.sin(t * 1.3 + i * 1.7) * h * .05 + (i % 3 - 1) * h * .1, hh = h * (.55 + .45 * Math.pow(Math.sin(i * 3.1 + x), 2));
    cx.lineWidth = Math.max(1.2, h * .026); cx.beginPath(); cx.moveTo(bx, y); cx.quadraticCurveTo(bx + lean * .3, y - hh * .6, bx + lean, y - hh); cx.stroke(); }
}
function rocaDib(x, y, r, k, seed){
  cx.beginPath(); const n = 8; for (let i = 0; i < n; i++){ const a = i / n * 6.283, rr = r * (.78 + .26 * Math.sin(seed * 7.3 + i * 2.3)); const px = x + Math.cos(a) * rr * 1.15, py = y + Math.sin(a) * rr * .8; i ? cx.lineTo(px, py) : cx.moveTo(px, py); } cx.closePath();
  const g = cx.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, `rgb(${150 * k | 0},${150 * k | 0},${156 * k | 0})`); g.addColorStop(1, `rgb(${70 * k | 0},${72 * k | 0},${78 * k | 0})`); cx.fillStyle = g; cx.fill();
  cx.strokeStyle = "rgba(0,0,0,.25)"; cx.lineWidth = 1; cx.stroke();
}
// primer plano en primera persona según el sitio
function dibujaPrimer(t){
  const fb = H - 215, hy = geo().wy, k = [1, 1, .8, .38][S.tod], R = (r, g, b) => `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`, s = LIKE(S.spot);
  if (s === "rio" || s === "pantano"){
    const wide = s === "pantano";
    for (const side of [-1, 1]){
      const ex = side < 0 ? -30 : W + 30, x0 = W / 2 + side * W * (wide ? .26 : .1), x1 = W / 2 + side * W * (wide ? .95 : .8), y1 = H * .84;
      const g = cx.createLinearGradient(0, hy, 0, y1); g.addColorStop(0, R(36, 70, 44)); g.addColorStop(1, R(wide ? 78 : 92, wide ? 98 : 124, wide ? 50 : 60));
      cx.fillStyle = g; cx.beginPath(); cx.moveTo(ex, hy - 4); cx.lineTo(x0, hy - 2); cx.lineTo(x1, y1); cx.lineTo(ex, y1); cx.fill();
      cx.strokeStyle = R(96, 78, 52); cx.lineWidth = 5; cx.beginPath(); cx.moveTo(x0, hy - 2); cx.lineTo(x1, y1); cx.stroke();
      for (let u = .06; u < 1; u += wide ? .1 : .13){ const px = lerp(x0, x1, u), py = lerp(hy - 2, y1, u), hh = 10 + 90 * u * u; if (px > -40 && px < W + 40) reeds(px, py, 4 + (u * 8 | 0), hh, t + u, R(70, 110, 54), 3 + 7 * u); }
    }
    if (wide){ // nenúfares
      for (let i = 0; i < 12; i++){ const P = proj(.12 + (i * .071) % .85, ((i * .37) % 1.6) - .8); cx.fillStyle = R(52, 120, 62); cx.beginPath(); cx.ellipse(P.x, P.y, 20 * P.v, 6 * P.v + 1, 0, 0, 6.283); cx.fill(); if (i % 4 === 0){ cx.fillStyle = "#f7f1ea"; cx.beginPath(); cx.arc(P.x, P.y - 2 * P.v, 3 * P.v + .5, 0, 7); cx.fill(); } }
      reeds(W * .03, H * .66, 16, H * .42, t, R(86, 104, 48), 8); reeds(W * .97, H * .62, 14, H * .36, t + 2, R(86, 104, 48), 8);
      cx.fillStyle = R(110, 70, 40); for (let i = 0; i < 6; i++){ const bx = W * .03 + (i - 3) * 9, by = H * .66 - H * .34 - (i % 3) * 14; cx.fillRect(bx - 2, by, 4, 20); }
    } else { reeds(W * .02, H * .72, 12, H * .3, t, R(70, 112, 54), 8); }
  } else if (s === "playa"){
    const sg = cx.createLinearGradient(0, fb - 50, 0, H); sg.addColorStop(0, R(170, 145, 100)); sg.addColorStop(.25, R(224, 202, 154)); sg.addColorStop(1, R(240, 222, 178));
    const edge = x => fb - 22 + Math.sin(x * .021 + t * .7) * 6 + Math.sin(x * .06 - t * .9) * 2.5;
    cx.fillStyle = sg; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x <= W; x += 10) cx.lineTo(x, edge(x)); cx.lineTo(W, H); cx.fill();
    cx.strokeStyle = "rgba(255,255,255,.85)"; cx.lineWidth = 3; cx.beginPath(); for (let x = 0; x <= W; x += 10){ const y = edge(x) - 2; x ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke();
    cx.strokeStyle = "rgba(255,255,255,.4)"; cx.lineWidth = 6; cx.beginPath(); for (let x = 0; x <= W; x += 10){ const y = edge(x) - 9 - Math.sin(t * .7) * 3; x ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke();
    cx.fillStyle = R(190, 165, 120); for (let i = 0; i < 40; i++){ cx.fillRect((i * 97.1) % W, fb + (i * 53.7) % (H * .1), 2 + i % 3, 1.5); }
    cx.fillStyle = R(240, 210, 200); for (let i = 0; i < 4; i++){ cx.beginPath(); cx.ellipse(W * (.12 + i * .21), fb + 20 + (i % 2) * 18, 6, 3.5, .3, 0, 7); cx.fill(); }
  } else if (s === "espigon"){
    // escollera a la izquierda
    for (let i = 0; i < 11; i++){ const z = i / 10, y = hy + 6 + (fb - 8 - hy) * Math.pow(z, 1.5), r = 12 + 95 * Math.pow(z, 1.2), x = W * .5 - W * (.1 + .62 * Math.pow(z, 1.1)); rocaDib(x, y, r, k, i); cx.fillStyle = "rgba(70,130,70,.5)"; cx.beginPath(); cx.ellipse(x, y + r * .55, r * 1.1, r * .18, 0, 0, 7); cx.fill(); }
    const g = cx.createLinearGradient(0, fb - 8, 0, H); g.addColorStop(0, R(176, 176, 182)); g.addColorStop(1, R(126, 128, 134)); cx.fillStyle = g; cx.fillRect(0, fb - 8, W, H);
    cx.fillStyle = R(200, 200, 206); cx.fillRect(0, fb - 8, W, 5); cx.fillStyle = "rgba(0,0,0,.3)"; cx.fillRect(0, fb - 3, W, 4);
    cx.strokeStyle = "rgba(0,0,0,.28)"; cx.lineWidth = 1.2; for (let i = -2; i <= 6; i++){ const xs = i * W / 4, xe = W / 2 + (xs - W / 2) * .8; cx.beginPath(); cx.moveTo(xs, H); cx.lineTo(xe, fb + 2); cx.stroke(); } cx.beginPath(); cx.moveTo(0, fb + 50); cx.lineTo(W, fb + 50); cx.stroke();
    cx.fillStyle = R(70, 110, 160); cx.beginPath(); cx.moveTo(W * .08, fb + 20); cx.lineTo(W * .2, fb + 20); cx.lineTo(W * .19, fb + 80); cx.lineTo(W * .09, fb + 80); cx.fill(); cx.fillStyle = R(50, 85, 125); cx.beginPath(); cx.ellipse(W * .14, fb + 20, W * .06, 6, 0, 0, 7); cx.fill();
  } else if (s === "roca"){
    const top = x => fb - 12 + Math.sin(x * .03) * 14 + Math.sin(x * .09 + 1) * 6;
    const g = cx.createLinearGradient(0, H * .6, 0, H); g.addColorStop(0, R(92, 88, 94)); g.addColorStop(1, R(36, 36, 42));
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, H * .36); cx.lineTo(W * .08, H * .42); cx.lineTo(W * .15, H * .55); cx.lineTo(W * .16, H * .72); cx.lineTo(W * .3, top(W * .3)); for (let x = W * .3; x <= W; x += 14) cx.lineTo(x, top(x)); cx.lineTo(W, H); cx.lineTo(0, H); cx.fill();
    cx.fillStyle = "rgba(255,255,255,.1)"; for (let i = 0; i < 10; i++){ cx.beginPath(); cx.ellipse(W * (.05 + i * .1), fb + 20 + (i % 3) * 22, 34, 6, .1, 0, 7); cx.fill(); }
    const sp2 = (Math.sin(t * 1.1) + 1) / 2;
    cx.fillStyle = "rgba(255,255,255," + (.35 + .3 * sp2) + ")"; for (let i = 0; i < 26; i++){ const bx = W * .22 + (i * 41) % (W * .8), by = top(bx) - 4 - sp2 * (6 + (i * 7) % 26); cx.beginPath(); cx.arc(bx, by, 2 + i % 3, 0, 7); cx.fill(); }
    cx.strokeStyle = "rgba(255,255,255,.7)"; cx.lineWidth = 2.5; cx.beginPath(); for (let x = W * .3; x <= W; x += 14){ const y = top(x) - 1; x > W * .3 ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke();
  } else if (s === "barco"){
    const y0 = fb - 6;
    const g = cx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, R(116, 84, 50)); g.addColorStop(1, R(80, 58, 36)); cx.fillStyle = g; cx.fillRect(0, y0 + 10, W, H);
    cx.fillStyle = R(206, 160, 104); cx.beginPath(); cx.moveTo(0, y0 - 4); cx.quadraticCurveTo(W / 2, y0 - 12, W, y0 - 4); cx.lineTo(W, y0 + 12); cx.quadraticCurveTo(W / 2, y0 + 4, 0, y0 + 12); cx.fill();
    cx.fillStyle = R(240, 240, 236); cx.fillRect(0, y0 + 12, W, 7); cx.fillStyle = R(30, 70, 120); cx.fillRect(0, y0 + 19, W, 4);
    cx.strokeStyle = "rgba(0,0,0,.22)"; cx.lineWidth = 1; for (let x = 0; x < W; x += 26){ cx.beginPath(); cx.moveTo(x, y0 + 24); cx.lineTo(x - 10, H); cx.stroke(); }
    cx.fillStyle = R(170, 172, 178); cx.fillRect(W * .1, y0 - 18, 9, 22); cx.fillStyle = R(110, 112, 118); cx.fillRect(W * .1 - 3, y0 - 20, 15, 4);
  }
}

// ---- caña, carrete y manos (vista en primera persona)
let reelAng = 0;
const GRIP = () => [W * .79, H - 118];
function rodTipPos(bend, ph){ if (ROD.ok) return tipFoto(bend, ph); const sw = Math.sin(T0 * 1.1) * 1.6; return [W * .6 + bend * -34 + ph * 46 + sw, H * .3 + bend * 40 - ph * 30]; }
function rodPt(tip, bend, tt){ const g = GRIP(), cxp = (g[0] + tip[0]) / 2 + bend * 8, cyp = (g[1] + tip[1]) / 2 + 12 + bend * 36, u = 1 - tt; return [u * u * g[0] + 2 * u * tt * cxp + tt * tt * tip[0], u * u * g[1] + 2 * u * tt * cyp + tt * tt * tip[1]]; }
function dibujaCana(tip, bend){
  if (ROD.ok) return dibujaCanaFoto();
  const k = [1, 1, .85, .5][S.tod], c = (r, g, b) => `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
  let prev = rodPt(tip, bend, 0); cx.lineCap = "round";
  for (let i = 1; i <= 30; i++){ const tt = i / 30, p = rodPt(tip, bend, tt); cx.strokeStyle = tt < .26 ? c(150, 110, 62) : tt < .34 ? c(40, 40, 46) : c(26, 28, 34); cx.lineWidth = 11 * (1 - tt) + 1.7 * tt; cx.beginPath(); cx.moveTo(prev[0], prev[1]); cx.lineTo(p[0], p[1]); cx.stroke(); prev = p; }
  cx.strokeStyle = "rgba(255,255,255,.22)"; cx.lineWidth = 1.2; cx.beginPath(); for (let i = 6; i <= 30; i++){ const p = rodPt(tip, bend, i / 30); i === 6 ? cx.moveTo(p[0] - 2, p[1]) : cx.lineTo(p[0] - 1.5 * (1 - i / 30), p[1]); } cx.stroke();
  cx.strokeStyle = c(190, 190, 196); cx.lineWidth = 1.4; for (const tt of [.4, .6, .8]){ const p = rodPt(tip, bend, tt), r = 5.5 * (1 - tt) + 2; cx.beginPath(); cx.arc(p[0] - 2, p[1] + 1, r, 0, 7); cx.stroke(); }
  // carrete
  const rp = rodPt(tip, bend, .2); cx.fillStyle = c(150, 154, 162); cx.beginPath(); cx.ellipse(rp[0] + 8, rp[1] + 10, 21, 17, .4, 0, 7); cx.fill(); cx.fillStyle = c(88, 92, 100); cx.beginPath(); cx.ellipse(rp[0] + 8, rp[1] + 10, 13, 10, .4, 0, 7); cx.fill();
  cx.fillStyle = c(210, 60, 50); cx.beginPath(); cx.ellipse(rp[0] + 8, rp[1] + 10, 6, 5, .4, 0, 7); cx.fill();
  const hx = rp[0] + 8 + Math.cos(reelAng) * 24, hy = rp[1] + 10 + Math.sin(reelAng) * 20; cx.strokeStyle = c(60, 62, 70); cx.lineWidth = 3.4; cx.beginPath(); cx.moveTo(rp[0] + 8, rp[1] + 10); cx.lineTo(hx, hy); cx.stroke(); cx.fillStyle = c(240, 138, 36); cx.beginPath(); cx.arc(hx, hy, 6, 0, 7); cx.fill();
  // manos
  const p1 = rodPt(tip, bend, .1), p2 = rodPt(tip, bend, .42);
  const sleeveG = (x0, y0, x1, y1) => { const q = cx.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, c(62, 88, 116)); q.addColorStop(.5, c(40, 62, 86)); q.addColorStop(1, c(20, 32, 46)); return q; };
  const hand = (hx, hy, rot, big) => {
    cx.save(); cx.translate(hx, hy); cx.rotate(rot);
    const sg = cx.createRadialGradient(-6, -8, 3, 0, 0, 34 * big); sg.addColorStop(0, c(238, 192, 156)); sg.addColorStop(.7, c(205, 154, 118)); sg.addColorStop(1, c(150, 104, 76));
    cx.fillStyle = "rgba(0,0,0,.25)"; cx.beginPath(); cx.ellipse(3, 6, 26 * big, 17 * big, 0, 0, 7); cx.fill();
    cx.fillStyle = sg; cx.beginPath(); cx.ellipse(0, 0, 25 * big, 17 * big, 0, 0, 7); cx.fill();
    for (let i = 0; i < 4; i++){ const fx = -15 * big + i * 9.5 * big, fg = cx.createLinearGradient(fx - 5, 0, fx + 5, 0); fg.addColorStop(0, c(222, 172, 136)); fg.addColorStop(.6, c(200, 150, 114)); fg.addColorStop(1, c(150, 106, 78)); cx.fillStyle = fg; cx.beginPath(); cx.ellipse(fx, -9 * big, 5.4 * big, 10 * big, .08, 0, 7); cx.fill(); cx.strokeStyle = "rgba(90,50,30,.35)"; cx.lineWidth = 1; cx.stroke(); }
    cx.fillStyle = c(206, 156, 120); cx.beginPath(); cx.ellipse(23 * big, -2 * big, 9 * big, 6 * big, -.5, 0, 7); cx.fill(); cx.strokeStyle = "rgba(90,50,30,.35)"; cx.stroke();
    cx.restore();
  };
  cx.fillStyle = sleeveG(p1[0], p1[1], p1[0] + 90, H); cx.beginPath(); cx.moveTo(p1[0] + 26, p1[1] + 22); cx.lineTo(W + 40, p1[1] + 40); cx.lineTo(W + 40, H + 30); cx.lineTo(p1[0] - 6, H + 30); cx.fill();
  cx.strokeStyle = "rgba(0,0,0,.28)"; cx.lineWidth = 1.5; for (let i = 0; i < 3; i++){ cx.beginPath(); cx.moveTo(p1[0] + 30 + i * 22, p1[1] + 50 + i * 18); cx.quadraticCurveTo(p1[0] + 70 + i * 22, p1[1] + 62 + i * 18, p1[0] + 104 + i * 22, p1[1] + 124 + i * 18); cx.stroke(); }
  cx.strokeStyle = c(78, 106, 136); cx.lineWidth = 9; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(p1[0] - 2, p1[1] + 24); cx.lineTo(p1[0] + 32, p1[1] + 32); cx.stroke();
  hand(p1[0] + 4, p1[1] + 4, .5, 1);
  cx.fillStyle = sleeveG(p2[0] - 30, p2[1], p2[0] + 10, H); cx.beginPath(); cx.moveTo(p2[0] - 34, p2[1] + 20); cx.lineTo(p2[0] + 22, p2[1] + 24); cx.lineTo(p2[0] - 10, H + 30); cx.lineTo(W * .1, H + 30); cx.fill();
  cx.strokeStyle = c(78, 106, 136); cx.lineWidth = 8; cx.beginPath(); cx.moveTo(p2[0] - 24, p2[1] + 22); cx.lineTo(p2[0] + 14, p2[1] + 26); cx.stroke();
  hand(p2[0] - 2, p2[1] + 6, .3, .92);
}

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
function salpica(x, y, n, v, sc){ sc = sc || 1; for (let i = 0; i < n; i++) parts.push({x, y, y0: y + 3, vx: rnd(-1, 1) * (v || 60), vy: -rnd(.6, 1.4) * (v || 60) * 1.4, l: rnd(.5, 1), a: 1, sc}); rings.push({x, y, r: 2 * sc, l: 1, sc}); }
function dibujaParts(dt){
  for (const p of parts){ p.vy += 360 * dt * (p.sc || 1); p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 1.4; }
  parts = parts.filter(p => p.l > 0 && p.y < (p.y0 || 9999));
  cx.fillStyle = "rgba(255,255,255,.85)"; for (const p of parts){ cx.globalAlpha = clamp(p.l, 0, 1); cx.beginPath(); cx.arc(p.x, p.y, 1 + 1.6 * (p.sc || 1), 0, 7); cx.fill(); } cx.globalAlpha = 1;
  for (const r of rings){ r.r += 34 * (r.sc || 1) * dt; r.l -= dt * 1.1; } rings = rings.filter(r => r.l > 0);
  cx.strokeStyle = "#fff"; for (const r of rings){ cx.lineWidth = 1 + .5 * (r.sc || 1); cx.globalAlpha = clamp(r.l, 0, 1) * .6; cx.beginPath(); cx.ellipse(r.x, r.y + 1, r.r, r.r * .26, 0, 0, 7); cx.stroke(); } cx.globalAlpha = 1;
}
function dibujaLluvia(t){
  if (S.wx !== 2) return; cx.strokeStyle = "rgba(200,220,255,.4)"; cx.lineWidth = 1;
  for (let i = 0; i < 80; i++){ const x = (i * 53.3 + t * 90) % (W + 40) - 20, y = ((i * 37.7) + t * 560) % (H * .95); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 5, y + 14); cx.stroke(); }
  for (let i = 0; i < 26; i++){ const z = ((t * 1.6 + i * .37) % 1), y = geo().wy + (H * .6) * Math.pow((i * .0381 + .05) % 1, 1.8), s = (y - geo().wy) / (H * .6); cx.globalAlpha = (1 - z) * .5; cx.beginPath(); cx.ellipse((i * 131.7) % W, y, (3 + 14 * s) * z, (1 + 4 * s) * z, 0, 0, 7); cx.stroke(); } cx.globalAlpha = 1;
}

// ============================================================ JUEGO (estados)
let GS = null, FL = null, ambient = [], msgT = 0, uiHidden = false;
function inicioSesion(){
  S.wx = Math.random() < .45 ? 0 : Math.random() < .5 ? 1 : Math.random() < .6 ? 2 : 3; S.tide = Math.floor(Math.random() * 4);
}
function resetEstado(){ GS = {m: "idle", t: 0, pw: 0, pdir: 1, bx: 0, d: .5, zone: 1, bite: null, shadow: null, nib: [], hint: false, win: 1.25, fish: null}; FL = null; if (!S.wx && S.wx !== 0) inicioSesion(); montaAmbiente(); }
function montaAmbiente(){
  const sp = SPOTS[S.spot], ids = Object.keys(sp.fish); ambient = [];
  for (let i = 0; i < 9; i++){ const f = FISH[pick(ids)]; ambient.push({f, d: rnd(.12, 1), lat: rnd(-.9, .9), v: rnd(.02, .06) * (Math.random() < .5 ? -1 : 1), hd: Math.random() < .5 ? 0 : Math.PI, sz: rnd(.7, 1.2) * Math.min(1.6, .55 + tallaPx(f.a[1] * .1, f) / 70), ph: rnd(0, 6)}); }
  ambient.forEach(a => a.hd = a.v > 0 ? 0 : Math.PI);
}
function msg(t, cls, ms){ const m = $("jgMsg"); m.textContent = t; m.className = "jg-msg show " + (cls || ""); msgT = ms || 1.6; }
function ocultaMsg(){ const m = $("jgMsg"); if (m) m.className = "jg-msg"; }

function lanzar(power){
  const g = geo(), rod = RODS[S.rod]; GS.d = clamp(power * rod.range, .06, 1); GS.zone = GS.d < .34 ? 0 : GS.d < .67 ? 1 : 2; GS.lat = rnd(-.28, .28);
  GS.m = "vuelo"; GS.t = 0; S.st.casts++;
}
// ---- eging: hundir el egi, tirones (jerks) y recoger entre ellos
function egMode(){ const b = BAITS[curBait()]; return !!(b && b.eg && !SPOTS[S.spot].fresh); }
function empiezaEging(){
  GS.m = "eg"; GS.t = 0; GS.hint = false; GS.kick = 0; GS.egOn = true; GS.nib = []; GS.shadow = null; GS.sh = null;
  GS.bite = rollBite(S.spot, curBait(), GS.zone, S.tod, S.wx, S.tide);
  if (GS.bite.id){ const f = FISH[GS.bite.id]; GS.sh = {f, w: rollPeso(f), side: Math.random() < .5 ? -1 : 1}; }
  GS.eg = {ph: "sink", sink: 2.6 + GS.zone * 1.1 + rnd(0, .6), sT: 0, jk: 0, since: 9, ok: false, good: 0, hs: 0, hc: 0, sp: 0, need: Math.max(2, 2 + (Math.random() * 3 | 0) - (S.tod >= 2 ? 1 : 0))};
  const PB = proj(GS.d, GS.lat); salpica(PB.x, PB.y, 10, 55, PB.v); SND.splash(); ruido(.08, .05, 3000);
  msg("Deja hundir el egi…", "", 2.4); uiMain();
}
function jerk(){
  const e = GS.eg; if (GS.m !== "eg" || !e) return;
  if (e.ph !== "jerk"){ msg("Espera: aún se está hundiendo", "", 1.2); return; }
  e.since = 0; e.jk++; e.ok = false; GS.kick = 1; GS.d = Math.max(.05, GS.d - .012); SND.jerk();
  const P = proj(GS.d, GS.lat); salpica(P.x, P.y, 3, 30, P.v); anillo(P.x, P.y, P.v); try { navigator.vibrate && navigator.vibrate(18); } catch (_) {}
  if (e.jk > 4){ e.jk = 0; msg("¡Demasiados tirones! Haz 2 o 3 y deja que caiga", "bad", 2); }
}
function picadaEg(){
  const b = GS.bite;
  if (b.junk){ GS.m = "bite"; GS.t = 0; GS.winT = 1.6; uiMain(); msg("¡Algo pica!", "warn", 1.2); SND.ping(); }
  else { GS.m = "bite"; GS.t = 0; GS.winT = GS.win; uiMain(); msg("¡PICA! ¡CLAVA!", "warn", GS.win); SND.ping(); try { navigator.vibrate && navigator.vibrate(140); } catch (e) {} const PB = proj(GS.d, GS.lat); salpica(PB.x, PB.y, 8, 50, PB.v); }
}
function stepEg(dt){
  const e = GS.eg; GS.kick = Math.max(0, GS.kick - dt * 2.4);
  if (e.ph === "sink"){
    e.sT += dt; const h = Math.ceil(e.sink - e.sT);
    if (e.sT >= e.sink){ e.ph = "jerk"; e.since = 9; msg("¡En el fondo! Da 2 o 3 TIRONES, para y deja que caiga", "", 3.6); SND.ping(); uiMain(); }
    else if (h !== e.hs){ e.hs = h; uiMain(); }
    return;
  }
  if (performance.now() - WH.last > 90) WH.rv *= Math.max(0, 1 - dt * 9);
  const sp = clamp(WH.rv, 0, 1.2); e.sp = sp; GS.d = Math.max(0, GS.d - sp * dt * .05);
  if (sp > .15 && Math.random() < dt * 16 * sp) SND.tick();
  e.since += dt; e.hc -= dt;
  if (e.since < 9){
    if (e.since > 1 && sp > .7 && e.hc <= 0){ e.hc = 4; msg("Recoges muy rápido: deja que se hunda", "", 2); }
    if (e.jk >= 2 && e.since > .8 && e.since < 2.8 && sp < .6) e.ok = true;
    if (e.ok && e.since >= 1.3){
      e.ok = false; e.jk = 0; e.good++;
      if (e.good >= e.need){ picadaEg(); return; }
      msg(e.good === e.need - 1 ? "¡Algo se acerca…! Otro tirón" : "¡Buen ritmo!", "", 1.4); tono(660, .08, "triangle", .05);
    }
    if (e.since > 3.6){ e.jk = 0; e.since = 9; e.ok = false; msg("Se ha quedado quieto: ¡dale otro tirón!", "", 2); }
  }
  if (GS.d <= .06){ recoger(); msg("Ya lo tienes junto a ti, sin picada. Vuelve a lanzar", "", 2.6); }
}
function empiezaEspera(){
  if (egMode()) return empiezaEging();
  GS.egOn = false;
  GS.m = "wait"; GS.t = 0; GS.hint = false;
  GS.bite = rollBite(S.spot, curBait(), GS.zone, S.tod, S.wx, S.tide);
  GS.nib = GS.bite.junk ? [] : [GS.bite.wait - 2.4, GS.bite.wait - 1.2].filter(v => v > 1);
  GS.shadow = null;
  if (GS.bite.id){ const f = FISH[GS.bite.id]; GS.sh = {f, w: rollPeso(f), side: Math.random() < .5 ? -1 : 1}; }
  const PB = proj(GS.d, GS.lat); salpica(PB.x, PB.y, 10, 55, PB.v); SND.splash(); ruido(.08, .05, 3000);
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
  const f = FISH[b.id], w = GS.sh.w; FL = newFight(f, w, RODS[S.rod]); FL.reel = 0; WH.rv = 0; WH.key = false;
  GS.m = "fight"; GS.t = 0; ocultaMsg(); SND.ping(); uiMain();
  const cl = w / RODS[S.rod].cap; msg(w < f.a[0] + (f.a[1] - f.a[0]) * .15 ? "¡Pieza pequeña!" : w > f.a[0] + (f.a[1] - f.a[0]) * .6 ? "¡Es ENORME!" : "¡Buena pieza!", "", 1.6);
  if ((S.hw || 0) < 4){ S.hw = (S.hw || 0) + 1; guardar(); setTimeout(() => { if (GS && GS.m === "fight") msg("Gira la rueda ↻ para recoger. Si tira fuerte, suéltala y deja que saque hilo", "", 3.6); }, 1700); }
}
function finLucha(res){
  const f = FL.f;
  if (res === "win"){ GS.m = "land"; GS.t = 0; SND.win(); salpica(FL.fx, geo().wy, 16, 80); ocultaMsg(); return; }
  const m = {snap: "¡Se rompió el sedal! Suelta la rueda cuando tire", slack: "Sedal flojo: se soltó el pez", off: "Se soltó del anzuelo al saltar. ¡Suelta la rueda cuando salte!", lost: "El pez se llevó todo el sedal"}[res];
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
  ganaXp(xp); guardar(); head(); subeRank();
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
#jgc,#jgWc{position:absolute;inset:0;width:100%;height:100%;display:block}.jg-card canvas{position:static;display:block;margin:0 auto}
#jg button{font-family:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.jg-top{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:8px;padding:calc(8px + var(--st,0px)) 10px 8px;background:linear-gradient(rgba(3,12,18,.78),transparent);z-index:3}
.jg-ic{flex:none;width:40px;height:40px;border-radius:12px;border:1px solid rgba(43,192,208,.5);background:rgba(8,34,48,.75);color:#fff;font-size:19px;cursor:pointer}
.jg-lv{flex:1;min-width:0}.jg-lv b{font-size:14px;display:block;text-shadow:0 1px 3px #000}.jg-lv i{display:block;height:7px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden;margin-top:3px}.jg-lv u{display:block;height:100%;width:0;background:linear-gradient(90deg,#2bc0d0,#f08a24);text-decoration:none;transition:width .4s}
.jg-co{flex:none;background:rgba(8,34,48,.75);border:1px solid rgba(240,138,36,.55);border-radius:14px;padding:6px 11px;font-size:15px}
.jg-cond{position:absolute;top:calc(58px + var(--st,0px));left:0;right:0;text-align:center;font-size:12.5px;z-index:2;text-shadow:0 1px 3px #000;pointer-events:none;opacity:.95}
.jg-cond span{background:rgba(3,12,18,.55);border-radius:12px;padding:3px 10px;display:inline-block;margin:0 2px}
.jg-msg{position:absolute;left:12px;right:12px;top:30%;text-align:center;font-weight:800;font-size:22px;text-shadow:0 2px 8px #000,0 0 18px #000;opacity:0;transition:opacity .2s;pointer-events:none;z-index:4}
.jg-msg.show{opacity:1}.jg-msg.bad{color:#ff8a80}.jg-msg.warn{color:#ffd166;font-size:30px;letter-spacing:.04em}.jg-msg.big{color:#fff;font-size:34px}
.jg-bar{position:absolute;left:0;right:0;bottom:0;padding:26px 12px calc(10px + var(--sb,0px));background:linear-gradient(transparent,rgba(3,12,18,.5) 30%,rgba(3,12,18,.78));z-index:3}
.jg-chips{display:flex;gap:7px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:none;touch-action:pan-x}.jg-chips::-webkit-scrollbar{display:none}
.jg-chip{flex:none;border:1.5px solid rgba(43,192,208,.45);background:rgba(8,34,48,.8);color:#fff;border-radius:14px;padding:6px 10px;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:5px}
.jg-chip.on{border-color:#f08a24;background:rgba(240,138,36,.25);box-shadow:0 0 10px rgba(240,138,36,.4)}.jg-chip small{opacity:.8}
.jg-main{display:block;width:100%;border:0;border-radius:20px;padding:17px 10px;font-size:21px;font-weight:800;letter-spacing:.05em;color:#3a2000;background:linear-gradient(135deg,#f08a24,#ffc16a);box-shadow:0 6px 18px rgba(240,138,36,.4);cursor:pointer;touch-action:none}
.jg-main.on{transform:scale(.98);filter:brightness(1.1)}.jg-main.bad{background:linear-gradient(135deg,#ff6b5e,#ff9a8a);color:#3a0904;animation:jgp .35s infinite alternate}.jg-main.or{background:linear-gradient(135deg,#f08a24,#ffc16a);color:#3a2000}
.jg-main.sm{font-size:16px;padding:13px 10px;background:rgba(8,34,48,.85);color:#fff;border:1.5px solid rgba(43,192,208,.5);box-shadow:none}
@keyframes jgp{from{transform:scale(1)}to{transform:scale(1.04)}}
.jg-wheel{display:none;position:absolute;left:50%;bottom:calc(6px + var(--sb,0px));width:176px;height:176px;margin-left:-88px;touch-action:none;z-index:4}.jg-wheel canvas{width:100%;height:100%;display:block}
.jg-nav{display:flex;gap:5px;margin-top:9px}.jg-nav button{flex:1;min-width:0;white-space:nowrap;border:1px solid rgba(43,192,208,.35);background:rgba(8,34,48,.8);color:#cfeaf0;border-radius:13px;padding:9px 1px;font-size:11.5px;cursor:pointer}
.jg-nav.off{visibility:hidden;pointer-events:none}
.jg-pan{position:absolute;inset:0;z-index:10;background:#04121b;overflow-y:auto;padding:calc(12px + var(--st,0px)) 14px calc(24px + var(--sb,0px));touch-action:pan-y}
.jg-pan.hidden{display:none}
.jg-ph{display:flex;align-items:center;gap:10px;margin-bottom:12px}.jg-ph h2{flex:1;font-size:21px;margin:0}
.jg-card{border:1px solid rgba(43,192,208,.3);background:rgba(15,53,71,.65);border-radius:16px;padding:12px;margin-bottom:10px}
.jg-card>b{display:block;font-size:15.5px;margin-bottom:3px}.jg-card>small{display:block;opacity:.85;font-size:13px;line-height:1.4}
.jg-card.on{border-color:#f08a24;box-shadow:0 0 14px rgba(240,138,36,.3)}.jg-card.lock{opacity:.5}
.jg-r{display:flex;align-items:center;gap:10px}.jg-r>div{flex:1;min-width:0}.jg-r b{display:block;font-size:15.5px}.jg-r small{display:block;opacity:.8;font-size:12.5px;line-height:1.35}
.jg-btn{border:0;border-radius:12px;padding:10px 14px;font-weight:700;font-size:14px;color:#3a2000;background:linear-gradient(135deg,#f08a24,#ffc16a);cursor:pointer;flex:none}
.jg-btn.or{background:linear-gradient(135deg,#f08a24,#ffc16a);color:#3a2000}.jg-btn.gh{background:rgba(255,255,255,.12);color:#fff}.jg-btn:disabled{opacity:.4}.jg-btn.w{width:100%;margin-top:8px;padding:13px;font-size:16px}
.jg-tabs{display:flex;gap:8px;margin-bottom:10px}.jg-tabs button{flex:1;border:1px solid rgba(43,192,208,.4);background:rgba(8,34,48,.8);color:#fff;border-radius:12px;padding:10px;font-weight:700;cursor:pointer}.jg-tabs button.on{background:#f08a24;border-color:#f08a24;color:#3a2000}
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
<div class="jg-bar"><div class="jg-chips" id="jgChips"></div><button class="jg-main" id="jgMain">LANZAR</button><div class="jg-wheel" id="jgWheel"><canvas id="jgWc" width="352" height="352"></canvas></div><div class="jg-nav" id="jgNav"><button data-a="spot">📍 Sitio</button><button data-a="shop">🛒 Tienda</button><button data-a="book">📖 Libro</button><button data-a="daily">🎯 Retos</button><button data-a="rank">🏆 Ranking</button></div></div>
<div class="jg-pan hidden" id="jgPan"></div>`;
  document.body.appendChild(d);
  cv = $("jgc"); cx = cv.getContext("2d");
  $("jgX").onclick = () => window.__jgBack ? window.__jgBack() : api.back();
  $("jgSnd").onclick = () => { S.snd = !S.snd; $("jgSnd").textContent = S.snd ? "🔊" : "🔇"; guardar(); };
  $("jgNav").onclick = e => { const a = e.target.closest("button"); if (a) panel(a.dataset.a); };
  const mb = $("jgMain"), dn = e => { e.preventDefault(); mainDown(); mb.classList.add("on"); }, up = e => { e.preventDefault(); mainUp(); mb.classList.remove("on"); };
  mb.addEventListener("pointerdown", dn); mb.addEventListener("pointerup", up); mb.addEventListener("pointercancel", up); mb.addEventListener("pointerleave", e => { if (mb.classList.contains("on")) up(e); }); mb.addEventListener("contextmenu", e => e.preventDefault());
  const wh = $("jgWheel"), angOf = e => { const b = wh.getBoundingClientRect(); return Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)); };
  wh.addEventListener("pointerdown", e => { e.preventDefault(); audio(); try { wh.setPointerCapture(e.pointerId); } catch (_) {} WH.a = angOf(e); WH.t = performance.now(); WH.on = true; });
  wh.addEventListener("pointermove", e => { if (!WH.on) return; const a = angOf(e), now = performance.now(); let da = a - WH.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; const dts = Math.max(.008, (now - WH.t) / 1000); WH.a = a; WH.t = now; reelAng += da;
    const inst = clamp(da / dts / (2 * Math.PI * 1.5), -1, 1.3); WH.rv = lerp(WH.rv, Math.max(0, inst), .45); WH.last = now; });
  const wup = e => { WH.on = false; };
  wh.addEventListener("pointerup", wup); wh.addEventListener("pointercancel", wup); wh.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("keydown", teclaDown); document.addEventListener("keyup", teclaUp);
  window.addEventListener("resize", ajusta); document.addEventListener("visibilitychange", () => { if (document.hidden) parar(); else if (api.isOpen()) arranca(); });
}
function teclaDown(e){ if (!api.isOpen() || e.repeat) return; if (e.code === "Space"){ e.preventDefault(); if (!$("jgPan").classList.contains("hidden")) return; mainDown(); $("jgMain").classList.add("on"); } else if (e.key === "Escape") api.back(); }
function teclaUp(e){ if (!api.isOpen()) return; if (e.code === "Space"){ e.preventDefault(); mainUp(); $("jgMain").classList.remove("on"); } }

const WH = {rv: 0, key: false, on: false, a: 0, t: 0, last: 0};
function dibujaRueda(){
  const c = $("jgWc"); if (!c) return; const g = c.getContext("2d"), n = 352, m = n / 2;
  g.clearRect(0, 0, n, n); g.save(); g.translate(m, m);
  // sombra y aro metálico
  g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.arc(4, 8, 160, 0, 7); g.fill();
  let rg = g.createLinearGradient(-150, -150, 150, 150); rg.addColorStop(0, "#e9edf2"); rg.addColorStop(.35, "#8d95a1"); rg.addColorStop(.6, "#d3d8df"); rg.addColorStop(1, "#5d646f");
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 160, 0, 7); g.fill();
  g.fillStyle = "#1b2430"; g.beginPath(); g.arc(0, 0, 144, 0, 7); g.fill();
  g.save(); g.rotate(reelAng);
  // muescas del borde
  g.strokeStyle = "rgba(190,200,215,.55)"; g.lineWidth = 3; for (let i = 0; i < 36; i++){ g.rotate(Math.PI / 18); g.beginPath(); g.moveTo(0, 130); g.lineTo(0, i % 3 ? 138 : 144); g.stroke(); }
  // carrete (bobina) con radios
  let sg = g.createRadialGradient(-20, -20, 8, 0, 0, 120); sg.addColorStop(0, "#7a8494"); sg.addColorStop(1, "#303a48"); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill();
  g.fillStyle = "#151b25"; for (let i = 0; i < 5; i++){ g.save(); g.rotate(i * 1.2566); g.beginPath(); g.moveTo(24, -20); g.lineTo(98, -34); g.arc(0, 0, 100, -.33, .33); g.lineTo(24, 20); g.closePath(); g.fill(); g.restore(); }
  // hilo enrollado
  g.strokeStyle = "rgba(240,240,225,.5)"; g.lineWidth = 2; for (let r = 104; r < 116; r += 3){ g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  // manivela
  g.rotate(0); g.fillStyle = "#c8ced8"; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.fillStyle = "#e2392b"; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill();
  g.strokeStyle = "#aab2c0"; g.lineWidth = 15; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(92, 0); g.stroke(); g.strokeStyle = "#e9edf3"; g.lineWidth = 6; g.beginPath(); g.moveTo(8, -2); g.lineTo(88, -2); g.stroke();
  const kg2 = g.createRadialGradient(94, -6, 3, 100, 0, 24); kg2.addColorStop(0, "#ffc16a"); kg2.addColorStop(1, "#d9731a"); g.fillStyle = kg2; g.beginPath(); g.arc(100, 0, 22, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; g.stroke();
  g.restore();
  // flecha de giro
  if (FL && FL.reel < .15){ g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.arc(0, 0, 70, -2.6, -.5); g.stroke(); g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.moveTo(Math.cos(-.5) * 70 + 14, Math.sin(-.5) * 70 + 4); g.lineTo(Math.cos(-.5) * 70 - 12, Math.sin(-.5) * 70 - 12); g.lineTo(Math.cos(-.5) * 70 - 6, Math.sin(-.5) * 70 + 14); g.fill(); }
  g.restore();
}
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
  const mb = $("jgMain"), m = GS.m, wl = $("jgWheel"), egj = m === "eg" && GS.eg && GS.eg.ph === "jerk"; mb.className = "jg-main"; mb.style.cssText = ""; wl.style.cssText = ""; wl.style.display = m === "fight" || egj ? "block" : "none"; mb.style.visibility = m === "fight" ? "hidden" : "";
  if (egj){ wl.style.left = "auto"; wl.style.right = "4px"; wl.style.marginLeft = "0"; wl.style.width = "150px"; wl.style.height = "150px"; mb.style.width = "47%"; mb.style.padding = "44px 6px"; mb.style.marginBottom = "18px"; } $("jgNav").classList.toggle("off", m !== "idle"); $("jgChips").style.visibility = m === "idle" ? "" : "hidden";
  if (m === "idle") mb.textContent = "MANTÉN PARA LANZAR";
  else if (m === "charge") { mb.textContent = "SUELTA PARA LANZAR"; mb.classList.add("or"); }
  else if (m === "wait") mb.textContent = "CLAVAR";
  else if (m === "eg") { if (egj){ mb.textContent = "⚡ JERK"; mb.classList.add("or"); } else { mb.textContent = "HUNDIENDO… " + Math.max(1, GS.eg.hs || 1) + " s"; mb.classList.add("sm"); } }
  else if (m === "bite") { mb.textContent = "¡CLAVAR!"; mb.classList.add("bad"); }
  else if (m === "fight") { mb.textContent = "MANTÉN: CARRETE"; mb.classList.add("or"); }
  else { mb.textContent = "…"; mb.classList.add("sm"); }
  if (m === "wait"){ mb.classList.add("sm"); mb.textContent = "CLAVAR"; }
  $("jgRec") || null;
}
let esperaBtn = null;
function mainDown(){
  if (!$("jgPan").classList.contains("hidden") || !GS) return; audio();
  if (GS.m === "idle"){ GS.m = "charge"; GS.pw = 0; GS.pdir = 1; uiMain(); }
  else if (GS.m === "wait" || GS.m === "bite") ferrar();
  else if (GS.m === "eg") jerk();
  else if (GS.m === "fight" && FL) { WH.key = true; }
}
function mainUp(){
  if (!GS) return;
  if (GS.m === "charge") lanzar(Math.max(.12, GS.pw));
  else if (GS.m === "fight" && FL) WH.key = false;
}

// ============================================================ PANELES
function panel(a){
  const p = $("jgPan"); p.classList.remove("hidden");
  if (a === "spot") pSitio(); else if (a === "shop") pTienda("rods"); else if (a === "book") pLibro(); else if (a === "daily") pRetos(); else if (a === "help") pAyuda(); else if (a === "rank") pRank("sc");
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
const cebosDe = f => Object.entries(f.b).filter(([k]) => BAITS[k]).sort((x, y) => y[1] - x[1]);
function pLibro(){
  const tot = Object.keys(FISH).length, got = Object.keys(S.book).length;
  let h = hdr("📖 Libro de capturas") + `<div class="jg-card"><b>${got} de ${tot} especies</b><div class="jg-pbar"><i style="width:${100 * got / tot}%"></i></div><small>Pescadas: ${S.st.catches} · Soltadas: ${S.st.rel} · Total: ${kg(S.st.kg)} · ♻️ Basura: ${S.st.junk || 0}</small></div>`;
  for (const id of NSP){ const s = SPOTS[id]; h += `<h3 style="margin:14px 2px 8px;font-size:15px">${s.em} ${esc(s.n)}</h3><div class="jg-grid">`;
    for (const fid in s.fish){ const f = FISH[fid], b = S.book[fid];
      h += `<div class="jg-card" ${b ? `onclick="LPG.ficha('${fid}')" style="cursor:pointer"` : ""}><canvas width="120" height="60" data-f="${fid}" data-s="${b ? 0 : 1}" style="width:100%;height:54px"></canvas><b style="font-size:13.5px;display:block">${b ? esc(f.n) : "???"}</b><small style="opacity:.75;font-size:11.5px">${b ? "Récord " + kg(b.best) + " · ×" + b.n : "Aún sin capturar"}</small>${b ? `<div style="font-size:15px;margin-top:3px;letter-spacing:2px" title="Cebos">${cebosDe(f).map(([k]) => BAITS[k].em).join(" ")}</div>` : ""}</div>`; }
    h += "</div>"; }
  $("jgPan").innerHTML = h; $("jgPan").querySelectorAll("canvas[data-f]").forEach(c => { const f = FISH[c.dataset.f], g = c.getContext("2d"); pez(g, 60, 30, 78, f, 1, 0, 1, c.dataset.s === "1" ? "#102a38" : null); });
}
function pFicha(fid){
  const f = FISH[fid], b = S.book[fid] || {n: 0, best: 0, rel: 0};
  $("jgPan").innerHTML = hdr(esc(f.n)) + `<div class="jg-card jg-res"><canvas width="360" height="150"></canvas><div class="sc">${esc(f.sc)}</div><div class="kg">${kg(b.best)}</div><div>${"★".repeat(f.r)}${"☆".repeat(4 - f.r)} · Pescadas ×${b.n} · Soltadas ×${b.rel}</div>` +
    (f.prot ? `<span class="jg-tag bad">⚠ Especie protegida o regulada</span>` : "") + (f.min ? `<span class="jg-tag">📏 Talla mínima ~${kg(f.min)}</span>` : "") + `<p class="jg-tip">${esc(f.tip)}</p><div style="text-align:left;margin-top:10px"><b>🎣 Cebos con los que pica</b>${(() => { const l = cebosDe(f), m = l.length ? l[0][1] : 1; return l.map(([k, w]) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,.08)"><span>${BAITS[k].em} ${esc(BAITS[k].n)}</span><span>${w >= m * .75 ? "⭐⭐⭐ Muy bueno" : w >= m * .4 ? "⭐⭐ Bueno" : "⭐ Regular"}</span></div>`).join(""); })()}</div></div><button class="jg-btn w" onclick="LPG.panel('book')">‹ Volver al libro</button>`;
  const c = $("jgPan").querySelector("canvas"), g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, "#2a8fd6"); gr.addColorStop(1, "#0e4b6e"); g.fillStyle = gr; g.fillRect(0, 0, 360, 150); pez(g, 180, 78, Math.min(250, tallaPx(b.best || f.a[0], f) * 2.2), f, 1, 0, 1);
}
// ---- copia de seguridad en la cuenta (el progreso te sigue a cualquier móvil o dirección web)
let nubeT = 0, nubeOk = false;
function miUid(){ try { return hayRank() ? firebase.auth().currentUser.uid : null; } catch (e) { return null; } }
async function subeNube(fuerza){
  const u = miUid(); if (!u || !nubeOk) return; const now = Date.now(); if (!fuerza && now - nubeT < 20000) return; nubeT = now;
  try { S.uid = u; await db.collection("users").doc(u).collection("game").doc("save").set({d: JSON.stringify(S), sc: cumXp(), t: now}); } catch (e) {}
}
async function bajaNube(){
  const u = miUid(); if (!u) return;
  try {
    const d = await db.collection("users").doc(u).collection("game").doc("save").get(), loc = cumXp(), mio = !S.uid || S.uid === u;
    if (d.exists){
      const c = d.data(), j = JSON.parse(c.d);
      if (!mio || (c.sc || 0) > loc){ S = Object.assign(nuevo(), j); S.uid = u; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} nubeOk = true;
        if ($("jg") && !$("jg").classList.contains("hidden")){ if (!SPOTS[S.spot]) S.spot = "rio"; inicioSesion(); resetEstado(); head(); chips(); uiMain(); $("jgSnd").textContent = S.snd ? "🔊" : "🔇"; daily(); toast("Progreso recuperado de tu cuenta ☁️"); }
        return; }
    } else if (!mio){ S = nuevo(); S.uid = u; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if ($("jg")){ inicioSesion(); resetEstado(); head(); chips(); uiMain(); daily(); } }
    S.uid = u; nubeOk = true; subeNube(true);
  } catch (e) { nubeOk = false; }
}
// ---- clasificación general (compartida entre todos los jugadores)
let rkT = 0, rkNom = null;
function cumXp(){ let t = S.xp; for (let l = 1; l < S.lvl; l++) t += NIVEL_XP(l); return t; }
function hayRank(){ try { return typeof usaFB !== "undefined" && usaFB && firebase.auth().currentUser; } catch (e) { return false; } }
async function subeRank(fuerza){
  if (!hayRank()) return; const now = Date.now(); if (!fuerza && now - rkT < 25000) return; rkT = now;
  try {
    const U = firebase.auth().currentUser;
    if (rkNom === null){ const d = await db.collection("users").doc(U.uid).get(); rkNom = d.exists && d.data().n ? String(d.data().n).slice(0, 30) : "Pescador"; }
    let best = 0, bn = ""; for (const id in S.book){ if (FISH[id] && S.book[id].best > best){ best = S.book[id].best; bn = FISH[id].n; } }
    await db.collection("ranking").doc(U.uid).set({uid: U.uid, n: rkNom, lvl: S.lvl, sc: cumXp(), kg: Math.round((S.st.kg || 0) * 10) / 10, best: Math.round(best * 100) / 100, bn, sp: Object.keys(S.book).length, t: Date.now()}, {merge: true});
  } catch (e) {}
}
async function pRank(tab){
  const T = {sc: ["🏆 General", "sc"], best: ["🐟 Mejor pieza", "best"], sp: ["📖 Especies", "sp"]};
  const tabs = `<div class="jg-tabs">` + Object.keys(T).map(k => `<button class="${tab === k ? "on" : ""}" onclick="LPG.rank('${k}')">${T[k][0]}</button>`).join("") + `</div>`;
  $("jgPan").innerHTML = hdr("🏆 Clasificación") + tabs + `<div class="jg-card" style="text-align:center">Cargando…</div>`;
  if (!hayRank()){ $("jgPan").innerHTML = hdr("🏆 Clasificación") + `<div class="jg-card"><b>Necesitas iniciar sesión</b><small>Entra en tu cuenta de El Picadón para aparecer en la clasificación.</small></div>`; return; }
  const my = firebase.auth().currentUser.uid;
  try {
    await subeRank(true);
    const q = await db.collection("ranking").orderBy(T[tab][1], "desc").limit(50).get(), L = q.docs.map(d => d.data());
    const N = v => { const x = Number(v); return isFinite(x) && x > 0 ? x : 0; };
    const val = r => tab === "sc" ? `Nivel ${Math.floor(N(r.lvl))}<small style="display:block;opacity:.7">${N(r.sc).toLocaleString("es-ES")} XP</small>` : tab === "best" ? `${kg(N(r.best))}<small style="display:block;opacity:.7">${esc(r.bn || "")}</small>` : `${Math.floor(N(r.sp))} / ${Object.keys(FISH).length}`;
    let h = hdr("🏆 Clasificación") + tabs, mi = L.findIndex(r => r.uid === my);
    h += `<div class="jg-card" style="text-align:center">${mi >= 0 ? `Vas el <b style="font-size:20px">nº ${mi + 1}</b> de ${L.length >= 50 ? "50+" : L.length} jugadores` : "Aún no estás entre los 50 primeros. ¡Sigue pescando!"}</div>`;
    if (!L.length) h += `<div class="jg-card">Todavía no hay nadie. ¡Sé el primero!</div>`;
    L.forEach((r, i) => { const m = ["🥇", "🥈", "🥉"][i] || (i + 1) + "º";
      h += `<div class="jg-card${r.uid === my ? " on" : ""}"><div class="jg-r"><span style="font-size:${i < 3 ? 28 : 16}px;min-width:38px;text-align:center">${m}</span><div><b>${esc(r.n || "Pescador")}${r.uid === my ? " (tú)" : ""}</b><small>Nivel ${Math.floor(N(r.lvl))} · ${kg(N(r.kg))} pescados</small></div><span style="margin-left:auto;text-align:right;font-weight:700">${val(r)}</span></div></div>`; });
    $("jgPan").innerHTML = h;
  } catch (e) { $("jgPan").innerHTML = hdr("🏆 Clasificación") + `<div class="jg-card"><b>No se pudo cargar</b><small>${esc(e.code === "permission-denied" ? "Falta publicar las reglas nuevas en Firebase." : e.message)}</small></div>`; }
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
<div class="jg-card"><b>3 · ¡Clava!</b><small>Cuando el flotador se hunda y salga “¡PICA!”, pulsa “Clavar” rápido. Si lo haces antes de tiempo, se asusta.</small></div>
<div class="jg-card"><b>4 · Cansa al pez con la rueda</b><small>Gira la rueda con el dedo (↻ en el sentido de las agujas del reloj) para recoger: cuanto más rápido giras, más tensión. Si el pez tira fuerte, <b>suelta la rueda y deja que saque hilo</b>; cuando se calme, vuelve a recoger. Si la tensión llega a rojo, se rompe el sedal; si el hilo va flojo mucho rato, se escapa. Los peces grandes sacan mucho hilo: ahí está la maña del pescador.</small></div>
<div class="jg-card"><b>🦑 Calamares con egi</b><small>En el mar, con el <b>egi</b> (cómpralo en la tienda): lánzalo y <b>deja que se hunda</b>. Cuando salga ⚡ JERK, da <b>2 o 3 tirones</b> seguidos y <b>para</b> un segundo: ahí es cuando ataca el calamar. Mientras, gira la rueda <b>despacio</b> para recoger. Si recoges muy rápido o no haces pausas, no pica. De noche pican más.</small></div>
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
  if (window.celebra){ const nv0 = novedades(S.lvl); window.celebra([{em: "🎣", k: "¡SUBES DE NIVEL!", t: "Nivel " + S.lvl, x: (nv0.length ? nv0.join(" · ") + " · " : "") + "Premio: 🪙 " + 40 * S.lvl}]); head(); return; }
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
  const dt = clamp((now - tPrev) / 1000, 0, .05); tPrev = now; T0 += dt; raf = requestAnimationFrame(frame); try { update(dt); draw(dt); } catch (e) { window.__jgErr = e; try { cx.restore(); } catch (_) {} }
}
function update(dt){
  if (!GS) return; GS.t += dt;
  if (msgT > 0){ msgT -= dt; if (msgT <= 0) ocultaMsg(); }
  const g = geo();
  if (GS.m === "charge"){ GS.pw += GS.pdir * dt * .9; if (GS.pw >= 1){ GS.pw = 1; GS.pdir = -1; } if (GS.pw <= 0){ GS.pw = 0; GS.pdir = 1; } }
  else if (GS.m === "vuelo"){ if (GS.t >= .65) empiezaEspera(); }
  else if (GS.m === "eg" && GS.eg) stepEg(dt);
  else if (GS.m === "wait"){
    const b = GS.bite;
    if (GS.t >= b.wait){ if (b.nada){ consume(); GS.m = "idle"; GS.sh = null; SND.err(); msg("Aquí no pica nada con este cebo. Prueba con otro", "bad", 3.2); uiMain(); } else if (b.junk){ GS.m = "bite"; GS.t = 0; GS.winT = 1.6; uiMain(); msg("¡Algo pica!", "warn", 1.2); SND.ping(); } else { GS.m = "bite"; GS.t = 0; GS.winT = GS.win; uiMain(); msg("¡PICA!", "warn", GS.win); SND.ping(); try { navigator.vibrate && navigator.vibrate(140); } catch (e) {} { const PB = proj(GS.d, GS.lat); salpica(PB.x, PB.y, 6, 40, PB.v); } } }
    else if (GS.t > 16 && !GS.hint){ GS.hint = true; msg("No pica… prueba otro cebo, otra distancia o otra hora", "", 3); }
    else if (GS.t > 28){ recoger(); msg("Nada por aquí. Recoge y vuelve a lanzar", "", 2.2); }
    for (const n of GS.nib) if (GS.t >= n && GS.t < n + dt){ { const PB = proj(GS.d, GS.lat); salpica(PB.x, PB.y, 3, 25, PB.v); anillo(PB.x, PB.y, PB.v); } tono(520, .05, "sine", .03); }
  }
  else if (GS.m === "bite"){ if (GS.t >= GS.winT){ consume(); GS.m = "idle"; GS.sh = null; msg("Se llevó el cebo…", "bad", 1.8); SND.err(); uiMain(); } }
  else if (GS.m === "basura"){ if (GS.t >= .9){ GS.m = "idle"; GS.sh = null; S.coins += 10; S.st.junk = (S.st.junk || 0) + 1; ganaXp(20); guardar(); head(); msg(`Has sacado ${GS.junk[0]} ${GS.junk[1]}: ¡el agua te lo agradece! +20 XP · 🪙 +10 · ♻️ ${S.st.junk} recogidas`, "", 3.2); uiMain(); } }
  else if (GS.m === "fight" && FL){
    if (performance.now() - WH.last > 90) WH.rv *= Math.max(0, 1 - dt * 9); FL.reel = Math.max(WH.rv, WH.key ? .85 : 0);
    const prev = FL.st, res = stepFight(FL, dt, FL.reel);
    if (FL.tel && !FL._tm){ FL._tm = 1; msg(FL.tel === "salta" ? "¡SALTA! ¡SUELTA LA RUEDA!" : "¡TIRA! ¡SUELTA LA RUEDA!", "warn", .6); tono(300, .12, "sawtooth", .05); }
    if (!FL.tel) FL._tm = 0;
    if (FL.reel > .15 && Math.random() < dt * 16 * FL.reel) SND.tick(); if (FL.vd > .02 && Math.random() < dt * 90 * Math.min(1, FL.vd * 6)) tono(2000 + Math.random() * 400, .025, "square", .02);
    if (FL.st === "jump" && prev !== "jump"){ salpica(FL.px || W / 2, (FL.py || H * .5) + 4, 12, 80, FL.pv || .6); SND.splash(); }
    if (res) finLucha(res);
  }
  else if (GS.m === "land"){ if (GS.t >= 1.1){ GS.m = "result"; uiMain(); resultado(); } }
  // peces ambientales
  for (const a of ambient){ a.lat += a.v * dt; a.ph += dt * 6; if (a.lat < -.95) { a.v = Math.abs(a.v); a.hd = 0; } if (a.lat > .95) { a.v = -Math.abs(a.v); a.hd = Math.PI; } }
  if ((GS.m === "fight" && FL) || (GS.m === "eg" && GS.eg && GS.eg.ph === "jerk")){ if (FL && GS.m === "fight" && FL.vd > 0) reelAng -= Math.min(30, FL.vd * 60) * dt; if (WH.key) reelAng += 12 * dt; dibujaRueda(); }
}
function pezTop(c, x, y, len, f, ang, ph, al, sil){
  const k = f.sh; c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = al == null ? 1 : al;
  if (k === "raya" || k === "pulpo" || k === "calamar" || k === "largo"){ pez(c, 0, 0, len, f, 1, ph, 1, sil); c.restore(); return; }
  const L = len / 2, w = len * (f.h || .2) * (k === "plano" ? 1.1 : k === "siluro" ? .75 : .42), col = sil ? [sil, sil, sil] : f.c, N = 14;
  const prof = u => w * Math.pow(Math.sin(Math.PI * (u * .86 + .07)), .75) * (k === "siluro" ? 1.15 - u * .6 : 1 - u * .35);
  const off = u => Math.sin(ph - u * 4.2) * w * .7 * u;
  const body = sc => { c.beginPath(); for (let i = 0; i <= N; i++){ const u = i / N; const px = L - u * len * .82, py = off(u) - prof(u) * sc; i ? c.lineTo(px, py) : c.moveTo(px, py); } for (let i = N; i >= 0; i--){ const u = i / N; c.lineTo(L - u * len * .82, off(u) + prof(u) * sc); } c.closePath(); };
  // cola
  const tx = -L * .64, ty = off(1); c.fillStyle = sil ? col[0] : col[2]; c.beginPath(); c.moveTo(tx + 2, ty); c.lineTo(tx - len * .2, ty - w * 1.15 + Math.sin(ph) * 2); c.lineTo(tx - len * .12, ty + Math.sin(ph) * 1.5); c.lineTo(tx - len * .2, ty + w * 1.15 + Math.sin(ph) * 2); c.closePath(); c.fill();
  if (!sil){ c.fillStyle = col[2]; c.globalAlpha *= .85; for (const sd of [-1, 1]){ c.beginPath(); c.ellipse(L * .28, off(.35) + sd * (prof(.35) + len * .03), len * .075, len * .028, sd * (.6 + Math.sin(ph * 1.2) * .25), 0, 7); c.fill(); } c.globalAlpha = al == null ? 1 : al; }
  if (sil) c.fillStyle = col[0]; else { const gg = c.createLinearGradient(0, -w, 0, w), e1 = mixc(hexRgb(col[1]), hexRgb(col[0]), .45), e0 = mixc(hexRgb(col[0]), [0, 0, 0], .25); gg.addColorStop(0, e1); gg.addColorStop(.28, col[0]); gg.addColorStop(.5, e0); gg.addColorStop(.72, col[0]); gg.addColorStop(1, e1); c.fillStyle = gg; }
  body(1); c.fill();
  if (!sil){ c.fillStyle = col[1]; c.globalAlpha *= .28; body(.38); c.fill(); c.globalAlpha = al == null ? 1 : al; c.strokeStyle = "rgba(0,0,0,.2)"; c.lineWidth = Math.max(1, len * .014); c.beginPath(); for (let i = 1; i < N; i++){ const u = i / N, px = L - u * len * .82; i > 1 ? c.lineTo(px, off(u)) : c.moveTo(px, off(u)); } c.stroke();
    c.fillStyle = "#101418"; for (const sd of [-1, 1]){ c.beginPath(); c.arc(L * .72, sd * prof(.1) * .62, Math.max(1.3, len * .026), 0, 7); c.fill(); }
    if (f.n === "Trucha común" || f.n === "Perca"){ c.fillStyle = f.n === "Perca" ? "rgba(0,0,0,.28)" : "#a02a2a"; for (let i = 0; i < 7; i++){ c.beginPath(); c.arc(L * .5 - i * len * .09, (i % 2 ? .4 : -.4) * prof(i / 9 + .1), Math.max(1, len * .014), 0, 7); c.fill(); } } }
  c.restore();
}
function anillo(x, y, sc){ rings.push({x, y, r: 2 * sc, l: 1, sc}); }

function draw(dt){
  cx.clearRect(0, 0, W, H); const g = geo(), t = T0, hy = g.wy;
  const rock = LIKE(S.spot) === "barco" ? Math.sin(t * .9) * .012 : S.wx === 3 ? Math.sin(t * 1.5) * .003 : 0;
  cx.save(); if (rock){ cx.translate(W / 2, H * .6); cx.rotate(rock); cx.scale(1.04, 1.04); cx.translate(-W / 2, -H * .6); }
  cargaFoto(); const FT = FOTO.ok && FOTO.spot === S.spot;
  if (FT) dibujaFoto(t); else { dibujaFondo(t); dibujaAgua(t); }
  // peces que nadan (siluetas vistas desde arriba)
  const prof = SPOTS[S.spot].deep ? .07 : .17;
  for (const a of ambient){ if (FT && a.d > .5) continue; const P = proj(a.d, a.lat); pezTop(cx, P.x, P.y, 46 * a.sz * P.v, a.f, a.hd, a.ph, prof, "#06202d"); }
  if (!FT) dibujaPrimer(t);
  let bend = 0, ph = 0, tip;
  const fm = GS.m;
  if (fm === "eg") ph = -GS.kick * .45; else if (fm === "charge") ph = GS.pw * .9; else if (fm === "vuelo"){ const q = GS.t; ph = q < .18 ? lerp(.8, -.9, q / .18) : -.9 * Math.max(0, 1 - (q - .18) / .5); }
  if (fm === "fight" && FL) bend = clamp(FL.T, 0, 1.2); else if (fm === "bite") bend = .45 + Math.sin(T0 * 28) * .1; else if (fm === "wait") bend = .12; else if (fm === "eg") bend = .14 + GS.kick * .7;
  tip = rodTipPos(bend, ph);
  const B = proj(GS.d || .5, GS.lat || 0);
  if (fm === "idle" || fm === "charge") { cx.strokeStyle = "rgba(255,255,255,.8)"; cx.lineWidth = 1.1; cx.beginPath(); cx.moveTo(tip[0], tip[1]); cx.quadraticCurveTo(tip[0] - 3, tip[1] + 30, tip[0] - 5 + Math.sin(T0 * 2) * 3, tip[1] + 64); cx.stroke(); cx.fillStyle = "#cfd3d8"; cx.fillRect(tip[0] - 6 + Math.sin(T0 * 2) * 3, tip[1] + 62, 2, 5); }
  // sombra del pez que se acerca
  if (fm === "wait" && GS.sh && !GS.bite.junk){
    const p = clamp((GS.t - (GS.bite.wait - 3.6)) / 3.4, 0, 1);
    if (p > 0){ const pe = 1 - p, P = proj(clamp(GS.d + pe * .2, 0, 1), clamp(GS.lat + GS.sh.side * (.1 + pe * .85), -1.1, 1.1)), dx = B.x - P.x, dy = B.y + 4 - P.y, big = tallaPx(GS.sh.w, GS.sh.f) * P.v * 1.25;
      pezTop(cx, P.x, P.y, big, GS.sh.f, Math.atan2(dy, dx) + Math.sin(T0 * 3) * .12, T0 * 8, .5 * Math.min(1, p * 2.4), "#04141d"); }
  }
  if (fm === "eg" && GS.sh && !GS.bite.junk && GS.eg.good >= 1){
    const p = clamp(GS.eg.good / GS.eg.need, .2, 1) * (.75 + .25 * Math.min(1, GS.eg.since / 1.2)), pe = 1 - p, P = proj(clamp(GS.d + pe * .2, 0, 1), clamp(GS.lat + GS.sh.side * (.1 + pe * .85), -1.1, 1.1)), dx = B.x - P.x, dy = B.y + 4 - P.y, big = tallaPx(GS.sh.w, GS.sh.f) * P.v * 1.25;
    pezTop(cx, P.x, P.y, big, GS.sh.f, Math.atan2(dy, dx) + Math.sin(T0 * 3) * .12, T0 * 8, .5 * Math.min(1, p * 2.4), "#04141d");
  }
  if (fm === "bite" && GS.sh && !GS.bite.junk) pezTop(cx, B.x + 3 * B.v, B.y + 8 * B.v, tallaPx(GS.sh.w, GS.sh.f) * B.v * 1.25, GS.sh.f, -1.5 + Math.sin(T0 * 12) * .5, T0 * 16, .6, "#04141d");
  if (fm === "vuelo"){ const q = clamp((GS.t - .12) / .53, 0, 1), P = B, x = lerp(tip[0], P.x, q), y = lerp(tip[1], P.y, q) - Math.sin(q * Math.PI) * H * .13, s = lerp(1.1, P.v, q);
    if (GS.t > .12){ linea(tip, [x, y], .3, "rgba(255,255,255,.8)"); boya(x, y, 0, false, s); } }
  else if (fm === "eg" && GS.eg){
    const e = GS.eg, sink = e.ph === "sink" ? clamp(e.sT / e.sink, 0, 1) : 1, k = GS.kick, y = B.y + 3 * B.v - k * 15 * B.v;
    if (e.ph === "sink" && Math.random() < dt * 2) anillo(B.x, B.y, B.v * .8);
    linea(tip, [B.x, y - 2 * B.v], e.ph === "sink" ? .6 - .35 * sink : .1 + (1 - Math.min(1, k)) * .14, "rgba(255,255,255,.8)");
    egiDib(B.x, y, B.v, sink, k);
  }
  else if (fm === "wait" || fm === "bite" || fm === "basura"){
    let dip = 0; if (fm === "wait") for (const n of GS.nib){ const e = GS.t - n; if (e >= 0 && e < .35) dip = Math.sin(e / .35 * Math.PI) * 4; }
    if (fm === "bite") dip = 7 + Math.sin(T0 * 30) * 2; if (fm === "basura") dip = 4 + Math.sin(T0 * 12) * 3;
    const bob = Math.sin(T0 * 2.2 + 1) * .9 * B.v;
    cx.save(); cx.globalAlpha = .28; cx.fillStyle = "#fff"; cx.beginPath(); cx.ellipse(B.x, B.y + 1, 9 * B.v + 2, 2.6 * B.v + .5, 0, 0, 7); cx.fill(); cx.restore();
    linea(tip, [B.x, B.y + dip * B.v - 4 * B.v], .15 + (fm === "wait" ? .12 : 0), "rgba(255,255,255,.8)"); if (GS.egOn) egiDib(B.x, B.y + dip * B.v + bob + 3 * B.v, B.v, .5, 0); else boya(B.x, B.y + dip * B.v + bob, dip, fm === "bite", B.v);
  }
  else if (fm === "fight" && FL){
    const D = clamp(GS.d * FL.dist, 0, 1), run = FL.st === "run", jump = FL.st === "jump", amp = run ? .5 : jump ? .3 : .16, fq = run ? 2.3 : 1.1;
    const lat = GS.lat * clamp(FL.dist, 0, 1) + Math.sin(FL.t * fq + 1) * amp * (.35 + .65 * (1 - Math.min(1, FL.dist * .8))), dl = Math.cos(FL.t * fq + 1) * amp * fq;
    const P = proj(D, clamp(lat, -1.15, 1.15)), len = tallaPx(FL.w, FL.f) * P.v * 1.2, col = FL.T > 1 ? "#ff5a4a" : FL.T > .8 ? "#ffd166" : "rgba(255,255,255,.9)";
    FL.px = P.x; FL.py = P.y; FL.pv = P.v;
    if (jump){
      const q = clamp(FL.jumpT / .7, 0, 1), jy = P.y - Math.sin(q * Math.PI) * H * .11 * (.5 + .5 * P.v), dir = dl > 0 ? 1 : -1; FL.py = jy;
      cx.save(); cx.translate(P.x, jy - len * .2); cx.rotate((q - .5) * 1.7 * dir); pez(cx, 0, 0, len * 1.1, FL.f, dir, T0 * 24, 1); cx.restore();
      cx.fillStyle = "rgba(0,0,0,.22)"; cx.beginPath(); cx.ellipse(P.x, P.y + 2, len * .3, len * .08, 0, 0, 7); cx.fill();
    } else {
      if (run){ cx.strokeStyle = "rgba(255,255,255,.55)"; cx.lineWidth = 1.5; const a2 = -Math.PI / 2 + clamp(dl * .35, -.9, .9); for (const sd of [-1, 1]){ cx.beginPath(); cx.moveTo(P.x - Math.cos(a2) * len * .3, P.y - Math.sin(a2) * len * .3); cx.lineTo(P.x - Math.cos(a2 + sd * .35) * len * 1.2, P.y - Math.sin(a2 + sd * .35) * len * 1.2 * .5); cx.stroke(); } if (Math.random() < dt * 8) anillo(P.x, P.y + 2, P.v); }
      pezTop(cx, P.x, P.y, len, FL.f, -Math.PI / 2 + clamp(dl * .35, -.9, .9) + Math.sin(T0 * (run ? 16 : 6)) * (run ? .22 : .08), T0 * (run ? 22 : 10), FL.stam < .3 ? 1 : .86);
      if (FL.reel && Math.random() < dt * 5) anillo(P.x, P.y + 2, P.v * .8);
    }
    linea(tip, [P.x, P.y - (jump ? 0 : 3 * P.v)], 1 - clamp(FL.T / .8, 0, 1), col, FL.T);
    FL.fx = P.x;
  }
  else if (fm === "land" || fm === "result"){
    const p = clamp(GS.t / 1.1, 0, 1), e = p * p * (3 - 2 * p), s = tallaPx(FL.w, FL.f), x0 = FL.px || W / 2, y0 = FL.py || H * .5, x1 = W / 2, y1 = H * .5;
    const x = lerp(x0, x1, e) + Math.sin(T0 * 5) * 10 * e, y = lerp(y0, y1, e) - Math.sin(p * Math.PI) * 50, len = lerp(s * (FL.pv || .6) * 1.2, Math.min(W * .78, s * 3.1), e);
    cx.save(); cx.translate(x, y); cx.rotate(Math.sin(T0 * 7) * .12 * e); pez(cx, 0, 0, len, FL.f, -1, T0 * 18, 1); cx.restore();
    linea(tip, [x + len * .46, y + 2], .3, "rgba(255,255,255,.9)");
    if (Math.random() < .5 && p > .3) parts.push({x: x + rnd(-len / 3, len / 3), y: y + len * .1, vx: rnd(-20, 20), vy: rnd(0, 40), l: .7, a: 1, y0: H * 2});
  }
  dibujaCana(tip, bend);
  dibujaParts(dt); dibujaLluvia(t);
  cx.restore();
  // bruma del horizonte y destello del sol
  if (!FT) { const hz = cx.createLinearGradient(0, hy - 26, 0, hy + 44), sk = hexRgb(SKY[S.tod][0][2]); hz.addColorStop(0, `rgba(${sk[0]},${sk[1]},${sk[2]},0)`); hz.addColorStop(.5, `rgba(${sk[0]},${sk[1]},${sk[2]},${S.wx === 2 ? .5 : .32})`); hz.addColorStop(1, `rgba(${sk[0]},${sk[1]},${sk[2]},0)`); cx.fillStyle = hz; cx.fillRect(0, hy - 26, W, 70); }
  if (!FT && S.tod !== 3 && S.wx !== 2){ const sx = sunX(), sy = S.tod === 1 ? 70 : hy - 38, al = S.wx === 0 ? 1 : .5; cx.globalCompositeOperation = "lighter";
    const sg = cx.createRadialGradient(sx, sy, 0, sx, sy, W * .75); sg.addColorStop(0, `rgba(255,236,190,${.45 * al})`); sg.addColorStop(.2, `rgba(255,210,140,${.16 * al})`); sg.addColorStop(1, "rgba(255,200,120,0)"); cx.fillStyle = sg; cx.fillRect(0, 0, W, H);
    for (const [q, rr, a] of [[.35, 14, .1], [.6, 24, .07], [.9, 10, .09], [1.25, 30, .05]]){ const fx = lerp(sx, W / 2, q), fy = lerp(sy, H * .55, q); cx.fillStyle = `rgba(255,230,180,${a * al})`; cx.beginPath(); cx.arc(fx, fy, rr, 0, 7); cx.fill(); }
    cx.globalCompositeOperation = "source-over"; }
  // ambiente de cámara
  if (FT){
    if (S.tod === 3){ cx.fillStyle = "rgba(3,10,30,.34)"; cx.fillRect(0, 0, W, H); } else if (S.tod === 1){ cx.fillStyle = "rgba(150,205,255,.13)"; cx.fillRect(0, 0, W, H); } else if (S.tod === 0){ cx.fillStyle = "rgba(255,170,190,.07)"; cx.fillRect(0, 0, W, H); }
    if (S.wx === 1 || S.wx === 2){ cx.fillStyle = S.wx === 2 ? "rgba(120,135,150,.34)" : "rgba(150,160,172,.2)"; cx.fillRect(0, 0, W, H); }
  }
  if (S.tod === 3){ cx.fillStyle = "rgba(2,8,20,.26)"; cx.fillRect(0, 0, W, H); } else if (S.tod === 0 || S.tod === 2){ cx.fillStyle = S.tod === 0 ? "rgba(255,150,100,.08)" : "rgba(255,110,60,.1)"; cx.fillRect(0, 0, W, H); }
  const vg = cx.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .35, W / 2, H * .5, Math.max(W, H) * .78); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.4)"); cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
  if (GS.m === "charge") medidor(GS.pw); else if (GS.m === "fight" && FL) medidorTension(FL);
  if (S.wx === 2){ cx.fillStyle = "rgba(210,225,245,.5)"; for (let i = 0; i < 9; i++){ const x = (i * 71.3) % W, y = H * .08 + (i * 93.1) % (H * .5); cx.beginPath(); cx.ellipse(x, y + ((T0 * 6 + i * 7) % 20), 2.2, 3.4, 0, 0, 7); cx.fill(); } }
}
function linea(a, b, sag, col, T){
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + sag * 26; cx.strokeStyle = col || "rgba(255,255,255,.85)"; cx.lineWidth = T > .8 ? 1.7 : 1.1; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.quadraticCurveTo(mx, my, b[0], b[1]); cx.stroke();
}
function egiDib(x, y, sc, sink, kick){
  const s = Math.max(.45, sc * 1.35), a = lerp(1, .5, sink || 0), ang = -.5 + (kick || 0) * -.9 + Math.sin(T0 * 2.6) * .06;
  cx.save(); cx.translate(x, y); cx.rotate(ang); cx.globalAlpha = a;
  cx.fillStyle = "rgba(0,0,0,.2)"; cx.beginPath(); cx.ellipse(2 * s, 9 * s, 9 * s, 2.4 * s, 0, 0, 7); cx.fill();
  cx.strokeStyle = "#ffd8a8"; cx.lineWidth = Math.max(1, 1.2 * s); cx.lineCap = "round"; for (let i = -1; i <= 1; i++){ cx.beginPath(); cx.moveTo(-8 * s, i * 2 * s); cx.lineTo(-15 * s, i * 4.2 * s + Math.sin(T0 * 7 + i) * 1.4 * s); cx.stroke(); }
  const g = cx.createLinearGradient(0, -5 * s, 0, 5 * s); g.addColorStop(0, "#ff8fb8"); g.addColorStop(.55, "#ff5a8c"); g.addColorStop(1, "#c93a6a"); cx.fillStyle = g; cx.beginPath(); cx.ellipse(0, 0, 10 * s, 4.6 * s, 0, 0, 7); cx.fill();
  cx.fillStyle = "rgba(255,255,255,.45)"; cx.beginPath(); cx.ellipse(-1 * s, -2 * s, 6 * s, 1.2 * s, 0, 0, 7); cx.fill();
  cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(6 * s, -1 * s, 1.9 * s, 0, 7); cx.fill(); cx.fillStyle = "#111"; cx.beginPath(); cx.arc(6.5 * s, -1 * s, 1 * s, 0, 7); cx.fill();
  cx.strokeStyle = "#cfd3d8"; cx.lineWidth = Math.max(.8, .9 * s); cx.beginPath(); cx.moveTo(10 * s, 1 * s); cx.lineTo(13 * s, 3 * s); cx.stroke();
  cx.restore();
}
function boya(x, y, dip, bite, sc){
  sc = Math.max(.55, sc || 1) * 1.15; const night = S.tod === 3;
  if (night){ const gl = cx.createRadialGradient(x, y - 6 * sc, 1, x, y - 6 * sc, 24 * sc); gl.addColorStop(0, "rgba(120,255,140,.85)"); gl.addColorStop(1, "rgba(120,255,140,0)"); cx.fillStyle = gl; cx.fillRect(x - 26 * sc, y - 32 * sc, 52 * sc, 52 * sc); }
  cx.fillStyle = "#f2f2ee"; cx.beginPath(); cx.ellipse(x, y - 3 * sc, 4.6 * sc, 7 * sc, 0, 0, 7); cx.fill(); cx.fillStyle = bite ? "#ff3b30" : "#e53935"; cx.beginPath(); cx.ellipse(x, y - 8 * sc, 4.6 * sc, 4 * sc, 0, Math.PI, 0); cx.fill(); cx.fillStyle = "#222"; cx.fillRect(x - .8 * sc, y - 15 * sc, 1.6 * sc, 7 * sc);
  if (dip > 5 && Math.random() < .2) salpica(x, y + 2, 2, 24 * sc, sc);
}
function medidor(pw){
  const w = 220, x = W / 2 - w / 2, y = H - 222; cx.fillStyle = "rgba(0,0,0,.6)"; cx.fillRect(x - 4, y - 4, w + 8, 18); cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(x, y, w, 10);
  const zs = [["#2bc0d0", 0], ["#7ee37e", .34], ["#f08a24", .67]]; zs.forEach(([c, a], i) => { cx.fillStyle = c; cx.globalAlpha = .3; cx.fillRect(x + a * w, y, (i === 2 ? 1 - a : .33) * w, 10); }); cx.globalAlpha = 1;
  cx.fillStyle = "#fff"; cx.fillRect(x, y, w * pw, 10); cx.font = "700 11px sans-serif"; cx.textAlign = "center"; cx.fillText("CERCA", x + w * .17, y - 8); cx.fillText("MEDIO", x + w * .5, y - 8); cx.fillText("LEJOS", x + w * .83, y - 8); cx.textAlign = "left";
}
function medidorTension(f){
  const x = W - 36, top = 150, h = Math.min(190, H * .28), tmax = 1.2;
  cx.fillStyle = "rgba(0,0,0,.5)"; cx.fillRect(x - 8, top - 22, 30, h + 44);
  const seg = (a, b, c) => { cx.fillStyle = c; cx.fillRect(x, top + h * (1 - b / tmax), 14, h * ((b - a) / tmax)); };
  seg(0, .12, "#6b7a99"); seg(.12, .42, "#2f7a5a"); seg(.42, .8, "#4cd07a"); seg(.8, 1, "#f1c40f"); seg(1, 1.2, "#e74c3c");
  const ny = top + h * (1 - clamp(f.T, 0, tmax) / tmax); cx.fillStyle = "#fff"; cx.beginPath(); cx.moveTo(x - 5, ny); cx.lineTo(x - 1, ny - 5); cx.lineTo(x - 1, ny + 5); cx.fill(); cx.fillRect(x - 1, ny - 1.5, 17, 3);
  cx.font = "700 10px sans-serif"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText("TENSIÓN", x + 7, top - 8); cx.textAlign = "left";
  const bw = Math.min(250, W * .6), bx = W / 2 - bw / 2, by = 118; cx.fillStyle = "rgba(0,0,0,.5)"; cx.fillRect(bx - 4, by - 3, bw + 8, 14); cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(bx, by, bw, 8);
  cx.fillStyle = "#2bc0d0"; cx.fillRect(bx, by, bw * clamp(1 - f.dist, 0, 1), 8); cx.font = "700 10px sans-serif"; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.fillText("ACERCA EL PEZ · " + Math.round((GS.d || .5) * 80 * clamp(f.dist, 0, 1.05)) + " m", W / 2, by + 24); cx.textAlign = "left";
  cx.fillStyle = "rgba(255,255,255,.14)"; cx.fillRect(bx, by + 30, bw, 4); cx.fillStyle = "#f08a24"; cx.fillRect(bx, by + 30, bw * f.stam, 4); cx.font = "600 9px sans-serif"; cx.fillStyle = "#ffd9a8"; cx.textAlign = "center"; cx.fillText("ENERGÍA DEL PEZ", W / 2, by + 46); cx.textAlign = "left";
}

// ============================================================ API
const api = {
  isOpen: () => !!$("jg") && !$("jg").classList.contains("hidden"),
  open(){
    cargar(); css(); build(); inicioSesion(); $("jg").classList.remove("hidden"); ajusta(); resetEstado(); head(); chips(); uiMain(); $("jgSnd").textContent = S.snd ? "🔊" : "🔇"; arranca(); daily();
    if (!S.seen){ S.seen = true; guardar(); panel("help"); }
    nubeOk = false; bajaNube();
  },
  close(){ parar(); guardar(); subeNube(true); subeRank(); if ($("jg")) $("jg").classList.add("hidden"); $("jgPan") && ($("jgPan").innerHTML = "", $("jgPan").classList.add("hidden")); FL = null; if (GS) GS.m = "idle"; },
  back(){
    if (!$("jg")) return false;
    if (!$("jgPan").classList.contains("hidden")){ if (GS && GS.m === "result") return true; cierraPanel(); return true; }
    if (GS && (GS.m === "fight")) { msg("Primero termina la lucha 🎣", "bad", 1.4); return true; }
    this.close(); if (window.__jgSalir) window.__jgSalir(); return true;
  },
  cp: () => cierraPanel(), panel: a => panel(a),
  rank: k => pRank(k),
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
  _dbg: {jerk, get EG(){ return GS.eg; }, get S(){ return S; }, get GS(){ return GS; }, get FL(){ return FL; }, FISH, SPOTS, RODS, BAITS, newFight, stepFight, simular, rollBite, rollPeso, lanzar, ferrar, finLucha, daily, pez, draw: () => { update(0); draw(0); }, ajusta, resetEstado, head, chips, uiMain, empiezaEspera, mainDown, mainUp, panel, update, nivelPanel, ganaXp}
};
window.LPG = api;
})();
