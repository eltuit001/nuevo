# Seguridad y anti-hacker

> Estado: protecciones del **modo servidor** (M13). El modo local por `file://` es para un solo jugador sin ranking: quien controla su navegador controla su partida, y eso no se puede evitar en el cliente. Las medidas de este documento protegen el **mundo compartido por cuentas** cuando el juego se sirve desde `server/server.js`.

## Modelo de amenaza

| Atacante | Qué intenta | Defensa principal |
|---|---|---|
| Jugador con cliente modificado | Valores imposibles (koku infinito, edificios al 500, rangos falsos) | Saneado + validación de plausibilidad en servidor (422) |
| Robo/edición de la BD en disco | Alterar guardados ajenos o propios | HMAC por guardado; el cliente no recibe la copia si falla |
| Robo de sesión | Suplantar la cuenta | Token largo, solo su SHA-256 en disco, `HttpOnly`, `Secure` con TLS y caducidad 30 días |
| Abuso automatizado | Spam de logins/guardados | Rate-limit por IP (auth 10/min, guardado 120/min → 429) |
| Ingeniería web/cliente curioso | Enumerar archivos, rutas privadas, certificados | Bloqueo de `server/`, `tests/`, dotfiles, `package.json` y claves; traversal probado → 404 |
| Clickjacking / sniffing / XSS | Engañar al navegador | CSP estricta, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, HSTS con TLS |

## Qué valida el servidor al recibir un guardado (`PUT /api/save`)

1. **Saneado** con el mismo saneador del juego (tipos, límites duros: edificios ≤500, roster ≤ su máximo, textos recortados, valores finitos).
2. **Plausibilidad con techos generosos por antigüedad de cuenta** (acotada a 30 días de crédito para migraciones):
   - `koku` y niveles de edificios frente al coste acumulado y a lo ganable en ese tiempo (producción a nivel actual ×3, recompensas máximas de misiones × misiones hechas, botines, cambio).
   - `ryo` frente a producción del Mercado + recompensas + ventas de botín.
   - **Contabilidad del Legado exacta:** `totalEarned − balance` debe igualar el coste de las máscaras compradas.
   - **Nivel de jugador** frente a las fuentes de XP conocidas (misiones, mejoras, jefes, ciclos).
   - **Misiones activas coherentes:** plantilla real, duración = endsAt−startedAt (≤900 s), recompensa ≤ plantilla ×1,35, sin inicios futuros.
   - **Fechas futuras** en `createdAt`/`lastSeen` → rechazo. Todos los rechazos devuelven **422** con la lista de campos y dejan **evento de seguridad** registrado en la BD.
3. **Integridad en reposo:** cada guardado se almacena con `HMAC-SHA256(version + estado)` (`UMN_SAVE_SECRET`). Si la copia en disco no verifica, `/api/me` devuelve `integrityError: true` y **no sirve el estado**; el cliente avisa y conserva su copia local (el siguiente guardado legítimo reemplaza la copia corrupta).

## Sesiones y transporte

- Token de sesión: 32 bytes aleatorios; en disco solo su SHA-256. Caducidad 30 días comprobada en servidor (las expiradas se purgan).
- Cookies: `HttpOnly; SameSite=Lax`; `Secure` automático cuando hay TLS.
- **TLS fail-closed:** si se configuran variables TLS inválidas, el proceso no arranca en claro.
- Cabeceras en todas las respuestas: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` y HSTS bajo HTTPS.

## Límites honestos (residual)

- La **simulación sigue viviendo en el cliente**: un cliente modificado puede enviar estados *plausibles* pero fabricados (dentro de techos). La defensa total exige **simulación autoritativa por acciones** en servidor (el servidor ejecuta mejorar/reclutar/misiones con su reloj y su RNG; el cliente solo pide y recibe estado). Es el siguiente paso de producción, junto a BD real y rate-limit persistente/multi-instancia.
- La BD JSON actual es para desarrollo de una sola instancia; hay rotación con copia `.bak`.
- El modo demo (`UMN_ALLOW_DEMO=1`) debe quedar **desactivado** fuera de local.

## Verificación

- Prueba de integración `test12`: cabeceras, bloqueos 404, traversal, token hasheado en disco, guardado imposible rechazado (422) y legítimo aceptado, rate-limit 429.
- Prueba `test13`: manipulación manual de la BD en disco → `integrityError` + evento `hmac_mismatch` registrado.
- Tests unitarios de saneado/fórmulas en `tests/economy.test.js` (`npm run check`).
