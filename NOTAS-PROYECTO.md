# Notas detalladas del proyecto (historial de decisiones)

Complementa a `CLAUDE.md`. Aquí está lo hablado con el dueño y los errores ya cometidos, para no repetirlos.

## Cuentas y servicios (sin secretos)
- Play Console: login/contacto `leno4795@gmail.com`. Firebase (proyecto `instafish-dea74`): propietario `lapicada41@gmail.com`. Plan Blaze YA activo.
- Hosting: GitHub Pages con dominio `picadon.casther.app` (Cloudflare). Fotos en Cloudinary.
- Perfil de pagos Google: tipo Particular, a nombre del dueño. Cuenta bancaria verificada (acaba en 8497, alias "Surfcasting Benidorm", el dueño es el titular). Cuota del 15 % aceptada. Los abonos "bonificación pack viajes" de su banco NO son de Google.
- No necesita empresa para monetizar; se le aconsejó consultar a un gestor (autónomo, IRPF, pluriempleo: trabaja por cuenta ajena desde agosto de 2026).

## Cómo trabajar con él
- Cero programación. Un paso por mensaje, con capturas suyas. Sin jerga. Lenguaje cálido y sencillo.
- Mantiene la app probándola en su Samsung (Android) y manda capturas con círculos rojos; a veces desde otras apps (ChatGPT) como referencia de diseño: "haz algo parecido siempre con nuestros colores".
- Nunca debe pegar contraseñas en el chat. Ha enseñado fotos con contraseñas visibles por error: no repetirlas, avisarle de que no las mande.
- Acciones sensibles (aceptar términos, pagos, verificar cuenta, contraseñas) las hace él.
- Tras cada cambio de la web: decirle que cierre la app del todo y la abra otra vez (o pulse el aviso "Hay una versión nueva").
- Antes de decir "ya está" en algo que no se puede probar aquí (mapa real, búsqueda real), decirlo claro. En la sesión anterior el entorno no tenía red hacia Nominatim/Open-Meteo/picadon.casther.app; las pruebas se hacían con Playwright + un mock de Firebase en memoria (no incluido en el repo).

## Paquete Android (PWABuilder, TWA)
- Package ID: `app.casther.picadon`. Play App Signing activo; la clave de subida es `signing.keystore` en una carpeta del escritorio del dueño ("El picadon clave") junto a `signing-key-info`. Alias: `my-key-alias`. PWABuilder tiene DOS campos de contraseña (Key password y Key store password, la misma, ~12 caracteres): que las copie y pegue él.
- Errores ya vividos: (1) versión 1/código 1 ya usado → Play rechaza ("código de versión 1 ya se ha usado"): cada subida necesita código MAYOR (ahora 2 = v1.0.0.1; el siguiente debe ser ≥3). (2) "keystore password was incorrect" por contraseña mal copiada/campo en blanco. (3) Package ID con valores de ejemplo. (4) Host/URLs con punto final `picadon.casther.app.` → quitarlo en Host, Icon URL, Maskable icon URL y Manifest URL. (5) El selector de firma estaba en "New": poner "Use mine".
- En el siguiente paquete: activar "Google Play billing" (estaba apagado en 1.0.0.1).
- Prueba cerrada: 12+ probadores; el contador no se ve en el panel. Los 14 días: el inicio no se ve; estimación ~23 dic (no seguro). Producción/abierta/interna muestran "Inactivo" (normal). Edad de la ficha: decidir 14+ vs 16+.

## Cobros Pro (diseño acordado)
- 1,99 €/mes y 15 €/año (equivale a 1,25 €/mes), 7 días gratis. Textos de la pantalla Pro ya actualizados.
- Productos Play: `pro_mensual`, `pro_anual`. Cliente: `COBRO=false`, `comprarPro()`, `selPlan()`; servidor `verificarCompra` (callable, europe-west1) con Google Play Developer API (`purchases.subscriptionsv2.get`), reconoce la compra, escribe `pro/{uid}` {hasta, fuente:"play", sku} y `compras/{sha256(token)}`.
- Seguridad: reglas de Firestore deben impedir que el cliente escriba `pro` y `compras`. Revisar también reports con tipo:"pro".
- Idea futura (tras producción): promocionar publicaciones (compra suelta, Play Billing obligatorio en Android, 15 %), con etiqueta "Promocionado" y moderación.

