# Análisis paso a paso: unmillondepiratas.com

> Análisis de la **vista pública de invitado** (sin crear cuenta ni personaje, sin enviar credenciales): navegación real en Chromium, capturas de cada pantalla,       tráfico de red observado y lectura de sus módulos JS/CSS públicos. Objetivo: entender su estructura para aplicarla a *Un Millón de Ninjas*, no copiar assets ni textos.

## Paso 0 — Método y límites

1. Lectura directa de la URL (solo se ve la carcasa: «Preparando el mundo…» porque es una SPA).
2. Navegación con Chromium headless: clics en Noticias, Chat, Tablones, Cofre, Guía, globo (arrastre + zoom), Entrar y Nuevo personaje; captura móvil.
3. Descarga y medición de los 47 JS y 5 CSS públicos (tamaños, palabras clave, endpoints literales).
4. Extracción de textos de guía/asistente desde `help.js`, `tutorial.js` y `create.js` públicos.
5. **No se creó ninguna cuenta ni personaje** y no se enviaron formularios: login y creación se inspeccionaron abiertos, sin rellenar identidad real.

## Paso 1 — Entrada y carga

- Shell mínima con `<title>Un Millón de Piratas</title>`; al cargar, la URL deriva a un shard: `/?mar=9` (el «mar» actual).
- Carga **47 scripts** clásicos (sin framework aparente) con query de versión por hash (`?v=…`) y **5 hojas CSS** separadas por dominio: `fuentes`, `tokens`, `componentes`, `pirata`, `valle`.
- Caché agresiva y correcta: el HTML va `no-store` + gzip; los JS van con **Brotli** y `Cache-Control: max-age=31536000, stale-while-revalidate` apoyándose en el hash de versión y ETag débil.
- Primera visita: overlay **«Primeros pasos» (1 de 4)** que apunta con una flecha a los botones reales («Todo empieza aquí arriba. Entra con Google o con tu correo, sin contraseñas…») con Saltar/Siguiente. Se muestra una sola vez por navegador.

## Paso 2 — La carcasa permanente (shell)

- **Arriba a la izquierda:** logo «1M · UN MILLÓN DE PIRATAS» + contador global de piratas (**30.997**); banner de financiación («Gran actualización», progreso de meta en €, módulo `kofi.js`).
- **Selector de mundo:** «ESTÁS EN · Mar Índigo · Cambiar» (los **mares** son shards: mismo mapa/reglas/día, historias separadas, con tope de 1.250 piratas por mar).
- **Nav superior:** Noticias (con insignia de novedades), Chat, Tablones, Cofre, botones de icono (sonido, globo, guía…), `Entrar` y CTA principal **«+ Nuevo personaje»** abajo a la derecha.
- **Reloj del mundo** persistente abajo al centro: «Día 3624 · 19:…» (el mundo lleva ~10 años de días simulados).
- **Móvil:** barra inferior Noticias / Chat / **Entrar** (central destacado) / Tablones / Más, y botones flotantes (globo, guía, +).

## Paso 3 — El globo (la pantalla principal)

- La vista por defecto **es el globo a pantalla completa** (3 capas canvas de viewport completo: render principal + sprites/ficha).
- Interacción enseñada en el propio juego: **«Gira el globo · acércate para bajar al mar · toca a quien quieras»**.
  - **Arrastrar** rota el planeta (verificado: la Muralla Roja y las islas se desplazan).
  - **Zoom (rueda/pellizco)** baja al nivel del mar: barcos pixel art, una isla con docenas de piratas NPC/jugador de pie, casas y carteles con nombre («Barco Fantasma», «Cuartel General de la Marina»).
  - **Tocar** a un personaje abre su **ficha**: retrato, rango (Tripulante → Candidato → Capitán), siguiente objetivo, nivel y barra XP (30/175), requisito para cruzar de mar (nivel 20), stats (Fuerza, Agilidad, Aguante, Ingenio), rasgos (Escurridizo), recompensa «SE BUSCA», camino, rasgos de carácter, un **secreto** y un **talento** narrados, y la nota «Este personaje es de otro jugador. Con uno propio podrás susurrarle ideas».
