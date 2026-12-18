/* ============================================================
   Un Millón de Ninjas · configuración
   Los números del prototipo viven aquí. Se recalibran en M3.
   ============================================================ */

(function (G) {
  "use strict";

  const U = (G.UMN = G.UMN || {});

  U.VERSION = 1;
  U.SAVE_KEY = "umn-save-v1";
  U.OFFLINE_CAP_SECONDS = 8 * 60 * 60; // 8 h de progreso offline

  U.BUILDINGS = {
    arrozal: {
      id: "arrozal",
      name: "Arrozal",
      flavor: "Arroz para la despensa. Y para los que salen de noche.",
      baseCost: 20,
      costGrowth: 1.32,
      baseRate: 0.5,      // koku por segundo en nivel 1
      rateGrowth: 1.17,   // +17% por nivel
      milestones: [10, 25, 50, 100]
    },
    mercado: {
      id: "mercado",
      name: "Mercado",
      flavor: "Ryo y botín para la aldea. Nadie pregunta de dónde viene… salvo el recaudador.",
      baseCost: 150,       // koku para construirlo (Nv.0 → 1)
      costGrowth: 1.32,    // coste de mejora: base × crecimiento^nivel
      baseRate: 0.06,      // ryo por segundo en nivel 1
      rateGrowth: 1.17,    // +17 % por nivel
      milestones: [10, 25, 50, 100]
    }
  };

  U.NEW_GAME = {
    koku: 12,
    ryo: 0,
    loot: 0,
    arrozalLevel: 1,
    mercadoLevel: 0
  };

  // Casa de cambio del Mercado (M5). Spread siempre perdedor a propósito:
  // comprar koku con ryo rinde menos que vender koku por ryo.
  U.MERCADO_TRADE = {
    buyRyoCost: 10,
    buyKokuBase: 40,
    buyKokuPerLevel: 6,
    sellKokuCost: 80,
    sellRyoGain: 5
  };

  U.VILLAGE_NAME = "Sauce Dormido";

  /* ---------- Ninjas (M2) ------------------------------------ */
  U.ROSTER_MAX = 6;               // huecos del roster (GDD: 6, ampliable a 12)
  U.RECRUIT_BASE_COST = 40;
  U.RECRUIT_GROWTH = 1.5;
  U.TRAINING_XP = 50;
  U.ROUTINE_UNLOCK_LEVEL = 3;     // prototipo M2 (en el GDD final: rango Chūnin)
  U.WOUND_SECONDS = 90;

  U.NINJA_COLORS = [
    "#C1121F", "#2A9D8F", "#E9C46A", "#4CC9F0",
    "#6D3B8E", "#E76F51", "#6A994E", "#A7B4C8"
  ];

  U.NINJA_NAMES = {
    given: [
      "Kaito", "Yuki", "Ren", "Aoi", "Sora", "Mei", "Daichi", "Hana",
      "Kuro", "Nagi", "Tetsu", "Rin", "Haru", "Saki", "Jun", "Mika", "Yuto", "Nana"
    ],
    family: [
      "del Sauce", "de la Niebla", "del Bambú", "el Oscuro",
      "la Silenciosa", "del Río", "de Papel", "del Faro"
    ]
  };

  U.SPECIALTIES = {
    sigilo:   { label: "Sigilo",   desc: "+éxito en misiones de sigilo" },
    ninjutsu: { label: "Ninjutsu", desc: "+éxito en misiones de ninjutsu" },
    taijutsu: { label: "Taijutsu", desc: "+éxito en misiones de fuerza" },
    genjutsu: { label: "Genjutsu", desc: "+éxito en misiones de engaño" },
    iryo:     { label: "Iryō",     desc: "+éxito en misiones de medicina" }
  };

  U.TRAITS = {
    veloz:     { label: "Veloz",     desc: "Misiones 20 % más rápidas" },
    fuerte:    { label: "Fuerte",    desc: "+25 % de poder" },
    saqueador: { label: "Saqueador", desc: "+25 % de recompensa" },
    prudente:  { label: "Prudente",  desc: "+8 % de éxito" }
  };

  /* ---------- Misiones (M2) ---------------------------------- */
  // powerRec: poder recomendado. Riesgo: Seguro / Arriesgado / Temerario.
  U.MISSIONS = [
    { id: "setas",     name: "Setas de bambú",            desc: "Recoge setas para las infusiones de Hana. Sin prisa, sin ruido.", type: "iryo",     risk: "Seguro",     durationSec: 30,  powerRec: 8,  cost: 5,   reward: 16,  xp: 10, unlockDone: 0 },
    { id: "paquete",   name: "El paquete misterioso",     desc: "Lleva un paquete sellado a la aldea vecina y no hagas preguntas.", type: "sigilo",   risk: "Seguro",     durationSec: 60,  powerRec: 14, cost: 10,  reward: 32,  xp: 14, unlockDone: 0 },
    { id: "patrulla",  name: "Patrulla del bambú",        desc: "Ronda el bosque al anochecer y marca cualquier sombra rara.",        type: "taijutsu", risk: "Seguro",     durationSec: 90,  powerRec: 20, cost: 16,  reward: 55,  xp: 20, unlockDone: 0 },
    { id: "bandidos",  name: "Bandidos del puente",       desc: "Dos guardias y un farol. El puente cruje bajo tus pies.",            type: "taijutsu", risk: "Arriesgado", durationSec: 180, powerRec: 32, cost: 30,  reward: 115, xp: 30, unlockDone: 2 },
    { id: "escolta",   name: "Escolta del mercader ciego", desc: "Acompaña a Don Anselmo y su mula hasta el puerto. No le sigas la corriente.", type: "genjutsu", risk: "Arriesgado", durationSec: 300, powerRec: 48, cost: 60, reward: 240, xp: 45, unlockDone: 5 },
    { id: "cueva",     name: "La cueva del eco",          desc: "Del fondo de la cueva responde alguien con tu propia voz.",          type: "ninjutsu", risk: "Temerario",  durationSec: 480, powerRec: 70, cost: 110, reward: 450, xp: 70, unlockDone: 9 },
    { id: "mapa",      name: "El mapa robado",            desc: "Infilítrate en la casa del recaudador y fotografía el mapa.",        type: "genjutsu", risk: "Temerario",  durationSec: 600, powerRec: 85, cost: 180, reward: 650, xp: 85, unlockDone: 14 },

    // Provincia 1 · Valle de la Niebla Baja (paso 3)
    { id: "claro",     name: "El claro velado",           desc: "En el claro, la niebla regala setas… y el Capitán de la Niebla cobra peaje.", type: "iryo", risk: "Seguro", durationSec: 210, powerRec: 34, cost: 40, reward: 185, xp: 40, unlockDone: 6, province: 1 },
    { id: "puente",    name: "Puente de cuerdas",         desc: "Cruza el puente sobre el desfiladero. Las cuerdas recitan algo en voz baja.", type: "sigilo", risk: "Arriesgado", durationSec: 330, powerRec: 52, cost: 75, reward: 330, xp: 55, unlockDone: 10, province: 1 },
    { id: "nido",      name: "El nido de avispas",        desc: "Un enjambre guarda el paso al bosque. Duele más de lo que parece.", type: "ninjutsu", risk: "Temerario", durationSec: 420, powerRec: 68, cost: 120, reward: 560, xp: 75, unlockDone: 14, province: 1 },

    // Provincia 2 · Bosque de los Susurros (paso 4, sigilo)
    { id: "sendero",   name: "Sendero que susurra",       desc: "El sendero repite tus pasos con medio segundo de retraso. No te pares.", type: "sigilo", risk: "Seguro", durationSec: 240, powerRec: 48, cost: 55, reward: 260, xp: 50, unlockDone: 18, province: 2 },
    { id: "copas",     name: "Copas sin pájaros",         desc: "Ni un pájaro canta en las copas. Algo grande respira entre ellas.", type: "genjutsu", risk: "Arriesgado", durationSec: 360, powerRec: 68, cost: 95, reward: 470, xp: 68, unlockDone: 24, province: 2 },
    { id: "tambor",    name: "El claro del tambor",       desc: "Un tambor suena sin manos en el claro. El Oni escucha la cuenta atrás.", type: "ninjutsu", risk: "Temerario", durationSec: 540, powerRec: 88, cost: 160, reward: 820, xp: 95, unlockDone: 30, province: 2 },

    // Provincia 3 · Río de Cristal (M9, comercio)
    { id: "peaje",     name: "El peaje del vado",         desc: "La Dama cobra en monedas… o en secretos. Hoy toca cruzar sin pagar.", type: "taijutsu", risk: "Seguro", durationSec: 300, powerRec: 82, cost: 140, reward: 620, xp: 85, unlockDone: 36, province: 3 },
    { id: "barca",     name: "La barca sin nombre",       desc: "Una barca cruza el río sin barquero y sin hacer ruido. Súbete.", type: "genjutsu", risk: "Arriesgado", durationSec: 450, powerRec: 104, cost: 210, reward: 980, xp: 110, unlockDone: 44, province: 3 },
    { id: "hundido",   name: "El mercado hundido",        desc: "Bajo el agua cristalina, los puestos siguen vendiendo. Nadie ha visto al tendero.", type: "ninjutsu", risk: "Temerario", durationSec: 660, powerRec: 128, cost: 320, reward: 1650, xp: 140, unlockDone: 52, province: 3 },

    // Provincia 4 · Monte Kuro (M13, guerra)
    { id: "garganta",  name: "La garganta de los estandartes", desc: "Cada estandarte clavado en la garganta lleva un nombre. El último está en blanco.", type: "taijutsu", risk: "Seguro", durationSec: 360, powerRec: 148, cost: 260, reward: 2400, xp: 170, unlockDone: 60, province: 4 },
    { id: "pasogral",  name: "El paso del general", desc: "El General Kuro revisa el paso al amanecer. Ni las sombras se atreven a cruzar antes que él.", type: "ninjutsu", risk: "Arriesgado", durationSec: 540, powerRec: 172, cost: 380, reward: 3600, xp: 200, unlockDone: 72, province: 4 },
    { id: "fortaleza", name: "La fortaleza silenciosa", desc: "Puertas sin guardias, cocinas frías, camas hechas. Alguien espera dentro… sin ruido.", type: "genjutsu", risk: "Temerario", durationSec: 720, powerRec: 198, cost: 520, reward: 5800, xp: 240, unlockDone: 84, province: 4 }
  ];

  /* ---------- Provincias (M3) --------------------------------
     Tabla del GDD §7.7. Solo la Provincia 1 es jugable en el
     paso 3; el resto son siluetas con su requisito. */
  U.PROVINCES = [
    { id: 1, name: "Valle de la Niebla Baja", theme: "El tutorial del reino", powerRec: 34, tag: "VALLE",
      bossName: "El Capitán de la Niebla", bossHpMax: 120, bounty: 600,
      lore: "Bajo la niebla baja, las setas crecen en forma de flecha hacia el sur. Alguien las planta para ti. — Neko-sensei" },
    { id: 2, name: "Bosque de los Susurros", theme: "Sigilo", powerRec: 88, tag: "BOSQUE",
      bossName: "Oni del Bambú", bossHpMax: 260, bounty: 1800,
      lore: "Los susurros del bosque repiten tu nombre al revés. Alguien está practicando para llamarte cuando vuelvas. — Neko-sensei" },
    { id: 3, name: "Río de Cristal", theme: "Comercio", powerRec: 128, tag: "RÍO",
      bossName: "La Dama del Río", bossHpMax: 360, bounty: 6000,
      lore: "El río devuelve las monedas que se le piden con amabilidad… y duplica las que se le piden con prisa. La Dama sigue esperando a que aprendas la diferencia. — Neko-sensei" },
    { id: 4, name: "Monte Kuro", theme: "Guerra", powerRec: 198, tag: "KURO",
      bossName: "General Kuro", bossHpMax: 520, bounty: 12000,
      lore: "En Monte Kuro cada estandarte lleva un nombre. El último está en blanco y espera el tuyo. — Neko-sensei" },
    { id: 5, name: "Ciudad Amurallada de Hoshino", theme: "Infiltración", powerRec: 4000, bossName: "El Monje sin Rostro" },
    { id: 6, name: "Templo Prohibido", theme: "Genjutsu", powerRec: 12000, bossName: "La Máscara Vacía" },
    { id: 7, name: "Islas del Dragón Dormido", theme: "Fin del acto 1", powerRec: 30000, bossName: "Dragón de Humo" }
  ];

  /* ---------- Islas del mundo (M10) ---------------------------
     Lat/lon para el globo terráqueo. Tu Sombra viaja sola entre
     ellas; solo las provincias desbloqueadas son visitables. */
  U.WORLD_ISLANDS = [
    { id: "inicio", name: "Isla del Sauce Dormido", short: "Sauce", lat: 16, lon: -35, province: 0, exploreSec: 15, koku: 10, ryo: 2, loot: 0, xp: 5, energyCost: 4, color: "#2A9D8F" },
    { id: "p1", name: "Valle de la Niebla Baja", short: "Valle", lat: 30, lon: 5, province: 1, exploreSec: 25, koku: 30, ryo: 6, loot: 1, xp: 12, energyCost: 10, color: "#E9C46A" },
    { id: "trueque", name: "Islote del Trueque", short: "Trueque", lat: -18, lon: 38, province: 0, neutral: true, exploreSec: 20, koku: 15, ryo: 18, loot: 1, xp: 8, energyCost: 8, color: "#4CC9F0" },
    { id: "p2", name: "Bosque de los Susurros", short: "Bosque", lat: 6, lon: 78, province: 2, exploreSec: 35, koku: 70, ryo: 14, loot: 1, xp: 20, energyCost: 14, color: "#2A9D8F" },
    { id: "p3", name: "Río de Cristal", short: "Río", lat: -14, lon: 118, province: 3, exploreSec: 45, koku: 140, ryo: 28, loot: 2, xp: 32, energyCost: 18, color: "#4CC9F0" },
    { id: "p4", name: "Monte Kuro", short: "Monte Kuro", lat: 22, lon: 165, province: 4, exploreSec: 60, koku: 300, ryo: 60, loot: 2, xp: 150, energyCost: 24, color: "#E76F51" }
  ];

  U.OFFERS_TARGET = 3;

  /* ---------- El Ciclo: Legado y Mil Máscaras (M6) --------------
     Ganancia por ciclo (GDD §7.8): floor(8 × (kokuDeLaVida/250K)^0,45).
     Pasivo: +0,5 % de producción por punto total ganado (no se gasta). */
  U.VILLAGE_LEVEL_REQ = 10;
  U.LEGACY_NODES = [
    { id: "bolsa",   name: "Bolsa del viajero",  cost: 3,  desc: "Empiezas cada vida con 500 koku en vez de 12." },
    { id: "pies",    name: "Pies de humo",      cost: 5,  desc: "Misiones un 15 % más cortas, siempre." },
    { id: "sombra",  name: "Tercera sombra",    cost: 8,  desc: "+1 hueco de ninja en el Dojo (6 → 7)." },
    { id: "memoria", name: "Memoria del sauce", cost: 12, desc: "Conservas el nivel del Arrozal al reencarnar." },
    { id: "ojo",     name: "Ojo del Kage",      cost: 20, desc: "La aldea recuerda 16 h de ausencia (offline ×2)." },
    { id: "mil",     name: "Mil máscaras",      cost: 40, desc: "+25 % de Legado ganado en futuros ciclos." }
  ];

  U.LOCKED_MESSAGES = {
    "Más": "Aquí vivirán el clan, el diario y los ajustes."
  };
})(window);