## Modelo de datos (Firestore)
users, reports (tipo post/user/contacto/pro), pro (id = uid, `hasta` opcional), bans, posts (array `likes`), stories, catches, spots. Feed: todas las pestañas con consulta única y SIN listener ("Amigos"/"Siguiendo": postsDe/postsRecientes, límite 200, caché BQP).

## Diseño (hecho el 10–11 dic)
- Estilo: naranja (`--ac`) sobre azul marino/teal, fondo de mar (`img/fondo.jpg`). Menú inferior con ola naranja, pestaña activa con subrayado, botón + central en aro grande. Botones laterales del feed (`.rc`) circulares oscuros con aro naranja. Barra de historias bajada para no tapar "Perfil".
- Feed: las fotos/vídeos ahora usan `object-fit:cover` (sin franjas negras; recorta fotos horizontales). Alternativa propuesta: fondo desenfocado y foto completa. El dueño no la ha elegido aún.
- Menú: ahora es un cajón lateral izquierdo (`#ov.cajon`) con cabecera de perfil y filas con icono en círculo naranja. Se activa en `menu()`; mostrar()/hoja()/cerrar() quitan la clase.
- Mensajes: lista tipo chat (`.ms-r`, hora, punto naranja sin leer), buscador en píldora; la lupa de la cabecera se cambia por una campana de notificaciones en esa pantalla (`body.vmsg`). Notificaciones con el mismo estilo (`.nt-r`).
- Submenús (Retos, Ayuda, Normas, Pesca limpia, Avisos, Contacto…): estilo global `#ov:not(.hoja)` (fondo mar, paneles, pestañas `.seg` naranja, botones). Sin revisar aún: Juego, ¿Hoy pica?, Pesca Pro (pantalla propia).
- El dueño no quiere que se toquen las OPCIONES del menú, solo su forma/estilo.

## Mapa de Pesca Pro
- Leaflet. Añadido: buscador (`ponCapasMapa`, `buscaLugarMapa`, `eligeLugarMapa`), botón de capas/satélite, chinchetas naranjas con pez, tarjeta inferior (`tarjetaPunto`: nombre, lugar por Nominatim inverso, viento/olas/temperatura del agua, corazón guardar, "Cómo llegar" → Google Maps, "Ver detalles" → baja al panel).
- Sin estrellas ni fotos de spots porque no hay datos (no inventar).
- Buscador de lugares `geoBuscar()` (rehecho 13-dic, BUILD 2026-12-13-d): junta Nominatim (solo ES/PT/AD/GI), Photon (komoot, tolera faltas y nombres en catalán/gallego; si falla se salta 10 min) y Open-Meteo (pueblos, mundial), y puntúa: tipo escrito («puerto/embalse/río/playa/lago/delta de X» → busca X entre sitios de ese tipo), parecido del nombre (Rosas/Roses, Ebro/Ebre), España primero, cercanía al centro del mapa (empujón suave, NO caja), fuera calles/comercios/barrios y repetidos. Ciudades de fuera (París, Marrakech) siguen saliendo. Antes fallaba: «Puerto de Vigo» → aldea de Asturias, «Embalse de Sau» → nada, «Delta del Ebro» → un cartel; y una respuesta tardía de una búsqueda a medio escribir pisaba la buena (contador `MPSEQ`). Probado con ~40 búsquedas reales. Si algún sitio sale mal, añadirlo a `GEOALIAS` o revisar la puntuación. Entiende «pueblo + comunidad/provincia» (`geoZona`, «arenys de mar cataluña»). 13-dic tarde: el dueño pidió el buscador de Google con límite: `GPLACES` (clave restringida a picadon.casther.app + solo Places API (New), con topes diarios de cuota) → Autocomplete + Place Details (solo location,viewport = Essentials, 10.000 gratis/mes). Si la clave falta o Google falla/supera el tope, usa los gratis 10 min. Solo el buscador del mapa usa Google; ¿Hoy pica?/condiciones siguen con los gratis. Se probó un enfoque de caja de 200 km y el dueño lo rechazó expresamente: quiere comportamiento TIPO GOOGLE MAPS (buscar Benidorm/Calpe/Madrid y que lo enseñe).
- El dueño dice que con algunos nombres falla y con otros no, y quiere que "el mapa sea lo mejor de la app". Opción 2 propuesta: Google Places/Maps (clave + tarjeta en Google Cloud; gratis hasta 10.000 por SKU Essentials/mes, 5.000 Pro, 1.000 Enterprise; poner tope de gasto y avisos). Aplazado: hoy no tiene tiempo. Para afinar la opción gratuita hacen falta ejemplos de búsquedas que fallen (qué escribe, qué sale).

