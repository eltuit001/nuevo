# UN MILLÓN DE NINJAS

### Documento de diseño · v0.1 · 13/12/2026

> **Idle social de ninjas en pixel art.** Reconstruye tu aldea oculta, entrena shinobis, infíltrate en las provincias del Reino de Kagen y deja tu legado en las Mil Máscaras.

**Estado:** diseño cerrado, sin código todavía.
**Referencia:** [unmillondepiratas.com](https://unmillondepiratas.com) — nos inspira su tono, su mundo compartido y sus capas sociales (noticias, chat, tablones, cofre), pero el núcleo de este juego es **idle**, no exploración.

---

## Resumen en 30 segundos

- **Tú** eres la última sombra de una aldea ninja en ruinas. La reconstruyes edificio a edificio.
- **El bucle:** envías escuadrones a misiones por tiempo real → ganan koku, ryo, botín y experiencia → mejoras la aldea y a tus ninjas → desbloqueas provincias y jefes → cuando el ciclo se agota, **reencarnas** y empiezas más fuerte.
- **Idle de verdad:** las misiones de rutina y la producción siguen mientras estás fuera (hasta 8 h, ampliable a 24 h). Al volver, un resumen te cuenta qué pasó.
- **Social ligero:** clanes, cofre compartido, noticias del reino, casa de té (chat) y cartas de bambú. Nada de PvP obligatorio.
- **Arte:** pixel art nocturno, vista lateral de la aldea, 16 colores, fuente pixel con soporte de ñ y acentos.
- **Modelo:** gratis, sin anuncios, sin loot boxes. Si algún día se monetiza: cosméticos y donaciones.
- **Primer hito jugable:** 2–3 h de contenido local con prestigio, sin servidor.

---

## 1. Ficha del proyecto

| Campo | Decisión |
|---|---|
| **Título provisional** | *Un Millón de Ninjas* |
| **Alternativas** | *Mil Sombras* · *Clanes de la Niebla* · *El Último Shinobi* · *Kage: Un Millón de Sombras* |
| **Género** | Idle / incremental con capa social asíncrona |
| **Plataforma** | Web (móvil primero), PWA instalable |
| **Público** | 14+, jugadores de idle y de juegos sociales de navegador (público de UMP) |
| **Sesión objetivo** | 5–12 min, 2–3 veces al día |
| **Tono** | Misterio, honor y humor seco. Nada gore, nada edgy gratuito |
| **Cámara** | Vista lateral de la aldea (no isométrica), escenario pixel 480×270 escalado |
| **Idioma** | Español primero; textos externalizados para traducir después |
| **Modelo** | Free to play, sin anuncios, sin gacha. Cosmética y donaciones opcionales |

### No-objetivos (para proteger el alcance)

- No hay combate en tiempo real ni acción por reflejos.
- No hay gacha de personajes ni cajas de botín.
- No hay muerte permanente de ninjas (heridas con temporizador, sí).
- No hay PvP en el lanzamiento (llega como modo opcional en v1.1).
- No hay 3D, ni voces, ni cinemáticas.
- No se copian nombres, textos ni assets de *Un Millón de Piratas*: solo se toma la **estructura social** como referencia.

---

## 2. Pitch

> El Reino de Kagen vive de noche. Las aldeas ocultas se apagan una a una y algo con mil máscaras se mueve entre los bambúes. Tú eres lo que queda de la Aldea del Sauce Dormido: un puñado de tejados rotos, un pozo seco y un gato que dice ser tu maestro.
>
> Roba mapas, escolta mercaderes, caza onis y descubre por qué el mundo olvidó vuestros nombres. Cuando tu aldea esté en pie, entrega la máscara a tu sucesor y empieza de nuevo. Más fuerte. Más silencioso. Más leyenda.

---

## 3. Pilares de diseño

1. **La aldea crece mientras no estás.** Todo sistema importante funciona offline y se explica al volver.
2. **Cada ninja importa.** Roster coleccionable y limitado (no infinito): nombres, rasgos y pequeñas historias.
3. **Decisiones, no esperas.** Elegir riesgo, escuadrón, edificio e investigación debe notarse en minutos, no en días.
4. **Un mundo que se cuenta solo.** Noticias, cartas y tablones convierten a otros jugadores en ambientación.
5. **Pixel art legible y nocturno.** Silueta clara, paleta corta, animaciones de 2–4 frames, UI que parece papel y madera.

---

## 4. Fantasía y narrativa

### Premisa

Hace una generación, las aldeas ninja mantenían el equilibrio entre los señores feudales. Ahora el **Oni no Kage** (la Sombra Demonio) compra voluntades con pergaminos prohibidos y borra aldeas del mapa. La tuya resistió… a medias.

### Lo que hace el jugador

Reconstruir la aldea, recuperar las **Mil Máscaras** (reliquias de los clanes perdidos) y descubrir la verdad: el Oni no Kage no es un demonio, es alguien que también perdió su aldea.

### Entrega narrativa

- **Pergaminos del sensei:** 3–6 líneas al desbloquear algo. Sin muros de texto.
- **Noticias del reino:** los hitos de los jugadores generan titulares.
- **Diario de la aldea:** registro cronológico de lo que pasó mientras jugabas.
- **Neko-sensei:** gato ninja, guía y alivio cómico. Tutorial con voz propia, sin tutoriales genéricos.

### Tono de ejemplo

> **Neko-sensei:** «Un ninja que corre llega antes. Uno que espera, llega mejor. Tú, de momento, llegas tarde.»

---

## 5. Bucle central

```
        ┌──────────────────────────────────────────────┐
        │                 BUCLE ACTIVO                 │
        │  elegir misión → asignar escuadrón → riesgo  │
        │        → esperar / acelerar → recoger        │
        └───────────────┬──────────────────────────────┘
                        │ koku · ryo · botín · XP
                        ▼
        ┌──────────────────────────────────────────────┐
        │                 BUCLE IDLE                   │
        │  producción de edificios + rutinas offline   │
        └───────────────┬──────────────────────────────┘
                        │ recursos acumulados
                        ▼
        ┌──────────────────────────────────────────────┐
        │              BUCLE DE MEJORA                 │
        │  edificios → poder → misiones mejores        │
        │  ninjas → equipo → investigación → provincias│
        └───────────────┬──────────────────────────────┘
                        │ jefes, logros, nivel de aldea
                        ▼
        ┌──────────────────────────────────────────────┐
        │              BUCLE LARGO                     │
        │  reencarnación → Legado → árbol permanente   │
        │  → nueva aldea más rápida y distinta         │
        └──────────────────────────────────────────────┘
```

**Bucle social (transversal):** clan → misiones de clan → cofre → jefe semanal → noticias → casa de té.

### Las tres preguntas que el jugador debe responder cada sesión

1. ¿Qué mejoro ahora? (edificio o ninja)
2. ¿Qué misión me conviene? (riesgo, duración, botín)
3. ¿Qué desbloqueo después? (provincia, investigación, rango)

---

## 6. Progresión macro

| Acto | Nombre | Qué desbloquea | Duración objetivo |
|---|---|---|---|
| 0 | **El pozo seco** | Tutorial, primera misión, arrozal, segundo ninja | 10–15 min |
| 1 | **La aldea despierta** | Dojo, mercado, santuario, rutinas, mapa | 1–2 h |
| 2 | **Las provincias** | Herrería, biblioteca, 3 provincias, jefes | 4–8 h |
| 3 | **La capital** | Infiltración, equipo raro, duelos de sombras (v1.1) | 8–15 h |
| 4 | **El templo prohibido** | Genjutsu, máscaras legendarias, secreto del Oni | 10–20 h |
| 5 | **El ciclo** | Reencarnación completa, árbol de Legado, temporadas | repetible |

### Rangos del jugador

| Rango | Se alcanza con | Recompensa |
|---|---|---|
| Aprendiz | inicio | — |
| Genin | nivel de aldea 3 | +1 hueco de escuadrón |
| Chūnin | nivel de aldea 10 | rutina de misiones |
| Jōnin | nivel de aldea 25 | 2ª rutina |
| ANBU | primera reencarnación | máscara ANBU, +1 hueco |
| Sombra del Kage | 5 reencarnaciones | título, escena final del acto 1 |

El rango es **prestigio visible**: aparece en el perfil, en noticias y en el clan. No da poder directo salvo huecos y cosméticos.

---

## 7. Sistemas

### 7.1 Aldea y edificios

La aldea es la pantalla principal. Cada edificio se pulsa y abre su panel de mejora. Los niveles son la espina dorsal de la economía.

| Edificio | Función | Coste base | Crecimiento | Desbloqueo |
|---|---|---|---|---|
| **Arrozal** | Produce koku/h | 25 koku | ×1.15 | inicio |
| **Dojo** | +Poder de escuadrón, +XP de ninjas | 60 | ×1.18 | 2 min |
| **Mercado** | Produce ryo/h, vende botín | 150 | ×1.16 | 10 min |
| **Santuario** | +Capacidad y regeneración de chakra | 400 | ×1.18 | 20 min |
| **Herrería** | Forja y mejora de equipo | 1,2 K | ×1.20 | 45 min |
| **Biblioteca** | Investigación con pergaminos | 2,5 K | ×1.20 | 1 h |
| **Puerta de la aldea** | Defensa, duelos de sombras, registro | 8 K | ×1.22 | provincia 2 |
| **Casa de Té** | Amigos, cartas, tablón social | 15 K | ×1.22 | nivel de aldea 5 |
| **Templo de la Sombra** | Reencarnación y árbol de Legado | 50 K | — | nivel de aldea 10 |

**Hitos de edificio:** cada 10 niveles se duplica su producción o efecto (niveles 10, 25, 50, 100). El jugador ve el próximo hito siempre en el panel.

**Nivel de aldea:** suma ponderada de niveles de edificios. Desbloquea rangos, plantas y skins de escenario. No se pierde al reencarnar (se reinicia, pero queda registrado el récord).

### 7.2 Ninjas

Roster limitado (empieza en 6 huecos, ampliable a 12). Cada ninja es una pequeña historia.

**Rarezas:** Común · Poco común · Raro · Épico · Legendario.

**Especialidades (5):**

| Especialidad | Rol | Bonus |
|---|---|---|
| **Sigilo** | Infiltración, robos | +Velocidad de misión de sigilo |
| **Ninjutsu** | Combate a distancia | +Poder en caza de onis |
| **Taijutsu** | Cuerpo a cuerpo, escolta | +Éxito en misiones de fuerza |
| **Genjutsu** | Engaño, distracción | +Botín y -detección |
| **Iryō** | Medicina | Cura heridas más rápido |

**Estadísticas:** Poder, Velocidad, Suerte. Suben con nivel y equipo.

**Rasgos (1–2 por ninja):** *Pies de pluma* (+10% velocidad), *Sangre fría* (+éxito en riesgo alto), *Ojo de halcón* (+botín), *Nunca duerme* (+1 misión de rutina), *Maldito* (+riesgo, +recompensa).

**Heridas:** al fallar una misión peligrosa el ninja queda herido (no muere). No puede usarse durante X minutos; se cura con tiempo, con Iryō o con chakra.

**Reclutamiento:**
- **Historia:** 6–8 ninjas fijos con diálogo y misión propia.
- **Invitaciones:** recurso raro de misiones/eventos; se canjea por un ninja aleatorio con pity.
- **Sin gacha de pago.** Las invitaciones no se compran con dinero.

**Ejemplos de roster:**

| Ninja | Rareza | Especialidad | Rasgo |
|---|---|---|---|
| Hana, la del sauce | Poco común | Iryō | Manos frías |
| Chico de la máscara de zorro | Raro | Genjutsu | Sonrisa torcida |
| El Sensei Tuerto | Épico | Taijutsu | Sangre fría |
| La Sombra que No Existe | Legendario | Sigilo | Nunca duerme |

### 7.3 Misiones y rutinas

El **Tablón de misiones** ofrece 3–5 contratos cada cierto tiempo. Cada misión tiene tipo, duración, poder recomendado, riesgo y botín.

| Tipo | Duración base | Riesgo | Coste en koku | Recompensa típica | Desbloqueo |
|---|---|---|---|---|---|
| Patrulla del bambú | 1 min | Bajo | 10 | 18 koku | inicio |
| Vigilancia del puente | 5 min | Bajo | 40 | 80 koku, 8 ryo | inicio |
| Robo de mapa | 30 min | Medio | 200 | 420 koku, 45 ryo, pergamino | 15 min |
| Escolta del mercader ciego | 2 h | Medio | 700 | 1,5 K koku, 160 ryo, seda | 1 h |
| Caza del oni del bosque | 4 h | Alto | 1,8 K | 4 K koku, esencia oni | provincia 2 |
| Infiltración en la capital | 8 h | Alto | 4 K | 10 K koku, equipo raro | provincia 3 |
| Asalto al castillo Kuro | 24 h | Extremo | 12 K | 40 K koku, legendario | provincia 5 |

**Reglas:**

- **Coste:** la misión consume koku al lanzarse. Así el arrozal y el mercado importan toda la partida.
- **Éxito:** `p = clamp(0,10, 0,95, 0,75 × (poder / recomendado)^0,6)`. A igualdad de poder, 75%. Al 50% de poder, ~49%. Al 150%, 95%.
- **Fallo:** se recupera el 25% del coste y no hay botín. Los ninjas pueden quedar heridos.
- **Riesgo:** Seguro (×0,8 recompensa, sin heridas), Arriesgado (×1,0), Temerario (×1,4, heridas posibles).
- **Rutina:** repite automáticamente una misión mientras haya koku. Se desbloquea con el rango Chūnin. Máximo 2 rutinas activas (3 con mejoras de clan). Es el motor idle principal.
- **Acelerar:** un jutsu o chakra puede terminar una misión al instante; nunca se paga con dinero real.

**Ejemplo de sabor:**

> *El puente de cuerda cruje. Al otro lado, dos guardias y un farol. Tienes hasta que el farol parpadee.*

### 7.4 Chakra y jutsus

Recurso de **acción**, no de espera. Se acumula solo y se gasta en momentos puntuales.

- Capacidad base 100. Regeneración base 1 cada 20 s. El Santuario sube capacidad y regeneración.
- Botón **Meditar** (cooldown 60 s): +5 chakra y una frase del sensei. Activo opcional, nunca obligatorio.

| Jutsu | Coste | Efecto | Desbloqueo |
|---|---|---|---|
| **Kage Bunshin** | 30 | Termina al instante la primera misión activa | 5 min |
| **Velo de humo** | 20 | +25% de éxito en la próxima misión | Dojo 3 |
| **Ojo del halcón** | 15 | Revela el botín exacto antes de recoger | Mercado 3 |
| **Meditación profunda** | 10 | +100% regeneración de chakra durante 30 min | Santuario 5 |
| **Kawarimi** | 40 | Anula una herida y devuelve al ninja | Biblioteca 5 |

Los jutsus deben ser **deseables pero no spameables**: el jugador entra, gasta 2–3 y sigue.

### 7.5 Equipo, botín y forja

**Ranuras por ninja:** arma (kunai/katana), armadura (shinobi-gi), amuleto (omamori) y máscara (cosmética + bonus pequeño).

**Materiales:** Seda, Acero, Bambú, Tinta y Esencia oni. Salen de misiones y jefes.

**Rarezas de equipo:** Común → Legendario. Se forjan en la Herrería con materiales + ryo y se mejoran con duplicados.

**Sets:** 2 piezas y 4 piezas dan bonus temáticos (p. ej., *Set del Sauce*: +10% curación, +5% velocidad).

**Botín:** nunca es basura pura. Todo se vende en el Mercado o se desmonta en materiales. El jugador siempre avanza.

### 7.6 Investigación (Biblioteca)

Árbol de pergaminos con 4 ramas. Los nodos cuestan pergaminos y tiempo real (minutos/horas), no dinero.

| Rama | Nodos de ejemplo | Efecto |
|---|---|---|
| **Sigilo** | Pies ligeros · Sombra doble · Silencio absoluto | -10% tiempo de misión, +1 rutina, +éxito |
| **Comercio** | Contabilidad · Rutas de seda · Regateo | +15% ryo, +10% venta, mejor tablón |
| **Espíritu** | Respiración · Vacío · Mil máscaras | +cap chakra, +offline hasta 24 h, +suerte |
| **Guerra** | Formación · Filo envenenado · Muro de escudos | +poder, +éxito en jefes, -heridas |

**Regla de oro:** las mejoras de calidad de vida (offline, rutinas, auto-recogida) van en la rama de Espíritu y Sigilo, y se desbloquean **pronto**. Un idle sin QoL temprano se abandona.

### 7.7 Provincias y jefes

Mapa del Reino de Kagen con 7 provincias en el acto 1. Cada una tiene poder recomendado, 2–3 misiones nuevas, un jefe y 1 secreto de lore.

| # | Provincia | Tema | Poder rec. | Jefe |
|---|---|---|---|---|
| 1 | Valle de la Niebla Baja | Tutorial | 0 | — |
| 2 | Bosque de los Susurros | Sigilo | 120 | Oni del Bambú |
| 3 | Río de Cristal | Comercio | 450 | La Dama del Río |
| 4 | Monte Kuro | Guerra | 1,2 K | General Kuro |
| 5 | Ciudad Amurallada de Hoshino | Infiltración | 4 K | El Monje sin Rostro |
| 6 | Templo Prohibido | Genjutsu | 12 K | La Máscara Vacía |
| 7 | Islas del Dragón Dormido | Fin del acto 1 | 30 K | Dragón de Humo |

**Jefes:** misión especial de 30 min–2 h con fases. El jugador ve el daño por ronda y puede reintentar. Primer intento gratis; los siguientes cuestan koku. Sueltan materiales únicos y desbloquean la siguiente provincia.

**Secretos:** un punto interactivo por provincia que da lore, una máscara o un bonus permanente pequeño. Fomenta mirar el mapa.

### 7.8 Reencarnación: El Ciclo

Cuando la aldea alcanza el nivel 10 y se derrota al Oni del Bambú, se abre el **Templo de la Sombra**.

**Qué se reinicia:** edificios, recursos (koku, ryo, materiales, pergaminos), misiones y nivel de aldea.
**Qué se conserva:** ninjas y equipo (con un coste: se retiran las máscaras, no los nombres), logros, máscaras, récords, Legado y cosméticos.

**Ganancia de Legado:**

```
Legado = floor(8 × (kokuTotalDeLaVida / 250.000)^0,45)
```

Ejemplos: 100 K koku → 5; 1 M → 14; 10 M → 39; 100 M → 110.

**Efectos del Legado:**

- Pasivo: +0,5% a toda la producción por cada punto **total** ganado en la cuenta (no se gasta).
- Moneda: se gasta en el **árbol de las Mil Máscaras** (ramas permanentes: inicio con más koku, misiones más cortas, +1 hueco de escuadrón, desbloqueo de provincias, aspecto de la aldea).

**Árbol de las Mil Máscaras (ejemplos):**

| Nodo | Coste | Efecto |
|---|---|---|
| Bolsa del viajero | 3 | Empiezas con 500 koku |
| Pies de humo | 5 | -15% duración de misiones para siempre |
| Tercera sombra | 8 | +1 hueco de escuadrón |
| Memoria del sauce | 12 | Conservas un edificio al reencarnar |
| Ojo del Kage | 20 | +1 rutina y auto-recogida |
| Mil máscaras | 40 | +25% Legado futuro |

**Frecuencia objetivo:** primera reencarnación en 2–3 días de juego activo; después, cada 2–5 días según eficiencia. El prestigio debe ser una decisión emocionante, no un castigo.

### 7.9 Progreso offline

- **Capacidad base:** 8 h. Mejoras de investigación y Legado la suben hasta 24 h.
- **Eficiencia:** 100% dentro del cap. Pasado el cap, la producción se detiene (no se penaliza con 0,5×: se para y se avisa).
- **Rutinas offline:** se simulan en orden, consumiendo koku. Si se acaba el koku, la rutina se pausa y se reanuda cuando la producción lo permita.
- **Resumen al volver:** modal con desglose (koku, ryo, misiones completadas, nivel subido, heridos) y botón «Recoger todo».
- **Notificación push (PWA, opcional):** «Tu rutina se detuvo: la despensa está vacía» o «La aldea te espera».

**Regla:** el jugador nunca debe perder progreso por desconectarse. Como mucho, deja de ganar.

### 7.10 Diario, logros y estadísticas

- **Diario de la aldea:** lista de eventos con hora («Hana volvió del puente con un mapa mojado»).
- **Logros:** 40–60 en el acto 1. Ejemplos: *Sombra entre las sombras* (100 misiones sin ser detectado), *El pozo vuelve a dar agua* (arrozal nivel 10), *Nadie muere hoy* (5 misiones seguidas sin heridos), *Mil máscaras* (reencarnar 10 veces).
- **Estadísticas:** misiones, jefes, koku de por vida, mejor racha, tiempo jugado, provincia favorita. Se comparten en el perfil.

### 7.11 Social (capa ligera, asíncrona)

| Espacio | Qué es | Cuándo |
|---|---|---|
| **Clan** | Hasta 30 jugadores, roles Kage/Jōnin/Genin, nivel de clan, chat interno y tablón | al desbloquear Casa de Té |
| **Cofre del Clan** | Todos aportan botín; al llenar 3 umbrales se abre y reparte recompensas semanales | semanal |
| **Jefe de clan** | Oni con vida compartida; cada miembro aporta daño con sus escuadrones | semanal |
| **El Bando** | Feed de noticias del reino generado por hitos reales de jugadores | siempre |
| **Casa de Té** | Chat global moderado, canales y normas visibles | con cuenta |
| **Tablones** | Anuncios de clan/búsqueda de grupo/intercambio | con cuenta |
| **Cartas de bambú** | Mensajes privados asíncronos con sello y animación de paloma | con cuenta |
| **Duelos de Sombras** | Incursión opcional contra la aldea de otro jugador (copia), sin pérdida permanente, con registro de defensa | v1.1 |
| **Tablón de las Mil Máscaras** | Ranking de temporada (8 semanas) por provincia, jefes y Legado | temporadas |

**Moderación desde el día 1:** filtro automático, límite de mensajes, denuncias, silencios de 24 h y revisión humana para sanciones mayores. Mensajes guardados 90 días. Edad mínima 14 (como referencia).

**Anti-toxicidad:** el PvP es opt-in, no quita progreso real y no se puede atacar a alguien muy por debajo de tu poder. El foco social es cooperativo.

### 7.12 Eventos y temporadas

| Evento | Duración | Qué añade |
|---|---|---|
| **Festival de las Linternas** | 2 semanas | Recolecta linternas, mascota y skin de aldea |
| **Noche de los Oni** | 2 semanas | Jefes con modificadores, doble esencia |
| **Mercado de Sombras** | 1 semana | Intercambio y +50% ryo en ventas |
| **Año Nuevo en Kagen** | 1 semana | Regalo diario, máscara conmemorativa |

Las temporadas reinician el **ranking**, no el progreso. Recompensas cosméticas y títulos.

---

## 8. Economía y balance

### 8.1 Monedas y recursos

| Recurso | Se obtiene de | Se gasta en | Aparece |
|---|---|---|---|
| **Koku** 🍚 | Arrozal, misiones | Edificios, coste de misiones | inicio |
| **Ryo** 🪙 | Mercado, misiones, ventas | Reclutar, forjar, rerolls | 10 min |
| **Chakra** ☯ | Regeneración, meditar, santuario | Jutsus, curar heridas | 5 min |
| **Pergaminos** 📜 | Misiones, jefes, eventos | Investigación, invitaciones | 30 min |
| **Honor** 🏮 | Clan, duelos, temporadas | Donaciones de clan, tienda de temporada | 1 h |
| **Legado** 🎴 | Reencarnación | Árbol de las Mil Máscaras | prestigio |
| **Materiales** | Misiones, desmontar | Forja, mejoras | 45 min |

**Regla:** el jugador ve como máximo 3 monedas en la barra superior; el resto se despliega. Se introducen de una en una.

### 8.2 Fórmulas

**Coste de edificio:**

```
C(n) = C1 × r^(n−1)        (r = 1,15 – 1,22 según edificio)
```

**Producción:**

```
P(n) = P1 × n^1,12 × multiplicadores × hitos
hitos: ×2 en n = 10, 25, 50, 100
```

**Poder de escuadrón:**

```
poder = Σ poderNinja × (1 + 0,08 × nivelDojo) × bonusEquipo × bonusInvestigación
```

**Misión:**

```
recompensa = base × (duraciónMin / 60)^0,85 × multRiesgo × multPoder
coste      = 0,35 × recompensaBase
éxito      = clamp(0,10, 0,95, 0,75 × (poder / recomendado)^0,6)
fallo      = 25% de la recompensa, sin botín
```

**Offline:**

```
dt = min(now − lastSeen, capHoras × 3600)
```

**Legado:**

```
legado = floor(8 × (kokuVida / 250.000)^0,45)
```

> Todos los números son provisionales y viven en una hoja de cálculo (`docs/economia.ods`) que se ajustará con pruebas. Ninguna fórmula se escribe en código sin pasar por ahí.

### 8.3 Objetivos de ritmo

| Hito | Tiempo objetivo | Cómo se mide |
|---|---|---|
| Primera mejora | 30 s | desde el primer clic |
| Primer edificio nuevo | 3 min | — |
| Segundo ninja | 8 min | — |
| Rutina desbloqueada | 20 min | — |
| Primera provincia | 30–45 min | — |
| Primer jefe | 3–4 h | — |
| Primera reencarnación | 2–3 días | 2–3 sesiones/día |
| Offline cap completo | 24 h | con investigación |
| Contenido del acto 1 | 15–25 h | jugador medio |

### 8.4 Reglas económicas

1. **Nunca pay-to-win.** No se vende poder, tiempo ni probabilidad.
2. **Sin muros de energía.** Las misiones usan koku, que se produce solo.
3. **Sin pérdidas duras.** Fallar cuesta tiempo y koku, no borra ninjas ni equipo.
4. **QoL temprano.** Auto-recogida y rutinas en la primera hora si es posible (tutorial + rango).
5. **Números legibles.** Formato español: 1.234, 1,2 K, 3,4 M, 5,6 B. Tooltips con el valor exacto.
6. **Cada sesión debe terminar con algo que hacer «en 5 minutos».** Nunca dejar al jugador sin próxima acción.

---

## 9. Interfaz y experiencia

### 9.1 Pantallas

| Pantalla | Contenido | Prioridad MVP |
|---|---|---|
| **Aldea** | Escena lateral, edificios pulsables, próximo hito, resumen idle | Sí |
| **Misiones** | Tablón, escuadrón, riesgo, temporizador, rutina | Sí |
| **Ninjas** | Roster, nivel, equipo, heridas, rasgos | Sí |
| **Mapa** | Provincias, poder recomendado, jefes, secretos | Sí |
| **Forja** | Materiales, crafteo, sets | Sí (básico) |
| **Biblioteca** | Árbol de investigación | Sí (6 nodos) |
| **Templo** | Reencarnación, árbol de Legado | Sí |
| **Diario** | Eventos y logros | Sí |
| **Clan / Casa de Té / Bando / Cofre** | Capa social | v1.1 |
| **Ajustes** | Guardado, exportar/importar, audio, accesibilidad | Sí |

### 9.2 Wireframe de la pantalla principal (móvil, vertical)

```
┌──────────────────────────────────────────┐
│  🍚 1.240   🪙 320   ☯ 48/100        ⚙️  │
├──────────────────────────────────────────┤
│                                          │
│        ☾      nubes      montañas        │
│                                          │
│   🎋🎋     🏯         ⛩️        🏠🏠      │
│         [Arrozal]  [Dojo]  [Mercado]     │
│                                          │
│   Neko-sensei: «La aldea despierta       │
│   contigo.»                              │
│                                          │
│   ┌──────────────────────────────────┐   │
│   │  Rutina activa · Patrulla 00:42  │   │
│   │  ▓▓▓▓▓▓▓▓░░░░  3/5 completadas   │   │
│   └──────────────────────────────────┘   │
├──────────────────────────────────────────┤
│  Aldea   Misiones   Ninjas   Mapa   Más  │
└──────────────────────────────────────────┘
```

### 9.3 Reglas de UX

- **Una acción principal por pantalla**, grande y clara.
- **Timers siempre visibles** y con texto («listo en 00:42»), nunca solo un icono.
- **Badges discretos** en pestañas con algo pendiente: misión lista, ninja curado, investigación terminada.
- **Recoger todo** cuando haya 3+ recompensas. Nunca obligar a 20 clics.
- **Confirmación solo para acciones irreversibles** (reencarnar, gastar Legado).
- **Offline:** modal al volver con un botón para cerrar y otro para ver el desglose.
- **Accesibilidad:** escala de UI, reducir movimiento, alto contraste, navegación con teclado, etiquetas ARIA en botones.
- **Móvil primero:** botones ≥44 px, sin hover obligatorio, sin scroll horizontal.

### 9.4 Flujo de los primeros 30 minutos

| Minuto | Qué pasa |
|---|---|
| 0:00 | Pergamino de apertura, nombre de aldea, elegir 1 de 3 máscaras (cosmética) |
| 0:30 | Primera misión de 1 min, tutorial de Neko-sensei |
| 1:30 | Recompensa + construir Arrozal (resaltado) |
| 2:30 | Segunda misión de 3 min; se presenta Meditar |
| 5:30 | Dojo + segundo ninja gratis |
| 6:30 | Primer jutsu (Kage Bunshin) de prueba |
| 8:00 | Tablón con 3 misiones y elección de riesgo |
| 12:00 | Mercado: vender botín y desbloquear ryo |
| 15:00 | Primera rutina (auto-repetición) |
| 20:00 | Mapa: se revela el Bosque de los Susurros |
| 30:00 | Mini-jefe y ninja raro; objetivo visible: nivel de aldea 5 |

**Gancho a 24 h:** el juego explica el cap offline, la rutina y el próximo desbloqueo. Al volver, el resumen demuestra que la aldea siguió viva.

---

## 10. Dirección de arte: pixel art retro

### 10.1 Paleta maestra (16 colores)

| Uso | Color | Hex |
|---|---|---|
| Fondo noche | Azul tinta | `#0B0E1A` |
| Sombra profunda | Índigo | `#1B2340` |
| Sombra media | Azul humo | `#33415C` |
| Sombra clara | Pizarra | `#5C6B8A` |
| Niebla | Gris luna | `#A7B4C8` |
| Blanco | Luna | `#F3F0E6` |
| Papel | Washi | `#E8DCC0` |
| Madera clara | Cedro | `#8A5A3B` |
| Madera oscura | Corteza | `#4A2F23` |
| Rojo | Sangre | `#C1121F` |
| Rojo claro | Laca | `#E76F51` |
| Dorado | Farolillo | `#E9C46A` |
| Jade | Verde santuario | `#2A9D8F` |
| Bambú | Verde hoja | `#6A994E` |
| Púrpura | Oni | `#6D3B8E` |
| Cian | Chakra | `#4CC9F0` |

Variantes de color accesibles para daltonismo: intercambiar rojo/verde por rojo/cian en UI de riesgo.

### 10.2 Resolución y cámara

- **Escena virtual:** 480×270 px (16:9), escalada en múltiplos enteros (×2 = 960×540, ×3 = 1440×810).
- **Tiles:** 16×16. Personajes: 24×32. Edificios: 48×48 a 96×80.
- **Vista:** lateral, tipo «corte» de la aldea: cielo con luna y parallax de montañas, bosque de bambú, tejados, farolillos y siluetas de ninjas. La cámara se desplaza en horizontal si la aldea crece.
- **Crisp:** `image-rendering: pixelated`, sin filtros de suavizado, sin rotaciones de sprites.

### 10.3 Composición de la escena

- **Capas:** cielo → montañas → bosque → aldea → primer plano (bambú/hojas).
- **Vida:** hojas que caen, humo de chimeneas, farolillos que parpadean, gato que se mueve, pájaro ocasional. Nada que distraiga de los botones.
- **Clima:** lluvia fina, niebla baja y luna llena como variantes por provincia/evento.
- **Día/noche:** la aldea siempre de noche, pero con paletas por provincia (jade en el río, púrpura en el templo).

### 10.4 UI

- **Paneles:** 9-slice de papel washi con borde de tinta y esquinas de madera. Dos variantes: pergamino (contenido) y tableta de madera (acciones).
- **Botones:** relieve de 2 px, sombra dura, estado pulsado 1 px abajo. Sin gradientes suaves.
- **Iconos:** 16×16 y 24×24, contorno de 1 px, legibles en miniatura.
- **Timers:** barra segmentada tipo sello, no spinner moderno.
- **Fuente:** *Pixelify Sans* o *Silkscreen* (Google Fonts, OFL) con **latin-ext**; comprobar `ñ á é í ó ú ü ¡ ¿`. Tamaños 8/16/24 px, sin antialiasing.
- **Transiciones:** fundidos de 100–150 ms, cortinillas de pergamino al cambiar de pantalla. Respetar «reducir movimiento».

### 10.5 Assets mínimos para el MVP

| Asset | Cantidad | Notas |
|---|---|---|
| Escenario base de aldea | 1 | 480×270, 3 capas de parallax |
| Edificios | 9 | 6 en MVP, 3 bloqueados con silueta |
| Ninjas (sprites) | 6 | idle + caminar, 2–4 frames |
| Neko-sensei | 1 | 2 frames + bocadillo |
| Oni (jefe) | 1 | 4 frames de ataque |
| Iconos de recursos | 7 | koku, ryo, chakra, pergamino, honor, legado, material |
| Iconos de especialidad | 5 | sigilo, ninjutsu, taijutsu, genjutsu, iryō |
| Máscaras | 6 | cosméticas |
| Paneles UI | 4 | pergamino, madera, botón, pestaña |
| Efectos | 6 | humo, hoja, shuriken, destello, monedas, subida de nivel |
| Fondos de provincia | 3 | bosque, río, montaña |

**Pipeline:** Aseprite → hoja de sprites (atlas) → JSON de frames. Placeholder primero (formas y emojis), arte final después. Nada de mezclar estilos.

### 10.6 Audio

- **Música:** chiptune con koto y shamisen, loop de 60–90 s por zona. Volumen bajo por defecto.
- **Ambiente:** grillos, bambú, agua, campanas lejanas.
- **SFX:** shuriken, papel, monedas, subida de nivel, taiko al iniciar jefe.
- **WebAudio** o Howler.js; sin autoplay antes de la primera interacción; mute persistente.

---

## 11. Técnico

### 11.1 Stack recomendado

| Fase | Stack | Motivo |
|---|---|---|
| **Prototipo (M1–M4)** | Vite + TypeScript + Canvas 2D + DOM/CSS | Rápido, sin dependencias pesadas, control total del pixel |
| **Estado** | Store propio con reducer + eventos | Fácil de testear y de guardar |
| **Números grandes** | `break_infinity.js` cuando se pase de 1e15 | Evita desbordes en late game |
| **Persistencia** | `localStorage` + export/import JSON | Cero fricción, sin cuenta |
| **Pruebas** | Vitest (economía, offline, prestigio) | El balance se rompe fácil |
| **Fase online (M5)** | Node + Fastify + PostgreSQL + Prisma | Guardado en nube, ranking, noticias |
| **Tiempo real (si hace falta)** | WebSocket o SSE solo para chat/noticias | No para el núcleo idle |
| **Hosting** | GitHub Pages/Netlify (fase 1) → VPS pequeño (fase 2) | Coste bajo, como la referencia |
| **Analítica** | Plausible/Umami o eventos propios, sin cookies de ads | Privacidad |

**Decisión:** no usar Phaser para el MVP. La escena es una imagen con zonas pulsables y partículas; Canvas 2D + DOM es más simple y más rápido de iterar. Si el juego crece en animación, se evalúa.

### 11.2 Arquitectura propuesta

```
src/
├─ main.ts
├─ core/
│  ├─ loop.ts          # tick 10 fps, delta, pausa
│  ├─ state.ts         # estado + reducer
│  ├─ save.ts          # versionado, export/import
│  ├─ numbers.ts       # formato es-ES, break_infinity
│  └─ rng.ts           # PRNG con semilla (repetible en tests)
├─ data/
│  ├─ buildings.ts
│  ├─ missions.ts
│  ├─ ninjas.ts
│  ├─ research.ts
│  ├─ provinces.ts
│  └─ strings.es.ts    # textos, i18n-ready
├─ systems/
│  ├─ economy.ts       # producción, costes, hitos
│  ├─ missions.ts      # éxito, botín, rutinas
│  ├─ offline.ts       # simulación de ausencia
│  ├─ prestige.ts
│  └─ achievements.ts
├─ ui/
│  ├─ screens/         # aldea, misiones, ninjas, mapa...
│  ├─ components/      # panel, botón, timer, tooltip
│  └─ styles/
└─ render/
   ├─ scene.ts
   ├─ parallax.ts
   └─ particles.ts
```

### 11.3 Guardado (esquema v1)

```json
{
  "v": 1,
  "createdAt": 1765000000000,
  "lastSeen": 1765000000000,
  "village": { "name": "Sauce Dormido", "level": 3 },
  "resources": { "koku": 1240, "ryo": 320, "chakra": 48, "scrolls": 2, "honor": 0, "legado": 0 },
  "buildings": { "arrozal": 4, "dojo": 2, "mercado": 1 },
  "ninjas": [
    { "id": "n1", "tpl": "genin", "level": 3, "xp": 40, "specialty": "sigilo", "injuredUntil": 0 }
  ],
  "missions": {
    "active": [
      { "id": "m1", "tpl": "patrulla", "start": 1765000000000, "end": 1765000060000, "squad": ["n1"], "risk": "seguro" }
    ],
    "routine": { "tpl": "patrulla", "squad": ["n1"], "risk": "seguro" }
  },
  "research": { "pies_ligeros": 1 },
  "stats": { "lifetimeKoku": 5000, "prestiges": 0, "missionsDone": 12 }
}
```

- **Versionado + migraciones** desde el día 1.
- **Checksum** sencillo para detectar ediciones accidentales (no es anti-cheat).
- **Export/import** en texto para no perder progreso al limpiar el navegador.

### 11.4 Offline y anti-cheat

- En local no hay anti-cheat real (el jugador es dueño de su partida). Es aceptable.
- En online: **el servidor manda**. Guarda `lastSeen` del servidor, valida acciones, recalcula la economía y limita frecuencia. El cliente solo presenta.
- El cálculo offline debe ser determinista y con un **límite de iteraciones** para evitar bloqueos por rutinas de 1 minuto durante 24 h (simular por lotes, no una por una).

### 11.5 i18n y accesibilidad

- Todos los textos en `strings.es.ts`, con claves. Nada hardcodeado en la UI.
- Formato de números/fechas con `Intl` (`es-ES`).
- Contraste mínimo AA en textos de UI; rojo/verde nunca como único indicador.
- Soporte de teclado y lector de pantalla en botones y pestañas.

---

## 12. Plan de producción

| Hito | Entregable | Criterio de «hecho» | Esfuerzo |
|---|---|---|---|
| **M0 · Diseño** | Este documento, paleta, wireframes | Aprobado por ti | ✅ |
| **M1 · Esqueleto** | Vite + TS, loop, guardado, koku, arrozal, primer botón | Se abre, produce y guarda al recargar | 1 sesión |
| **M2 · Núcleo idle** | Misiones con timers, escuadrón, offline, dojo, 3 ninjas | 15 min jugables sin errores | 2–3 sesiones |
| **M3 · Contenido** | 6 edificios, 8 misiones, mapa, provincia 2, jefe, forja, 6 nodos | 2 h de progresión con un objetivo claro | 3–5 sesiones |
| **M4 · Meta y pulido** | Reencarnación, Legado, logros, diario, UI pixel, móvil | Primera reencarnación posible; se ve bien en teléfono | 2–3 sesiones |
| **M5 · Social v1** | Cuentas, guardado en nube, ranking, El Bando, clanes | Dos jugadores ven sus logros y compiten | 3–6 sesiones |
| **M6 · Beta** | Balance, eventos, moderación, deploy, analítica | 10 personas juegan una semana sin bugs graves | continuo |

**MVP real:** M1–M4, sin servidor. Es el corte que se puede enseñar y probar.

**Riesgo de alcance:** la capa social (M5) puede comerse el proyecto. No se empieza hasta que M4 sea divertido en solitario.

---

## 13. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| **Alcance social/backend** | Alto | MVP local primero; clanes después de validar el bucle |
| **Balance roto** | Alto | Hoja de cálculo + tests de ritmo + telemetría en beta |
| **Arte pixel inconsistente** | Medio | Paleta cerrada, 1 estilo, placeholders y luego arte final |
| **Contenido se agota** | Medio | Reencarnación, temporadas y eventos ligeros |
| **Moderación del chat** | Medio | Lanzar sin chat global; empezar con tablón de clan y filtros |
| **Cheats en nube** | Medio | Servidor autoritativo desde el día 1 de cuentas |
| **Nombre/marca** | Bajo | Título provisional; revisar disponibilidad antes de publicar |
| **Fatiga de idle** | Medio | Sesiones cortas, hitos visibles, QoL temprano, sin muros |
| **Privacidad/menores** | Medio | 14+, sin ads, datos mínimos, borrado de cuenta |

---

## 14. Decisiones abiertas

| Pregunta | Recomendación |
|---|---|
| ¿Título definitivo? | *Un Millón de Ninjas* como provisional; decidir antes de M3 |
| ¿Gacha de ninjas? | **No.** Invitaciones ganadas + historia + pity |
| ¿Muerte permanente? | **No.** Heridas con temporizador |
| ¿PvP en lanzamiento? | **No.** Duelos opt-in en v1.1 |
| ¿Cuenta obligatoria? | **No.** Local primero; nube opcional |
| ¿Chat global? | **Diferido.** Tablón de clan y noticias primero |
| ¿Vista isométrica? | **No.** Lateral, más barata y más legible |
| ¿Monetización? | **Cosméticos + donaciones.** Sin anuncios |
| ¿Idiomas? | Español; claves i18n desde el inicio |
| ¿Frecuencia de prestigio? | 2–3 días la primera; ajustar con pruebas |

---

## 15. Anexos

### 15.1 Checklist del MVP

- [ ] Bucle de tick + guardado + migraciones
- [ ] Arrozal, Dojo, Mercado, Santuario, Herrería, Biblioteca
- [ ] 8 misiones con timers, riesgo y botín
- [ ] Rutina automática con consumo de koku
- [ ] Progreso offline + resumen al volver
- [ ] 6 ninjas con especialidad, nivel y heridas
- [ ] Equipo básico y forja
- [ ] 6 nodos de investigación
- [ ] Mapa con 3 provincias y 1 jefe
- [ ] Reencarnación + 6 nodos de Legado
- [ ] Diario, 15 logros, ajustes y export/import
- [ ] UI responsive y legible en móvil
- [ ] Pruebas de economía, offline y prestigio
- [ ] Escena pixel con parallax y partículas

### 15.2 Banco de textos

- **Noticia:** «🦊 La kunoichi Hana ha robado el mapa del daimyo sin que nadie la viera.»
- **Noticia:** «🏮 El Clan del Sauce ha derrotado al Oni del Bambú. La aldea respira.»
- **Misión:** «El puente de cuerda cruje. Al otro lado, dos guardias y un farol.»
- **Neko-sensei:** «Un ninja que corre llega antes; uno que espera, llega mejor.»
- **Neko-sensei:** «La despensa está vacía. Hasta las sombras comen arroz.»
- **Reencarnación:** «La aldea te recuerda. Otra máscara te espera.»
- **Logro:** «Sombra entre las sombras: 100 misiones sin ser detectado.»
- **Chat de clan:** «Buenas noches, sombras. ¿Quién cubre el turno del río?»

### 15.3 Glosario

| Término | Significado |
|---|---|
| **Koku** | Medida de arroz; moneda base y combustible de misiones |
| **Ryo** | Moneda de comercio para reclutar y forjar |
| **Chakra** | Energía para jutsus activos |
| **Legado** | Moneda de prestigio que sobrevive a la reencarnación |
| **El Ciclo** | Reencarnación: reinicio voluntario a cambio de Legado |
| **Mil Máscaras** | Reliquias y árbol de mejoras permanentes |
| **Rutina** | Misión que se repite automáticamente, también offline |
| **El Bando** | Feed de noticias del reino |
| **Casa de Té** | Chat social |
| **Cartas de bambú** | Mensajes privados asíncronos |
| **Cofre del Clan** | Objetivo cooperativo semanal |

---

*Documento vivo. Se actualiza al cerrar cada decisión y al ajustar el balance con pruebas reales.*
