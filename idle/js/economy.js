/* ============================================================
   Un Millón de Ninjas · economía
   Costes, producción, hitos y formato de números (es-ES).
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const DEF = U.BUILDINGS.arrozal;

  const intFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
  const oneFmt = new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });

  const COMPACT_UNITS = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"]
  ];

  U.fmtInt = function (n) {
    return intFmt.format(Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)));
  };

  U.fmtOne = function (n) {
    return oneFmt.format(Number.isFinite(n) ? n : 0);
  };

  U.formatCompact = function (n) {
    n = Number.isFinite(n) ? Math.max(0, n) : 0;
    for (const [value, suffix] of COMPACT_UNITS) {
      if (n >= value) {
        return oneFmt.format(n / value) + "\u00A0" + suffix;
      }
    }
    if (n < 10) return oneFmt.format(n);
    return intFmt.format(Math.floor(n));
  };

  U.formatRate = function (perSecond) {
    return U.formatCompact(perSecond) + "/s";
  };

  U.formatDuration = function (seconds) {
    const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    if (s < 60) return s + " s";
    const min = Math.floor(s / 60);
    if (min < 60) return min + " min";
    const h = Math.floor(min / 60);
    const rest = min % 60;
    return rest > 0 ? h + " h " + rest + " min" : h + " h";
  };

  /* ---------- Nivel de jugador / cuenta (M7) ------------------
     Persiste entre vidas (reencarnación) y, en la versión real,
     vivirá en tu cuenta. Fuentes de XP: misiones, mejoras de
     edificios, jefes provinciales y reencarnar. */
  U.ensurePlayer = function (state) {
    if (!state.player || typeof state.player !== "object") {
      state.player = { level: 1, xp: 0 };
    }
    state.player.level = Math.max(1, Math.min(100, Math.floor(state.player.level || 1)));
    state.player.xp = Math.max(0, Math.floor(state.player.xp || 0));
    return state.player;
  };

  U.playerXpForLevel = function (level) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    return 100 + (lv - 1) * 60;
  };

  U.playerRankForLevel = function (level) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    if (lv >= 50) return "Sombra del Kage";
    if (lv >= 35) return "ANBU";
    if (lv >= 20) return "Jōnin";
    if (lv >= 10) return "Chūnin";
    if (lv >= 5) return "Genin";
    return "Aprendiz";
  };

  U.addPlayerXp = function (state, amount) {
    const player = U.ensurePlayer(state);
    player.xp += Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
    let gained = 0;
    while (player.level < 100 && player.xp >= U.playerXpForLevel(player.level)) {
      player.xp -= U.playerXpForLevel(player.level);
      player.level += 1;
      gained += 1;
    }
    if (player.level >= 100) player.xp = 0;
    return gained;
  };

  U.offersTarget = function (state) {
    const level = state?.player?.level || 1;
    return level >= 3 ? 4 : U.OFFERS_TARGET;
  };

  U.milestonesPassed = function (level) {
    let count = 0;
    for (const m of DEF.milestones) if (level >= m) count++;
    return count;
  };

  U.legacyMultiplier = function (stateOrTotal) {
    const total = typeof stateOrTotal === "number"
      ? stateOrTotal
      : (stateOrTotal?.legacy?.totalEarned || 0);
    return 1 + 0.005 * Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  };

  U.rateFor = function (level, legacyTotal) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    return DEF.baseRate * Math.pow(DEF.rateGrowth, lv - 1) *
      Math.pow(2, U.milestonesPassed(lv)) * U.legacyMultiplier(legacyTotal || 0);
  };

  U.costFor = function (level) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    return Math.ceil(DEF.baseCost * Math.pow(DEF.costGrowth, lv - 1));
  };

  U.nextMilestoneFor = function (level) {
    for (const m of DEF.milestones) if (m > level) return m;
    return null;
  };

  U.nextLevelGain = function (level) {
    const now = U.rateFor(level);
    const next = U.rateFor(level + 1);
    return now > 0 ? next / now - 1 : 0;
  };

  U.upgradeArrozal = function (state) {
    const level = state.buildings.arrozal;
    const cost = U.costFor(level);
    if (!Number.isFinite(state.resources.koku) || state.resources.koku + 1e-9 < cost) {
      return false;
    }
    state.resources.koku = Math.max(0, state.resources.koku - cost);
    state.buildings.arrozal = level + 1;
    state.stats.upgrades = (state.stats.upgrades || 0) + 1;
    return true;
  };

  /* ============================================================
     Mercado y ryo (M5)
     ============================================================ */

  const MDEF = U.BUILDINGS.mercado;

  function marketMilestonesPassed(level) {
    let count = 0;
    for (const m of MDEF.milestones) if (level >= m) count++;
    return count;
  }

  U.mercadoRateFor = function (level, legacyTotal) {
    const lv = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
    if (lv < 1) return 0;
    return MDEF.baseRate * Math.pow(MDEF.rateGrowth, lv - 1) *
      Math.pow(2, marketMilestonesPassed(lv)) * U.legacyMultiplier(legacyTotal || 0);
  };

  U.mercadoCostFor = function (level) {
    const lv = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
    return Math.ceil(MDEF.baseCost * Math.pow(MDEF.costGrowth, lv));
  };

  U.lootValueFor = function (level) {
    const lv = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
    return lv < 1 ? 0 : 2 + lv;
  };

  U.upgradeMercado = function (state) {
    const level = state.buildings.mercado || 0;
    const cost = U.mercadoCostFor(level);
    if (level >= 500) return false;
    if (!Number.isFinite(state.resources.koku) || state.resources.koku + 1e-9 < cost) return false;
    state.resources.koku = Math.max(0, state.resources.koku - cost);
    state.buildings.mercado = level + 1;
    state.stats.upgrades = (state.stats.upgrades || 0) + 1;
    return true;
  };

  U.sellLoot = function (state, now) {
    const level = state.buildings.mercado || 0;
    if (level < 1) return { ok: false, reason: "Construye el Mercado para vender botín." };
    const loot = Math.max(0, Math.floor(state.resources.loot || 0));
    if (loot < 1) return { ok: false, reason: "No hay botín que vender. Completa misiones primero." };
    const gained = loot * U.lootValueFor(level);
    state.resources.loot = 0;
    state.resources.ryo = (state.resources.ryo || 0) + gained;
    state.stats.lifetimeRyo = (state.stats.lifetimeRyo || 0) + gained;
    state.stats.lootSold = (state.stats.lootSold || 0) + loot;
    U.addLog(state, "good", "Vendiste " + loot + " pieza(s) de botín en el Mercado: +" + gained + " ryo.", now);
    return { ok: true, gained, pieces: loot };
  };

  U.buyKokuAmount = function (level) {
    const lv = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
    return U.MERCADO_TRADE.buyKokuBase + U.MERCADO_TRADE.buyKokuPerLevel * lv;
  };

  U.buyKoku = function (state) {
    const level = state.buildings.mercado || 0;
    if (level < 1) return { ok: false, reason: "Construye el Mercado para cambiar ryo por koku." };
    const cost = U.MERCADO_TRADE.buyRyoCost;
    if ((state.resources.ryo || 0) + 1e-9 < cost) return { ok: false, reason: "Faltan ryo para la compra." };
    const gained = U.buyKokuAmount(level);
    state.resources.ryo = Math.max(0, state.resources.ryo - cost);
    state.resources.koku += gained;
    state.stats.trades = (state.stats.trades || 0) + 1;
    return { ok: true, cost, gained };
  };

  U.sellKoku = function (state) {
    const level = state.buildings.mercado || 0;
    if (level < 1) return { ok: false, reason: "Construye el Mercado para cambiar koku por ryo." };
    const cost = U.MERCADO_TRADE.sellKokuCost;
    if (state.resources.koku + 1e-9 < cost) return { ok: false, reason: "Faltan koku para la venta." };
    const gained = U.MERCADO_TRADE.sellRyoGain;
    state.resources.koku = Math.max(0, state.resources.koku - cost);
    state.resources.ryo = (state.resources.ryo || 0) + gained;
    state.stats.lifetimeRyo = (state.stats.lifetimeRyo || 0) + gained;
    state.stats.trades = (state.stats.trades || 0) + 1;
    return { ok: true, cost, gained };
  };

  U.missionRyoFor = function (template, ninja, state) {
    if (!template) return 0;
    let ryo = Math.max(2, Math.round((template.reward || 0) * 0.08));
    if (ninja && ninja.traitId === "saqueador") ryo = Math.round(ryo * 1.25);
    if (state?.player?.level >= 6) ryo = Math.round(ryo * 1.05);
    return Math.max(0, ryo);
  };

  U.missionLootFor = function (template) {
    if (!template) return 0;
    return template.risk === "Temerario" ? 2 : 1;
  };

  /* ============================================================
     El Ciclo: Legado, reencarnación y Mil Máscaras (M6)
     ============================================================ */

  U.villageLevel = function (state) {
    if (!state?.buildings) return 0;
    return Math.floor((state.buildings.arrozal || 0) + (state.buildings.mercado || 0));
  };

  U.ensureLegacy = function (state) {
    if (!state.legacy || typeof state.legacy !== "object") {
      state.legacy = { balance: 0, totalEarned: 0, nodes: {}, cycles: 0 };
    }
    if (!state.legacy.nodes || typeof state.legacy.nodes !== "object") state.legacy.nodes = {};
    state.legacy.balance = Math.max(0, Math.floor(state.legacy.balance || 0));
    state.legacy.totalEarned = Math.max(0, Math.floor(state.legacy.totalEarned || 0));
    state.legacy.cycles = Math.max(0, Math.floor(state.legacy.cycles || 0));
    return state.legacy;
  };

  U.ensureCycle = function (state, now) {
    U.ensureLegacy(state);
    if (!state.cycle || typeof state.cycle !== "object") {
      state.cycle = {
        number: state.legacy.cycles + 1,
        lifetimeKoku: Math.max(0, Math.floor(state.stats?.lifetimeKoku || 0)),
        startedAt: Number.isFinite(state.createdAt) ? state.createdAt : (Number.isFinite(now) ? now : Date.now())
      };
    }
    state.cycle.lifetimeKoku = Math.max(0, state.cycle.lifetimeKoku || 0);
    return state.cycle;
  };

  U.legacyGainFor = function (state) {
    const cycleKoku = Math.max(0, state?.cycle?.lifetimeKoku || 0);
    if (cycleKoku <= 0) return 0;
    const mil = !!(state?.legacy?.nodes?.mil);
    const raw = 8 * Math.pow(cycleKoku / 250000, 0.45) * (mil ? 1.25 : 1);
    return Math.max(0, Math.floor(raw));
  };

  U.canReincarnate = function (state) {
    U.ensureProvinces(state);
    const village = U.villageLevel(state);
    const oniDown = !!(state.provinces["2"]?.bossDefeated);
    return {
      ok: village >= U.VILLAGE_LEVEL_REQ && oniDown,
      village,
      oniDown,
      gain: U.legacyGainFor(state)
    };
  };

  U.rosterMax = function (state) {
    return U.ROSTER_MAX + (state?.legacy?.nodes?.sombra ? 1 : 0);
  };

  U.offlineCapFor = function (state) {
    const baseHours = (state?.player?.level || 1) >= 10 ? 10 : 8;
    return baseHours * 3600 * (state?.legacy?.nodes?.ojo ? 2 : 1);
  };

  U.buyLegacyNode = function (state, nodeId) {
    const legacy = U.ensureLegacy(state);
    const node = (U.LEGACY_NODES || []).find((n) => n.id === nodeId);
    if (!node) return { ok: false, reason: "Esa máscara no existe en el árbol." };
    if (legacy.nodes[nodeId]) return { ok: false, reason: "Ya llevas esa máscara." };
    if (legacy.balance < node.cost) return { ok: false, reason: "Falta Legado (llevas " + legacy.balance + ")." };
    legacy.balance -= node.cost;
    legacy.nodes[nodeId] = true;
    return { ok: true, node };
  };

  // Reencarnación in situ: edificios/recursos/misiones/provincias renacen;
  // se conservan ninjas, Legado, récords y ajustes (GDD §7.8).
  U.reincarnate = function (state, now) {
    const t = Number.isFinite(now) ? now : Date.now();
    U.ensureProvinces(state);
    U.ensureCycle(state, t);
    const check = U.canReincarnate(state);
    if (!check.ok) {
      return {
        ok: false,
        reason: "El Templo aún no se abre: " +
          (check.village < U.VILLAGE_LEVEL_REQ
            ? "la aldea es nivel " + check.village + " (hace falta " + U.VILLAGE_LEVEL_REQ + "). "
            : "") +
          (!check.oniDown ? "el Oni del Bambú sigue en pie." : "")
      };
    }

    const gain = check.gain;
    const legacy = U.ensureLegacy(state);
    const nodes = { ...legacy.nodes };
    const ninjas = Array.isArray(state.ninjas) ? state.ninjas : [];
    const village = state.village;
    const settings = state.settings;
    const oldArrozal = state.buildings.arrozal || 1;
    const totals = {
      lifetimeKoku: state.stats.lifetimeKoku || 0,
      lifetimeRyo: state.stats.lifetimeRyo || 0,
      lootSold: state.stats.lootSold || 0,
      trades: state.stats.trades || 0,
      upgrades: state.stats.upgrades || 0,
      recruited: state.stats.recruited || 0,
      trainings: state.stats.trainings || 0,
      missionsDone: state.stats.missionsDone || 0,
      missionsFailed: state.stats.missionsFailed || 0
    };
    const cycleNumber = (state.cycle?.number || 1) + 1;

    const player = U.ensurePlayer(state);
    U.addPlayerXp(state, 100); // reencarnar otorga XP de cuenta
    const account = state.account && typeof state.account === "object"
      ? state.account
      : { status: "guest", provider: null, email: "", displayName: "", playerId: "", worldId: "", sector: 0, linkedAt: 0, worldCreatedAt: 0 };
    const fresh = U.newGame(t);
    fresh.player = player;
    fresh.account = account;
    fresh.avatar = U.ensureAvatar(state, t);
    fresh.ninjas = ninjas;
    fresh.village = village;
    fresh.settings = settings && typeof settings === "object" ? settings : { reduceMotion: false };
    fresh.legacy = {
      balance: legacy.balance + gain,
      totalEarned: legacy.totalEarned + gain,
      nodes,
      cycles: legacy.cycles + 1
    };
    fresh.cycle = { number: cycleNumber, lifetimeKoku: 0, startedAt: t };
    if (nodes.bolsa) fresh.resources.koku = 500;
    if (nodes.memoria) fresh.buildings.arrozal = Math.max(1, Math.floor(oldArrozal));
    Object.assign(fresh.stats, totals);
    U.ensureProvinces(fresh);
    U.ensureOffers(fresh);
    U.addLog(fresh, "good", "El Ciclo se abre (vida " + cycleNumber + "): la aldea renace y los ninjas conservan su nombre. Legado +" + gain + ".", t);

    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh);
    return { ok: true, gain, cycles: fresh.legacy.cycles };
  };

  /* ============================================================
     Cuenta y mundo compartido (prototipo local M7)
     La vinculación REAL con Google exigirá backend: este flujo
     local NO recoge contraseñas ni usa cuentas reales; crea una
     identidad de prototipo y tu mundo en un sector del Reino.
     Ver docs/cuenta-y-multijugador.md.
     ============================================================ */

  function hashText(s) {
    let h = 5381;
    const str = String(s || "");
    for (let i = 0; i < str.length; i++) {
      h = (((h << 5) + h) + str.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function hashHex(s) {
    return hashText(s).toString(16).padStart(8, "0");
  }

  U.ensureAccount = function (state) {
    if (!state.account || typeof state.account !== "object") {
      state.account = {
        status: "guest", provider: null, email: "", displayName: "",
        playerId: "", worldId: "", sector: 0, linkedAt: 0, worldCreatedAt: 0
      };
    }
    const a = state.account;
    a.status = a.status === "linked" && (a.provider === "google" || a.provider === "demo") ? "linked" : "guest";
    if (a.status === "guest") a.provider = null;
    a.email = typeof a.email === "string" ? a.email.slice(0, 80) : "";
    a.displayName = typeof a.displayName === "string" ? a.displayName.slice(0, 24) : "";
    a.playerId = typeof a.playerId === "string" ? a.playerId.slice(0, 40) : "";
    a.worldId = typeof a.worldId === "string" ? a.worldId.slice(0, 48) : "";
    a.sector = Math.max(0, Math.min(24, Math.floor(Number.isFinite(a.sector) ? a.sector : 0)));
    return a;
  };

  U.linkGoogleAccount = function (state, displayName, now) {
    const account = U.ensureAccount(state);
    if (account.status === "linked") {
      return { ok: false, reason: "Ya hay una cuenta vinculada en este navegador." };
    }
    const t = Number.isFinite(now) ? now : Date.now();
    const name = String(displayName || "").trim().replace(/\s+/g, " ").slice(0, 24) || "Jugador del Sauce";
    const email = "jugador@ejemplo.local"; // identidad de prototipo, no una cuenta real
    const seed = email + "|" + name.toLowerCase();
    const sector = (hashText(seed) % 24) + 1;
    const isFirstWorld = !account.worldId;
    account.status = "linked";
    account.provider = "google";
    account.email = email;
    account.displayName = name;
    account.playerId = "jug-" + hashHex(seed);
    account.worldId = "sauce-" + sector + "-" + hashHex(seed + "#mundo").slice(0, 6);
    account.sector = sector;
    account.linkedAt = t;
    if (isFirstWorld) account.worldCreatedAt = t;
    return { ok: true, account, createdWorld: isFirstWorld };
  };

  U.unlinkGoogleAccount = function (state) {
    const account = U.ensureAccount(state);
    if (account.status !== "linked") {
      return { ok: false, reason: "No hay ninguna cuenta vinculada." };
    }
    // El mundo queda archivado: al revincular con el mismo nombre vuelve el mismo mundo.
    account.status = "guest";
    account.provider = null;
    account.email = "";
    account.displayName = "";
    account.playerId = "";
    account.linkedAt = 0;
    return { ok: true, account };
  };

  const SECTOR_VILLAGES = [
    "Aldea de la Garza", "Puerto Brumoso", "Casas del Faro", "Aldea del Trigal",
    "Pueblo de la Mina", "Aldea de los Tejados", "Puerto de la Sal Vieja",
    "Aldea del Molino", "Casas de la Estaca", "Aldea de la Niebla Alta"
  ];
  const SECTOR_NOTES = ["más allá del río", "tras la niebla", "junto al camino real", "cerca del puerto viejo"];

  U.sectorNeighbors = function (state) {
    const account = U.ensureAccount(state);
    if (!account.worldId || account.sector < 1) return [];
    let a = hashText(account.worldId);
    const next = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const used = new Set();
    const out = [];
    for (let i = 0; i < 3; i++) {
      let idx = Math.floor(next() * SECTOR_VILLAGES.length);
      if (used.has(idx)) idx = (idx + 1 + i) % SECTOR_VILLAGES.length;
      used.add(idx);
      const offset = 2 + i * 5 + Math.floor(next() * 3);
      const sector = ((account.sector - 1 + offset) % 24) + 1;
      out.push({
        name: SECTOR_VILLAGES[idx],
        sector,
        label: "Sector " + sector + " · " + SECTOR_NOTES[Math.floor(next() * SECTOR_NOTES.length)]
      });
    }
    return out;
  };

  /* ============================================================
     Tu Sombra viajera (M10)
     Un personaje autónomo que recorre las islas del mundo,
     explora y gana recompensas solo. El jugador interviene en
     momentos de decisión breves (o la Sombra decide sola).
     ============================================================ */

  function deg2rad(d) { return (d * Math.PI) / 180; }

  U.islandById = function (id) {
    return (U.WORLD_ISLANDS || []).find((i) => i.id === id) || null;
  };

  U.islandUnlocked = function (state, island) {
    if (!island) return false;
    if (!island.province) return true;
    return U.isProvinceUnlocked(state, island.province);
  };

  U.ensureAvatar = function (state, now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const home = U.islandById("inicio");
    if (!state.avatar || typeof state.avatar !== "object") {
      state.avatar = {
        islandId: "inicio",
        mode: "exploring",
        modeStartedAt: t,
        modeEndsAt: t + 15000,
        fromIslandId: "inicio",
        targetIslandId: null,
        fromLon: home ? home.lon : 0,
        fromLat: home ? home.lat : 0,
        energy: 100,
        decisionsSeen: 0,
        decisionsMade: 0,
        travels: 0,
        decision: null
      };
    }
    const a = state.avatar;
    if (!U.islandById(a.islandId)) a.islandId = "inicio";
    if (["traveling", "exploring", "resting"].indexOf(a.mode) === -1) a.mode = "exploring";
    if (!Number.isFinite(a.modeEndsAt)) a.modeEndsAt = t + 15000;
    if (!Number.isFinite(a.modeStartedAt)) a.modeStartedAt = t;
    a.energy = Math.max(0, Math.min(100, Math.floor(Number.isFinite(a.energy) ? a.energy : 100)));
    a.decisionsSeen = Math.max(0, Math.floor(a.decisionsSeen || 0));
    a.decisionsMade = Math.max(0, Math.floor(a.decisionsMade || 0));
    a.travels = Math.max(0, Math.floor(a.travels || 0));
    if (a.decision && typeof a.decision !== "object") a.decision = null;
    return a;
  };

  function angularDistanceDeg(fromLat, fromLon, toLat, toLon) {
    const dLat = deg2rad(toLat - fromLat);
    let dLon = ((toLon - fromLon + 540) % 360) - 180;
    const dLonRad = deg2rad(dLon);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(deg2rad(fromLat)) * Math.cos(deg2rad(toLat)) * Math.sin(dLonRad / 2) * Math.sin(dLonRad / 2);
    return (2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))) * 180 / Math.PI;
  }

  U.avatarPositionAt = function (state, now) {
    const a = U.ensureAvatar(state, now);
    const target = a.targetIslandId ? U.islandById(a.targetIslandId) : null;
    if (a.mode === "traveling" && target) {
      const span = Math.max(1, (a.modeEndsAt || now) - (a.modeStartedAt || now));
      const p = Math.max(0, Math.min(1, (now - (a.modeStartedAt || now)) / span));
      let dLon = target.lon - a.fromLon;
      dLon = ((dLon + 540) % 360) - 180;
      return {
        lon: a.fromLon + dLon * p,
        lat: a.fromLat + (target.lat - a.fromLat) * p,
        progress: p
      };
    }
    const island = U.islandById(a.islandId) || U.islandById("inicio");
    return { lon: island.lon, lat: island.lat, progress: 1 };
  };

  function startTravel(state, toIsland, now, fromPos) {
    const a = U.ensureAvatar(state, now);
    const fromIsland = U.islandById(a.islandId) || U.islandById("inicio");
    const fromLon = fromPos && Number.isFinite(fromPos.lon) ? fromPos.lon : fromIsland.lon;
    const fromLat = fromPos && Number.isFinite(fromPos.lat) ? fromPos.lat : fromIsland.lat;
    const dist = angularDistanceDeg(fromLat, fromLon, toIsland.lat, toIsland.lon);
    const durSec = Math.max(12, Math.min(55, Math.round(dist * 0.55)));
    a.mode = "traveling";
    a.fromIslandId = fromIsland.id;
    a.fromLon = fromLon;
    a.fromLat = fromLat;
    a.targetIslandId = toIsland.id;
    a.modeStartedAt = now;
    a.modeEndsAt = now + durSec * 1000;
    a.energy = Math.max(0, a.energy - 5);
    a.travels += 1;
    return durSec;
  }

  function chooseNextIsland(state) {
    const a = U.ensureAvatar(state);
    const current = U.islandById(a.islandId) || U.islandById("inicio");
    if (a.energy < 25 && current.id !== "inicio") return U.islandById("inicio");
    const candidates = (U.WORLD_ISLANDS || []).filter(
      (i) => i.id !== current.id && U.islandUnlocked(state, i)
    );
    if (!candidates.length) return U.islandById("inicio");
    const bossAlive = candidates.filter((i) => {
      if (!i.province) return false;
      const ps = U.provinceState(state, i.province);
      return ps && !ps.bossDefeated;
    });
    if (bossAlive.length) {
      const top = Math.max(...bossAlive.map((i) => i.province));
      const pool = bossAlive.filter((i) => i.province === top);
      return pool[Math.floor(Math.random() * pool.length)] || pool[0];
    }
    return candidates[Math.floor(Math.random() * candidates.length)] || candidates[0];
  }

  function decisionOptions() {
    return [
      { id: "seguro", label: "Sendero seguro", desc: "Recompensa pequeña y fuerzas recuperadas." },
      { id: "arriesgado", label: "Atajo arriesgado", desc: "55 %: gran botín. Si falla, pierdes energía." },
      { id: "meditar", label: "Meditar un rato", desc: "+XP de cuenta y energía recuperada." }
    ];
  }

  U.avatarDecisionOptions = decisionOptions;

  U.applyAvatarDecision = function (state, optionId, now, opts) {
    const t = Number.isFinite(now) ? now : Date.now();
    const a = U.ensureAvatar(state, t);
    const pending = a.decision;
    if (!pending) return { ok: false, reason: "Tu Sombra no está esperando ninguna decisión." };
    const island = U.islandById(pending.islandId) || U.islandById("inicio");
    const auto = !!(opts && opts.auto);
    let text = "";
    let success = true;

    if (optionId === "arriesgado") {
      success = Math.random() < 0.55;
      if (success) {
        const k = Math.round(island.koku * 1.5);
        const r = Math.round(island.ryo * 1.5);
        state.resources.koku += k;
        U.ensureCycle(state, t).lifetimeKoku += k;
        state.resources.ryo = (state.resources.ryo || 0) + r;
        state.resources.loot = (state.resources.loot || 0) + 1;
        text = "atajo arriesgado con éxito en " + island.name + " (+" + k + " koku · +" + r + " ryo · botín +1).";
      } else {
        a.energy = Math.max(0, a.energy - 20);
        success = false;
        text = "el atajo en " + island.name + " salió mal y perdió energía.";
      }
    } else if (optionId === "meditar") {
      const lv = U.addPlayerXp(state, island.xp);
      a.energy = Math.min(100, a.energy + 25);
      text = "meditó en " + island.name + " (+" + island.xp + " XP de cuenta, energía recuperada)." +
        (lv > 0 ? " ¡Tu cuenta sube al nivel " + state.player.level + "!" : "");
    } else {
      const k = Math.round(island.koku * 0.5);
      if (k > 0) {
        state.resources.koku += k;
        U.ensureCycle(state, t).lifetimeKoku += k;
      }
      a.energy = Math.min(100, a.energy + 10);
      text = "sendero seguro en " + island.name + (k > 0 ? " (+" + k + " koku)." : ".");
    }

    a.decisionsMade += 1;
    a.decision = null;
    const full = (auto ? "Sin tu respuesta, tu Sombra decidió sola: " : "Decidiste: ") + text;
    U.addLog(state, optionId === "arriesgado" && !success ? "warn" : "good", full, t);
    return { ok: true, optionId, auto, success, text: full };
  };

  U.manualTravel = function (state, islandId, now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const a = U.ensureAvatar(state, t);
    const target = U.islandById(islandId);
    if (!target) return { ok: false, reason: "Esa isla no aparece en el mapa." };
    if (a.mode === "traveling") return { ok: false, reason: "Tu Sombra ya está viajando a " + ((U.islandById(a.targetIslandId) || {}).name || "otra isla") + "." };
    if (target.id === a.islandId) return { ok: false, reason: "Tu Sombra ya está en " + target.name + "." };
    if (!U.islandUnlocked(state, target)) {
      const prev = U.provinceDef((target.province || 1) - 1);
      return { ok: false, reason: target.name + " aún está cerrada: libera " + (prev ? prev.name : "la provincia anterior") + " primero." };
    }
    if (a.decision) a.decision = null;
    startTravel(state, target, t, null);
    return { ok: true, target };
  };

  function avatarArrive(state, now, events) {
    const a = U.ensureAvatar(state, now);
    const island = U.islandById(a.targetIslandId) || U.islandById(a.islandId);
    a.islandId = island.id;
    a.targetIslandId = null;
    a.modeStartedAt = now;
    if (island.id === "inicio" && a.energy < 60) {
      a.mode = "resting";
      a.modeEndsAt = now + 25000;
    } else {
      a.mode = "exploring";
      a.modeEndsAt = now + (island.exploreSec || 20) * 1000;
    }
    events.push({ kind: "arrival", text: "Tu Sombra llegó a " + island.name + "." });

    if (island.province > 0) {
      const shouldDecide = a.decisionsSeen % 3 === 0 || Math.random() < 0.2;
      if (shouldDecide) {
        a.decisionsSeen += 1;
        a.decision = {
          uid: "dec-" + a.decisionsSeen + "-" + now,
          islandId: island.id,
          expiresAt: now + 45000,
          options: decisionOptions()
        };
        events.push({
          kind: "decision",
          text: "Tu Sombra se detiene en " + island.name + ": hay una decisión para ti (45 s)."
        });
      }
    }
  }

  function avatarCompleteExplore(state, now, events) {
    const a = U.ensureAvatar(state, now);
    const island = U.islandById(a.islandId) || U.islandById("inicio");
    const k = Math.max(0, Math.floor(island.koku || 0));
    const r = Math.max(0, Math.floor(island.ryo || 0));
    const loot = Math.max(0, Math.floor(island.loot || 0));
    state.resources.koku += k;
    if (k > 0) U.ensureCycle(state, now).lifetimeKoku += k;
    state.resources.ryo = (state.resources.ryo || 0) + r;
    state.resources.loot = (state.resources.loot || 0) + loot;
    const lv = U.addPlayerXp(state, island.xp || 0);
    a.energy = Math.max(0, a.energy - (island.energyCost || 0));
    const text = "Tu Sombra exploró " + island.name + ": +" + k + " koku · +" + r + " ryo" +
      (loot > 0 ? " · botín +" + loot : "") + "." +
      (lv > 0 ? " ¡Tu cuenta sube al nivel " + state.player.level + " (" + U.playerRankForLevel(state.player.level) + ")!" : "");
    U.addLog(state, "good", text, now);
    events.push({ kind: "explore", text });
    startTravel(state, chooseNextIsland(state), now, null);
  }

  function avatarCompleteRest(state, now, events) {
    const a = U.ensureAvatar(state, now);
    a.energy = 100;
    const text = "Tu Sombra descansó en casa y recuperó todas sus fuerzas.";
    U.addLog(state, "info", text, now);
    events.push({ kind: "rest", text });
    startTravel(state, chooseNextIsland(state), now, null);
  }

  U.avatarTick = function (state, now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const a = U.ensureAvatar(state, t);
    const events = [];

    if (a.decision && t >= (a.decision.expiresAt || 0)) {
      const res = U.applyAvatarDecision(state, "seguro", t, { auto: true });
      if (res.ok) events.push({ kind: "decision-auto", text: res.text });
    }

    if (t < (a.modeEndsAt || 0)) return events;
    if (a.decision) {
      a.modeEndsAt = t + 1000; // espera tu mano un momento más
      return events;
    }

    if (a.mode === "traveling") avatarArrive(state, t, events);
    else if (a.mode === "resting") avatarCompleteRest(state, t, events);
    else avatarCompleteExplore(state, t, events);
    return events;
  };

  /* ============================================================
     Materiales y forja (M13)
     Las misiones dejan el material de su especialidad; la forja
     equipa Arma / Shinobi-gi / Amuleto (Nv.1-3, +8% poder c/u).
     ============================================================ */

  U.MATERIALS = {
    acero: "Acero",
    seda: "Seda",
    "bambú": "Bambú",
    tinta: "Tinta",
    esencia: "Esencia oni"
  };

  const MATERIAL_BY_TYPE = {
    sigilo: "seda",
    taijutsu: "acero",
    ninjutsu: "tinta",
    genjutsu: "tinta",
    iryo: "bambú"
  };

  U.materialForTemplate = function (template) {
    if (!template) return null;
    return MATERIAL_BY_TYPE[template.type] || null;
  };

  U.ensureMaterials = function (state) {
    if (!state.resources) state.resources = { koku: 0, ryo: 0, loot: 0 };
    if (!state.resources.materials || typeof state.resources.materials !== "object") {
      state.resources.materials = { acero: 0, seda: 0, "bambú": 0, tinta: 0, esencia: 0 };
    }
    const m = state.resources.materials;
    for (const key of Object.keys(U.MATERIALS)) {
      m[key] = Math.max(0, Math.floor(Number.isFinite(m[key]) ? m[key] : 0));
    }
    return m;
  };

  U.FORGE_SLOTS = [
    { id: "arma", label: "Arma", material: "acero" },
    { id: "gi", label: "Shinobi-gi", material: "seda" },
    { id: "amuleto", label: "Amuleto", material: "tinta" }
  ];

  const FORGE_MAT_COST = [2, 4, 7];
  const FORGE_KOKU_COST = [20, 60, 150];

  U.ninjaEquipo = function (ninja) {
    const eq = ninja && ninja.equipo && typeof ninja.equipo === "object" ? ninja.equipo : {};
    return {
      arma: Math.max(0, Math.min(3, Math.floor(eq.arma || 0))),
      gi: Math.max(0, Math.min(3, Math.floor(eq.gi || 0))),
      amuleto: Math.max(0, Math.min(3, Math.floor(eq.amuleto || 0)))
    };
  };

  U.ninjaBonusPoder = function (ninja) {
    const eq = U.ninjaEquipo(ninja);
    return (eq.arma + eq.gi + eq.amuleto) * 0.08;
  };

  U.forgeNextSlot = function (ninja) {
    const eq = U.ninjaEquipo(ninja);
    for (const slot of U.FORGE_SLOTS) {
      const current = eq[slot.id] || 0;
      if (current < 3) {
        return {
          slot: slot.id,
          label: slot.label,
          material: slot.material,
          matLabel: U.MATERIALS[slot.material],
          matAmount: FORGE_MAT_COST[current],
          koku: FORGE_KOKU_COST[current],
          nextLevel: current + 1
        };
      }
    }
    return null;
  };

  U.forgeNinja = function (state, ninjaId, now) {
    const ninja = U.ninjaById(state, ninjaId);
    if (!ninja) return { ok: false, reason: "Ese ninja ya no está en el Dojo." };
    if (U.busyMissionFor(state, ninja.id)) return { ok: false, reason: ninja.name + " está en misión." };
    if (U.woundedRemainingSec(ninja, now) > 0) return { ok: false, reason: ninja.name + " está herido y debe descansar." };
    const next = U.forgeNextSlot(ninja);
    if (!next) return { ok: false, reason: ninja.name + " ya lleva el equipo al máximo." };
    const mats = U.ensureMaterials(state);
    if ((mats[next.material] || 0) < next.matAmount) {
      return { ok: false, reason: "Faltan " + next.matLabel + " (" + (next.matAmount - (mats[next.material] || 0)) + " más)." };
    }
    if (state.resources.koku + 1e-9 < next.koku) {
      return { ok: false, reason: "Faltan koku para forjar." };
    }
    mats[next.material] -= next.matAmount;
    state.resources.koku = Math.max(0, state.resources.koku - next.koku);
    if (!ninja.equipo || typeof ninja.equipo !== "object") ninja.equipo = { arma: 0, gi: 0, amuleto: 0 };
    ninja.equipo[next.slot] = next.nextLevel;
    ninja.bonusPoder = U.ninjaBonusPoder(ninja);
    state.stats.forges = (state.stats.forges || 0) + 1;
    U.addLog(state, "good", ninja.name + " forjó " + next.label + " Nv." + next.nextLevel + " (poder +" + Math.round(ninja.bonusPoder * 100) + "% en total).", now);
    return { ok: true, ninja, slot: next };
  };

  /* ---------- Objetivo guiado (M13) --------------------------- */

  U.currentObjective = function (state) {
    const b = state.buildings || {};
    const ninjas = state.ninjas || [];
    const doneAny = ((state.stats?.missionsDone || 0) + (state.stats?.missionsFailed || 0)) > 0;
    const prov = (id) => U.provinceState(state, id);
    const village = U.villageLevel(state);

    if ((b.arrozal || 0) < 2) {
      return { id: "arrozal2", title: "Mejora el arrozal a nivel 2", desc: "Cuesta " + U.costFor(Math.max(1, b.arrozal || 1)) + " koku. La despensa es el motor de la aldea.", view: "aldea" };
    }
    if (ninjas.length < 1) {
      const cost = U.recruitCost(state);
      return { id: "primer-ninja", title: "Recluta tu primer ninja", desc: "Necesitas " + (cost || 40) + " koku. Está en la pestaña Ninjas (Dojo).", view: "ninjas" };
    }
    if (!doneAny) {
      return { id: "primera-mision", title: "Envía tu primera misión", desc: "Elige un ninja disponible en el tablón y pulsa Enviar.", view: "misiones" };
    }
    if (!prov(1)?.bossDefeated) {
      return { id: "valle", title: "Libera el Valle de la Niebla Baja", desc: "Completa misiones VALLE para dañar al Capitán de la Niebla.", view: "mapa" };
    }
    if (ninjas.length < 3) {
      return { id: "mas-ninjas", title: "Recluta más ninjas", desc: "Tres sombras harán mucho más que una. Roster: " + ninjas.length + "/" + U.rosterMax(state) + ".", view: "ninjas" };
    }
    if (village < U.VILLAGE_LEVEL_REQ) {
      return { id: "aldea10", title: "Aldea nivel " + U.VILLAGE_LEVEL_REQ, desc: "Nivel de aldea " + village + "/" + U.VILLAGE_LEVEL_REQ + " (arrozal + mercado).", view: "aldea" };
    }
    if (!prov(2)?.bossDefeated) {
      return { id: "oni", title: "Derrota al Oni del Bambú", desc: "Las misiones BOSQUE dañan al jefe según el poder del ninja.", view: "mapa" };
    }
    if (!state.legacy?.cycles) {
      return { id: "ciclo", title: "Reencarna en el Templo de la Sombra", desc: "Gana Legado y renace más fuerte, conservando a tus ninjas.", view: "mas" };
    }
    if ((state.player?.level || 1) < 10) {
      return { id: "cuenta10", title: "Tu cuenta: llega al nivel 10", desc: "Nivel " + (state.player?.level || 1) + "/10 · desbloquea 10 h de progreso offline.", view: "mas" };
    }
    if (!prov(3)?.bossDefeated) {
      return { id: "rio", title: "Libera el Río de Cristal", desc: "Las misiones RÍO dañan a La Dama del Río.", view: "mapa" };
    }
    return { id: "viaja", title: "La Sombra sigue viajando", desc: "Tu Sombra recorre el mundo sola; intercede en sus decisiones cuando se detenga.", view: "mapa" };
  };

  /* ============================================================
     Ninjas y misiones (M2)
     Éxito según el GDD: p = clamp(0,10..0,95, 0,75 × (poder/recomendado)^0,6)
     más bonos de especialidad y rasgo Prudente.
     ============================================================ */

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp01to1(p) {
    return Math.max(0.10, Math.min(0.95, p));
  }

  U.formatClock = function (seconds) {
    const s = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rest = s % 60;
    const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
    const ss = String(rest).padStart(2, "0");
    return h > 0 ? h + ":" + mm + ":" + ss : mm + ":" + ss;
  };

  U.xpForLevel = function (level) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    return 60 + (lv - 1) * 30;
  };

  U.rankForLevel = function (level) {
    const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    if (lv >= 10) return "Jōnin";
    if (lv >= 5) return "Chūnin";
    return "Genin";
  };

  U.ninjaById = function (state, id) {
    if (!state || !Array.isArray(state.ninjas)) return null;
    return state.ninjas.find((n) => n.id === id) || null;
  };

  U.templateById = function (id) {
    return U.MISSIONS.find((m) => m.id === id) || null;
  };

  U.provinceDef = function (id) {
    return (U.PROVINCES || []).find((p) => p.id === id) || null;
  };

  function defaultProvinceState(id) {
    const def = U.provinceDef(id);
    return {
      id,
      bossHp: def ? def.bossHpMax : 100,
      bossDefeated: false,
      provincialDone: 0,
      clearedAt: 0
    };
  }

  // Mapa de progreso por provincia jugable. state.province se mantiene
  // como espejo de la Provincia 1 por compatibilidad con guardados M3.
  U.ensureProvinces = function (state) {
    if (!state.provinces || typeof state.provinces !== "object") {
      state.provinces = {};
    }
    for (const def of U.PROVINCES || []) {
      if (!def.bossHpMax) continue; // solo provincias jugables tienen estado
      const key = String(def.id);
      let entry = state.provinces[key];
      if (!entry || typeof entry !== "object") {
        entry = def.id === 1 && state.province && typeof state.province === "object"
          ? state.province
          : defaultProvinceState(def.id);
        state.provinces[key] = entry;
      }
      entry.id = def.id;
      if (!Number.isFinite(entry.bossHp)) entry.bossHp = def.bossHpMax;
      entry.bossHp = Math.max(0, Math.min(def.bossHpMax, entry.bossHp));
      if (entry.bossHp <= 0) entry.bossDefeated = true;
      entry.bossDefeated = !!entry.bossDefeated;
      entry.provincialDone = Math.max(0, Math.floor(entry.provincialDone || 0));
    }
    // Consistencia de bloqueo: ningún jefe cae sin el anterior.
    for (const def of U.PROVINCES || []) {
      if (!def.bossHpMax || def.id <= 1) continue;
      const entry = state.provinces[String(def.id)];
      const prev = state.provinces[String(def.id - 1)];
      if (entry && prev && entry.bossDefeated && !prev.bossDefeated) {
        state.provinces[String(def.id)] = defaultProvinceState(def.id);
      }
    }
    state.province = state.provinces["1"] || state.province;
    return state.provinces;
  };

  U.provinceState = function (state, id) {
    U.ensureProvinces(state);
    return state.provinces[String(id)] || null;
  };

  U.isProvinceUnlocked = function (state, id) {
    const def = U.provinceDef(id);
    if (!def || !def.bossHpMax) return false; // aún no jugable (silueta)
    if (id <= 1) return true;
    const prev = U.provinceState(state, id - 1);
    return !!(prev && prev.bossDefeated);
  };

  // Compatibilidad M3: progreso de la Provincia 1.
  U.ensureProvince = function (state) {
    U.ensureProvinces(state);
    return state.provinces["1"];
  };

  U.ninjaPower = function (ninja) {
    if (!ninja) return 0;
    const lv = Math.max(1, ninja.level || 1);
    const rankBase = lv >= 10 ? 52 : lv >= 5 ? 26 : 10;
    let power = rankBase + (lv - 1) * 4;
    if (ninja.traitId === "fuerte") power = Math.floor(power * 1.25);
    const bonus = Number.isFinite(ninja.bonusPoder) ? ninja.bonusPoder : 0;
    if (bonus > 0) power = Math.floor(power * (1 + bonus));
    return Math.max(1, Math.round(power));
  };

  U.missionDurationFor = function (template, ninja, state) {
    if (!template) return 0;
    let sec = template.durationSec;
    if (ninja && ninja.traitId === "veloz") sec = Math.round(sec * 0.8);
    if (state?.legacy?.nodes?.pies) sec = Math.round(sec * 0.85);
    return Math.max(10, sec);
  };

  U.missionRewardFor = function (template, ninja, state) {
    if (!template) return 0;
    let reward = template.reward;
    if (ninja && ninja.traitId === "saqueador") reward = Math.round(reward * 1.25);
    if (state?.player?.level >= 6) reward = Math.round(reward * 1.05);
    return Math.max(0, Math.round(reward));
  };

  U.successChance = function (ninja, template) {
    if (!ninja || !template) return 0;
    const power = U.ninjaPower(ninja);
    let p = 0.75 * Math.pow(power / Math.max(1, template.powerRec), 0.6);
    if (ninja.specialtyId === template.type) p += 0.08;
    if (ninja.traitId === "prudente") p += 0.08;
    return clamp01to1(p);
  };

  U.busyMissionFor = function (state, ninjaId) {
    if (!state || !Array.isArray(state.missions?.active)) return null;
    return state.missions.active.find((a) => a.ninjaId === ninjaId) || null;
  };

  U.woundedRemainingSec = function (ninja, now) {
    if (!ninja || !ninja.woundedUntil) return 0;
    const t = Number.isFinite(now) ? now : Date.now();
    return Math.max(0, (ninja.woundedUntil - t) / 1000);
  };

  U.ninjaAvailable = function (state, ninja, now) {
    if (!ninja) return false;
    if (U.busyMissionFor(state, ninja.id)) return false;
    return U.woundedRemainingSec(ninja, now) <= 0;
  };

  U.gainXp = function (ninja, amount) {
    if (!ninja) return 0;
    ninja.xp = Math.max(0, (ninja.xp || 0) + Math.max(0, Math.floor(amount || 0)));
    let gained = 0;
    while (ninja.xp >= U.xpForLevel(ninja.level)) {
      ninja.xp -= U.xpForLevel(ninja.level);
      ninja.level += 1;
      gained += 1;
    }
    return gained;
  };

  U.addLog = function (state, kind, text, now) {
    if (!state.missions) state.missions = { offers: [], active: [], log: [], nextId: 1 };
    if (!Array.isArray(state.missions.log)) state.missions.log = [];
    state.missions.log.unshift({
      t: Number.isFinite(now) ? now : Date.now(),
      kind: kind === "good" || kind === "warn" ? kind : "info",
      text: String(text || "")
    });
    if (state.missions.log.length > 12) state.missions.log.length = 12;
  };

  function ensureMissionsShape(state) {
    if (!state.missions || typeof state.missions !== "object") {
      state.missions = { offers: [], active: [], log: [], nextId: 1 };
    }
    if (!Array.isArray(state.missions.offers)) state.missions.offers = [];
    if (!Array.isArray(state.missions.active)) state.missions.active = [];
    if (!Array.isArray(state.missions.log)) state.missions.log = [];
    if (!Array.isArray(state.ninjas)) state.ninjas = [];
    if (!Number.isFinite(state.nextId) || state.nextId < 1) state.nextId = 1;
    return state.missions;
  }

  function nextUid(state) {
    ensureMissionsShape(state);
    const id = state.nextId;
    state.nextId += 1;
    return id;
  }

  U.unlockedTemplates = function (state) {
    const done = state?.stats?.missionsDone || 0;
    const list = U.MISSIONS.filter((m) => {
      if (done < (m.unlockDone || 0)) return false;
      const pid = m.province || 0;
      if (pid <= 0) return true;
      return U.isProvinceUnlocked(state, pid);
    });
    return list.length ? list : U.MISSIONS.slice(0, 1);
  };

  U.generateOffer = function (state) {
    const missions = ensureMissionsShape(state);
    let pool = U.unlockedTemplates(state);
    const present = new Set(missions.offers.map((o) => o.templateId));
    const fresh = pool.filter((m) => !present.has(m.id));
    if (fresh.length) pool = fresh;
    const template = pick(pool);
    const offer = { uid: nextUid(state), templateId: template.id };
    missions.offers.push(offer);
    return offer;
  };

  U.ensureOffers = function (state) {
    const missions = ensureMissionsShape(state);
    while (missions.offers.length < U.offersTarget(state)) U.generateOffer(state);
    return missions.offers;
  };

  /* ---------- reclutamiento y entrenamiento ------------------- */

  U.recruitCost = function (state) {
    const count = Array.isArray(state?.ninjas) ? state.ninjas.length : 0;
    if (count >= U.rosterMax(state)) return null;
    return Math.ceil(U.RECRUIT_BASE_COST * Math.pow(U.RECRUIT_GROWTH, count));
  };

  U.randomNinjaName = function (state) {
    const used = new Set((state.ninjas || []).map((n) => n.name));
    for (let i = 0; i < 40; i++) {
      const name = pick(U.NINJA_NAMES.given) + " " + pick(U.NINJA_NAMES.family);
      if (!used.has(name)) return name;
    }
    return pick(U.NINJA_NAMES.given) + " " + pick(U.NINJA_NAMES.family) + " II";
  };

  U.recruitNinja = function (state, now) {
    ensureMissionsShape(state);
    const cost = U.recruitCost(state);
    if (cost === null) return { ok: false, reason: "El Dojo está lleno (6 ninjas). De momento no hay más huecos." };
    if (!Number.isFinite(state.resources.koku) || state.resources.koku + 1e-9 < cost) {
      return { ok: false, reason: "Faltan koku para reclutar." };
    }
    state.resources.koku = Math.max(0, state.resources.koku - cost);
    const ninja = {
      id: "n" + nextUid(state),
      name: U.randomNinjaName(state),
      colorIdx: Math.floor(Math.random() * U.NINJA_COLORS.length),
      traitId: pick(Object.keys(U.TRAITS)),
      specialtyId: pick(Object.keys(U.SPECIALTIES)),
      level: 1,
      xp: 0,
      missionsDone: 0,
      autoRepeat: false,
      woundedUntil: 0,
      createdAt: Number.isFinite(now) ? now : Date.now()
    };
    state.ninjas.push(ninja);
    state.stats.recruited = (state.stats.recruited || 0) + 1;
    return { ok: true, ninja, cost };
  };

  U.trainingCost = function (ninja) {
    if (!ninja) return null;
    const lv = Math.max(1, ninja.level || 1);
    return Math.ceil(18 * Math.pow(lv, 1.5));
  };

  U.trainNinja = function (state, ninjaId, now) {
    const ninja = U.ninjaById(state, ninjaId);
    if (!ninja) return { ok: false, reason: "Ese ninja ya no está en el Dojo." };
    if (U.busyMissionFor(state, ninja.id)) return { ok: false, reason: ninja.name + " está en misión." };
    if (U.woundedRemainingSec(ninja, now) > 0) return { ok: false, reason: ninja.name + " está herido y debe descansar." };
    const cost = U.trainingCost(ninja);
    if (state.resources.koku + 1e-9 < cost) return { ok: false, reason: "Faltan koku para entrenar." };
    state.resources.koku = Math.max(0, state.resources.koku - cost);
    const beforeRank = U.rankForLevel(ninja.level);
    const levels = U.gainXp(ninja, U.TRAINING_XP);
    state.stats.trainings = (state.stats.trainings || 0) + 1;
    return { ok: true, ninja, cost, levels, rankUp: U.rankForLevel(ninja.level) !== beforeRank };
  };

  /* ---------- envío, cancelación y resolución ----------------- */

  function launchMission(state, offer, ninja, now) {
    const template = U.templateById(offer.templateId);
    if (!template || !ninja) return null;
    const t = Number.isFinite(now) ? now : Date.now();
    const durationSec = U.missionDurationFor(template, ninja, state);
    const active = {
      uid: nextUid(state),
      templateId: template.id,
      name: template.name,
      ninjaId: ninja.id,
      startedAt: t,
      endsAt: t + durationSec * 1000,
      durationSec,
      cost: template.cost,
      reward: U.missionRewardFor(template, ninja, state),
      ryo: U.missionRyoFor(template, ninja, state),
      loot: U.missionLootFor(template),
      xp: template.xp,
      powerRec: template.powerRec,
      risk: template.risk,
      province: template.province || 0,
      power: U.ninjaPower(ninja),
      successChance: Math.round(U.successChance(ninja, template) * 1000) / 1000
    };
    state.resources.koku = Math.max(0, state.resources.koku - template.cost);
    state.missions.active.push(active);
    return active;
  }

  U.sendMission = function (state, offerUid, ninjaId, now) {
    ensureMissionsShape(state);
    const missions = state.missions;
    const offerIdx = missions.offers.findIndex((o) => o.uid === offerUid);
    if (offerIdx === -1) return { ok: false, reason: "Esa oferta ya no está en el tablón." };
    const ninja = U.ninjaById(state, ninjaId);
    if (!ninja) return { ok: false, reason: "Elige un ninja para enviar." };
    if (!U.ninjaAvailable(state, ninja, now)) {
      return { ok: false, reason: ninja.name + " no está disponible ahora." };
    }
    const template = U.templateById(missions.offers[offerIdx].templateId);
    if (!template) return { ok: false, reason: "Esa misión se ha perdido en la niebla." };
    if (state.resources.koku + 1e-9 < template.cost) {
      return { ok: false, reason: "Faltan koku para lanzar la misión (coste " + template.cost + ")." };
    }
    const offer = missions.offers[offerIdx];
    missions.offers.splice(offerIdx, 1);
    const active = launchMission(state, offer, ninja, now);
    U.ensureOffers(state);
    return { ok: true, active, ninja, template };
  };

  U.cancelMission = function (state, activeUid, now) {
    ensureMissionsShape(state);
    const idx = state.missions.active.findIndex((a) => a.uid === activeUid);
    if (idx === -1) return { ok: false, reason: "Esa misión ya no está activa." };
    const active = state.missions.active[idx];
    state.missions.active.splice(idx, 1);
    const refund = Math.ceil((active.cost || 0) * 0.5);
    state.resources.koku += refund;
    const ninja = U.ninjaById(state, active.ninjaId);
    U.addLog(state, "info", (ninja ? ninja.name : "El ninja") + " regresó de «" + active.name + "» (reembolso +" + refund + " koku).", now);
    return { ok: true, active, refund, ninja };
  };

  function resolveOne(state, active, now) {
    const ninja = U.ninjaById(state, active.ninjaId);
    const success = Math.random() < (active.successChance || 0);
    let net = 0;
    let ryoGain = 0;
    let lootGain = 0;
    let matKey = null;
    let matAmount = 0;
    let xpGain = 0;
    let levels = 0;
    let playerLevels = 0;
    let woundedSec = 0;
    let text = "";

    if (ninja) {
      if (success) {
        net = active.reward || 0;
        xpGain = active.xp || 0;
        state.resources.koku += net;
        state.stats.lifetimeKoku = (state.stats.lifetimeKoku || 0) + net;
        U.ensureCycle(state, now).lifetimeKoku += net;
        state.stats.missionsDone = (state.stats.missionsDone || 0) + 1;
        ninja.missionsDone = (ninja.missionsDone || 0) + 1;
        ryoGain = Math.max(0, Math.floor(active.ryo || 0));
        lootGain = Math.max(0, Math.floor(active.loot || 0));
        if (ryoGain > 0) {
          state.resources.ryo = (state.resources.ryo || 0) + ryoGain;
          state.stats.lifetimeRyo = (state.stats.lifetimeRyo || 0) + ryoGain;
        }
        if (lootGain > 0) {
          state.resources.loot = (state.resources.loot || 0) + lootGain;
        }
        matKey = U.materialForTemplate(U.templateById(active.templateId));
        if (matKey) {
          matAmount = Math.max(1, lootGain || 1);
          const mats = U.ensureMaterials(state);
          mats[matKey] += matAmount;
          if (active.risk === "Temerario") mats.esencia += 1;
        }
      } else {
        net = Math.ceil((active.cost || 0) * 0.25);
        xpGain = Math.round((active.xp || 0) * 0.4);
        state.resources.koku += net;
        state.stats.missionsFailed = (state.stats.missionsFailed || 0) + 1;
        if (active.risk === "Temerario" && Math.random() < 0.6) woundedSec = U.WOUND_SECONDS;
        else if (active.risk === "Arriesgado" && Math.random() < 0.25) woundedSec = U.WOUND_SECONDS;
        if (woundedSec > 0) ninja.woundedUntil = now + woundedSec * 1000;
      }
      playerLevels = U.addPlayerXp(state, xpGain);
      levels = U.gainXp(ninja, xpGain);
    }

    if (success) {
      text = (ninja ? ninja.name : "Un ninja") + " completó «" + active.name + "»: +" + (active.reward || 0) + " koku.";
      if (ryoGain > 0 || lootGain > 0) {
        text += " +" + ryoGain + " ryo · botín +" + lootGain + ".";
      }
      if (matAmount > 0 && matKey) {
        text += " +" + matAmount + " " + String(U.MATERIALS[matKey] || matKey).toLowerCase() + ".";
      }
    } else {
      text = (ninja ? ninja.name : "Un ninja") + " falló «" + active.name + "» y volvió sin botín (reembolso +" + net + ").";
      if (woundedSec > 0) text += " Herido: descansa " + U.formatClock(woundedSec) + ".";
    }
    if (levels > 0 && ninja) {
      text += " ¡Subió al nivel " + ninja.level + " (" + U.rankForLevel(ninja.level) + ")!";
    }

    // Jefe de provincia (M3/M4): las misiones provinciales lo dañan por poder.
    let bossDamage = 0;
    let bossDefeated = false;
    let bounty = 0;
    U.ensureProvinces(state);
    const pid = active.province || 0;
    const province = pid >= 1 ? state.provinces[String(pid)] : null;
    const provinceDef = pid >= 1 ? U.provinceDef(pid) : null;
    if (success && ninja && pid >= 1 && province && provinceDef && !province.bossDefeated) {
      bossDamage = Math.max(5, Math.round(active.power || U.ninjaPower(ninja)));
      province.bossHp = Math.max(0, province.bossHp - bossDamage);
      province.provincialDone += 1;
      if (province.bossHp <= 0) {
        province.bossDefeated = true;
        province.clearedAt = now;
        bossDefeated = true;
        bounty = Math.max(0, Math.floor(provinceDef.bounty || 0));
        playerLevels += U.addPlayerXp(state, 100);
        if (bounty > 0) {
          state.resources.koku += bounty;
          state.stats.lifetimeKoku = (state.stats.lifetimeKoku || 0) + bounty;
          U.ensureCycle(state, now).lifetimeKoku += bounty;
          net += bounty;
        }
        const next = U.provinceDef(pid + 1);
        text += " ¡" + provinceDef.bossName + " ha caído! Botín +" + bounty + " koku." +
          (next ? " " + next.name + " aparece localizada en el Mapa." : "");
      } else {
        text += " " + provinceDef.bossName + " recibe " + bossDamage + " de daño (quedan " +
          province.bossHp + " de vida).";
      }
    }
    if (playerLevels > 0) {
      const pl = U.ensurePlayer(state);
      text += " ¡Tu cuenta sube al nivel " + pl.level + " (" + U.playerRankForLevel(pl.level) + ")!";
    }
    U.addLog(state, success ? "good" : "warn", text, now);

    return {
      active,
      ninja,
      success,
      net,
      xpGain,
      levels,
      woundedSec,
      bossDamage,
      bossDefeated,
      bounty,
      ryoGain,
      lootGain,
      matKey,
      matAmount,
      playerLevels,
      playerLevel: U.ensurePlayer(state).level,
      provinceHp: province ? province.bossHp : null,
      text,
      ninjaName: ninja ? ninja.name : "",
      missionName: active.name
    };
  }

  /* Rutina automática: relanza una misión para un ninja si puede. */
  U.startRoutineFor = function (state, ninja, now, preferredTemplateId) {
    ensureMissionsShape(state);
    const t = Number.isFinite(now) ? now : Date.now();
    if (!ninja || !ninja.autoRepeat) return null;
    if ((ninja.level || 1) < U.ROUTINE_UNLOCK_LEVEL) return null;
    if (!U.ninjaAvailable(state, ninja, t)) return null;

    U.ensureOffers(state);
    let candidates = state.missions.offers.concat();
    if (preferredTemplateId) {
      candidates.sort((a, b) => {
        const pa = a.templateId === preferredTemplateId ? 0 : 1;
        const pb = b.templateId === preferredTemplateId ? 0 : 1;
        return pa - pb;
      });
    }
    candidates.sort((a, b) => {
      if (preferredTemplateId && a.templateId === preferredTemplateId && b.templateId !== preferredTemplateId) return -1;
      if (preferredTemplateId && b.templateId === preferredTemplateId && a.templateId !== preferredTemplateId) return 1;
      const ta = U.templateById(a.templateId);
      const tb = U.templateById(b.templateId);
      const ca = ta ? U.successChance(ninja, ta) : 0;
      const cb = tb ? U.successChance(ninja, tb) : 0;
      return cb - ca;
    });

    for (const offer of candidates) {
      const template = U.templateById(offer.templateId);
      if (!template) continue;
      if (state.resources.koku + 1e-9 < template.cost) continue;
      const idx = state.missions.offers.findIndex((o) => o.uid === offer.uid);
      if (idx === -1) continue;
      state.missions.offers.splice(idx, 1);
      const active = launchMission(state, offer, ninja, t);
      U.ensureOffers(state);
      return active;
    }
    return null;
  };

  U.startAllRoutines = function (state, now) {
    ensureMissionsShape(state);
    const started = [];
    for (const ninja of state.ninjas) {
      const active = U.startRoutineFor(state, ninja, now, null);
      if (active) started.push(active);
    }
    return started;
  };

  U.setRoutine = function (state, ninjaId, on, now) {
    const ninja = U.ninjaById(state, ninjaId);
    if (!ninja) return { ok: false, reason: "Ese ninja ya no está en el Dojo." };
    if (on && (ninja.level || 1) < U.ROUTINE_UNLOCK_LEVEL) {
      return { ok: false, reason: "La rutina se desbloquea en el nivel " + U.ROUTINE_UNLOCK_LEVEL + " del ninja." };
    }
    ninja.autoRepeat = !!on;
    let started = null;
    if (on) started = U.startRoutineFor(state, ninja, now, null);
    return { ok: true, ninja, started };
  };

  U.resolveDueMissions = function (state, now) {
    ensureMissionsShape(state);
    const t = Number.isFinite(now) ? now : Date.now();
    const due = state.missions.active.filter((a) => a.endsAt <= t);
    if (!due.length) {
      U.ensureOffers(state);
      return [];
    }
    const results = [];
    for (const active of due) {
      const idx = state.missions.active.findIndex((a) => a.uid === active.uid);
      if (idx === -1) continue;
      state.missions.active.splice(idx, 1);
      const result = resolveOne(state, active, t);
      results.push(result);
      // La rutina retoma la misma misión una vez (también al volver offline).
      if (result.ninja && result.ninja.autoRepeat) {
        U.startRoutineFor(state, result.ninja, t, active.templateId);
      }
    }
    U.ensureOffers(state);
    return results;
  };
})(window);