## Otros asuntos
- Botón "cambiar captura ↔ foto normal" del menú ⋯ de una publicación: solo aparece si `esAdmin()`; el resto ve Denunciar/Bloquear. Pendiente confirmar las reglas de Firestore (están en la consola de Firebase). Pedir al dueño que pegue las reglas (no son secretas) y revisarlas.
- "Al dar me gusta desaparecen las capturas": no se pudo reproducir; ahora el me gusta se actualiza al instante en Amigos/Siguiendo. El dueño dijo después que ya no desaparecían.
- Google Doc "Ficha de Google Play – El Picadón" tiene una lista de pendientes antigua (precios 1,49 €/10 €); está desactualizada.


## Cobros: estado 13-dic-2026
- `verificarCompra` desplegada en europe-west1 (Node 20 estaba retirado → Node 22 en `servidor/package.json` y `firebase.json`). Cuenta de servicio de la función: `970821898333-compute@developer.gserviceaccount.com`, ya invitada en Play Console con permisos financieros y de pedidos/suscripciones solo para El Picadón. Falta: crear suscripciones (cuando Google apruebe la versión 3), probar con licencia de prueba, `COBRO=true`. Reglas Firestore: HECHO 13-dic.

## ¿Qué pez es? (reconocer especie por foto) — 21-dic-2026
- `ia.js` (carga perezosa) + `ia/peces-q8.onnx` (35 MB) + `ia/peces.json`. Modelo abierto de Fishial.ai (MIT, ConvNeXt Tiny, 639 especies), pasado a ONNX y cuantizado; corre en el móvil con onnxruntime-web (jsdelivr, 1.31.1). Se baja una vez (Cache API `picadon-ia-1`), luego sin cobertura. Cómo se hizo: `herramientas/ia/`.
- Botón en Subir captura, bajo la especie. `IA_TODOS = false`: de momento solo lo ve el admin. Muestra 3 especies de la lista de la app con su %.
- Lo que el usuario publica tras usarlo se guarda solo en su móvil (localStorage `picadon-ia-aprende`) y sube esa especie en fotos parecidas.
- El modelo NO trae sepia, pulpo, breca, salmonete, black bass, corvina, barbos… (68 de las 114 especies de la app). Afinar: sacar centros nuevos con fotos de capturas de la app (falta el sí de Oscar por usar fotos de usuarios).
- Prueba con fotos de Oscar: calamar 81 % y 69 % (bien); pulpo "no lo tengo claro" (bien); sepia → calamar 48 % (no la conoce).
- 21-dic (tarde): Oscar dio el sí a usar fotos de capturas publicadas para enseñarle especies nuevas. Menú → Administración → «Enseñar especies nuevas a la IA» (solo admin): mira hasta 40 capturas por especie que el modelo no trae (mín. 3 fotos), calcula su centro y lo guarda en Firestore `ia/extra`; todos los móviles lo leen (caché 24 h). Necesita la regla `match /ia/{d}` de `firestore.rules` PUBLICADA. Prueba: sepia pasó de «calamar 48 %» a «sepia 62 %».
- 21-dic (tarde, 2): Oscar pidió entrenarla a fondo pensando en Europa, ríos y embalses → cambiado al modelo grande Fishial v10.2 (DINOv2+ViT, 866 especies, 93 MB, `ia/peces10-q8.onnx`). Trae sepia, brema, tímalo, lota, bacalao… La app reconoce 82 de sus 114 especies + 33 europeas con nombre en español (`es` en peces10.json) + parecidos (`alias`: barbos ibéricos → barbo europeo, black bass → M. nigricans…). Tarda ~1-3 s en PC (más en móvil). `ia/extra` y lo aprendido en el móvil llevan `v` del modelo: lo del modelo viejo se ignora.