- El globo está vivo: nubes, un vórtice polar, un arcoíris sobre una isla, banderas y barcos en movimiento continuo.

## Paso 4 — Noticias (el feed del mundo)

- Panel derecho con pestañas **Noticias / Chat / Amigos** y filtros «Lo importante», «Lo mío», «Portada», «Este mar / Todos los mares».
- Es un *ticker* de eventos generados por la simulación con sello de mar, día y hora: batallas navales («¡HISTÓRICO!»), hundimientos, arrestos con destino (Prisión del Abismo), fugas, alianzas entre tripulaciones y nacimientos de nuevas bandas.
- Se actualiza **en vivo vía SSE** (`/mar/{id}/api/cambios?v=2`): la insignia de Noticias subió de 0 a 9+ mientras navegábamos, sin recargar.

## Paso 5 — Chat (La Taberna)

- Pestañas «Este mar / Todos los mares», canal «La Taberna · chat de jugadores» y avisos de normas/moderación (los mensajes se guardan 90 días; hay un moderador, «El Vigía»).
- Como invitado solo se ve el muro: *«Para hablar en La Taberna necesitas un personaje»* con botón «Crear o entrar». Debajo, input con selector de identidad (`chatAs`/`chatIn`: «Di algo en la taberna…»).
- Mencionar con @, responder tocando un mensaje, silenciar/denunciar desde el propio mensaje.

## Paso 6 — Tablones (rankings/buscados)

- Modal de tablón de madera con pestañas **Se busca / Cuadro de honor / Cazarrecompensas / Exploradores / Retos**, buscador («Buscar por nombre, apodo o @usuario») y filtros por mar (Este/Oeste/Norte/Sur/Paraíso/Nuevo Mundo).
- Carteles «SE BUSCA · VIVO O MUERTO» renovados cada amanecer: retrato pixel, nombre + apodo, recompensa en monedas y mar/facción. Sección especial «LOS CUATRO EMPERADORES» con los más buscados.

## Paso 7 — Cofre

- Modal «TU COFRE — Tus objetos únicos»: como invitado pide entrar. Es la **vault de objetos únicos** del mar (cada objeto único existe una sola vez en el mundo).
- Detalle clave (Guía): los **mapas y reliquias no van al Cofre**; los lleva el personaje encima («Lleva encima») y puede haber mapas falsos.

## Paso 8 — Login («Entrar»)

- Tarjeta «ENTRA PARA VER TU PIRATA»: botón **Continuar con Google** y alternativa **correo sin contraseña** («Recibir código»: login por código mágico enviado al correo).
- **Cloudflare Turnstile** (anti-bot) en el formulario, aceptación de **condiciones de uso** antes de jugar y enlace a la **política de privacidad**.
- Sin cuenta se puede mirar todo el mar; las acciones (hablar, cofre, tener pirata) exigen entrar.

## Paso 9 — Creación de personaje (asistente, sin enviar)

Cinco pasos con borrador persistente (sobrevive a cerrar/recargar e incluso al irse a Google y volver, 30 min):

1. **Apariencia:** nombre de usuario único (`@tu_nombre`), editor por capas con preview en vivo y botón «Aspecto al azar»: Cuerpo (tono de piel, complexión Normal/Robusto/Delgado), Cabello, Sombrero, Ropa, Accesorios y Marcas; código de creador opcional (con estados comprobando/válido/inválido).
2. **Camino:** Pirata (fuera de la ley) / Marine (rangos, patrulla, arrestos) / Aventurero (sin bando; puede acabar en cualquiera). Es punto de partida, no jaula: puede cambiar de bando por su historia.
3. **Carácter:** eliges **2 polos** de personalidad sobre 8 ejes (valor, ambición, lealtad, intelecto, codicia, curiosidad, social, obediencia). El resto se genera con semilla inclinado por polos, camino y sueño. Esto determina cuánto caso hace a los susurros.
4. **Sueño:** qué busca en el mar (oficios como luchador, carpintero, arqueólogo, músico, comerciante…).
5. **Tarjeta del Alma:** resumen + firma de cuenta; ese personaje lleva un **número único en todo el juego** (de ahí el contador «30.997 de 1.000.000»).

