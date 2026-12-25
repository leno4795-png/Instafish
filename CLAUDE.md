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
- Cliente: `const COBRO = false;` en index.html (se encendió el 23-dic-2026 y se apagó el 25-dic: Google rechazó producción y sigue la prueba cerrada; volver a encenderlo cuando la aprueben, con el sí del dueño). Quien ya estuviera suscrito sigue renovando. Usa Digital Goods API + PaymentRequest y llama a `verificarCompra`, que escribe `pro/{uid}` y `compras/{hash}`.
- Pasos que faltan, en orden: (1) HECHO: servidor desplegado; (2) HECHO 13-dic: cuenta de servicio `970821898333-compute@developer.gserviceaccount.com` invitada en Play Console (app El Picadón: Ver datos financieros + Gestionar pedidos y suscripciones; estado Activo). Si luego `verificarCompra` da 401/403, esperar (los permisos tardan hasta 24-48 h) y comprobar que la API "Google Play Android Developer" está activada en el proyecto de Google Cloud; (3) HECHO 13-dic: paquete PWABuilder con billing ON subido a la prueba cerrada como versión código 3 (1.0.0.3), EN REVISIÓN de Google; (4) HECHO 13-dic: suscripciones creadas y activas (`pro_mensual` plan base `mensual` 1,99 € en España; `pro_anual` plan base `anual` 15,00 € en España; oferta `prueba-7-dias` en ambas, solo para quien nunca tuvo ninguna suscripción en la app). Ojo: en Play el precio que se escribe es SIN IVA; (5) probar con licencia de prueba: lista "compras de prueba (Oscar)" (cuentas leno4795 y lapicada41) en Play Console → Gestionar cuenta → Licencia para testing. Modo prueba (BUILD 2026-12-13-g): con `COBRO=false` la compra solo aparece para la cuenta de administrador (`cobroPrueba()`). Necesita la versión 3 (billing) instalada desde Play, así que espera a que Google la apruebe; (6) encender `COBRO = true` cuando Google apruebe producción (la compra de prueba salió bien el 14-dic); (7) HECHO: reglas de Firestore (cliente no escribe `pro` ni `compras`).
- Fase posterior (no empezar antes de producción): promocionar publicaciones con compra suelta por Google Play Billing (obligatorio en Android), etiqueta "Promocionado", moderación.

## Pendientes conocidos
- Mapa: buscador rehecho el 13-dic (Nominatim + Photon + Open-Meteo, gratis; ver NOTAS-PROYECTO.md). Si aun así fallan sitios: Google Places (necesita clave y tarjeta en Google Cloud, tramo gratis ~10.000 consultas/mes por servicio; poner tope de gasto).
- Reglas de Firestore: HECHO 13-dic. Ahora están en `firestore.rules` (repo). Publicar con `firebase deploy --only firestore:rules --project instafish-dea74` o pegándolas en la consola (Firestore → Reglas). Probar antes con el emulador.
- "Capturas desaparecen al dar me gusta": no reproducido; se arregló el feedback del me gusta en Amigos/Siguiendo. Si vuelve, pedir pestaña y vídeo.
- Ficha de Play: edad (14+ vs 16+), sitio web. (Segunda huella en assetlinks: HECHO 13-dic, A4:03:52… = clave de firma de apps de Google Play.)
- Extras Pro por decidir: aviso "Hoy pica", límites gratis vs Pro, compartir punto, modo sin conexión.
- Abogado/gestor: el dueño debe consultar a un gestor (autónomo, IRPF, pluriempleo) antes de cobrar.

## Estado a 13-dic-2026 (mediodía) — traspaso a Claude Code
- Prueba cerrada: panel de Play dice "12 testers han participado durante 3 días"; hacen falta 14 → producción solicitable ~24-dic-2026.
- Versión 3 (1.0.0.3, billing) en revisión. Cuando se apruebe: Monetizar con Play → Empezar → crear `pro_mensual` (1,99 €/mes) y `pro_anual` (15 €/año), 7 días gratis.
- HECHO 13-dic: reglas de Firestore revisadas y publicadas (cliente no escribe `pro` ni `compras`; nadie edita/borra posts ajenos; me gusta/vistas solo con tu id; kg/cm/kgl de los posts deben ser números). Copia en `firestore.rules`.
- El dueño quiere que Claude Code suba a Firebase directamente (como a GitHub): requiere `firebase login` una vez en su PC (Windows). Nunca pedirle que pegue claves/tokens en el chat.
- Dueño: frustrado con los pasos lentos y las fotos; agrupar pasos y pedir una sola foto al final.


## Revisión completa 13-dic-2026 (tarde)
- Arreglado: XSS en el feed (kg/cm/kgl se pintaban sin filtrar → función `num()` + regla `numOk`).
- Cobros preparados (con `COBRO=false` no se ve nada): al abrir la app, si Pro falta o caduca en <2 días, `revisaComprasPlay()` pide a Google Play `listPurchases()` y vuelve a llamar a `verificarCompra` (así se renueva tras los 7 días gratis y cada mes). Botones "Restaurar mi compra" y "Gestionar suscripción" (Google lo exige). Política de privacidad: apartado de pagos.
- HECHO (BUILD 2026-12-13-b): ranking con límites en reglas (`rankOk`) y números saneados al pintarlo (no evita trampas finas: para eso haría falta servidor); posts con `pub: true` se pueden abrir con `?post=` sin cuenta (`allow get`); al borrar cuenta se borran también comentarios en posts ajenos (collectionGroup `comments` por `uid`: necesita índice de grupo de colecciones en la consola), me gusta, ligas, ligaPub y `emails/{uid}`.
- HECHO 13-dic: preset sin firmar de Cloudinary `Instafish` limitado a vídeo (Allowed formats: mp4, mov, webm, m4v, 3gp, mkv; Cloudinary solo se usa para vídeos). Copia del worker de avisos en `servidor-avisos/` (worker.js + wrangler.toml; el secreto SA solo está en Cloudflare). Nota: `GET /publicar?tipo=…` del worker no pide clave (como mucho crea 3 fichas extra al día, ids fijos).