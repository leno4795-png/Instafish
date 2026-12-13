# El Picadón (antes La Picada / Instafish)

> Lee también `NOTAS-PROYECTO.md`: historial de decisiones, errores ya cometidos y detalles de diseño, mapa, cobros y paquete Android.

Red social + juego de pesca para pescadores. Web app instalada como TWA en Google Play.
- Web: https://picadon.casther.app/ (GitHub Pages, rama `main`, deploy automático al hacer push)
- Repo: https://github.com/leno4795-png/Instafish
- Stack: un único `index.html` (JS vanilla, sin build) + `juego.js` (carga perezosa). Firebase (proyecto `instafish-dea74`: Auth, Firestore, Storage/Cloudinary para fotos), Cloudflare para el dominio.
- Función de servidor: `servidor/index.js` (Cloud Function `verificarCompra`, europe-west1). **DESPLEGADA** (13-dic-2026, Node 22, 2ª gen; `firebase.json` + `.firebaserc` en la raíz; redeploy: `cd servidor && npm install && cd .. && firebase deploy --only functions --project instafish-dea74`).

## Sobre el dueño (importante para cómo trabajar)
Oscar Castaño Herreros. No programa nada. PC Windows (Edge) + móvil Samsung Android. Habla español.
Quiere instrucciones muy simples, UN paso cada vez, y respuestas en español claro. Nunca pegar contraseñas/claves en el chat.
Cada cambio: subir `BUILD` en `index.html` (const BUILD = "AAAA-MM-DD-x"), comprobar sintaxis del `<script>` principal con `node --check`, commit y push. La app avisa "Hay una versión nueva" al detectar otro BUILD.

## Estado a 12-dic-2026
- Google Play: cuenta personal, prueba cerrada con 12+ probadores (v1.0.0.1, código de versión 2). Faltan los 14 días para pedir producción (la fecha de inicio no se ve en el panel).
- Perfil de pagos verificado (identidad + cuenta bancaria), cuota de servicio del 15 % registrada.
- Paquete: PWABuilder, id `app.casther.picadon`, firma con clave de subida propia (el dueño la guarda en su PC; NO está en el repo). Ojo: en PWABuilder quitar puntos finales en Host/URLs (`picadon.casther.app.`).
- Diseño nuevo (naranja sobre azul marino, menú inferior con ola y botón + central, menú lateral a la izquierda, mapa con buscador y tarjeta, Mensajes/Notificaciones/submenús unificados). Pendiente de revisar pantallas sueltas: Juego, ¿Hoy pica?, Pesca Pro.

## Cobros (Pesca Pro)
- Precios: 1,99 €/mes y 15 €/año, 7 días gratis. Productos Play: `pro_mensual`, `pro_anual`.
- Cliente: `const COBRO = false;` en index.html (interruptor apagado). Al encenderlo usa Digital Goods API + PaymentRequest y llama a `verificarCompra`, que escribe `pro/{uid}` y `compras/{hash}`.
- Pasos que faltan, en orden: (1) HECHO: servidor desplegado; (2) HECHO 13-dic: cuenta de servicio `970821898333-compute@developer.gserviceaccount.com` invitada en Play Console (app El Picadón: Ver datos financieros + Gestionar pedidos y suscripciones; estado Activo). Si luego `verificarCompra` da 401/403, esperar (los permisos tardan hasta 24-48 h) y comprobar que la API "Google Play Android Developer" está activada en el proyecto de Google Cloud; (3) HECHO 13-dic: paquete PWABuilder con billing ON subido a la prueba cerrada como versión código 3 (1.0.0.3), EN REVISIÓN de Google; (4) crear las dos suscripciones con 7 días gratis (Play Console → Monetizar con Play; BLOQUEADO hasta que Google apruebe la versión 3: "Empezar" redirige al panel); (5) probar con licencia de prueba; (6) `COBRO = true`; (7) reglas de Firestore: el cliente NO debe poder escribir en `pro` ni `compras`.
- Fase posterior (no empezar antes de producción): promocionar publicaciones con compra suelta por Google Play Billing (obligatorio en Android), etiqueta "Promocionado", moderación.

## Pendientes conocidos
- Mapa: la búsqueda usa Nominatim (OpenStreetMap), con Open-Meteo de respaldo; algunos lugares salen mal. Opción pensada: Google Places (necesita clave y tarjeta en Google Cloud, tramo gratis ~10.000 consultas/mes por servicio; poner tope de gasto). El dueño decidió dejarlo para otro día.
- Reglas de Firestore: revisarlas (están en la consola de Firebase, no en el repo). Comprobar que nadie puede editar publicaciones ajenas (el botón de cambiar tipo de captura solo sale al administrador en la app).
- "Capturas desaparecen al dar me gusta": no reproducido; se arregló el feedback del me gusta en Amigos/Siguiendo. Si vuelve, pedir pestaña y vídeo.
- Ficha de Play: edad (14+ vs 16+), sitio web, segunda huella en assetlinks.
- Extras Pro por decidir: aviso "Hoy pica", límites gratis vs Pro, compartir punto, modo sin conexión.
- Abogado/gestor: el dueño debe consultar a un gestor (autónomo, IRPF, pluriempleo) antes de cobrar.

## Estado a 13-dic-2026 (mediodía) — traspaso a Claude Code
- Prueba cerrada: panel de Play dice "12 testers han participado durante 3 días"; hacen falta 14 → producción solicitable ~24-dic-2026.
- Versión 3 (1.0.0.3, billing) en revisión. Cuando se apruebe: Monetizar con Play → Empezar → crear `pro_mensual` (1,99 €/mes) y `pro_anual` (15 €/año), 7 días gratis.
- PENDIENTE URGENTE: reglas de Firestore (consola Firebase, no están en el repo; no las hemos visto). Objetivo: cliente NO escribe en `pro` ni `compras`; nadie edita/borra posts ajenos. Colecciones usadas: users (+subcolecciones followers/following/catches/saved…), posts, stories, reports, ligas, ligaPub, chats/messages, tokens, pro, notifs, bans, blocks, blockedBy, spots, comments, emails, ranking, game. Muchas acciones tocan datos de otros (likes con arrayUnion, notifs), así que NO escribir reglas a ciegas: pedir al dueño que pegue las actuales (Ctrl+A, Ctrl+C en Firestore → Reglas), cambiar lo mínimo, guardar en `firestore.rules` + `firebase.json`, y desplegar con `firebase deploy --only firestore:rules --project instafish-dea74`.
- El dueño quiere que Claude Code suba a Firebase directamente (como a GitHub): requiere `firebase login` una vez en su PC (Windows). Nunca pedirle que pegue claves/tokens en el chat.
- Dueño: frustrado con los pasos lentos y las fotos; agrupar pasos y pedir una sola foto al final.
