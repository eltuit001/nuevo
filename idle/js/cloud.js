/* ============================================================
   Un Millón de Ninjas · nube (M8)
   Si el juego se sirve desde el backend (server/server.js),
   la cuenta se vincula de verdad (Google OAuth si está
   configurado; cuenta demo solo en desarrollo local) y la
   partida se sincroniza con el servidor por cuenta/mundo.
   Por file:// este módulo queda inactivo (modo local).
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const META_KEY = "umn-cloud-meta";
  const RELOAD_KEY = "umn-cloud-reloaded";

  const C = (G.UMN_CLOUD = {
    mode: "local", // "local" | "server"
    health: null,
    ready: null,
    push: function () {},
    pushNow: function () { return Promise.resolve(null); },
    startLink: function () {},
    logout: function () { return Promise.resolve(); }
  });

  if (!/^https?:$/.test(G.location.protocol)) return;

  let meta = loadMeta();
  let pushTimer = null;
  let pushing = null;

  function loadMeta() {
    try {
      const raw = G.localStorage.getItem(META_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveMeta(next) {
    meta = next;
    try { G.localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {}
  }

  async function fetchJson(url, options) {
    const res = await fetch(url, Object.assign({ credentials: "same-origin", cache: "no-store" }, options || {}));
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (!res.ok) {
      const err = new Error(data.error || ("HTTP " + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function setHint(text) {
    const el = document.getElementById("accountHint");
    if (el) el.textContent = text;
  }

  function setLinkLabel() {
    const btn = document.getElementById("btnLinkGoogle");
    if (!btn) return;
    if (C.health && C.health.googleConfigured) btn.textContent = "Continuar con Google";
    else if (C.health && C.health.demoAllowed) btn.textContent = "Vincular cuenta del servidor (demo local)";
  }

  async function pushNow(state) {
    if (C.mode !== "server" || !state) return null;
    if (pushing) {
      try { await pushing; } catch (_) {}
    }
    pushing = (async () => {
      const res = await fetchJson("/api/save", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, baseVersion: meta.version })
      });
      saveMeta({ version: res.version, playerId: meta.playerId });
      return res;
    })();
    try {
      return await pushing;
    } catch (err) {
      if (err && err.status === 409) await applyServerSave(true);
      throw err;
    } finally {
      pushing = null;
    }
  }

  function push(state) {
    if (C.mode !== "server") return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushNow(state).catch((err) => console.warn("[UMN] push a la nube:", err && err.message));
    }, 2000);
  }

  async function applyServerSave(force) {
    const me = await fetchJson("/api/me");
    if (!me.save) return false;
    const mismatch = meta.playerId !== me.account.playerId || meta.version !== me.save.version;
    if (!force && !mismatch) return false;
    try { G.localStorage.setItem(U.SAVE_KEY, JSON.stringify(me.save.state)); } catch (_) { return false; }
    saveMeta({ version: me.save.version, playerId: me.account.playerId });
    const guardKey = RELOAD_KEY + "-" + me.account.playerId + "-" + me.save.version;
    if (!G.sessionStorage.getItem(guardKey)) {
      G.sessionStorage.setItem(guardKey, "1");
      G.location.reload();
      return true;
    }
    return false;
  }

  function startLink(displayName) {
    try { G.sessionStorage.setItem("umn-pending-name", String(displayName || "")); } catch (_) {}
    if (C.health && C.health.googleConfigured) {
      G.location.href = "/api/auth/google/start";
      return;
    }
    if (C.health && C.health.demoAllowed) {
      fetchJson("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: String(displayName || "") })
      }).then(() => {
        try { G.sessionStorage.removeItem(RELOAD_KEY + "-x"); } catch (_) {}
        G.location.reload();
      }).catch(() => {
        if (U.toast) U.toast("No se pudo crear la cuenta del servidor local.", "warn");
      });
      return;
    }
    if (U.toast) {
      U.toast("El servidor está activo pero el login no está configurado (faltan credenciales de Google).", "warn", 7000);
    }
  }

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch (_) {}
    saveMeta({});
  }

  C.push = push;
  C.pushNow = pushNow;
  C.startLink = startLink;
  C.logout = logout;

  C.ready = (async () => {
    let health;
    try {
      health = await fetchJson("/api/health");
    } catch (_) {
      return; // sin backend: modo local
    }
    if (!health.ok) return;
    C.mode = "server";
    C.health = health;
    setLinkLabel();

    let me;
    try {
      const session = await fetchJson("/api/session");
      if (!session.linked) {
        setHint(
          health.googleConfigured
            ? "Servidor activo: vincula con Google y tu partida se guardará en tu mundo del Reino."
            : "Servidor local activo (demo): vincula para probar el guardado en servidor."
        );
        return;
      }
      me = await fetchJson("/api/me");
    } catch (err) {
      console.warn("[UMN] cloud init:", err && err.message);
      return;
    }

    const state = G.UMN_DEBUG && G.UMN_DEBUG.state;
    if (!state) return;

    state.account = Object.assign({}, state.account, me.account);
    setHint("Cuenta del servidor vinculada: tu partida se sincroniza con tu mundo.");

    if (me.integrityError) {
      console.warn("[UMN] La copia guardada en el servidor no supera la comprobación de integridad.");
      if (U.toast) {
        U.toast("Anomalía detectada en la copia guardada del servidor. Se conserva tu partida local; el próximo guardado la reemplazará.", "warn", 9000);
      }
      return;
    }

    // Vecinos reales de tu sector (cuentas de este servidor): la UI los
    // pinta desde UMN_CLOUD.sectorMembers en cada repintado.
    try {
      const sec = await fetchJson("/api/world/sector/" + me.account.sector);
      if (sec && Array.isArray(sec.members)) C.sectorMembers = sec.members;
    } catch (_) {}

    if (me.save) {
      const reloaded = await applyServerSave(false).catch(() => false);
      if (reloaded) return;
      if (typeof U.saveGame === "function") U.saveGame(state);
      if (typeof U.updateUI === "function") U.updateUI(state, true);
      return;
    }

    // Primera vinculación: la partida local se sube como semilla del mundo.
    try {
      if (typeof U.saveGame === "function") U.saveGame(state);
      saveMeta({ version: undefined, playerId: me.account.playerId });
      await pushNow(state);
      if (typeof U.updateUI === "function") U.updateUI(state, true);
    } catch (err) {
      console.warn("[UMN] push inicial a la nube:", err && err.message);
    }
  })().catch((err) => console.warn("[UMN] cloud:", err && err.message));
})(window);
