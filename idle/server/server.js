/* ============================================================
   Un Millón de Ninjas · servidor (M8)
   Backend mínimo sin dependencias (solo Node >= 18):
   - Sirve el juego estático.
   - Login real con Google (OAuth2) si hay credenciales.
   - Cuenta de demostración local solo si UMN_ALLOW_DEMO=1.
   - Guardado en servidor por cuenta/mundo con versiones.
   - Vecinos reales del sector (cuentas de este servidor).

   Variables de entorno:
     PORT=3000 HOST=127.0.0.1
     GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=...
     GOOGLE_REDIRECT_URI=http://127.0.0.1:3000/api/auth/google/callback
     UMN_ALLOW_DEMO=1            (solo desarrollo local)
     UMN_DATA_FILE=ruta/db.json
     UMN_SECURE_COOKIES=1        (HTTPS en producción)
   ============================================================ */
"use strict";

const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");

const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || "";
const ALLOW_DEMO = process.env.UMN_ALLOW_DEMO === "1";
const SECURE_COOKIES = process.env.UMN_SECURE_COOKIES === "1";
const DATA_FILE = process.env.UMN_DATA_FILE || path.join(__dirname, "data", "db.json");
const MAX_BODY = 2 * 1024 * 1024;
const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

// HTTPS opcional: si hay certificado/clave configurados, el servidor
// escucha por HTTPS (y las cookies pasan a Secure automáticamente).
const TLS_CERT_FILE = process.env.TLS_CERT_FILE || process.env.SSL_CERT_FILE || "";
const TLS_KEY_FILE = process.env.TLS_KEY_FILE || process.env.SSL_KEY_FILE || "";
let tlsOptions = null;
if (TLS_CERT_FILE || TLS_KEY_FILE) {
  // Fail-closed: si pides TLS a medias o con rutas rotas, no arranques en claro.
  try {
    if (!TLS_CERT_FILE || !TLS_KEY_FILE) throw new Error("TLS_CERT_FILE y TLS_KEY_FILE deben ir juntos");
    const resolveTls = (p) => (path.isAbsolute(p) ? p : path.join(ROOT, p));
    tlsOptions = {
      cert: fs.readFileSync(resolveTls(TLS_CERT_FILE)),
      key: fs.readFileSync(resolveTls(TLS_KEY_FILE))
    };
  } catch (err) {
    console.error("[UMN] Error leyendo el certificado TLS:", err.message);
    process.exit(1);
  }
}
const USE_SECURE_COOKIES = SECURE_COOKIES || Boolean(tlsOptions);

const googleConfigured = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

/* ---------- almacén JSON local ------------------------------ */

let db = { accounts: [], sessions: {}, saves: {} };

function loadDb() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.accounts) && parsed.saves) db = parsed;
  } catch (_) {
    // Primera ejecución: base vacía.
  }
}

function saveDb() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  try {
    if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, DATA_FILE + ".bak");
  } catch (_) {}
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

loadDb();

// Saneado de partidas en servidor: reutiliza el saneador del juego
// (mismos límites que aplica el cliente al cargar). Los archivos son
// propios del proyecto; si algo falla, se sigue sin saneo extra.
let sanitizeServerState = null;
try {
  global.window = globalThis;
  for (const file of ["config.js", "economy.js", "state.js"]) {
    const code = fs.readFileSync(path.join(ROOT, "js", file), "utf8");
    (0, eval)(code);
  }
  if (globalThis.UMN && typeof globalThis.UMN.sanitizeState === "function") {
    sanitizeServerState = (raw) => globalThis.UMN.sanitizeState(raw, Date.now());
  }
} catch (err) {
  console.warn("[UMN] Saneado de guardados en servidor no disponible:", err.message);
}

/* ---------- Anti-hacker: integridad y plausibilidad (M13) ---- */

const SAVE_SECRET = process.env.UMN_SAVE_SECRET || "dev-change-me-umn";