No se completó el envío final: no se creó ningún personaje.

## Paso 10 — La Guía («Cuaderno de bitácora», 14 páginas) y Ayuda

Páginas (título y esencia):

1. **Un mar que vive solo** — creas un pirata, lo sueltas y decide él; el mar no para al cerrar.
2. **Firma y crea tu pirata** — Google/correo sin contraseñas; un solo pirata por jugador.
3. **Los susurros** — **3 ideas al día** desde su ficha (tesoros, viajar, explorar, entrenar…); empujan unas horas, la nueva sustituye a la anterior y puede ignorarlas según lealtad/obediencia. Se recargan cada noche.
4. **Experiencia y niveles** — sube peleando (aunque pierda), explorando, entrenando y con la Subida a Altocielo; los primeros niveles cuestan más. Si la Tarjeta arde = malherido: susurrarle viajar/entrenar.
5. **Tripulaciones** — reclutamiento en tabernas/puertos; desde nivel 5 puede fundar la suya; si naufragan, se disuelve y busca otra.
6. **Recompensas y carteles** — precio por su cabeza publicado al amanecer; baja si pasa días tranquilo; cada mar tiene su techo.
7. **Frutas Malditas** — únicas en todo el mar; se conservan entrando ≥1 vez/semana; si no, vuelven al mar para otro.
8. **El Cofre y las botellas** — objetos únicos al Cofre; mapas/reliquias encima (falsos posibles); botellas en la playa: nota cada 3 h, devolver o quedársela.
9. **La Taberna** — chat con moderación (respeto, sin enlaces/datos, una persona una cuenta; «El Vigía»).
10. **Amigos** — por @usuario tocando a su pirata; ves dónde está y en qué mar; «Invita a un amigo»; puedes mudarte con él.
11. **Los mares** — mismo mapa/reglas/día para todos; historias separadas; máx. 1.250 piratas/mar; nuevos al mar con más hueco; **mudarse 1 vez/24 h** si está libre y hay sitio.
12. **El ancla** — 36 h sin jugar: el pirata descansa en su isla (invisible en el mapa), no pierde nada y su tripulación le guarda el sitio 30 días; al volver, leva anclas solo.
13. **Retos, insignias y clasificación** — Subida a Altocielo diaria (3 intentos, mismo recorrido para todos); insignias por hitos (las más raras, negras); rankings por mar y globales.
14. Página de cierre con accesos a «Primeros pasos» y Ayuda.

La **Ayuda/FAQ** añade: un solo personaje (retirarlo 1 vez/7 días; su Tarjeta queda de recuerdo); insignias por vivencias; el objetivo comunitario del millón; reporte de incidencias con datos técnicos opcionales (y RPC en su Supabase según comentarios del cliente); y la aclaración de que es **proyecto de fans, no oficial**.

## Paso 11 — Arquitectura técnica reconstruida

SPA en JS vainilla por módulos clásicos (47 scripts, **2,44 MB** de JS; 5 CSS, 82 KB). Sin framework a la vista: todo cuelga de un namespace global (`MV`) y un `main.js` de arranque.

| Bloque | Módulos (tamaño) | Rol inferido |
|---|---|---|
| Arranque/estado | `main.js` (25 KB, mucho localStorage), `version.js`, `util.js` | Boot, caché de versión, utilidades con RNG propio |
| Red | `remoto.js` (48 KB: 10 fetch + 1 SSE), `api.js` (87 KB) | Cliente API por mar; SSE `cambios`; chat, diario, foto, código, acciones |
| Simulación | `sim.js` (291 KB), `world.js` (95 KB), `data.js` (135 KB) | Mundo vivo determinista; datos del juego |
| Render | `render.js` (320 KB), `globe.js` (20 KB, 5 canvas ctx), `sprites.js` (42 KB), `look.js` (11 KB) | Globo interactivo, capas canvas, sprites procedurales por capas |
| UI | `ui.js` (369 KB), `pirata.js` (ficha), `equipo.js`, `cubos.js`, `avisos.js` | DOM, ficha de personaje, equipo, notificaciones/polling |
| Social | `chat.js` + `charlas.js`/`charlas-datos.js` (182 KB de datos de conversación) | Taberna y diálogos |
| Cuenta | `auth.js` (48 KB, polling), `create.js` (77 KB), `tutorial.js` (47 KB), `help.js` (17 KB) | Login Google/código, asistente 5 pasos, onboarding y guía |
| Sistemas | `prision.js`, `altocielo.js`, `bajomar.js`, `tornado.js`, `presagio.js`, `isla-evento.js`, `duelos-sellos.js`, `sanciones-jugador.js`, `incidencias.js`, `legal.js` | Prisión/tribunales, zonas (cielo/bajo el mar), eventos, duelos, moderación |
| Marco | `sonido.js`, `icons.js`, `tags.js`, `atlas.js`, `cine.js`, `vivre.js`, `copias.js`, `kofi.js` | Audio, iconos, atlas/historia del personaje, cinemáticas, donaciones |

