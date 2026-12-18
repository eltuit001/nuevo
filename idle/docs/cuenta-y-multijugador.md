# Cuenta de Google y mundo multijugador compartido

> Estado: **prototipo local (M7)**. La vinculación actual es local y simulada: no recoge contraseñas, no usa cuentas reales de Google y no hay servidor todavía. Este documento fija cómo será la versión real para no tener que rediseñar el juego después.

## 1. Qué se ha integrado ya (M7)

- **Nivel de jugador/cuenta** (`state.player`): XP por misiones completadas, mejoras de edificios (+15), jefes provinciales (+100) y reencarnaciones (+100). Rangos: Aprendiz (1), Genin (5), Chūnin (10), Jōnin (20), ANBU (35), Sombra del Kage (50).
- **Desbloqueos por nivel:** Nv. 3 → 4 ofertas en el tablón; Nv. 6 → +5 % de recompensas de misión; Nv. 10 → 10 h de progreso offline (20 h con Ojo del Kage).
- El nivel **persiste tras reencarnar** y vivirá en la cuenta cuando exista backend.
- **Cuenta local de prototipo** (`state.account`): al pulsar «Vincular con Google (prototipo local)» se crea una identidad local (sin credenciales) y **tu mundo**: `worldId` (p. ej. `sauce-7-a1b2c3`) en un **sector (1–24) del Reino compartido**, asignado de forma determinista. Desvincular archiva el mundo; revincular con el mismo nombre regenera el mismo mundo en el prototipo.

## 2. Modelo del mundo (objetivo)

- **Un único Reino compartido** dividido en 24 sectores. Cada cuenta aloja su aldea en un sector; en el Mapa se ven las provincias (7 en el Acto 1) y, más adelante, las aldeas vecinas de tu sector.
- La **primera vinculación crea el mundo** (asignación de sector con control de capacidad) y la primera partida de la cuenta; las siguientes sesiones cargan ese mundo en cualquier dispositivo.
- Invitado → cuenta: la partida local del navegador se **migra/fusiona** con la cuenta en el primer enlace (una sola vez, con confirmación). Nunca se recogen contraseñas de Google en la app: la autenticación la hace Google/el proveedor.

## 3. Autenticación real (cuando haya proyecto)

1. Elegir proveedor con soporte de **Google Sign-In** y base de datos (candidatos: Firebase Auth + Firestore, o Supabase Auth + Postgres). Decisión pendiente del proyecto/cuenta del autor.
2. Flujo: botón «Continuar con Google» → OAuth del proveedor → el **backend valida el token** (`id_token`) y crea sesión. La app nunca ve la contraseña.
3. Al primer login se crea el documento de cuenta: `playerId`, mundo asignado (sector con hueco), nivel de jugador y partida inicial (o migrada).

## 4. Sincronía y autoridad (anti-trampas)

- El **servidor es autoritativo** para producción, rutinas, recompensas y compras: el cliente solicita acciones (mejorar, enviar misión, vender…) y el servidor las resuelve con su reloj y sus tablas. Esto evita manipulación de `localStorage`/reloj del dispositivo.
- Sincronía offline: el cliente guarda copia local; al conectar, se envía la versión y el servidor responde con el estado autoritativo tras aplicar el progreso offline (mismo tope de horas que en local: 8/10/16/20 según nivel y Ojo del Kage).
- Conflictos multi-dispositivo: último estado del servidor gana; se conserva un historial de eventos (Diario) para auditar.

## 5. Privacidad mínima

- Solo se guardan: identificador de cuenta, nombre de jugador visible y estado de juego. Nada de contactos ni actividad fuera del juego.
- El nombre de jugador es visible para vecinos del sector; el correo **no** se muestra a otros jugadores.
- Borrado de cuenta = borrado de mundo y datos asociados (botón en Más, igual que hoy resetea la partida local).

## 6. Roadmap de conexión

1. **M7 (actual):** nivel de cuenta + flujo local de vinculación + creación de mundo/sector + vecinos de vista previa.
2. Elegir proyecto (Firebase/Supabase), crear app y reglas de seguridad.
3. Login real con Google y migración invitado → cuenta.
4. Guardado en servidor con resolución autoritativa de producción/misiones.
5. Vecinos reales del sector (visitas, y más tarde clan/noticias según GDD §7.11).

## 7. Implementación actual del servidor (M8)

Ya existe un backend propio y ligero en `server/server.js` (Node ≥18, **sin dependencias**):

