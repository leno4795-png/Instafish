importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyCdeQN52QXP2-T5NWKYwZ9OWz6SQDteEUg",
  authDomain: "instafish-dea74.firebaseapp.com",
  projectId: "instafish-dea74",
  messagingSenderId: "970821898333",
  appId: "1:970821898333:web:a8ccf3faa985f9fe953db4"
});
firebase.messaging();

// ===== Modo sin cobertura: guarda la app, los mapas y las librerías vistas
const CACHE = "lapicada-v4";
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(["./", "index.html", "juego.js", "img/fondo.jpg", "manifest.webmanifest", "icon-192.png", "logo.png"].map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url), propio = u.origin === self.location.origin;
  const estatico = /(^|\.)tile\.openstreetmap\.org$|arcgisonline\.com$|cdnjs\.cloudflare\.com$|fonts\.googleapis\.com$|fonts\.gstatic\.com$/.test(u.host) || (u.host === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/")) || (u.host === "res.cloudinary.com" && r.destination === "image");
  if (!propio && !estatico) return;
  if (propio) {
    // la app: primero internet (así siempre ves la última versión); sin internet, la copia guardada.
    // La página se pide «sin caché» (pregunta al servidor si cambió): si no, el móvil podía enseñar hasta 10 min la versión anterior.
    const pag = r.mode === "navigate" || /\.(html|json|webmanifest)$|\/$/.test(u.pathname);
    e.respondWith((pag ? fetch(u.href, {cache: "no-cache", credentials: "same-origin"}) : fetch(r)).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(r, c)); } return res; })
      .catch(() => caches.match(r).then(m => m || caches.match(self.registration.scope))));
  } else {
    // mapas y librerías: primero la copia guardada
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(CACHE).then(async ca => { await ca.put(r, c); const ks = await ca.keys(); if (ks.length > 600) ca.delete(ks[0]); }); }
      return res; })));
  }
});
