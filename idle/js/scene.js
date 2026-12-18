/* ============================================================
   Un Millón de Ninjas · escena de la aldea
   Canvas 2D a 480×270 con dibujo pixelado y animación ambiente.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const W = 480;
  const H = 270;

  const C = {
    night: "#070A12",
    ink: "#0B0E1A",
    moon: "#F3F0E6",
    mist: "#A7B4C8",
    gold: "#E9C46A",
    jade: "#2A9D8F",
    bamboo: "#6A994E",
    blood: "#C1121F",
    lacquer: "#E76F51",
    woodDark: "#4A2F23",
    paper: "#E8DCC0"
  };

  let ctx = null;
  let reduced = false;
  let bgCanvas = null;

  /* ---------- utilidades de dibujo ---------------------------- */

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function circle(cx, cy, r, color) {
    const R = Math.round(r);
    const CX = Math.round(cx);
    const CY = Math.round(cy);
    for (let y = -R; y <= R; y++) {
      const span = Math.floor(Math.sqrt(Math.max(0, R * R - y * y)));
      px(CX - span, CY + y, span * 2 + 1, 1, color);
    }
  }

  function glow(cx, cy, r, color, alpha) {
    ctx.globalAlpha = alpha;
    circle(cx, cy, r, color);
    ctx.globalAlpha = 1;
  }

  // Rellena filas de 1 px entre dos bordes, sin suavizado.
  function rowSpan(y0, y1, left0, right0, left1, right1, color) {
    for (let y = Math.round(y0); y <= Math.round(y1); y++) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      const left = Math.round(left0 + (left1 - left0) * t);
      const right = Math.round(right0 + (right1 - right0) * t);
      px(left, y, right - left + 1, 1, color);
    }
  }

  function ridge(points, color, rim) {
    let i = 0;
    for (let x = 0; x < W; x++) {
      while (i < points.length - 2 && x > points[i + 1][0]) i++;
      const a = points[i];
      const b = points[i + 1];
      const t = (x - a[0]) / Math.max(1, b[0] - a[0]);
      const y = Math.round(a[1] + (b[1] - a[1]) * t);
      px(x, y, 1, 200 - y, color);
      if (rim) px(x, y, 1, 1, rim);
    }
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rng = mulberry32(0x51A9E);

  /* ---------- datos fijos de la escena ------------------------ */

  const SKY_BANDS = [
    "#04060D", "#060912", "#080D18", "#0A1220", "#0D1729",
    "#101D33", "#13233D", "#152846", "#183050", "#1A3558"
  ];

  const stars = Array.from({ length: 110 }, () => ({
    x: Math.floor(rng() * W),
    y: Math.floor(rng() * 165),
    size: rng() < 0.12 ? 2 : 1,
    phase: rng() * Math.PI * 2,
    speed: 0.35 + rng() * 1.2,
    bright: rng() < 0.18
  }));

  const clouds = [
    { x: 30, y: 62, s: 2, speed: 1.4, alpha: 0.18 },
    { x: 170, y: 44, s: 3, speed: 0.9, alpha: 0.13 },
    { x: 330, y: 78, s: 2, speed: 1.8, alpha: 0.14 },
    { x: 420, y: 52, s: 2, speed: 1.1, alpha: 0.1 }
  ];

  const bgBamboo = [
    { x: 6, y: 112, h: 86 }, { x: 18, y: 132, h: 66 }, { x: 31, y: 104, h: 94 },
    { x: 50, y: 148, h: 50 }, { x: 70, y: 160, h: 38 }, { x: 92, y: 154, h: 44 },
    { x: 188, y: 156, h: 42 }, { x: 438, y: 122, h: 76 }, { x: 451, y: 138, h: 60 },
    { x: 466, y: 108, h: 90 }, { x: 476, y: 146, h: 52 }
  ];

  const farTrees = [
    { x: 60, y: 168, w: 18, h: 24 }, { x: 150, y: 172, w: 14, h: 20 },
    { x: 350, y: 170, w: 16, h: 22 }, { x: 412, y: 166, w: 20, h: 26 }
  ];

  const terraces = [
    { x: 286, y: 203, w: 184, h: 15, spots: [] },
    { x: 272, y: 220, w: 202, h: 15, spots: [] },
    { x: 258, y: 237, w: 216, h: 18, spots: [] }
  ];

  for (const terrace of terraces) {
    for (let i = 0; i < 40; i++) {
      terrace.spots.push({
        dx: 5 + Math.floor(rng() * Math.max(1, terrace.w - 12)),
        dy: 6 + Math.floor(rng() * Math.max(1, terrace.h - 8)),
        phase: rng() * Math.PI * 2
      });
    }
  }

  const fireflies = Array.from({ length: 14 }, () => ({
    x: 245 + rng() * 225,
    y: 200 + rng() * 58,
    phase: rng() * Math.PI * 2,
    speed: 0.3 + rng() * 0.55
  }));

  const leaves = Array.from({ length: 18 }, () => ({
    x: rng() * W,
    y: rng() * H,
    phase: rng() * Math.PI * 2,
    speed: 0.3 + rng() * 0.7,
    color: rng() < 0.55 ? "#4F7A3A" : "#8A6A2F"
  }));

  /* ---------- piezas de la escena ----------------------------- */

  function drawSky() {
    const bandH = Math.ceil(210 / SKY_BANDS.length);
    for (let i = 0; i < SKY_BANDS.length; i++) {
      px(0, i * bandH, W, bandH + 1, SKY_BANDS[i]);
    }
    // resplandor del horizonte
    glow(240, 210, 140, "#1C2E55", 0.08);
    glow(400, 110, 90, "#243A63", 0.06);
  }

  function drawStars(t) {
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const alpha = reduced ? 0.65 : 0.25 + 0.6 * tw;
      ctx.globalAlpha = alpha;
      px(s.x, s.y, s.size, s.size, s.bright ? C.moon : C.mist);
      if (s.bright && s.size > 1) {
        ctx.globalAlpha = alpha * 0.25;
        px(s.x - 1, s.y, 4, 1, C.mist);
        px(s.x + 1, s.y - 1, 1, 4, C.mist);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(t) {
    const mx = 402, my = 46;
    glow(mx, my, 42, "#C9D8EE", 0.03);
    glow(mx, my, 30, C.paper, 0.045);
    glow(mx, my, 22, C.paper, 0.06);
    circle(mx, my, 15, C.moon);
    // cráteres
    circle(mx - 5, my - 4, 3, "#DDD8C8");
    circle(mx + 6, my + 3, 2, "#DAD4C3");
    circle(mx + 2, my - 7, 1, "#E2DDCE");
    circle(mx - 2, my + 6, 2, "#E2DDCE");
    circle(mx + 7, my - 4, 1, "#D5CFC0");
    // sombra suave (creciente)
    ctx.globalAlpha = 0.1;
    circle(mx + 6, my - 2, 13, "#8EA0BF");
    ctx.globalAlpha = 1;
    if (!reduced) {
      const a = 0.85 + 0.15 * Math.sin(t * 0.7);
      ctx.globalAlpha = a;
      px(mx, my - 2, 3, 3, C.moon);
      ctx.globalAlpha = 1;
    }
  }

  function drawClouds(t) {
    for (const cl of clouds) {
      const x = ((cl.x + t * cl.speed) % (W + 160)) - 80;
      const s = cl.s;
      ctx.globalAlpha = cl.alpha;
      px(x, cl.y + 6 * s, 48 * s, 4 * s, "#1B2743");
      px(x + 8 * s, cl.y + 2 * s, 28 * s, 4 * s, "#202E4D");
      px(x + 18 * s, cl.y - 2 * s, 14 * s, 4 * s, "#1B2743");
      px(x + 6 * s, cl.y + 9 * s, 20 * s, 2 * s, "#151E35");
      ctx.globalAlpha = 1;
    }
  }

  function drawMountains() {
    // capa lejana
    ridge(
      [[0, 168], [30, 142], [70, 160], [120, 118], [160, 152], [210, 128], [250, 156], [300, 126], [350, 158], [400, 132], [450, 154], [480, 142]],
      "#131E36", "#22365A"
    );
    // nieve/cima lejana
    px(118, 120, 6, 1, "#3A4E73"); px(208, 130, 6, 1, "#3A4E73"); px(298, 128, 6, 1, "#3A4E73");
    // capa media
    ridge(
      [[0, 186], [35, 162], [75, 178], [115, 148], [155, 176], [200, 156], [240, 180], [285, 160], [330, 182], [375, 162], [420, 182], [460, 164], [480, 174]],
      "#0E1830", "#1E3154"
    );
    // capa cercana
    ridge(
      [[0, 202], [40, 184], [80, 196], [120, 174], [165, 194], [210, 180], [255, 198], [300, 184], [345, 198], [390, 186], [430, 198], [480, 190]],
      "#0A111F", "#182844"
    );
    // luces lejanas de otra aldea
    glow(122, 182, 4, C.gold, 0.08);
    px(122, 182, 1, 1, C.gold);
    px(126, 184, 1, 1, "#D4A84A");
    glow(338, 190, 4, C.gold, 0.07);
    px(338, 190, 1, 1, C.gold);
  }

  function drawMist(t) {
    const drift = reduced ? 0 : Math.round(Math.sin(t * 0.2) * 10);
    ctx.globalAlpha = 0.05;
    px(drift - 20, 188, W + 40, 10, C.mist);
    ctx.globalAlpha = 0.035;
    px(-drift - 30, 202, W + 60, 6, C.mist);
    ctx.globalAlpha = 1;
  }

  function drawGround() {
    px(0, 198, W, H - 198, "#141B29");
    px(0, 198, W, 1, "#3A5A44");
    px(0, 199, W, 2, "#22332C");
    px(0, 201, W, 2, "#18232B");

    // hierba
    for (let x = 2; x < W; x += 9) {
      const h = (x * 7) % 3 === 0 ? 3 : 2;
      const col = (x * 13) % 5 === 0 ? "#4A6A50" : "#365243";
      px(x, 198 - h, 1, h, col);
      if ((x * 3) % 7 === 0) px(x + 1, 198 - h + 1, 1, h - 1, "#2C443A");
    }

    // textura del suelo
    for (let i = 0; i < 70; i++) {
      const x = (i * 37) % W;
      const y = 206 + ((i * 19) % 58);
      px(x, y, 2, 1, i % 3 === 0 ? "#1A2432" : "#111924");
    }

    // camino de tierra
    rowSpan(200, 270, 214, 252, 186, 316, "#2B2337");
    rowSpan(200, 270, 218, 248, 194, 306, "#332A40");
    // piedras del camino
    const stones = [[224,212],[238,224],[220,236],[244,246],[232,258],[254,252],[210,248]];
    for (const [sx, sy] of stones) {
      px(sx, sy, 3, 2, "#4A3F5A");
      px(sx, sy, 2, 1, "#5A4D6A");
    }
  }

  function drawBamboo(t, list, color, leafColor) {
    for (const b of list) {
      const sway = reduced ? 0 : Math.round(Math.sin(t * 0.45 + b.x * 0.3) * 1);
      for (let y = b.y; y < b.y + b.h; y += 9) {
        px(b.x + sway, y, 2, 7, color);
        px(b.x + sway, y + 7, 2, 2, leafColor);
      }
      const leafY = b.y + 10;
      px(b.x - 5 + sway, leafY, 7, 1, leafColor);
      px(b.x + 2 + sway, leafY + 6, 8, 1, leafColor);
      px(b.x - 6 + sway, leafY + 14, 6, 1, leafColor);
      px(b.x + 2 + sway, leafY + 22, 5, 1, leafColor);
      // hojas extra
      px(b.x - 3 + sway, leafY + 3, 2, 1, color);
      px(b.x + 3 + sway, leafY + 10, 2, 1, color);
    }
  }

  function drawFarTrees() {
    for (const tr of farTrees) {
      px(tr.x + Math.floor(tr.w / 2) - 1, tr.y + tr.h - 6, 3, 8, "#1A1A24");
      circle(tr.x + tr.w / 2, tr.y + 6, 8, "#101A24");
      circle(tr.x + tr.w / 2 - 3, tr.y + 10, 5, "#0D1620");
      circle(tr.x + tr.w / 2 + 4, tr.y + 9, 5, "#13202C");
    }
  }

  function drawTorii() {
    const red = "#7A222C";
    const light = "#9A3642";
    const dark = "#4A0F16";
    // base
    px(28, 196, 10, 3, "#3A2A22"); px(78, 196, 10, 3, "#3A2A22");
    // postes
    px(30, 150, 6, 48, red);
    px(80, 150, 6, 48, red);
    px(31, 150, 1, 48, light);
    px(81, 150, 1, 48, light);
    // travesaños
    px(16, 144, 88, 4, light);
    px(22, 148, 76, 4, red);
    px(24, 158, 72, 3, red);
    px(24, 159, 72, 1, "#5C1820");
    // remates
    px(16, 143, 4, 2, dark); px(100, 143, 4, 2, dark);
    px(20, 154, 6, 2, dark); px(90, 154, 6, 2, dark);
    // placa
    px(52, 152, 16, 6, "#1A1A22");
    px(53, 153, 14, 4, "#2A2A36");
    px(58, 154, 4, 2, C.gold);
    // cuerda shimenawa
    px(36, 162, 48, 1, "#D8CDA8");
    px(42, 163, 2, 2, "#D8CDA8"); px(56, 163, 2, 2, "#D8CDA8"); px(72, 163, 2, 2, "#D8CDA8");
  }

  function drawDojo() {
    // base de piedra
    px(94, 196, 94, 6, "#2A2528");
    px(96, 194, 90, 2, "#3A353A");
    // muro
    px(106, 166, 72, 30, "#24304C");
    px(108, 168, 3, 26, "#31486E");
    px(170, 168, 2, 26, "#1A2438");
    // tablas
    for (let y = 170; y < 192; y += 5) px(108, y, 66, 1, "#1C2842");
    // tejado inferior
    rowSpan(150, 170, 120, 176, 92, 192, "#3A2A24");
    rowSpan(150, 170, 122, 174, 96, 188, "#44312A");
    // tejado superior
    rowSpan(135, 154, 130, 162, 108, 176, "#4A3528");
    rowSpan(135, 154, 132, 160, 112, 174, "#5A4032");
    // cumbreras
    px(118, 148, 60, 2, "#6B4A35");
    px(128, 134, 36, 2, "#7A5A42");
    px(144, 130, 4, 5, "#5A4032");
    // puerta
    px(130, 172, 20, 22, "#141C2C");
    px(132, 174, 16, 18, "#1A2438");
    px(139, 174, 2, 18, "#111A2A");
    px(147, 183, 1, 2, C.gold);
    // linterna/ventana cálida
    glow(140, 180, 18, C.gold, 0.1);
    px(134, 176, 12, 6, "#7A5A25");
    px(135, 177, 10, 4, "#D4A84A");
    px(136, 178, 8, 2, "#FFE8A0");
    // ventanas laterales
    px(112, 176, 10, 8, "#141C2C"); px(113, 177, 8, 6, "#6A5020");
    px(114, 178, 6, 4, "#B88A34");
    px(160, 176, 10, 8, "#141C2C"); px(161, 177, 8, 6, "#6A5020");
    px(162, 178, 6, 4, "#B88A34");
    // pancarta
    px(116, 186, 8, 10, "#2A1A2A");
    px(117, 187, 6, 8, "#3A2238");
    px(118, 189, 4, 1, "#C1121F");
    // poste lateral
    px(182, 176, 3, 20, "#3A2A22");
    glow(140, 198, 26, C.gold, 0.035);
  }

  function drawHut(t) {
    // base
    px(202, 196, 52, 4, "#2A2528");
    // muro
    px(206, 172, 44, 26, "#352A40");
    px(208, 174, 2, 22, "#463656");
    px(244, 174, 2, 22, "#2A2034");
    // tablas
    for (let y = 176; y < 194; y += 5) px(208, y, 40, 1, "#2C2238");
    // tejado
    rowSpan(154, 176, 226, 228, 196, 258, "#4A362B");
    rowSpan(154, 176, 226, 226, 200, 254, "#5A4234");
    px(216, 153, 20, 2, "#6B4A35");
    px(224, 149, 4, 5, "#5A4032");
    // chimenea
    px(240, 156, 5, 14, "#4A362B");
    px(239, 154, 7, 3, "#5C4030");
    // puerta
    px(210, 184, 10, 14, "#1A1420");
    px(211, 185, 8, 12, "#241A2A");
    px(217, 191, 1, 2, C.gold);
    // ventana cálida
    glow(234, 186, 20, C.gold, 0.12);
    px(226, 180, 16, 11, "#7A5A25");
    px(227, 181, 14, 3, "#D4A84A");
    px(227, 185, 14, 4, "#8A6528");
    px(234, 181, 1, 8, "#5A4018");
    px(227, 185, 14, 1, "#5A4018");
    // luz que sale por la puerta
    glow(215, 196, 10, C.gold, 0.04);

    // humo
    if (!reduced) {
      for (let i = 0; i < 4; i++) {
        const yy = 152 - ((t * 6 + i * 10) % 36);
        const xx = 242 + Math.round(Math.sin(t * 1.1 + i * 0.8) * 4);
        ctx.globalAlpha = 0.18 - i * 0.03;
        px(xx, yy, 2 + (i > 1 ? 1 : 0), 2, "#A7B4C8");
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawMercadoCrates(state) {
    if (!state?.buildings || (state.buildings.mercado || 0) < 1) return;
    // toldo pequeño
    px(204, 178, 14, 2, "#6E2029");
    px(204, 180, 1, 14, "#4A2F23");
    px(217, 180, 1, 14, "#4A2F23");
    px(205, 180, 12, 1, "#8A2E38");
    // cajas y sacos
    px(205, 192, 12, 6, "#5A4030");
    px(205, 192, 12, 1, "#7A5A42");
    px(209, 194, 1, 3, "#2A1E18");
    px(213, 194, 1, 3, "#2A1E18");
    px(220, 188, 10, 10, "#8A7658");
    px(223, 186, 4, 2, "#6B5B45");
    px(221, 191, 1, 5, "#6B5B45");
    px(233, 191, 9, 7, "#5C4030");
    px(233, 191, 9, 1, "#7A5A3B");
    px(236, 194, 3, 1, "#3A2A22");
    // frasco brillante
    glow(246, 190, 5, C.jade, 0.12);
    px(245, 188, 2, 3, "#2A9D8F");
    px(245, 187, 2, 1, "#6ADDD0");
  }

  function drawPaddies(state, t) {
    const level = Math.max(1, state.buildings.arrozal);

    for (const terrace of terraces) {
      // borde de tierra
      px(terrace.x - 4, terrace.y - 3, terrace.w + 8, terrace.h + 6, "#5A4030");
      px(terrace.x - 2, terrace.y - 2, terrace.w + 4, terrace.h + 4, "#3A2A20");
      // agua
      px(terrace.x, terrace.y, terrace.w, terrace.h, "#101B2D");
      px(terrace.x + 1, terrace.y + 1, terrace.w - 2, terrace.h - 2, "#1A2E4A");
      px(terrace.x + 2, terrace.y + 2, terrace.w - 4, 2, "#223A5C");

      // ondas
      for (let i = 0; i < 7; i++) {
        const wx = terrace.x + 8 + i * 27;
        const wy = terrace.y + 4 + ((i * 5) % 7);
        px(wx, wy, 10, 1, "#3A5A86");
        px(wx + 3, wy, 3, 1, "#5A7AA6");
      }

      // reflejo de la luna en el agua
      const moonX = 402 - terrace.x;
      if (moonX > 8 && moonX < terrace.w - 8) {
        ctx.globalAlpha = 0.35;
        for (let i = 0; i < 4; i++) {
          px(terrace.x + moonX - 12 + i * 8, terrace.y + 3 + i * 3, 7, 1, "#C9C3A6");
        }
        ctx.globalAlpha = 1;
      }

      // brotes de arroz
      const count = Math.min(terrace.spots.length, Math.floor(8 + level * 2.2));
      for (let i = 0; i < count; i++) {
        const spot = terrace.spots[i];
        const x = terrace.x + spot.dx;
        const y = terrace.y + spot.dy;
        const sway = reduced ? 0 : Math.round(Math.sin(t * 1.8 + spot.phase) * 1);
        // tallo
        px(x, y - 6, 1, 6, "#4A7038");
        px(x + 1, y - 5, 1, 5, "#3D5E2E");
        // hojas
        px(x - 2 + sway, y - 7, 2, 1, C.bamboo);
        px(x + 1 + sway, y - 8, 2, 1, "#8FC06A");
        px(x - 1 + sway, y - 9, 2, 1, "#A3D16A");
        // espiga en niveles altos
        if (level >= 5 && i % 3 === 0) px(x + sway, y - 10, 1, 2, C.gold);
      }
    }

    if (level >= 10) {
      glow(370, 220, 70, C.gold, 0.05);
    }
  }

  function drawLantern(x, y, t) {
    const flicker = reduced ? 0.55 : 0.45 + 0.3 * Math.sin(t * 5.2 + x * 0.7) + 0.1 * Math.sin(t * 13 + x);
    glow(x + 1, y + 4, 26, C.gold, 0.04 + flicker * 0.05);
    glow(x + 1, y + 4, 12, "#FFE8A0", 0.03 + flicker * 0.03);
    // poste
    px(x, y + 6, 1, 20, C.woodDark);
    px(x - 1, y + 24, 3, 2, "#3A2A22");
    // capucha
    px(x - 4, y - 2, 10, 2, "#2A1E18");
    px(x - 3, y - 3, 8, 1, "#3A2A22");
    // cuerpo
    px(x - 3, y, 8, 8, "#3A2F1B");
    px(x - 2, y + 1, 6, 6, "#6A5520");
    // luz
    px(x - 1, y + 2, 4, 4, C.gold);
    px(x, y + 3, 2, 2, "#FFF6C8");
    // base lámpara
    px(x - 4, y + 8, 10, 2, "#2A1E18");
  }

  function drawCat(t) {
    const x = 244;
    const y = 246;
    // sombra
    px(x - 10, y + 8, 20, 2, "rgba(0,0,0,0.35)");
    // cola
    const tail = reduced ? 0 : Math.round(Math.sin(t * 2.2) * 1.5);
    px(x - 8, y + 3 + tail, 3, 1, "#0A0D14");
    px(x - 11, y + 1 + tail, 3, 2, "#0A0D14");
    px(x - 12, y + tail, 1, 1, "#0A0D14");
    // cuerpo
    px(x - 5, y, 11, 8, "#0A0D14");
    px(x - 4, y - 2, 8, 3, "#111620");
    // patas
    px(x - 4, y + 6, 2, 3, "#0A0D14");
    px(x + 3, y + 6, 2, 3, "#0A0D14");
    // cabeza
    px(x + 2, y - 6, 9, 8, "#0A0D14");
    // orejas
    px(x + 3, y - 8, 2, 2, "#0A0D14");
    px(x + 8, y - 8, 2, 2, "#0A0D14");
    px(x + 3, y - 7, 1, 1, "#3A1A28");
    px(x + 9, y - 7, 1, 1, "#3A1A28");
    // ojos
    px(x + 4, y - 3, 2, 2, C.gold);
    px(x + 8, y - 3, 2, 2, C.gold);
    px(x + 5, y - 3, 1, 1, "#0A0D14");
    px(x + 9, y - 3, 1, 1, "#0A0D14");
    // nariz y bufanda
    px(x + 7, y - 1, 1, 1, "#D4A0A0");
    px(x + 2, y, 9, 1, C.blood);
    px(x + 3, y + 1, 7, 1, "#8A0E18");
    // katana mini en la espalda
    px(x + 10, y - 5, 1, 6, "#5C6B8A");
    px(x + 10, y - 6, 1, 1, "#A7B4C8");
  }

  function drawFence() {
    for (let x = 6; x < 116; x += 16) {
      px(x, 246, 3, 18, "#3A2A22");
      px(x, 246, 1, 18, "#5A4030");
      px(x - 1, 245, 5, 2, "#4A3528");
    }
    px(2, 250, 118, 2, "#4A2F23");
    px(2, 258, 118, 2, "#3A2A22");
    px(2, 250, 118, 1, "#6A4530");
    // cuerda
    px(4, 254, 112, 1, "#6B5B45");

    // letrero
    px(146, 242, 2, 20, "#4A3528");
    px(144, 242, 2, 2, "#5C4030");
    px(134, 236, 26, 11, "#5A3A2A");
    px(135, 237, 24, 9, "#6A4532");
    px(136, 238, 22, 1, "#8A5A42");
    // kanji simplificado (tres trazos)
    px(140, 240, 6, 1, "#E8DCC0");
    px(143, 240, 1, 5, "#E8DCC0");
    px(149, 241, 4, 1, "#E8DCC0");
    px(149, 243, 4, 1, "#E8DCC0");
  }

  function drawWell() {
    // pozo pequeño cerca del camino
    px(174, 228, 20, 10, "#3A4A5E");
    px(175, 229, 18, 8, "#2A3A4E");
    px(176, 231, 16, 5, "#1A2E44"); // agua
    px(177, 232, 6, 1, "#3A6A8A");
    px(174, 227, 20, 2, "#5A4030");
    px(174, 238, 20, 2, "#4A3528");
    // poste y cubo
    px(172, 218, 2, 20, "#4A3528");
    px(194, 218, 2, 20, "#4A3528");
    px(172, 216, 24, 2, "#5A4030");
    px(182, 218, 2, 8, "#6B5B45");
    px(180, 226, 6, 4, "#6A7A8A");
  }

  function drawParticles(t) {
    if (reduced) return;
    // luciérnagas
    for (const f of fireflies) {
      const x = f.x + Math.sin(t * f.speed + f.phase) * 12;
      const y = f.y + Math.cos(t * f.speed * 1.3 + f.phase) * 6;
      const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.5 + f.phase));
      ctx.globalAlpha = a * 0.3;
      px(x - 1, y - 1, 3, 3, C.gold);
      ctx.globalAlpha = a;
      px(x, y, 1, 1, "#FFF6C8");
    }
    ctx.globalAlpha = 1;

    // hojas cayendo
    for (const l of leaves) {
      const y = ((l.y + t * l.speed * 12) % (H + 20)) - 10;
      const x = l.x + Math.sin(t * 0.55 + l.phase) * 16;
      const sway = Math.round(Math.sin(t * 2.6 + l.phase));
      ctx.globalAlpha = 0.8;
      px(x + sway, y, 2, 1, l.color);
      px(x + sway + 1, y + 1, 1, 1, l.color);
      ctx.globalAlpha = 1;
    }

    // brillo de agua ocasional
    const shimmer = 0.5 + 0.5 * Math.sin(t * 1.2);
    ctx.globalAlpha = 0.08 + shimmer * 0.08;
    px(300 + Math.round(Math.sin(t * 0.4) * 20), 210, 10, 1, "#A7C8E8");
    px(340 + Math.round(Math.sin(t * 0.5 + 1) * 18), 228, 8, 1, "#A7C8E8");
    ctx.globalAlpha = 1;
  }

  function drawForegroundBamboo(t) {
    drawBamboo(t, [
      { x: -2, y: 92, h: 116 },
      { x: 10, y: 146, h: 68 },
      { x: 472, y: 96, h: 112 },
      { x: 460, y: 154, h: 56 }
    ], "#070C15", "#0C1826");
  }

  /* ---------- ninjas disponibles en la aldea (M2) ------------- */

  const NINJA_SPOTS = [
    { x: 126, feet: 224 },
    { x: 168, feet: 230 },
    { x: 204, feet: 218 },
    { x: 238, feet: 238 }
  ];

  function drawVillageNinja(ninja, spot, t) {
    const x = spot.x;
    const feet = spot.feet;
    const bob = reduced ? 0 : (Math.sin(t * 2.2 + x * 0.1) > 0.65 ? 1 : 0);
    const top = feet - 16 - bob;
    const scarf = U.NINJA_COLORS[ninja.colorIdx % U.NINJA_COLORS.length] || "#C1121F";
    const wounded = typeof U.woundedRemainingSec === "function" && U.woundedRemainingSec(ninja, Date.now()) > 0;

    // sombra
    px(x - 5, feet - 1, 12, 2, "rgba(0,0,0,0.35)");
    // piernas
    px(x - 3, feet - 6, 2, 6, "#141A2C");
    px(x + 2, feet - 6, 2, 6, "#141A2C");
    px(x - 3, feet - 2, 3, 2, "#0E1322");
    px(x + 2, feet - 2, 3, 2, "#0E1322");
    // cuerpo
    px(x - 4, top + 6, 9, 7, "#26365A");
    px(x - 4, top + 6, 9, 1, "#31466E");
    px(x - 4, top + 9, 9, 1, scarf); // cinturón/banda
    // brazo
    const arm = reduced ? 0 : Math.round(Math.sin(t * 2.2 + x * 0.1) * 1);
    px(x + 5, top + 7 + arm, 3, 2, "#26365A");
    px(x + 8, top + 6 + arm, 2, 1, "#A7B4C8"); // kunai
    // cabeza
    px(x - 3, top, 7, 6, "#D9A066");
    // pelo/cinta
    px(x - 3, top, 7, 2, "#121828");
    px(x - 4, top + 2, 9, 1, scarf);
    // cola de cinta
    const sway = reduced ? 0 : Math.round(Math.sin(t * 3.2 + x) * 1.5);
    px(x - 7 - sway, top + 2, 3, 1, scarf);
    px(x - 9 - sway, top + 3, 2, 1, scarf);
    // ojos
    px(x - 1, top + 4, 1, 1, "#0B0E1A");
    px(x + 2, top + 4, 1, 1, "#0B0E1A");
    if (wounded) {
      px(x - 3, top + 3, 7, 1, "#F3F0E6");
      px(x + 1, top + 3, 1, 1, C.blood);
    }
  }

  function drawVillageNinjas(state, t) {
    if (!state || !Array.isArray(state.ninjas) || typeof U.busyMissionFor !== "function") return;
    const idle = state.ninjas.filter((n) => !U.busyMissionFor(state, n.id));
    const shown = idle.slice(0, NINJA_SPOTS.length);
    shown.forEach((ninja, i) => drawVillageNinja(ninja, NINJA_SPOTS[i], t));
  }

  function drawVignette() {
    // viñeta suave para dar profundidad cinematográfica
    ctx.globalAlpha = 0.18;
    px(0, 0, W, 18, "#000");
    px(0, 18, W, 10, "#000");
    px(0, 0, 18, H, "#000");
    px(W - 18, 0, 18, H, "#000");
    px(0, H - 24, W, 24, "#000");
    ctx.globalAlpha = 0.08;
    px(0, 28, W, 10, "#000");
    px(18, 0, 10, H, "#000");
    px(W - 28, 0, 10, H, "#000");
    ctx.globalAlpha = 1;
  }

  function drawTitleGlow(t) {
    // brillo sutil sobre el arrozal / centro
    const pulse = reduced ? 0.5 : 0.35 + 0.15 * Math.sin(t * 0.8);
    glow(330, 214, 60, "#7AC8FF", 0.03 * pulse);
    glow(150, 170, 30, C.gold, 0.02 * pulse);
  }

  function drawSakuraPetals(t) {
    // unos pocos pétalos claros para contraste (sutil)
    if (reduced) return;
    for (let i = 0; i < 6; i++) {
      const y = ((t * 8 + i * 45) % (H + 30)) - 15;
      const x = 80 + ((i * 73) % 320) + Math.sin(t * 0.6 + i) * 22;
      const a = 0.18 + 0.12 * Math.sin(t + i);
      ctx.globalAlpha = a;
      px(x, y, 2, 2, "#D8A7C0");
      px(x + 1, y, 1, 1, "#EBC6D8");
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- fondo estático (optimización) ------------------- */

  function buildBackground() {
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const prev = ctx;
    ctx = off.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawSky();
    drawMountains();
    drawGround();
    drawFarTrees();
    drawTorii();
    drawDojo();
    drawWell();
    drawFence();
    ctx = prev;
    bgCanvas = off;
  }

  /* ---------- API pública ------------------------------------- */

  function initScene(canvas) {
    ctx = canvas.getContext("2d");
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    bgCanvas = null;
    buildBackground();
  }

  function setReducedMotion(value) {
    reduced = !!value;
  }

  function renderScene(state, ts) {
    if (!ctx) return;
    const t = (ts || 0) / 1000;

    ctx.clearRect(0, 0, W, H);
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0);
    } else {
      drawSky();
      drawMountains();
      drawGround();
      drawFarTrees();
      drawTorii();
      drawDojo();
      drawWell();
      drawFence();
    }

    drawStars(t);
    drawMoon(t);
    drawClouds(t);
    drawMist(t);
    drawBamboo(t, bgBamboo, "#101826", "#1A2A1A");
    drawPaddies(state, t);
    drawHut(t);
    drawMercadoCrates(state);
    drawLantern(84, 222, t);
    drawLantern(286, 226, t + 1.2);
    drawCat(t);
    drawVillageNinjas(state, t);
    drawParticles(t);
    drawSakuraPetals(t);
    drawForegroundBamboo(t);
    drawTitleGlow(t);
    drawVignette();
  }

  U.initScene = initScene;
  U.renderScene = renderScene;
  U.setReducedMotion = setReducedMotion;
  U.setSceneMotion = setReducedMotion;

})(window);