function signSave(version, state) {
  return crypto.createHmac("sha256", SAVE_SECRET).update(version + "." + JSON.stringify(state)).digest("hex");
}

function logSecurityEvent(kind, detail, playerId) {
  if (!Array.isArray(db.security)) db.security = [];
  db.security.push({ ts: Date.now(), kind, detail: String(detail || "").slice(0, 300), playerId: playerId || null });
  if (db.security.length > 200) db.security = db.security.slice(-200);
}

function cumulativeBuildingCost(kind, level) {
  const UU = globalThis.UMN;
  if (!UU || !(level > 0)) return 0;
  let sum = 0;
  if (kind === "arrozal") {
    for (let i = 1; i < level; i++) sum += UU.costFor(i);
  } else {
    for (let i = 0; i < level; i++) sum += UU.mercadoCostFor(i);
  }
  return sum;
}

function xpTotalForLevel(level, xp) {
  let s = Math.max(0, Math.floor(xp || 0));
  for (let l = 1; l < level; l++) s += 100 + (l - 1) * 60;
  return s;
}

// Techos generosos de lo legítimamente ganable: detectan al hacker
// evidente (valores imposibles para la edad de la cuenta) sin
// penalizar el juego honesto, estados migrados incluidos.
function plausibilityViolations(state, account, now) {
  const violations = [];
  const add = (field, message) => violations.push({ field, message });
  if (!state || typeof state !== "object") return [{ field: "state", message: "invalid" }];
  const UU = globalThis.UMN;
  const res = state.resources || {};
  const buildings = state.buildings || {};
  const stats = state.stats || {};
  const legacy = state.legacy || { balance: 0, totalEarned: 0, nodes: {}, cycles: 0 };

  if (!Number.isFinite(state.createdAt) || state.createdAt > now + 60000) add("createdAt", "future_or_invalid");
  if (!Number.isFinite(state.lastSeen) || state.lastSeen > now + 60000) add("lastSeen", "future_or_invalid");

  const accountCreated = account && Number.isFinite(account.worldCreatedAt) ? account.worldCreatedAt : now;
  const stateCreated = Number.isFinite(state.createdAt) ? state.createdAt : now;
  const anchor = Math.max(Math.min(accountCreated, stateCreated), now - 30 * 24 * 3600 * 1000);
  const ageSec = Math.max(60, (now - anchor) / 1000);

  const legacyTotal = Math.max(0, Math.floor(legacy.totalEarned || 0));
  const arrozalLvl = Math.max(0, Math.floor(buildings.arrozal || 0));
  const mercadoLvl = Math.max(0, Math.floor(buildings.mercado || 0));
  const missionsDone = Math.max(0, Math.floor(stats.missionsDone || 0));

  const riceRate = UU && UU.rateFor ? UU.rateFor(Math.max(1, arrozalLvl), legacyTotal) : 0.5;
  const marketRate = UU && UU.mercadoRateFor ? UU.mercadoRateFor(mercadoLvl, legacyTotal) : 0;
  const earnCapKoku =
    riceRate * ageSec * 3 +
    missionsDone * 9000 +
    19920 +
    Math.max(0, Math.floor(stats.lifetimeRyo || 0)) * 320 +
    1000;
  const buildingCost = cumulativeBuildingCost("arrozal", arrozalLvl) + cumulativeBuildingCost("mercado", mercadoLvl);

  if (Number.isFinite(res.koku) && res.koku > earnCapKoku) add("resources.koku", "exceeds_plausible_cap");
  if (buildingCost > earnCapKoku) add("buildings", "levels_unaffordable_for_age");

  const ryoCap =
    marketRate * ageSec * 3 +
    missionsDone * 650 +
    Math.max(0, Math.floor(stats.lootSold || 0)) * 52 +
    10000;
  if (Number.isFinite(res.ryo) && res.ryo > ryoCap) add("resources.ryo", "exceeds_plausible_cap");

  // Contabilidad del Legado: total - saldo debe igualar el coste de las máscaras compradas.
  const ownedCost = (UU && UU.LEGACY_NODES ? UU.LEGACY_NODES : [])
    .filter((n) => legacy.nodes && legacy.nodes[n.id])
    .reduce((s, n) => s + n.cost, 0);
  if (legacyTotal - (legacy.balance || 0) !== ownedCost) add("legacy", "accounting_mismatch");

  // Nivel de jugador frente a fuentes de XP conocidas.
  if (state.player && UU) {
    const implied = xpTotalForLevel(state.player.level || 1, state.player.xp || 0);
    const bossesDown = ["1", "2", "3", "4"].filter((k) => state.provinces?.[k]?.bossDefeated).length;
    const maxXp = missionsDone * 240 + Math.max(0, Math.floor(stats.upgrades || 0)) * 15 + bossesDown * 100 + (legacy.cycles || 0) * 100 + 500;
    if (implied > maxXp * 1.5 + 500) add("player", "level_implausible");
  }

  // Roster dentro del límite (incl. nodo Tercera sombra).
  if (UU && UU.rosterMax && Array.isArray(state.ninjas) && state.ninjas.length > UU.rosterMax(state)) {
    add("ninjas", "roster_over_max");
  }

  // Misiones activas coherentes.
  const actives = state.missions?.active || [];
  for (const a of actives) {
    if (!UU || !UU.templateById || !UU.templateById(a.templateId)) {
      add("missions.active", "unknown_template");
      continue;
    }
    const template = UU.templateById(a.templateId);
    const spanSec = (a.endsAt - a.startedAt) / 1000;
    if (!Number.isFinite(spanSec) || Math.abs(spanSec - a.durationSec) > 2) add("missions.active", "duration_mismatch");
    if (a.durationSec > 900) add("missions.active", "duration_too_long");
    if (a.startedAt > now + 60000) add("missions.active", "future_start");
    if (a.reward > template.reward * 1.35 + 1) add("missions.active", "reward_implausible");
  }

  return violations;
}