- **Red por mar (sharding):** todo vive bajo `/mar/{id}/api/…` (`mares`, `novedades`, `foto`, `diario?id=`, `cambios?v=2` por SSE, `taberna`, `codigo`, `accion`, `vivas`) y hay endpoints globales (`/api/mares`, `/api/novedades`).
- **Persistencia:** mucho `localStorage` en cliente (borrador de creación, ajustes, identidad recordada); el mundo autoritativo vive en servidor y se sincroniza por SSE + fetch.
- **Rendimiento:** 61 recursos en la primera carga; JS con Brotli y caché de 1 año vía `?v=hash`; HTML `no-store`; 3 canvas a pantalla completa (capas) + mini-canvases de sprites (12×16 escalados) y gráficas de stats (300×150).
- **Seguridad/anti-abuso:** Turnstile en login, login sin contraseñas (Google o código por correo), moderación visible (Vigía, sanciones, cárcel con testigos), límites temporales por todas partes (susurros/día, botellas/3 h, mudanza/24 h, retiro/7 días). Se observan también mensajes de consola-trampa (`font-size:0 … NaN`) típicos de anti-inspección.

## Paso 12 — Qué es adaptable a *Un Millón de Ninjas*

Directo a nuestro diseño (sin copiar assets ni textos):

1. **Globo interactivo de verdad:** nuestro globo M10 rota solo; añadir **arrastre para girar**, **zoom a la isla** (acercarse para bajar al mar) y **tocar entidades** (ficha de ninja/playa) como hace el suyo.
2. **Feed de mundo con filtros** («Lo importante / Lo mío», por sector): nuestro Diario es solo local; añadir categorías y el filtro por sector/mundo.
3. **Selector de mundo/sector arriba** («Estás en… Cambiar») en vez de solo verlo en Más: encaja con nuestros 24 sectores y el backend M8.
4. **Primeros pasos guiados** señalando botones reales (como su overlay de flechas) en vez de toasts: nuestro objetivo guiado M13 va en esa línea.
5. **Ficha de personaje rica:** stats con nombre, rasgos con niveles (nuestros ninjas solo tienen 1 rasgo), secreto/talento narrados y «Lleva encima».
6. **Los susurros como sistema:** nuestro momento de decisión del M10 es el germen; añadir límite diario (3/día), duración en horas y probabilidad de obediencia según rasgo del ninja.
7. **Cofre de objetos únicos** frente a vender todo el botín: piezas únicas con dueño en el sector.
8. **Guía en cuaderno paginado** (13–14 páginas con puntos de navegación) y **Ayuda con FAQ + reporte de incidencias** con datos técnicos opcionales.
9. **Rankings tipo tablón** (carteles de recompensa por sector) reutilizando provincias/jefes.
10. **SSE en el servidor** para eventos en vivo (nuestro `remoto` equivalente sería sumar SSE a `cloud.js`).

## Límites de este análisis

- Vista de **invitado**: no se vieron zonas tras login (chat activo, cofre con objetos, ficha propia, susurros reales ni el paso 5 completo del asistente, que se detuvo antes de crear).
- Los roles de módulo se infieren por nombre, tamaño y conteo de APIs/ctx; no se ha auditado línea a línea su código (2,4 MB).
- Los números (jugadores, día 3624, metas) son una foto del momento del análisis.
