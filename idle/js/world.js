/* ============================================================
   Un Millón de Ninjas · globo terráqueo (M10)
   Canvas ortográfico: las islas rotan con el globo y tu Sombra
   viaja sola entre ellas marcando su ruta en dorado.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const W = 480;
  const H = 250;
  const CX = 240;
  const CY = 126;
  const R = 105;

  let ctx = null;
  let reduced = false;
  let blobsCache = null;
  let starsCache = null;

  const OCEAN_TOP = [14, 36, 71];
  const OCEAN_MID = [18, 52, 92];
  const OCEAN_BOT = [10, 27, 56];

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function px(x, y, w, h, color, alpha) {
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    ctx.globalAlpha = 1;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function mixColor(top, mid, bot, t) {
    const from = t < 0.5 ? top : mid;
    const to = t < 0.5 ? mid : bot;
    const k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const r = Math.round(lerp(from[0], to[0], k));
    const g = Math.round(lerp(from[1], to[1], k));
    const b = Math.round(lerp(from[2], to[2], k));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function rotationFor(tMs) {
    if (reduced) return 0.7;
    return 0.7 + ((Number.isFinite(tMs) ? tMs : 0) / 1000) * ((Math.PI * 2) / 150);
  }

  function project(lonDeg, latDeg, tMs) {
    const rot = rotationFor(tMs);
    const lat = (latDeg * Math.PI) / 180;
    const rel = (lonDeg * Math.PI) / 180 - rot;
    const cosLat = Math.cos(lat);
    const depth = cosLat * Math.cos(rel);
    return {
      x: CX + R * cosLat * Math.sin(rel),
      y: CY - R * Math.sin(lat),
      depth,
      visible: depth > 0.02
    };
  }

  U.projectIsland = function (island, tMs) {
    if (!island) return { x: -99, y: -99, depth: -1, visible: false };
    return project(island.lon, island.lat, tMs);
  };

  function islandBlobs() {
    if (blobsCache) return blobsCache;
    blobsCache = {};
    (U.WORLD_ISLANDS || []).forEach((island, idx) => {
      const rng = mulberry32(0x51A9E + idx * 7919);
      const rects = [];
      const n = 6 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        rects.push({
          dx: Math.round(-11 + rng() * 18),
          dy: Math.round(-5 + rng() * 10),
          w: Math.round(3 + rng() * 7),
          h: Math.round(2 + rng() * 4)
        });
      }
      blobsCache[island.id] = rects;
    });
    return blobsCache;
  }

  function stars() {
    if (starsCache) return starsCache;
    const rng = mulberry32(0xBADA55);
    starsCache = Array.from({ length: 80 }, () => ({
      x: Math.floor(rng() * W),
      y: Math.floor(rng() * H),
      phase: rng() * Math.PI * 2
    }));
    return starsCache;
  }

  function drawOcean(t) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.clip();

    for (let y = CY - R; y < CY + R; y += 3) {
      const tBand = (y - (CY - R)) / (2 * R);
      px(CX - R, y, R * 2, 3, mixColor(OCEAN_TOP, OCEAN_MID, OCEAN_BOT, tBand));
    }

    // Paralelos (latitudes)
    for (const lat of [-60, -30, 0, 30, 60]) {
      const rad = (lat * Math.PI) / 180;
      const y = CY - R * Math.sin(rad);
      const half = R * Math.cos(rad);
      for (let x = CX - half; x < CX + half; x += 6) {
        px(x, y, 3, 1, "#7FB2D9", 0.16);
      }
    }

    // Meridianos girando con el globo
    const rotDeg = (rotationFor(t) * 180) / Math.PI;
    for (let base = 0; base < 180; base += 30) {
      const lon = base + rotDeg;
      for (let lat = -80; lat <= 80; lat += 4) {
        const p = project(lon, lat, t);
        if (p.visible) px(p.x, p.y, 1, 2, "#7FB2D9", 0.14);
      }
    }

    // Brillo especular
    const rng = mulberry32(0xFEED);
    for (let i = 0; i < 26; i++) {
      const x = CX - 62 + rng() * 80;
      const y = CY - 78 + rng() * 60;
      px(x, y, 2, 1, "#BFE0F5", 0.16);
    }

    // Nubes a la deriva
    if (!reduced) {
      const bands = [
        { y: 62, speed: 3.2, w: 70 },
        { y: 128, speed: 2.1, w: 96 },
        { y: 188, speed: 4.0, w: 60 }
      ];
      for (const b of bands) {
        const span = 2 * R + b.w * 2;
        const x = CX - R - b.w + ((t / 1000 * b.speed) % span);
        px(x, b.y, b.w, 3, "#DCE9F5", 0.07);
        px(x + b.w * 0.3, b.y - 3, b.w * 0.45, 3, "#DCE9F5", 0.05);
      }
    }

    ctx.restore();

    // Borde del planeta
    ctx.strokeStyle = "rgba(127,178,217,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CX, CY, R + 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawStars(t) {
    for (const s of stars()) {
      const dx = s.x - CX;
      const dy = s.y - CY;
      if (dx * dx + dy * dy < (R + 6) * (R + 6)) continue;
      const alpha = reduced ? 0.5 : 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t / 700 + s.phase));
      px(s.x, s.y, 1, 1, "#A7B4C8", alpha);
    }
  }

  function islandColor(state, island) {
    if (typeof U.islandUnlocked === "function" && !U.islandUnlocked(state, island)) return "#46536E";
    return island.color || "#E9C46A";
  }

  function drawIslands(state, t) {
    const blobs = islandBlobs();
    const items = (U.WORLD_ISLANDS || [])
      .map((island) => ({ island, p: project(island.lon, island.lat, t) }))
      .filter((it) => it.p.visible)
      .sort((a, b) => a.p.depth - b.p.depth);

    for (const { island, p } of items) {
      const scale = 0.65 + 0.45 * p.depth;
      const color = islandColor(state, island);
      const rects = blobs[island.id] || [];
      for (const b of rects) {
        px(p.x + b.dx * scale, p.y + b.dy * scale, Math.max(1, b.w * scale), Math.max(1, b.h * scale), color, 0.55 + 0.45 * p.depth);
        px(p.x + b.dx * scale, p.y + b.dy * scale, Math.max(1, b.w * scale), 1, "#DDE8F2", 0.35 * p.depth);
      }
      px(p.x - 1, p.y - 1, 2, 2, "#F3F0E6", 0.85 * p.depth);
    }
  }

  function drawRoute(state, t) {
    const a = state && state.avatar;
    if (!a || a.mode !== "traveling") return;
    const from = U.islandById ? U.islandById(a.fromIslandId) : null;
    const target = U.islandById ? U.islandById(a.targetIslandId) : null;
    if (!target) return;
    const fromLon = Number.isFinite(a.fromLon) ? a.fromLon : (from ? from.lon : target.lon);
    const fromLat = Number.isFinite(a.fromLat) ? a.fromLat : (from ? from.lat : target.lat);
    let dLon = target.lon - fromLon;
    dLon = ((dLon + 540) % 360) - 180;
    for (let i = 0; i <= 22; i++) {
      const p = project(fromLon + dLon * (i / 22), lerp(fromLat, target.lat, i / 22), t);
      if (p.visible) px(p.x, p.y, 2, 2, "#E9C46A", 0.25 + 0.55 * (i / 22));
    }
  }

  function drawAvatar(state, t) {
    if (!state || typeof U.avatarPositionAt !== "function") return;
    const pos = U.avatarPositionAt(state, Date.now());
    const p = project(pos.lon, pos.lat, t);
    if (!p.visible) return;
    const s = 0.8 + 0.35 * Math.max(0, p.depth);
    const rows = [1, 3, 5, 3, 1];
    rows.forEach((w, i) => {
      px(p.x - (w * s) / 2, p.y + (i - 2) * s, Math.max(1, w * s), Math.max(1, s), "#E9C46A", 0.95);
    });
    px(p.x - 1, p.y - 1, 2, 2, "#FFF6D8", 1);

    if (!reduced) {
      const radius = 7 + 2 * Math.sin(t / 300);
      for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 6) {
        px(p.x + Math.cos(ang) * radius, p.y + Math.sin(ang) * radius, 1, 1, "#E9C46A", 0.65);
      }
    }
  }

  U.initWorld = function (canvas) {
    ctx = canvas.getContext("2d", { alpha: true });
  };

  U.setWorldMotion = function (value) {
    reduced = !!value;
  };

  U.renderWorld = function (state, timeMs) {
    if (!ctx) return;
    const t = Number.isFinite(timeMs) ? timeMs : 0;
    ctx.clearRect(0, 0, W, H);
    drawStars(t);
    drawOcean(t);
    drawIslands(state, t);
    drawRoute(state, t);
    drawAvatar(state, t);
  };
})(window);