function sanitizeForStorage(raw) {
  if (!sanitizeServerState) return raw;
  const clean = sanitizeServerState(raw);
  if (!clean) return null;
  try {
    const UU = globalThis.UMN;
    if (UU.ensureProvinces) UU.ensureProvinces(clean);
    if (UU.ensureOffers) UU.ensureOffers(clean);
  } catch (_) {}
  return clean;
}

/* ---------- identidades (mismo algoritmo que el cliente) ---- */

function hashText(s) {
  let h = 5381;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) h = (((h << 5) + h) + str.charCodeAt(i)) >>> 0;
  return h;
}

function hashHex(s) {
  return hashText(s).toString(16).padStart(8, "0");
}

function makeIds(seedStr, sector) {
  return {
    playerId: "jug-" + hashHex(seedStr),
    worldId: "sauce-" + sector + "-" + hashHex(seedStr + "#mundo").slice(0, 6),
    sector
  };
}

function findOrCreateAccount({ provider, email, displayName }) {
  const seed = provider === "google" ? email : email + "|" + displayName.toLowerCase();
  const sector = (hashText(seed) % 24) + 1;
  const ids = makeIds(seed, sector);
  let account = db.accounts.find((a) => a.playerId === ids.playerId);
  const now = Date.now();
  if (!account) {
    account = {
      status: "linked",
      provider,
      email,
      displayName,
      playerId: ids.playerId,
      worldId: ids.worldId,
      sector: ids.sector,
      linkedAt: now,
      worldCreatedAt: now
    };
    db.accounts.push(account);
  } else {
    account.provider = provider;
    account.email = email;
    account.displayName = displayName;
    account.linkedAt = now;
  }
  saveDb();
  return account;
}

function publicAccount(a) {
  if (!a) return null;
  return {
    status: "linked",
    provider: a.provider,
    email: a.email,
    displayName: a.displayName,
    playerId: a.playerId,
    worldId: a.worldId,
    sector: a.sector,
    linkedAt: a.linkedAt,
    worldCreatedAt: a.worldCreatedAt
  };
}