## Fotos ligeras — 23-dic-2026
- La publicación (`posts/{id}`) lleva solo una miniatura WebP de 400 px en `f` y `fg: 1`; la foto grande (WebP, 900 px) va en `fotos/{id}` = `{uid, f}`. Se escriben juntas (batch). Las listas usan `pFoto(p)` (miniatura); el feed pide la grande al acercarse a la pantalla (`data-fg` → `fgCarga`), y la ficha y los premios con `pFotoAsync`.
- Publicaciones anteriores: sin `fg`, con la foto entera en `f`; se ven igual. No se han convertido.
- Reglas: `match /fotos/{p}`. Si no están publicadas, la app guarda como antes (foto dentro de la publicación).
- Al borrar una publicación hay que borrar también `fotos/{id}`.
- Ojo con los `//` en medio de una línea larga: del 18 al 23-dic uno se comió el código que guarda medida (cm), nombre científico, «lo suelto», agua, cebo, fecha de la foto y música.

## Encuesta para los probadores — 25-dic-2026
- Google rechazó la primera solicitud de producción (25-dic): pide 14 días más de prueba, con uso real y opiniones recogidas. De ahí la encuesta (`encuesta()`, Menú → Encuesta de un minuto).
- Se guarda en `reports` con `tipo: "contacto"` y `motivo: "Encuesta"`: se lee en Administración → Quejas. No necesita reglas nuevas.
- Sale sola desde el segundo día de uso, dos veces como mucho y con 3 días entre ellas; nunca al administrador ni a quien ya contestó.
- Al pasar a producción: `ENCUESTA = false`.

## Caídas de la página al pasar publicaciones — 29-dic-2026
- Síntoma (Samsung de Oscar): «La pestaña se ha bloqueado» y parones de ~2 s al pasar publicaciones y al dar me gusta.
- Causa: «Para ti» usaba `onSnapshot`. Cada vista (`vw`) o me gusta, de cualquiera, volvía a bajar la publicación con su foto dentro y se redibujaban las 60, con sus comentarios. El SDK de Firestore junta todo lo recibido en un solo texto y lo vuelve a procesar en cada trozo: medido con el SDK real y emuladores, 1.300 MB de pico y bloqueos de medio segundo.
- Arreglo: **«Para ti» se pide una vez (`get`, primero lo guardado) y NO debe volver a `onSnapshot`**. `ponFeed` pone al día sin mover la pantalla; la lista se refresca al abrirla, al tirar hacia abajo o al volver tras 5 min. Fotos y vídeos solo cargados cerca de la pantalla (`vpCarga`/`vpSuelta`, `cercaIO`); los comentarios se cuentan al acercarse.
- Resultado en la misma prueba (24 publicaciones, CPU 4 veces más lenta): pico 396 MB, ningún bloqueo de más de 0,1 s.
- En `.vp` las fotos se pintan sin `src`; los datos de cada publicación están en `VPP` (WeakMap elemento → publicación).
- 29-dic (tarde): al cambiar de pestaña la lista empieza siempre arriba (`ARRIBA`). Regla de Oscar: en «Para ti» solo gente a la que no sigues; a quien sigues, solo en «Siguiendo» (`paraTi`). Si quedan menos de 10, `traeParaTi` busca hasta 180 publicaciones atrás.

## Página propia de registro (2-ene-2027)
- La pantalla de entrada solo sirve para entrar; «Crear cuenta» abre `#alta` (nombre, correo, contraseña, casilla de edad y normas). La edad sale de `EDAD_MIN`.
- El nombre se guarda en `displayName` de Firebase Auth y NO en `users/` hasta confirmar el correo (así nadie ocupa nombres ni sale en el buscador sin confirmar). Lo pasa a `users/` `perfilInicio()`, que después solo pide lo opcional (foto, zona, modalidades, descripción).
- Sin sesión las reglas no dejan consultar nombres: `crearCuenta()` crea la cuenta, mira si el nombre está cogido y, si lo está, la borra y avisa. `ALTB` evita que `onAuthStateChanged` cambie de pantalla a mitad.
- Cuando llegue «Entrar con Google»: no usar su `displayName` como nombre público (es el nombre real); por eso se exige `conCorreo`.
