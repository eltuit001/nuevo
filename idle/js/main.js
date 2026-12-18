/* ============================================================
   Un Millón de Ninjas · arranque y bucle
   Producción por delta de tiempo real, misiones, rutinas,
   guardado y progreso offline.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const canvas = document.getElementById("scene");

  const hadSaveAtBoot = (() => {
    try { return !!localStorage.getItem(U.SAVE_KEY); } catch (_) { return false; }
  })();

  const loaded = U.loadGame();
  const state = loaded.state;

  U.ensureOffers(state);
  U.ensureProvinces(state);
  // Misiones vencidas mientras estabas fuera: se resuelven una vez
  // (la rutina puede relanzar la misma misión, pero no se simulan
  // cientos de ciclos offline en el prototipo M2).
  const offlineMissionResults = U.resolveDueMissions(state, Date.now());
  U.startAllRoutines(state, Date.now());

  U.initScene(canvas);
  if (typeof U.initWorld === "function") {
    const globe = document.getElementById("worldGlobe");
    if (globe) U.initWorld(globe);
  }

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => {
    const reduce = motionQuery.matches || !!(state.settings && state.settings.reduceMotion);
    U.setSceneMotion(reduce);
    if (typeof U.setWorldMotion === "function") U.setWorldMotion(reduce);
    if (typeof U.setSoundEnabled === "function") {
      U.setSoundEnabled(() => !(state.settings && state.settings.sound === false));
    }
  };
  applyMotion();
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener("change", applyMotion);
  }

  let lastTick = Date.now();
  let lastRoutineAt = 0;
  let suspendSave = false;

  function settle(showToast) {
    const now = Date.now();
    const dt = (now - lastTick) / 1000;
    let gain = 0;

    if (dt > 0) {
      const capped = Math.min(dt, U.offlineCapFor(state));
      const legacyTotal = state.legacy?.totalEarned || 0;
      gain = U.rateFor(state.buildings.arrozal, legacyTotal) * capped;

      state.resources.koku += gain;
      state.stats.lifetimeKoku += gain;
      U.ensureCycle(state, now).lifetimeKoku += gain;

      const ryoGain = U.mercadoRateFor(state.buildings.mercado || 0, legacyTotal) * capped;
      if (ryoGain > 0) {
        state.resources.ryo = (state.resources.ryo || 0) + ryoGain;
        state.stats.lifetimeRyo = (state.stats.lifetimeRyo || 0) + ryoGain;
      }
      lastTick = now;

      if (showToast && dt >= 60 && gain >= 1) {
        let message = "Mientras meditabas " + U.formatDuration(capped) +
          ": +" + U.formatCompact(gain) + " koku.";
        if (dt > U.OFFLINE_CAP_SECONDS) message += " (tope de 8 h)";
        U.toast(message, "good", 6000);
      }
    }

    const results = U.resolveDueMissions(state, now);
    if (showToast && results.length) {
      for (const result of results.slice(0, 2)) {
        let text = result.text;
        if (result.ninja && U.busyMissionFor(state, result.ninja.id)) {
          text += " Y ya volvió a salir: su rutina sigue.";
        }
        if (typeof U.playSfx === "function") U.playSfx(result.success ? "success" : "fail");
        U.toast(text, result.success ? "good" : "warn", 6200);
      }
      if (results.length > 2) {
        U.toast("Y " + (results.length - 2) + " misión(es) más terminaron. Mira el Diario en Misiones.", "", 5200);
      }
    }

    if (now - lastRoutineAt >= 1000) {
      U.startAllRoutines(state, now);
      lastRoutineAt = now;
    }

    const avatarEvents = U.avatarTick(state, now);
    if (showToast && avatarEvents.length) {
      for (const ev of avatarEvents) {
        if (ev.kind === "decision") {
          if (typeof U.playSfx === "function") U.playSfx("decision");
          U.toast(ev.text, "warn", 7000);
        } else if (ev.kind === "decision-auto") U.toast(ev.text, "", 5200);
      }
    }

    return gain;
  }

  function saveNow(mark) {
    if (suspendSave) return true;
    settle(false);
    const ok = U.saveGame(state);
    if (ok && G.UMN_CLOUD && typeof G.UMN_CLOUD.push === "function") {
      G.UMN_CLOUD.push(state);
    }
    if (mark || !ok) U.markSaved(ok);
    return ok;
  }

  function persistAndRefresh() {
    const ok = U.saveGame(state);
    U.markSaved(ok);
    U.updateUI(state, true);
    return ok;
  }

  function sfx(kind) {
    if (typeof U.playSfx === "function") U.playSfx(kind);
  }

  function upgrade() {
    if (!U.upgradeArrozal(state)) return;
    const playerLevels = U.addPlayerXp(state, 15);
    const lvlText = playerLevels > 0
      ? " ¡Tu cuenta sube al nivel " + state.player.level + " (" + U.playerRankForLevel(state.player.level) + ")!"
      : "";

    const ok = U.saveGame(state);
    U.markSaved(ok);

    const level = state.buildings.arrozal;
    U.updateUI(state, true);
    U.bumpWallet();

    sfx("upgrade");
    const def = U.BUILDINGS.arrozal;
    if (def.milestones.indexOf(level) !== -1) {
      U.toast("Hito del arrozal: nivel " + level + ". La producción se duplica." + lvlText, "good", 5200);
    } else {
      U.toast("Arrozal nivel " + level + ". La cosecha crece." + lvlText, "good");
    }
  }

  function upgradeMercado() {
    const wasBuilt = (state.buildings.mercado || 0) >= 1;
    if (!U.upgradeMercado(state)) return;
    const playerLevels = U.addPlayerXp(state, 15);
    const lvlText = playerLevels > 0
      ? " ¡Tu cuenta sube al nivel " + state.player.level + " (" + U.playerRankForLevel(state.player.level) + ")!"
      : "";
    persistAndRefresh();
    sfx("upgrade");
    const level = state.buildings.mercado;
    U.bumpWallet();
    if (!wasBuilt) {
      U.toast("El Mercado abre sus puertas: produce ryo, compra el botín y cambia moneda." + lvlText, "good", 5600);
    } else {
      U.toast("Mercado nivel " + level + ". El ryo fluye mejor." + lvlText, "good");
    }
  }

  function sellLoot() {
    const t = Date.now();
    settle(false);
    const res = U.sellLoot(state, t);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.bumpWalletRyo();
    sfx("coin");
    U.toast("Vendiste " + res.pieces + " pieza(s) de botín: +" + res.gained + " ryo.", "good");
  }

  function buyKoku() {
    settle(false);
    const res = U.buyKoku(state);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.bumpWalletRyo();
    sfx("coin");
    U.toast("Cambiaste " + res.cost + " ryo por +" + res.gained + " koku.", "good");
  }

  function sellKoku() {
    settle(false);
    const res = U.sellKoku(state);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.bumpWalletRyo();
    sfx("coin");
    U.toast("Vendiste " + res.cost + " koku por +" + res.gained + " ryo.", "good");
  }

  function reincarnate() {
    settle(false);
    const res = U.reincarnate(state);
    if (!res.ok) {
      U.toast(res.reason, "warn", 6200);
      U.updateUI(state, true);
      return;
    }
    const ok = U.saveGame(state);
    U.markSaved(ok);
    U.updateUI(state, true);
    sfx("levelup");
    U.toast(
      "El Ciclo se abre: vida " + state.cycle.number + ". Legado +" + res.gain +
        ". Los ninjas recuerdan todo; la aldea vuelve a soñar despierta.",
      "good",
      9000
    );
  }

  function buyNode(nodeId) {
    settle(false);
    const res = U.buyLegacyNode(state, nodeId);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    sfx("success");
    U.toast("Máscara «" + res.node.name + "» comprada. La llevarás en todas tus vidas.", "good", 5600);
  }

  function toggleReduceMotion(checked) {
    if (!state.settings || typeof state.settings !== "object") state.settings = { reduceMotion: false };
    state.settings.reduceMotion = !!checked;
    applyMotion();
    settle(false);
    const ok = U.saveGame(state);
    U.markSaved(ok);
    U.toast(checked ? "Movimiento de la escena reducido." : "Movimiento de la escena activado.", "");
  }

  function copyToClipboard(text, okMessage) {
    const done = () => U.toast(okMessage, "good");
    const fail = () => U.toast("No se pudo copiar automáticamente. Tu guardado sigue en este navegador.", "warn", 7000);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fail);
      return;
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand("copy");
      ta.remove();
      if (copied) done(); else fail();
    } catch (err) {
      fail();
    }
  }

  function copySave() {
    settle(false);
    const ok = U.saveGame(state);
    U.markSaved(ok);
    copyToClipboard(localStorage.getItem(U.SAVE_KEY) || "", "Guardado copiado al portapapeles.");
  }

  function linkGoogle(displayName) {
    if (G.UMN_CLOUD && G.UMN_CLOUD.mode === "server") {
      G.UMN_CLOUD.startLink(displayName);
      return;
    }
    settle(false);
    const res = U.linkGoogleAccount(state, displayName);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    const a = res.account;
    U.toast(
      (res.createdWorld
        ? "¡Mundo creado! " + a.worldId + " en el Sector " + a.sector + " del Reino compartido."
        : "Cuenta vinculada. Tu mundo " + a.worldId + " te espera en el Sector " + a.sector + "."),
      "good",
      8000
    );
  }

  async function unlinkGoogle() {
    if (G.UMN_CLOUD && G.UMN_CLOUD.mode === "server") {
      try { await G.UMN_CLOUD.logout(); } catch (_) {}
    }
    settle(false);
    const res = U.unlinkGoogleAccount(state);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.toast("Cuenta desvinculada en este navegador. Tu mundo queda archivado: al revincular con el mismo nombre volverá a ser el mismo.", "", 7000);
  }

  function copyWorld() {
    settle(false);
    const ok = U.saveGame(state);
    U.markSaved(ok);
    const worldId = state.account?.worldId || "";
    if (!worldId) {
      U.toast("Aún no hay un mundo creado. Vincula tu cuenta primero.", "warn");
      return;
    }
    copyToClipboard(worldId, "ID del mundo copiado: " + worldId);
  }

  function travelTo(islandId) {
    settle(false);
    const res = U.manualTravel(state, islandId, Date.now());
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    sfx("click");
    U.toast("Tu Sombra pone rumbo a " + res.target.name + ".", "good");
  }

  function avatarDecision(optionId) {
    const res = U.applyAvatarDecision(state, optionId, Date.now());
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    sfx(res.success === false ? "fail" : "success");
    U.toast(res.text, res.success === false ? "warn" : "good", 6000);
  }

  function forge(ninjaId) {
    settle(false);
    const res = U.forgeNinja(state, ninjaId, Date.now());
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    sfx("forge");
    U.toast(
      res.ninja.name + " forjó " + res.slot.label + " Nv." + res.slot.nextLevel +
      " (poder +" + Math.round((res.ninja.bonusPoder || 0) * 100) + "%).",
      "good"
    );
  }

  function toggleSound(checked) {
    if (!state.settings || typeof state.settings !== "object") state.settings = { reduceMotion: false, sound: true };
    state.settings.sound = !!checked;
    applyMotion();
    settle(false);
    const ok = U.saveGame(state);
    U.markSaved(ok);
    if (checked) sfx("click");
    U.toast(checked ? "Sonido activado." : "Sonido desactivado.", "");
  }

  function exportSave() {
    settle(false);
    const ok = U.saveGame(state);
    U.markSaved(ok);
    try {
      const blob = new Blob([localStorage.getItem(U.SAVE_KEY) || "{}"], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "un-millon-de-ninjas-guardado.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      U.toast("Guardado exportado como archivo JSON.", "good");
    } catch (err) {
      U.toast("No se pudo exportar el guardado en este navegador.", "warn", 7000);
    }
  }

  function importSave(file) {
    if (!file) return;
    const done = (txt) => {
      let parsed;
      try {
        parsed = JSON.parse(String(txt || ""));
      } catch (_) {
        U.toast("El archivo no es un guardado válido.", "warn", 7000);
        return;
      }
      const clean = typeof U.sanitizeState === "function" ? U.sanitizeState(parsed) : null;
      if (!clean) {
        U.toast("El archivo no es un guardado válido.", "warn", 7000);
        return;
      }
      try {
        suspendSave = true;
        localStorage.setItem(U.SAVE_KEY, JSON.stringify(clean));
      } catch (err) {
        suspendSave = false;
        U.toast("No se pudo guardar la partida importada.", "warn", 7000);
        return;
      }
      U.toast("Guardado importado. La aldea se reinicia con la nueva partida.", "good", 6000);
      setTimeout(() => window.location.reload(), 650);
    };
    if (file.text) {
      file.text().then(done, () => U.toast("No se pudo leer el archivo.", "warn", 7000));
    } else {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result || ""));
      reader.onerror = () => U.toast("No se pudo leer el archivo.", "warn", 7000);
      reader.readAsText(file);
    }
  }

  function recruit() {
    const res = U.recruitNinja(state);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.bumpWallet();

    const ninja = res.ninja;
    const trait = U.TRAITS[ninja.traitId]?.label || "";
    let message = ninja.name + " (" + U.rankForLevel(ninja.level) + ") llega al Dojo.";
    if (trait) message += " Rasgo: " + trait + ".";
    if (state.ninjas.length === 1) message += " Envíalo desde la pestaña Misiones.";
    sfx("success");
    U.toast(message, "good", 5600);
  }

  function sendMission(offerUid, ninjaId) {
    const res = U.sendMission(state, offerUid, ninjaId);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    sfx("click");
    U.toast(
      res.ninja.name + " sale hacia «" + res.template.name + "» y vuelve en " +
        U.formatClock(res.active.durationSec) + ".",
      "good"
    );
  }

  function cancelMission(activeUid) {
    const res = U.cancelMission(state, activeUid);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.toast("La misión se cancela. Reembolso +" + res.refund + " koku.", "");
  }

  function train(ninjaId) {
    const res = U.trainNinja(state, ninjaId);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    U.bumpWallet();

    let message = res.ninja.name + " entrena (+ " + U.TRAINING_XP + " XP).";
    if (res.rankUp) message += " ¡Nuevo rango: " + U.rankForLevel(res.ninja.level) + "!";
    else if (res.levels > 0) message += " ¡Nivel " + res.ninja.level + "!";
    sfx("upgrade");
    U.toast(message, "good");
  }

  function toggleRoutine(ninjaId, on) {
    const res = U.setRoutine(state, ninjaId, on);
    if (!res.ok) {
      U.toast(res.reason, "warn");
      U.updateUI(state, true);
      return;
    }
    persistAndRefresh();
    if (on) {
      U.toast(
        res.ninja.name + ": rutina activada." +
          (res.started ? " Ya salió hacia «" + res.started.name + "»." : " Saldrá en cuanto pueda."),
        "good"
      );
    } else {
      U.toast(res.ninja.name + ": rutina desactivada. Terminará su misión actual y parará.", "");
    }
  }

  U.initUI(state, {
    onUpgrade: upgrade,
    onUpgradeMercado: upgradeMercado,
    onSellLoot: sellLoot,
    onBuyKoku: buyKoku,
    onSellKoku: sellKoku,
    onReincarnate: reincarnate,
    onBuyNode: buyNode,
    onToggleReduceMotion: toggleReduceMotion,
    onCopySave: copySave,
    onLinkGoogle: linkGoogle,
    onUnlinkGoogle: unlinkGoogle,
    onCopyWorld: copyWorld,
    onTravelTo: travelTo,
    onAvatarDecision: avatarDecision,
    onForge: forge,
    onToggleSound: toggleSound,
    onExportSave: exportSave,
    onImportSave: importSave,
    onRecruit: recruit,
    onSend: sendMission,
    onCancelMission: cancelMission,
    onTrain: train,
    onToggleRoutine: toggleRoutine,
    onReset: function () {
      // Impide que el guardado de beforeunload resucite la partida borrada.
      suspendSave = true;
      U.resetGame();
      window.location.reload();
    }
  });

  U.markSaved(true);

  const summaryRows = [];
  if (loaded.offline && loaded.offline.gain >= 1) {
    summaryRows.push({ label: "Koku del arrozal", value: "+" + U.formatCompact(loaded.offline.gain) });
  }
  if (loaded.offline && loaded.offline.ryoGain >= 1) {
    summaryRows.push({ label: "Ryo del mercado", value: "+" + U.formatCompact(loaded.offline.ryoGain) });
  }
  if (offlineMissionResults.length) {
    const net = offlineMissionResults.reduce((sum, r) => sum + (r.net || 0), 0);
    const successes = offlineMissionResults.filter((r) => r.success).length;
    summaryRows.push({
      label: "Misiones resueltas (" + successes + "/" + offlineMissionResults.length + " con éxito)",
      value: "+" + U.formatCompact(net) + " koku"
    });
  }
  if (summaryRows.length && typeof U.showSummary === "function") {
    setTimeout(() => U.showSummary(summaryRows), 500);
  } else if (!loaded.loaded) {
    setTimeout(() => {
      U.toast(
        "Neko-sensei: «Empieza por el arrozal. Con 40 koku recluta tu primer ninja en el Dojo y envíalo al tablón de misiones.»",
        "",
        6800
      );
    }, 600);
  }

  let lastUi = 0;
  let frameCount = 0;
  const mapaPanelEl = document.getElementById("panelMapa");

  function frame(ts) {
    settle(true);

    // Optimización M11: la escena pixelada se repinta a ~30 fps y el
    // globo solo cuando el panel del Mapa está visible.
    frameCount += 1;
    if (frameCount % 2 === 0 && !document.hidden) {
      U.renderScene(state, ts);
      if (typeof U.renderWorld === "function" && mapaPanelEl && !mapaPanelEl.hidden) {
        U.renderWorld(state, ts);
      }
    }

    if (ts - lastUi >= 100) {
      U.updateUI(state);
      lastUi = ts;
    }

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);

  window.setInterval(function () {
    saveNow(false);
  }, 5000);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) saveNow(false);
  });

  window.addEventListener("beforeunload", function () {
    saveNow(false);
  });

  // Expuesto solo para depurar el prototipo desde la consola.
  window.UMN_DEBUG = {
    state,
    saveNow,
    settle,
    resolveDue: () => U.resolveDueMissions(state, Date.now())
  };

  // Service worker (solo contextos seguros: HTTPS o localhost).
  if (
    "serviceWorker" in navigator &&
    (window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  /* ---------- Pantalla de carga + login (M13) -------------------
     Carga real (fuentes/servidor) -> banner de entrada -> juego.
     Si ya hay partida guardada se entra directamente tras cargar. */
  const bootOverlay = document.getElementById("bootOverlay");
  const bootBarFill = document.getElementById("bootBarFill");
  const bootStatus = document.getElementById("bootStatus");
  const bootLoading = document.getElementById("bootLoading");
  const loginPanel = document.getElementById("loginPanel");
  const loginName = document.getElementById("loginName");
  const loginHint = document.getElementById("loginHint");
  const btnGoogleLogin = document.getElementById("btnGoogleLogin");
  const btnGuestEnter = document.getElementById("btnGuestEnter");

  function enterGame() {
    try { sessionStorage.setItem("umn-entered", "1"); } catch (_) {}
    if (!bootOverlay) return;
    bootOverlay.classList.add("done");
    setTimeout(() => { bootOverlay.hidden = true; }, 380);
  }

  if (btnGuestEnter) {
    btnGuestEnter.addEventListener("click", () => {
      U.saveGame(state);
      U.markSaved(true);
      sfx("success");
      enterGame();
    });
  }

  if (btnGoogleLogin) {
    btnGoogleLogin.addEventListener("click", () => {
      const name = loginName ? loginName.value : "";
      if (G.UMN_CLOUD && G.UMN_CLOUD.mode === "server") {
        G.UMN_CLOUD.startLink(name);
        return;
      }
      linkGoogle(name);
      if (state.account && state.account.status === "linked") enterGame();
    });
  }

  async function bootSequence() {
    if (!bootOverlay) return;
    const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
    const setProgress = (p, t) => {
      if (bootBarFill) bootBarFill.style.width = p + "%";
      if (bootStatus) bootStatus.textContent = t;
    };
    const t0 = performance.now();

    setProgress(12, "Cargando fuentes…");
    try { await Promise.race([document.fonts.ready, sleepMs(650)]); } catch (_) {}

    setProgress(38, "Preparando la aldea…");
    await sleepMs(200);

    setProgress(64, "Comprobando el Reino…");
    if (G.UMN_CLOUD && G.UMN_CLOUD.ready) {
      try { await Promise.race([G.UMN_CLOUD.ready, sleepMs(900)]); } catch (_) {}
      if (G.UMN_CLOUD.mode === "server" && G.UMN_CLOUD.health) {
        if (btnGoogleLogin && G.UMN_CLOUD.health.googleConfigured) {
          btnGoogleLogin.textContent = "Continuar con Google";
        } else if (btnGoogleLogin && G.UMN_CLOUD.health.demoAllowed) {
          btnGoogleLogin.textContent = "Vincular cuenta del servidor (demo local)";
        }
        if (loginHint) {
          loginHint.textContent = "Tu partida se guardará en el servidor y en tu mundo del sector.";
        }
      }
    }

    setProgress(86, "Templando shurikens…");
    const remain = 850 - (performance.now() - t0);
    if (remain > 0) await sleepMs(remain);
    setProgress(100, "¡Listo!");
    await sleepMs(160);

    let alreadyEntered = false;
    try { alreadyEntered = sessionStorage.getItem("umn-entered") === "1"; } catch (_) {}

    if (hadSaveAtBoot || alreadyEntered) {
      enterGame();
    } else {
      if (bootLoading) bootLoading.hidden = true;
      if (loginPanel) loginPanel.hidden = false;
      if (btnGuestEnter) {
        try { btnGuestEnter.focus({ preventScroll: true }); } catch (_) {}
      }
    }
  }

  bootSequence();

})(window);