/* ---------- sesiones ----------------------------------------- */

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function createSession(playerId) {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  db.sessions[hashToken(token)] = { playerId, createdAt: now, expiresAt: now + SESSION_MAX_AGE * 1000 };
  saveDb();
  return token;
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function sessionAccount(req) {
  const token = parseCookies(req).umn_session;
  if (!token) return null;
  const key = hashToken(token);
  const sess = db.sessions[key];
  if (!sess) return null;
  const expiresAt = sess.expiresAt || (sess.createdAt ? sess.createdAt + SESSION_MAX_AGE * 1000 : 0);
  if (expiresAt && expiresAt < Date.now()) {
    delete db.sessions[key];
    saveDb();
    return null;
  }
  return db.accounts.find((a) => a.playerId === sess.playerId) || null;
}

function sessionCookie(token) {
  return "umn_session=" + token + "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" + SESSION_MAX_AGE + (USE_SECURE_COOKIES ? "; Secure" : "");
}

function clearCookie() {
  return "umn_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0" + (USE_SECURE_COOKIES ? "; Secure" : "");
}

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; " +
    "manifest-src 'self'; object-src 'none'; base-uri 'self'; " +
    "form-action 'self' https://accounts.google.com; frame-ancestors 'none'"
  );
  if (tlsOptions) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
}

/* ---------- utilidades HTTP ---------------------------------- */

function sendJson(res, status, obj) {
  setSecurityHeaders(res);
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("body_too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function redirectUriFor(req) {
  if (GOOGLE_REDIRECT_URI) return GOOGLE_REDIRECT_URI;
  return "http://" + (req.headers.host || (HOST + ":" + PORT)) + "/api/auth/google/callback";
}

const oauthStates = new Map();

const rateBuckets = new Map();
function rateLimited(req, bucket, limit, windowMs) {
  const ip = (req.socket && req.socket.remoteAddress) || "unknown";
  const key = bucket + ":" + ip;
  const now = Date.now();
  const arr = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    rateBuckets.set(key, arr);
    return true;
  }
  arr.push(now);
  rateBuckets.set(key, arr);
  return false;
}

async function handleGoogleStart(req, res) {
  if (!googleConfigured) return sendJson(res, 503, { error: "google_not_configured" });
  const state = crypto.randomBytes(16).toString("hex");
  oauthStates.set(state, Date.now() + 10 * 60 * 1000);
  if (oauthStates.size > 1000) {
    for (const [k, exp] of oauthStates) if (exp < Date.now()) oauthStates.delete(k);
  }
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUriFor(req),
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "offline",
    prompt: "select_account"
  });
  res.writeHead(302, { Location: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString() });
  res.end();
}

async function handleGoogleCallback(req, res, url) {
  const fail = () => {
    res.writeHead(302, { Location: "/?auth=error" });
    res.end();
  };
  if (!googleConfigured) return fail();
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const exp = oauthStates.get(state || "");
  oauthStates.delete(state || "");
  if (!code || !exp || exp < Date.now()) return fail();

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUriFor(req),
        grant_type: "authorization_code"
      })
    });
    if (!tokenRes.ok) return fail();
    const tokens = await tokenRes.json();
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    if (!infoRes.ok) return fail();
    const profile = await infoRes.json();
    if (!profile.email) return fail();
    const account = findOrCreateAccount({
      provider: "google",
      email: String(profile.email),
      displayName: String(profile.name || profile.email.split("@")[0]).slice(0, 24)
    });
    const token = createSession(account.playerId);
    res.writeHead(302, { Location: "/?auth=ok", "Set-Cookie": sessionCookie(token) });
    res.end();
  } catch (_) {
    return fail();
  }
}

/* ---------- estáticos ---------------------------------------- */

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json"
};

const gzipCache = new Map();
const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".md", ".svg"]);

