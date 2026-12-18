/* ============================================================
   Un Millón de Ninjas · estado y guardado
   localStorage, saneado de partidas y progreso offline.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const MAX_LEVEL = 500;

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  U.newGame = function (now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const koku = U.NEW_GAME.koku;
    return {
      v: U.VERSION,
      createdAt: t,
      lastSeen: t,
      village: { name: U.VILLAGE_NAME },
      resources: {
        koku, ryo: U.NEW_GAME.ryo, loot: U.NEW_GAME.loot,
        materials: { acero: 0, seda: 0, "bambú": 0, tinta: 0, esencia: 0 }
      },
      buildings: { arrozal: U.NEW_GAME.arrozalLevel, mercado: U.NEW_GAME.mercadoLevel },
      ninjas: [],
      missions: { offers: [], active: [], log: [], nextId: 1 },
      provinces: {
        "1": { id: 1, bossHp: U.PROVINCES?.[0]?.bossHpMax || 120, bossDefeated: false, provincialDone: 0, clearedAt: 0 },
        "2": { id: 2, bossHp: U.PROVINCES?.[1]?.bossHpMax || 260, bossDefeated: false, provincialDone: 0, clearedAt: 0 },
        "3": { id: 3, bossHp: U.PROVINCES?.[2]?.bossHpMax || 360, bossDefeated: false, provincialDone: 0, clearedAt: 0 },
        "4": { id: 4, bossHp: U.PROVINCES?.[3]?.bossHpMax || 520, bossDefeated: false, provincialDone: 0, clearedAt: 0 }
      },
      province: {
        id: 1,
        bossHp: U.PROVINCES?.[0]?.bossHpMax || 120,
        bossDefeated: false,
        provincialDone: 0,
        clearedAt: 0
      },
      nextId: 1,
      stats: {
        lifetimeKoku: koku,
        lifetimeRyo: 0,
        lootSold: 0,
        trades: 0,
        upgrades: 0,
        recruited: 0,
        trainings: 0,
        forges: 0,
        missionsDone: 0,
        missionsFailed: 0
      },
      legacy: { balance: 0, totalEarned: 0, nodes: {}, cycles: 0 },
      cycle: { number: 1, lifetimeKoku: 0, startedAt: t },
      settings: { reduceMotion: false, sound: true },
      player: { level: 1, xp: 0 },
      account: { status: "guest", provider: null, email: "", displayName: "", playerId: "", worldId: "", sector: 0, linkedAt: 0, worldCreatedAt: 0 },
      avatar: {
        islandId: "inicio", mode: "exploring", modeStartedAt: t, modeEndsAt: t + 15000,
        fromIslandId: "inicio", targetIslandId: null, fromLon: -35, fromLat: 16,
        energy: 100, decisionsSeen: 0, decisionsMade: 0, travels: 0, decision: null
      }
    };
  };

  function sanitizeNinjas(raw, now) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const ids = new Set();
    const names = new Set();
    for (const item of list) {
      if (!item || typeof item !== "object" || out.length >= U.ROSTER_MAX + 1) continue;
      const id = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 32) : "n" + (out.length + 1);
      if (ids.has(id)) continue;
      let name = typeof item.name === "string" && item.name.trim()
        ? item.name.trim().replace(/\s+/g, " ").slice(0, 36)
        : "Ninja " + (out.length + 1);
      if (names.has(name)) name = name + " II";
      let level = clamp(Math.floor(num(item.level, 1)), 1, 99);
      let xp = Math.max(0, Math.floor(num(item.xp, 0)));
      while (typeof U.xpForLevel === "function" && xp >= U.xpForLevel(level) && level < 99) {
        xp -= U.xpForLevel(level);
        level += 1;
      }
      const rawEquipo = item.equipo && typeof item.equipo === "object" ? item.equipo : {};
      const equipo = {
        arma: clamp(Math.floor(num(rawEquipo.arma, 0)), 0, 3),
        gi: clamp(Math.floor(num(rawEquipo.gi, 0)), 0, 3),
        amuleto: clamp(Math.floor(num(rawEquipo.amuleto, 0)), 0, 3)
      };
      out.push({
        id,
        name,
        colorIdx: clamp(Math.floor(num(item.colorIdx, out.length % U.NINJA_COLORS.length)), 0, U.NINJA_COLORS.length - 1),
        traitId: U.TRAITS[item.traitId] ? item.traitId : "veloz",
        specialtyId: U.SPECIALTIES[item.specialtyId] ? item.specialtyId : "sigilo",
        equipo,
        bonusPoder: (equipo.arma + equipo.gi + equipo.amuleto) * 0.08,
        level,
        xp,
        missionsDone: Math.max(0, Math.floor(num(item.missionsDone, 0))),
        autoRepeat: item.autoRepeat === true && level >= U.ROUTINE_UNLOCK_LEVEL,
        woundedUntil: clamp(num(item.woundedUntil, 0), 0, now + 24 * 60 * 60 * 1000),
        createdAt: clamp(num(item.createdAt, now), 0, now)
      });
      ids.add(id);
      names.add(name);
    }
    return out;
  }

  function sanitizeMissions(raw, ninjas, now) {
    const src = raw && typeof raw === "object" ? raw : {};
    const ninjaIds = new Set(ninjas.map((n) => n.id));
    const offers = [];
    const offerUids = new Set();
    if (Array.isArray(src.offers)) {
      for (const o of src.offers) {
        if (!o || typeof o !== "object" || offers.length >= 4) continue;
        const template = U.templateById(o.templateId);
        if (!template) continue;
        const uid = Math.max(1, Math.floor(num(o.uid, offers.length + 1)));
        if (offerUids.has(uid)) continue;
        offers.push({ uid, templateId: template.id });
        offerUids.add(uid);
      }
    }

    const active = [];
    const activeUids = new Set();
    const busyNinjas = new Set();
    if (Array.isArray(src.active)) {
      for (const a of src.active) {
        if (!a || typeof a !== "object") continue;
        const template = U.templateById(a.templateId);
        if (!template) continue;
        const ninjaId = typeof a.ninjaId === "string" ? a.ninjaId : "";
        if (!ninjaIds.has(ninjaId) || busyNinjas.has(ninjaId)) continue;
        const uid = Math.max(1, Math.floor(num(a.uid, offers.length + active.length + 1)));
        if (activeUids.has(uid)) continue;
        const durationSec = clamp(num(a.durationSec, template.durationSec), 1, 30 * 24 * 3600);
        const endsAt = clamp(num(a.endsAt, now + durationSec * 1000), 0, now + 30 * 24 * 3600 * 1000);
        active.push({
          uid,
          templateId: template.id,
          name: typeof a.name === "string" && a.name.trim() ? a.name.trim().slice(0, 48) : template.name,
          ninjaId,
          startedAt: clamp(num(a.startedAt, endsAt - durationSec * 1000), 0, endsAt),
          endsAt,
          durationSec,
          cost: Math.max(0, Math.floor(num(a.cost, template.cost))),
          reward: Math.max(0, Math.floor(num(a.reward, template.reward))),
          ryo: Math.max(0, Math.floor(num(a.ryo, typeof U.missionRyoFor === "function" ? U.missionRyoFor(template, null) : Math.round((template.reward || 0) * 0.08)))),
          loot: Math.max(0, Math.floor(num(a.loot, typeof U.missionLootFor === "function" ? U.missionLootFor(template) : 1))),
          xp: Math.max(0, Math.floor(num(a.xp, template.xp))),
          powerRec: Math.max(1, Math.floor(num(a.powerRec, template.powerRec))),
          risk: typeof a.risk === "string" && a.risk.trim() ? a.risk.trim().slice(0, 20) : template.risk,
          province: clamp(Math.floor(num(a.province, template.province || 0)), 0, 7),
          power: Math.max(0, Math.floor(num(a.power, 0))),
          successChance: clamp(num(a.successChance, 0.75), 0.1, 0.95)
        });
        activeUids.add(uid);
        busyNinjas.add(ninjaId);
      }
    }

    const log = [];
    if (Array.isArray(src.log)) {
      for (const e of src.log) {
        if (!e || typeof e !== "object" || log.length >= 12) continue;
        const text = typeof e.text === "string" ? e.text.trim().slice(0, 220) : "";
        if (!text) continue;
        log.push({
          t: clamp(num(e.t, now), 0, now),
          kind: e.kind === "good" || e.kind === "warn" ? e.kind : "info",
          text
        });
      }
    }

    return { offers, active, log };
  }

  function defaultProvinceEntry(def) {
    return {
      id: def.id,
      bossHp: def.bossHpMax,
      bossDefeated: false,
      provincialDone: 0,
      clearedAt: 0
    };
  }

  function sanitizeProvinceEntry(src, def) {
    const maxHp = def.bossHpMax;
    const o = src && typeof src === "object" ? src : {};
    let bossHp = clamp(num(o.bossHp, maxHp), 0, maxHp);
    const defeated = o.bossDefeated === true || bossHp <= 0;
    return {
      id: def.id,
      bossHp,
      bossDefeated: defeated,
      provincialDone: Math.max(0, Math.floor(num(o.provincialDone, 0))),
      clearedAt: Math.max(0, num(o.clearedAt, 0))
    };
  }

  function sanitizeProvinces(raw) {
    const srcMap = raw?.provinces && typeof raw.provinces === "object" ? raw.provinces : null;
    const out = {};
    for (const def of U.PROVINCES || []) {
      if (!def.bossHpMax) continue;
      let src = srcMap ? srcMap[String(def.id)] : null;
      if (!src && def.id === 1) src = raw?.province; // forma M3
      out[String(def.id)] = src ? sanitizeProvinceEntry(src, def) : defaultProvinceEntry(def);
    }
    // Consistencia de bloqueo: ningún jefe cae sin el anterior.
    for (const def of U.PROVINCES || []) {
      if (!def.bossHpMax || def.id <= 1) continue;
      if (out[String(def.id)]?.bossDefeated && !out[String(def.id - 1)]?.bossDefeated) {
        out[String(def.id)] = defaultProvinceEntry(def);
      }
    }
    return out;
  }

  function sanitizeLegacy(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const valid = new Set((U.LEGACY_NODES || []).map((n) => n.id));
    const nodes = {};
    if (src.nodes && typeof src.nodes === "object") {
      for (const id of Object.keys(src.nodes)) {
        if (valid.has(id) && src.nodes[id] === true) nodes[id] = true;
      }
    }
    const balance = Math.max(0, Math.floor(num(src.balance, 0)));
    const totalEarned = Math.max(balance, Math.floor(num(src.totalEarned, balance)));
    return {
      balance,
      totalEarned,
      nodes,
      cycles: Math.max(0, Math.floor(num(src.cycles, 0)))
    };
  }

  function sanitizeCycle(raw, legacy, lifetimeKoku, now) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      number: Math.max(1, Math.floor(num(src.number, legacy.cycles + 1))),
      lifetimeKoku: Math.max(0, num(src.lifetimeKoku, lifetimeKoku)),
      startedAt: clamp(num(src.startedAt, now), 0, now)
    };
  }

  function sanitizePlayer(raw, seedXp) {
    let level = 1;
    let xp = 0;
    if (raw && typeof raw === "object") {
      level = clamp(Math.floor(num(raw.level, 1)), 1, 100);
      xp = Math.max(0, Math.floor(num(raw.xp, 0)));
    } else {
      xp = Math.max(0, Math.floor(num(seedXp, 0)));
    }
    while (level < 100 && typeof U.playerXpForLevel === "function" && xp >= U.playerXpForLevel(level)) {
      xp -= U.playerXpForLevel(level);
      level += 1;
    }
    if (level >= 100) xp = 0;
    return { level, xp };
  }

  function sanitizeAccount(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const linked = src.status === "linked" && (src.provider === "google" || src.provider === "demo") &&
      typeof src.worldId === "string" && src.worldId.trim() !== "";
    return {
      status: linked ? "linked" : "guest",
      provider: linked ? src.provider : null,
      email: linked && typeof src.email === "string" ? src.email.slice(0, 80) : "",
      displayName: linked && typeof src.displayName === "string" ? src.displayName.slice(0, 24) : "",
      playerId: linked && typeof src.playerId === "string" ? src.playerId.slice(0, 40) : "",
      worldId: typeof src.worldId === "string" ? src.worldId.trim().slice(0, 48) : "",
      sector: clamp(Math.floor(num(src.sector, 0)), 0, 24),
      linkedAt: Math.max(0, num(src.linkedAt, 0)),
      worldCreatedAt: Math.max(0, num(src.worldCreatedAt, 0))
    };
  }

  function sanitizeMaterials(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const keys = typeof U.MATERIALS === "object" && U.MATERIALS ? Object.keys(U.MATERIALS) : ["acero", "seda", "bambú", "tinta", "esencia"];
    const out = {};
    for (const key of keys) out[key] = Math.max(0, Math.floor(num(src[key], 0)));
    return out;
  }

  function sanitizeAvatar(raw, now) {
    const src = raw && typeof raw === "object" ? raw : {};
    const validIsland = (id) => typeof U.islandById === "function" && U.islandById(id);
    const islandId = validIsland(src.islandId) ? src.islandId : "inicio";
    const home = typeof U.islandById === "function" ? U.islandById("inicio") : { lon: -35, lat: 16 };
    const mode = ["traveling", "exploring", "resting"].indexOf(src.mode) !== -1 ? src.mode : "exploring";
    let decision = null;
    if (src.decision && typeof src.decision === "object" && validIsland(src.decision.islandId)) {
      decision = {
        uid: typeof src.decision.uid === "string" ? src.decision.uid.slice(0, 48) : "dec",
        islandId: src.decision.islandId,
        expiresAt: clamp(num(src.decision.expiresAt, now + 45000), 0, now + 60 * 60 * 1000),
        options: Array.isArray(src.decision.options) ? src.decision.options : []
      };
    }
    return {
      islandId,
      mode,
      modeStartedAt: clamp(num(src.modeStartedAt, now), 0, now),
      modeEndsAt: clamp(num(src.modeEndsAt, now + 15000), 0, now + 7 * 24 * 3600 * 1000),
      fromIslandId: validIsland(src.fromIslandId) ? src.fromIslandId : islandId,
      targetIslandId: validIsland(src.targetIslandId) ? src.targetIslandId : null,
      fromLon: clamp(num(src.fromLon, home.lon), -180, 180),
      fromLat: clamp(num(src.fromLat, home.lat), -90, 90),
      energy: clamp(Math.floor(num(src.energy, 100)), 0, 100),
      decisionsSeen: Math.max(0, Math.floor(num(src.decisionsSeen, 0))),
      decisionsMade: Math.max(0, Math.floor(num(src.decisionsMade, 0))),
      travels: Math.max(0, Math.floor(num(src.travels, 0))),
      decision
    };
  }

  function sanitize(raw, now) {
    if (!raw || typeof raw !== "object") return null;

    const rawBuildings = raw.buildings && typeof raw.buildings === "object" ? raw.buildings : {};
    const rawResources = raw.resources && typeof raw.resources === "object" ? raw.resources : {};
    const rawStats = raw.stats && typeof raw.stats === "object" ? raw.stats : {};

    const level = clamp(Math.floor(num(rawBuildings.arrozal, U.NEW_GAME.arrozalLevel)), 1, MAX_LEVEL);
    const mercadoLevel = clamp(Math.floor(num(rawBuildings.mercado, U.NEW_GAME.mercadoLevel)), 0, MAX_LEVEL);
    const koku = Math.max(0, num(rawResources.koku, U.NEW_GAME.koku));
    const ryo = Math.max(0, num(rawResources.ryo, U.NEW_GAME.ryo));
    const loot = Math.max(0, Math.floor(num(rawResources.loot, U.NEW_GAME.loot)));
    const materials = sanitizeMaterials(rawResources.materials);
    const createdAt = num(raw.createdAt, now);
    const lastSeen = clamp(num(raw.lastSeen, now), 0, now);
    const ninjas = sanitizeNinjas(raw.ninjas, now);
    const missions = sanitizeMissions(raw.missions, ninjas, now);
    const provinces = sanitizeProvinces(raw);
    const legacy = sanitizeLegacy(raw.legacy);
    const lifetimeKokuAll = Math.max(koku, num(rawStats.lifetimeKoku, koku));
    const cycle = sanitizeCycle(raw.cycle, legacy, lifetimeKokuAll, now);
    const settings = {
      reduceMotion: raw.settings?.reduceMotion === true,
      sound: raw.settings?.sound !== false
    };
    const seedPlayerXp =
      Math.floor(num(rawStats.missionsDone, 0)) * 15 +
      Math.floor(num(rawStats.upgrades, 0)) * 15 +
      (provinces["1"]?.bossDefeated ? 100 : 0) +
      (provinces["2"]?.bossDefeated ? 150 : 0);
    const player = sanitizePlayer(raw.player, seedPlayerXp);
    const account = sanitizeAccount(raw.account);
    const avatar = sanitizeAvatar(raw.avatar, now);

    let maxUid = 0;
    for (const o of missions.offers) maxUid = Math.max(maxUid, o.uid);
    for (const a of missions.active) maxUid = Math.max(maxUid, a.uid);
    for (const n of ninjas) {
      const m = /^n(\d+)$/.exec(n.id);
      if (m) maxUid = Math.max(maxUid, Number(m[1]));
    }
    const storedNext = Math.floor(num(raw.missions?.nextId, 0)) || Math.floor(num(raw.nextId, 0));
    const nextId = Math.max(1, storedNext, maxUid + 1);
    missions.nextId = nextId;

    return {
      v: U.VERSION,
      createdAt,
      lastSeen,
      village: {
        name: typeof raw.village?.name === "string" && raw.village.name.trim()
          ? raw.village.name.trim().slice(0, 24)
          : U.VILLAGE_NAME
      },
      resources: { koku, ryo, loot, materials },
      buildings: { arrozal: level, mercado: mercadoLevel },
      ninjas,
      missions,
      provinces,
      province: provinces["1"],
      nextId,
      stats: {
        lifetimeKoku: Math.max(koku, num(rawStats.lifetimeKoku, koku)),
        lifetimeRyo: Math.max(ryo, num(rawStats.lifetimeRyo, ryo)),
        lootSold: Math.max(0, Math.floor(num(rawStats.lootSold, 0))),
        trades: Math.max(0, Math.floor(num(rawStats.trades, 0))),
        upgrades: Math.max(0, Math.floor(num(rawStats.upgrades, 0))),
        recruited: Math.max(ninjas.length, Math.floor(num(rawStats.recruited, ninjas.length))),
        trainings: Math.max(0, Math.floor(num(rawStats.trainings, 0))),
        forges: Math.max(0, Math.floor(num(rawStats.forges, 0))),
        missionsDone: Math.max(0, Math.floor(num(rawStats.missionsDone, 0))),
        missionsFailed: Math.max(0, Math.floor(num(rawStats.missionsFailed, 0)))
      },
      legacy,
      cycle,
      settings,
      player,
      account,
      avatar
    };
  }

  // Saneado reutilizable por el servidor al recibir guardados (M12).
  U.sanitizeState = function (raw, now) {
    return sanitize(raw, Number.isFinite(now) ? now : Date.now());
  };

  U.loadGame = function () {
    const now = Date.now();
    let raw = null;

    try {
      const stored = localStorage.getItem(U.SAVE_KEY);
      if (stored) raw = JSON.parse(stored);
    } catch (err) {
      console.warn("[UMN] No se pudo leer el guardado:", err);
    }

    if (!raw) {
      return { state: U.newGame(now), offline: null, loaded: false };
    }

    const state = sanitize(raw, now);
    if (!state) {
      return { state: U.newGame(now), offline: null, loaded: false };
    }
    if (typeof U.ensureOffers === "function") U.ensureOffers(state);
    if (typeof U.avatarTick === "function") U.avatarTick(state, now);

    const realElapsed = Math.max(0, (now - state.lastSeen) / 1000);
    const capSeconds = typeof U.offlineCapFor === "function"
      ? U.offlineCapFor(state)
      : U.OFFLINE_CAP_SECONDS;
    const cappedElapsed = Math.min(realElapsed, capSeconds);
    const legacyTotal = state.legacy?.totalEarned || 0;
    const gain = U.rateFor(state.buildings.arrozal, legacyTotal) * cappedElapsed;
    const ryoGain = (typeof U.mercadoRateFor === "function"
      ? U.mercadoRateFor(state.buildings.mercado || 0, legacyTotal)
      : 0) * cappedElapsed;

    if (gain > 0) {
      state.resources.koku += gain;
      state.stats.lifetimeKoku += gain;
      if (typeof U.ensureCycle === "function") U.ensureCycle(state, now).lifetimeKoku += gain;
    }
    if (ryoGain > 0) {
      state.resources.ryo = (state.resources.ryo || 0) + ryoGain;
      state.stats.lifetimeRyo = (state.stats.lifetimeRyo || 0) + ryoGain;
    }
    state.lastSeen = now;

    const offline = realElapsed >= 5
      ? { realElapsed, cappedElapsed, gain, ryoGain, capSeconds, capped: realElapsed > capSeconds }
      : null;

    return { state, offline, loaded: true };
  };

  U.saveGame = function (state) {
    if (!state) return false;
    state.lastSeen = Date.now();
    try {
      localStorage.setItem(U.SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn("[UMN] No se pudo guardar:", err);
      return false;
    }
  };

  U.resetGame = function () {
    try {
      localStorage.removeItem(U.SAVE_KEY);
    } catch (err) {
      console.warn("[UMN] No se pudo borrar el guardado:", err);
    }
    return U.newGame(Date.now());
  };
})(window);