- Sirve el juego por HTTP y expone la API: `GET /api/health`, `GET /api/auth/google/start` + `callback` (OAuth2 real con Google), `POST /api/auth/demo` (solo con `UMN_ALLOW_DEMO=1`, para desarrollo local), `POST /api/auth/logout`, `GET /api/me`, `PUT /api/save` (guardado versionado por cuenta; conflicto → 409) y `GET /api/world/sector/:n` (miembros reales del sector).
- El cliente (`js/cloud.js`) detecta el servidor automáticamente: si el juego se abre por `file://` sigue en modo local; si se sirve por HTTP con el servidor detrás, la vinculación usa Google (con credenciales) o la cuenta demo (en desarrollo), sube tu partida local la primera vez y después sincroniza cada guardado. Los vecinos del sector pasan a ser cuentas reales de ese servidor.
- Arranque local: `npm run demo` (cuenta demo) o `npm start` con Google configurado (ver `.env.example`: crea un ID de cliente OAuth en Google Cloud y autoriza la URL de redirección indicada). Los datos de desarrollo se guardan en `server/data/db.json` (ignorado por git); en producción conviene una BD real y HTTPS (`UMN_SECURE_COOKIES=1`).
- Pendiente de endurecer antes de publicar: BD real (sustituir el JSON por Postgres/Firestore), resolución autoritativa completa de la economía en servidor (hoy se valida forma/tamaño y versión; la simulación vive en el cliente) y límites de tasa.

## 8. HTTPS y optimización (M11)

- **HTTPS:** si `TLS_CERT_FILE`/`TLS_KEY_FILE` están definidos, el servidor escucha por HTTPS, las cookies de sesión pasan a `Secure` automáticamente y las respuestas incluyen HSTS. En local: `npm run https:cert` genera un certificado autofirmado para `localhost`/`127.0.0.1` y `npm run https:demo` arranca servidor HTTPS con cuenta demo (el navegador pedirá aceptar el certificado local). En producción: certificado válido para tu dominio (p. ej. Let's Encrypt vía certbot) o terminar TLS en un proxy inverso y fijar `UMN_SECURE_COOKIES=1`.
- **Optimización de red:** gzip en assets de texto (con caché en memoria de las copias comprimidas), `ETag`/`Last-Modified` con revalidación 304, `Cache-Control` por tipo (HTML sin caché, fuentes largas, resto 1 h revalidable) y `sw.js` siempre sin caché.
- **Cliente:** service worker (`sw.js`, cache-first salvo `/api/`) para cargas instantáneas y uso offline de la carcasa; precarga de fuentes; escena repintada a ~30 fps; el globo solo se dibuja cuando el panel del Mapa está visible; las peticiones a la API van con `cache: no-store`.

## 9. Auditoría de seguridad (M12)

Revisión completa (bugs, seguridad, optimización) con batería automatizada (suite en navegador pasos 2–11 + pruebas específicas de servidor):

- **Cabeceras:** CSP (`default-src 'self'`, `script-src 'self'`, `frame-ancestors 'none'`, `form-action` limitado a Google), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` y HSTS bajo HTTPS.
- **Sesiones:** el token va en cookie `HttpOnly` (`Secure` con TLS, `SameSite=Lax`) y en disco solo se guarda su **SHA-256**; logout invalida en servidor.
- **TLS fail-closed:** si se configuran variables TLS inválidas/ausentes, el servidor no arranca en claro.
- **Superficie de archivos:** bloqueados `package.json`, dotfiles (`.env*`), `server/`, certificados/claves y cualquier ruta que escape de la raíz (incluidos traversal codificados); sin listado de directorios.
- **Abuso:** rate-limit en memoria por IP (auth 10/min, guardado 120/min → 429), cuerpo máximo 2 MB, estados OAuth caducados podados.
- **Integridad del guardado:** el servidor **sanea** todo `PUT /api/save` con el mismo saneador del juego (límites de edificios/recursos/niveles, valores finitos) antes de almacenarlo.
- **Optimización medida:** cliente completo 270 KB en bruto → ~95 KB con gzip (fuentes woff2 mandan); primera carga ~15 peticiones y después caché del service worker.

Riesgos residuales aceptados en el prototipo: la economía aún es **autoridad del cliente** (un cliente modificado puede enviar estados plausibles dentro de los límites; la simulación autoritativa en servidor queda pendiente), la BD JSON es de un solo proceso para desarrollo, y los límites de tasa son por instancia en memoria.