function cacheControlFor(ext) {
  if (ext === ".html") return "no-cache";
  if (ext === ".woff2") return "public, max-age=2592000, immutable";
  return "public, max-age=3600, must-revalidate";
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath);
  if (rel === "/") rel = "/index.html";
  const filePath = path.join(ROOT, rel);
  const ext = path.extname(filePath);
  const underRoot = filePath === ROOT || filePath.startsWith(ROOT + path.sep);
  const blocked =
    !underRoot ||
    rel.includes("/server/") ||
    rel.startsWith("/tests/") ||
    rel.includes("/node_modules/") ||
    path.basename(filePath).startsWith(".") ||
    path.basename(filePath) === "db.json" ||
    path.basename(filePath) === "package.json" ||
    !MIME[ext];
  if (blocked) {
    setSecurityHeaders(res);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("No encontrado");
    return;
  }

  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      setSecurityHeaders(res);
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("No encontrado");
      return;
    }
    const etag = '"' + stat.size + "-" + Math.round(stat.mtimeMs) + '"';
    const cacheControl = rel === "/sw.js" ? "no-cache" : cacheControlFor(ext);
    setSecurityHeaders(res);
    res.setHeader("ETag", etag);
    res.setHeader("Cache-Control", cacheControl);
    res.setHeader("Last-Modified", stat.mtime.toUTCString());

    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304);
      res.end();
      return;
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("No encontrado");
        return;
      }
      const acceptsGzip = String(req.headers["accept-encoding"] || "").includes("gzip");
      if (acceptsGzip && COMPRESSIBLE.has(ext) && data.length > 1024) {
        const key = filePath + "|" + Math.round(stat.mtimeMs);
        let gz = gzipCache.get(key);
        if (!gz) {
          gz = zlib.gzipSync(data);
          gzipCache.set(key, gz);
        }
        res.writeHead(200, {
          "Content-Type": MIME[ext],
          "Content-Encoding": "gzip",
          "Content-Length": gz.length,
          Vary: "Accept-Encoding"
        });
        res.end(gz);
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[ext], "Content-Length": data.length });
      res.end(data);
    });
  });
}

/* ---------- rutas API ---------------------------------------- */

async function handleApi(req, res, url) {
  const route = url.pathname;

  if ((route === "/api/auth/demo" || route === "/api/auth/google/start") &&
      rateLimited(req, "auth", 10, 60000)) {
    return sendJson(res, 429, { error: "rate_limited" });
  }
  if (route === "/api/save" && rateLimited(req, "save", 120, 60000)) {
    return sendJson(res, 429, { error: "rate_limited" });
  }

  if (route === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, googleConfigured, demoAllowed: ALLOW_DEMO, version: 1 });
  }

  if (route === "/api/auth/google/start" && req.method === "GET") {
    return handleGoogleStart(req, res);
  }

  if (route === "/api/auth/google/callback" && req.method === "GET") {
    return handleGoogleCallback(req, res, url);
  }

  if (route === "/api/auth/demo" && req.method === "POST") {
    if (!ALLOW_DEMO) return sendJson(res, 403, { error: "demo_disabled" });
    let body = {};
    try { body = await readJson(req); } catch (_) { return sendJson(res, 400, { error: "invalid_json" }); }
    const name = String(body.displayName || "").trim().replace(/\s+/g, " ").slice(0, 24) || "Jugador del Sauce";
    const account = findOrCreateAccount({
      provider: "demo",
      email: "jugador@ejemplo.local",
      displayName: name
    });
    const token = createSession(account.playerId);
    res.setHeader("Set-Cookie", sessionCookie(token));
    return sendJson(res, 200, { ok: true, account: publicAccount(account) });
  }

  if (route === "/api/auth/logout" && req.method === "POST") {
    const token = parseCookies(req).umn_session;
    if (token && db.sessions[hashToken(token)]) {
      delete db.sessions[hashToken(token)];
      saveDb();
    }
    res.setHeader("Set-Cookie", clearCookie());
    return sendJson(res, 200, { ok: true });
  }

  if (route === "/api/session" && req.method === "GET") {
    const account = sessionAccount(req);
    return sendJson(res, 200, { linked: !!account, account: account ? publicAccount(account) : null });
  }

  if (route === "/api/me" && req.method === "GET") {
    const account = sessionAccount(req);
    if (!account) return sendJson(res, 401, { error: "unauthorized" });
    const saved = db.saves[account.playerId] || null;
    let integrityError = false;
    if (saved && saved.hmac && signSave(saved.version, saved.state) !== saved.hmac) {
      integrityError = true;
      logSecurityEvent("hmac_mismatch", "saved state failed integrity check", account.playerId);
      saveDb();
    }
    return sendJson(res, 200, {
      account: publicAccount(account),
      save: integrityError ? null : saved,
      integrityError
    });
  }

  if (route === "/api/save" && req.method === "PUT") {
    const account = sessionAccount(req);
    if (!account) return sendJson(res, 401, { error: "unauthorized" });
    let body;
    try { body = await readJson(req); } catch (_) { return sendJson(res, 400, { error: "invalid_json" }); }
    if (!body.state || typeof body.state !== "object") {
      return sendJson(res, 400, { error: "invalid_state" });
    }
    const cleanState = sanitizeForStorage(body.state);
    if (!cleanState) return sendJson(res, 400, { error: "invalid_state" });
    const violations = plausibilityViolations(cleanState, account, Date.now());
    if (violations.length) {
      logSecurityEvent("implausible_save", violations.map((v) => v.field + ":" + v.message).join(","), account.playerId);
      saveDb();
      return sendJson(res, 422, { error: "implausible_state", violations });
    }
    const current = db.saves[account.playerId] || null;
    if (current && body.baseVersion !== undefined && body.baseVersion !== current.version) {
      return sendJson(res, 409, { error: "version_conflict", version: current.version });
    }
    const version = (current ? current.version : 0) + 1;
    db.saves[account.playerId] = {
      version,
      updatedAt: Date.now(),
      state: cleanState,
      hmac: signSave(version, cleanState)
    };
    saveDb();
    return sendJson(res, 200, { ok: true, version });
  }

  const sectorMatch = route.match(/^\/api\/world\/sector\/(\d+)$/);
  if (sectorMatch && req.method === "GET") {
    const account = sessionAccount(req);
    if (!account) return sendJson(res, 401, { error: "unauthorized" });
    const sector = Number(sectorMatch[1]);
    const members = db.accounts
      .filter((a) => a.sector === sector)
      .map((a) => {
        const save = db.saves[a.playerId];
        return {
          playerId: a.playerId,
          displayName: a.displayName,
          worldId: a.worldId,
          sector: a.sector,
          level: save?.state?.player?.level || 1,
          self: a.playerId === account.playerId
        };
      });
    return sendJson(res, 200, { sector, members });
  }

  return sendJson(res, 404, { error: "not_found" });
}

/* ---------- servidor ------------------------------------------ */

const requestHandler = (req, res) => {
  const url = new URL(req.url || "/", "http://" + (req.headers.host || "localhost"));
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { error: "server_error" });
    });
    return;
  }
  serveStatic(req, res, url.pathname);
};

const server = tlsOptions
  ? https.createServer(tlsOptions, requestHandler)
  : http.createServer(requestHandler);

server.listen(PORT, HOST, () => {
  const proto = tlsOptions ? "https" : "http";
  console.log("[UMN] Servidor en " + proto + "://" + HOST + ":" + PORT);
  console.log("[UMN] Google OAuth:", googleConfigured ? "configurado" : "sin credenciales (modo local/demo)");
  console.log("[UMN] Cuenta demo local:", ALLOW_DEMO ? "activada (UMN_ALLOW_DEMO=1)" : "desactivada");
  console.log("[UMN] Datos en:", DATA_FILE);
});
