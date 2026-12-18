/* ============================================================
   Un Millón de Ninjas · interfaz
   HUD, arrozal, tablón de misiones, ninjas del Dojo y avisos.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  const $ = (id) => document.getElementById(id);
  const el = {};
  const last = {};
  const selections = {}; // offerUid -> ninjaId elegido en el <select>
  let callbacks = {};
  let saveFailed = false;
  let currentState = null;
  let lastStructSig = null;
  let mapaSeenDefeat = false;
  let masSeenOpen = false;
  let lastDecisionUid = null;
  let currentObjectiveView = "aldea";

  function setText(name, value) {
    if (last[name] === value) return;
    last[name] = value;
    if (el[name]) el[name].textContent = value;
  }

  function setClass(node, name, on) {
    if (node) node.classList.toggle(name, !!on);
  }

  function fmtCost(n) {
    return n < 100000 ? U.fmtInt(n) : U.formatCompact(n);
  }

  function esc(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initials(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    const a = parts[0] ? parts[0][0] : "?";
    const b = parts[1] ? parts[1][0] : "";
    return (a + b).toUpperCase();
  }

  U.toast = function (message, kind, ms) {
    const box = el.toasts;
    if (!box) return;

    while (box.children.length >= 3) {
      box.removeChild(box.firstElementChild);
    }

    const node = document.createElement("div");
    node.className = "toast" + (kind ? " " + kind : "");
    node.textContent = message;
    box.appendChild(node);

    const life = Number.isFinite(ms) ? ms : 3800;
    setTimeout(() => {
      node.classList.add("out");
      setTimeout(() => node.remove(), 260);
    }, life);
  };

  U.showOffline = function (offline) {
    if (!offline || !(offline.gain >= 1) && !(offline.ryoGain >= 1)) return;
    let message = "Mientras meditabas " + U.formatDuration(offline.cappedElapsed) +
      ": +" + U.formatCompact(offline.gain || 0) + " koku.";
    if (offline.ryoGain >= 1) {
      message += " +" + U.formatCompact(offline.ryoGain) + " ryo del mercado.";
    }
    if (offline.capped) {
      message += " La aldea solo guarda " + U.formatDuration(offline.capSeconds || U.OFFLINE_CAP_SECONDS) + " de ausencia.";
    }
    U.toast(message, "good", 7000);
  };

  U.markSaved = function (ok) {
    if (ok === false && !saveFailed) {
      saveFailed = true;
      U.toast("No se pudo guardar. Abre el juego desde un servidor local o revisa el almacenamiento del navegador.", "warn", 9000);
    }
    if (ok !== false) saveFailed = false;

    if (!el.saveState) return;
    const label = el.saveState.lastChild;
    if (label && label.nodeType === Node.TEXT_NODE) {
      label.textContent = ok === false ? "sin guardar" : "guardado";
    }
    el.saveState.classList.remove("pulse");
    void el.saveState.offsetWidth;
    el.saveState.classList.add("pulse");
  };

  U.bumpWallet = function () {
    if (!el.wallet) return;
    el.wallet.classList.remove("bump");
    void el.wallet.offsetWidth;
    el.wallet.classList.add("bump");
  };

  U.showSummary = function (rows) {
    if (!el.summaryModal || !el.summaryRows || !rows || !rows.length) return;
    el.summaryRows.innerHTML = rows.map((r) =>
      '<div class="summary-row"><span>' + esc(r.label) + "</span><strong>" + esc(r.value) + "</strong></div>"
    ).join("");
    el.summaryModal.hidden = false;
  };

  function updateObjective(state) {
    if (!el.objectiveTitle) return;
    const obj = U.currentObjective(state);
    currentObjectiveView = obj.view;
    setText("objectiveTitle", obj.title);
    setText("objectiveDesc", obj.desc);
  }

  U.bumpWalletRyo = function () {
    if (!el.walletRyo) return;
    el.walletRyo.classList.remove("bump");
    void el.walletRyo.offsetWidth;
    el.walletRyo.classList.add("bump");
  };

  /* ------------------------------------------------------------
     Vistas por pestañas
     ------------------------------------------------------------ */

  U.showView = function (name) {
    const view = ["aldea", "misiones", "ninjas", "mapa", "mas"].indexOf(name) !== -1 ? name : "aldea";
    if (el.bcCard) el.bcCard.hidden = view !== "aldea";
    if (el.bcCardMercado) el.bcCardMercado.hidden = view !== "aldea";
    if (el.panelMisiones) el.panelMisiones.hidden = view !== "misiones";
    if (el.panelNinjas) el.panelNinjas.hidden = view !== "ninjas";
    if (el.panelMapa) el.panelMapa.hidden = view !== "mapa";
    if (el.panelMas) el.panelMas.hidden = view !== "mas";
    if (view === "mapa") mapaSeenDefeat = true;
    if (view === "mas") masSeenOpen = true;

    document.querySelectorAll(".tab[data-view]").forEach((tab) => {
      const active = tab.dataset.view === view;
      tab.classList.toggle("on", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });

    lastStructSig = null; // fuerza repintado al cambiar de vista
  };

  function scrollToPanel(node) {
    if (!node || window.innerWidth >= 640) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  /* ------------------------------------------------------------
     Paneles M2: ofertas, activas, diario y roster
     ------------------------------------------------------------ */

  function selectedNinjaFor(state, offer, now) {
    const ninjas = state.ninjas || [];
    let chosen = selections[offer.uid] ? U.ninjaById(state, selections[offer.uid]) : null;
    if (chosen && U.ninjaAvailable(state, chosen, now)) return chosen;
    chosen = ninjas.find((n) => U.ninjaAvailable(state, n, now)) || null;
    selections[offer.uid] = chosen ? chosen.id : "";
    return chosen;
  }

  function ninjaStatusText(state, ninja, now) {
    const active = U.busyMissionFor(state, ninja.id);
    if (active) return "en misión";
    if (U.woundedRemainingSec(ninja, now) > 0) return "herido";
    return "disponible";
  }

  function ninjaOptions(state, offer, now) {
    const ninjas = state.ninjas || [];
    if (!ninjas.length) return '<option value="">Sin ninjas todavía</option>';
    const selected = selectedNinjaFor(state, offer, now);
    return ninjas.map((ninja) => {
      const status = ninjaStatusText(state, ninja, now);
      const available = status === "disponible";
      const sel = selected && selected.id === ninja.id ? " selected" : "";
      const dis = available ? "" : " disabled";
      const label = ninja.name + " · Nv." + ninja.level + " · " + U.rankForLevel(ninja.level) +
        (available ? "" : " (" + status + ")");
      return '<option value="' + esc(ninja.id) + '"' + sel + dis + ">" + esc(label) + "</option>";
    }).join("");
  }

  function offerHint(state, offer, template, ninja, now) {
    if (!state.ninjas || !state.ninjas.length) {
      return "Recluta tu primer ninja en la pestaña Ninjas (40 koku).";
    }
    if (!ninja) return "No hay ningún ninja disponible ahora mismo.";
    if (state.resources.koku + 1e-9 < template.cost) {
      return "Faltan " + fmtCost(template.cost - state.resources.koku) + " koku para lanzar (coste " + template.cost + ").";
    }
    return "";
  }

  function renderOffers(state, now) {
    if (!el.missionOffers) return;
    const offers = state.missions?.offers || [];
    if (!offers.length) {
      el.missionOffers.innerHTML = '<p class="empty-note">El tablón está vacío. La niebla traerá contratos en un momento.</p>';
      return;
    }

    el.missionOffers.innerHTML = offers.map((offer) => {
      const template = U.templateById(offer.templateId);
      if (!template) return "";
      const ninja = selectedNinjaFor(state, offer, now);
      const canAfford = state.resources.koku + 1e-9 >= template.cost;
      const sendDisabled = !ninja || !canAfford;
      const chance = ninja ? Math.round(U.successChance(ninja, template) * 100) + " %" : "—";
      const dur = ninja ? U.formatClock(U.missionDurationFor(template, ninja, state)) : U.formatClock(template.durationSec);
      const rew = ninja ? U.missionRewardFor(template, ninja) : template.reward;
      const riskClass = template.risk === "Temerario" ? "riesgo-temerario" : template.risk === "Arriesgado" ? "riesgo-arriesgado" : "riesgo-seguro";
      const hint = offerHint(state, offer, template, ninja, now);

      return '<article class="mission-card" data-offer-card="' + offer.uid + '">' +
        '<div class="mission-top"><h4>' + esc(template.name) + '</h4>' +
        '<span class="tag-row">' +
          (() => { const pd = (template.province || 0) >= 1 ? U.provinceDef(template.province) : null;
            return pd && pd.tag ? '<span class="provi-tag">' + esc(pd.tag) + "</span>" : ""; })() +
          '<span class="risk-tag ' + riskClass + '">' + esc(template.risk) + "</span>" +
        "</span></div>" +
        "<p class=\"mission-desc\">" + esc(template.desc) + "</p>" +
        '<div class="mini-stats">' +
          "<span>Duración <strong data-dur-for>" + dur + "</strong></span>" +
          "<span>Poder rec. <strong>" + template.powerRec + "</strong></span>" +
          "<span>Recompensa <strong data-rew-for>+" + fmtCost(rew) + "</strong></span>" +
          "<span>Coste <strong>" + template.cost + "</strong></span>" +
          "<span>XP <strong>" + template.xp + "</strong></span>" +
        "</div>" +
        '<label class="ninja-pick">Ninja' +
          '<select class="ninja-select" data-offer="' + offer.uid + '" aria-label="Ninja para ' + esc(template.name) + '">' +
            ninjaOptions(state, offer, now) +
          "</select>" +
        "</label>" +
        '<div class="mission-foot">' +
          '<span class="chance">Éxito <strong data-chance-for>' + chance + "</strong></span>" +
          '<button class="btn-small btn-red" type="button" data-action="send" data-offer="' + offer.uid + '"' +
            (sendDisabled ? " disabled" : "") + ">Enviar</button>" +
        "</div>" +
        (hint ? '<p class="card-hint" data-hint-for>' + esc(hint) + "</p>" : '<p class="card-hint" data-hint-for></p>') +
      "</article>";
    }).join("");
  }

  function refreshOfferCard(offerUid) {
    const state = currentState;
    if (!state) return;
    const card = document.querySelector('[data-offer-card="' + offerUid + '"]');
    if (!card) return;
    const offer = (state.missions?.offers || []).find((o) => o.uid === offerUid);
    if (!offer) return;
    const template = U.templateById(offer.templateId);
    if (!template) return;
    const now = Date.now();
    const ninja = selectedNinjaFor(state, offer, now);

    const chanceEl = card.querySelector("[data-chance-for]");
    if (chanceEl) chanceEl.textContent = ninja ? Math.round(U.successChance(ninja, template) * 100) + " %" : "—";
    const durEl = card.querySelector("[data-dur-for]");
    if (durEl) durEl.textContent = U.formatClock(ninja ? U.missionDurationFor(template, ninja, state) : template.durationSec);
    const rewEl = card.querySelector("[data-rew-for]");
    if (rewEl) rewEl.textContent = "+" + fmtCost(ninja ? U.missionRewardFor(template, ninja) : template.reward);
    const btn = card.querySelector('[data-action="send"]');
    if (btn) btn.disabled = !ninja || state.resources.koku + 1e-9 < template.cost;
    const hintEl = card.querySelector("[data-hint-for]");
    if (hintEl) hintEl.textContent = offerHint(state, offer, template, ninja, now);
  }

  function renderActive(state, now) {
    if (!el.activeMissions) return;
    const active = state.missions?.active || [];
    if (!active.length) {
      el.activeMissions.innerHTML = '<p class="empty-note">Ningún ninja está fuera. La aldea espera órdenes.</p>';
      return;
    }

    el.activeMissions.innerHTML = active.map((a) => {
      const ninja = U.ninjaById(state, a.ninjaId);
      const remaining = Math.max(0, (a.endsAt - now) / 1000);
      const pct = a.durationSec > 0 ? Math.max(0, Math.min(100, (1 - remaining / a.durationSec) * 100)) : 100;
      return '<article class="mission-card active-card">' +
        '<div class="mission-top"><h4>' + esc(ninja ? ninja.name : "Un ninja") + " — " + esc(a.name) + "</h4>" +
        '<strong class="countdown" data-countdown="' + a.uid + '" data-ends="' + a.endsAt + '">' + U.formatClock(remaining) + "</strong></div>" +
        '<div class="progress dark-progress"><span data-bar-for="' + a.uid + '" style="width:' + pct.toFixed(1) + '%"></span></div>' +
        '<p class="mission-meta">Recompensa +' + fmtCost(a.reward) + " koku · +" + fmtCost(a.ryo || 0) + " ryo · Éxito " + Math.round((a.successChance || 0) * 100) + " % · Riesgo " + esc(a.risk) + "</p>" +
        '<button class="btn-small btn-ghost" type="button" data-action="cancel" data-active="' + a.uid + '">Volver ahora (50 % del coste)</button>' +
      "</article>";
    }).join("");
  }

  function renderLog(state) {
    if (!el.missionLog) return;
    const log = state.missions?.log || [];
    if (!log.length) {
      el.missionLog.innerHTML = '<li class="empty-note">Todavía no ha pasado nada. La noche es joven.</li>';
      return;
    }
    el.missionLog.innerHTML = log.map((e) => {
      const time = new Date(e.t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
      return '<li class="log-' + esc(e.kind) + '"><i></i><span>' + esc(e.text) + "</span><time>" + time + "</time></li>";
    }).join("");
  }

  function renderNinjas(state, now) {
    if (!el.ninjaList) return;
    const ninjas = state.ninjas || [];
    if (!ninjas.length) {
      el.ninjaList.innerHTML = '<article class="mission-card"><h4>El Dojo está vacío</h4>' +
        '<p class="mission-desc">Neko-sensei ronronea junto al fuego: «Sin ninjas no hay misiones. Recluta al primero por 40 koku y la aldea despertará.»</p></article>';
      return;
    }

    el.ninjaList.innerHTML = ninjas.map((ninja) => {
      const active = U.busyMissionFor(state, ninja.id);
      const woundedSec = U.woundedRemainingSec(ninja, now);
      const spec = U.SPECIALTIES[ninja.specialtyId] || U.SPECIALTIES.sigilo;
      const trait = U.TRAITS[ninja.traitId] || U.TRAITS.veloz;
      const xpNext = U.xpForLevel(ninja.level);
      const xpPct = Math.max(0, Math.min(100, (ninja.xp / xpNext) * 100));
      const trainCost = U.trainingCost(ninja);
      const canTrain = !active && woundedSec <= 0 && state.resources.koku + 1e-9 >= trainCost;
      const color = U.NINJA_COLORS[ninja.colorIdx % U.NINJA_COLORS.length] || "#C1121F";
      const routineLocked = (ninja.level || 1) < U.ROUTINE_UNLOCK_LEVEL;

      const eq = typeof U.ninjaEquipo === "function" ? U.ninjaEquipo(ninja) : { arma: 0, gi: 0, amuleto: 0 };
      const forgeNext = typeof U.forgeNextSlot === "function" ? U.forgeNextSlot(ninja) : null;
      const mats = typeof U.ensureMaterials === "function" ? U.ensureMaterials(state) : {};
      const canForge = !!forgeNext && !active && woundedSec <= 0 &&
        (mats[forgeNext.material] || 0) >= forgeNext.matAmount &&
        state.resources.koku + 1e-9 >= forgeNext.koku;

      let statusHtml;
      if (active) {
        statusHtml = "<strong>En misión:</strong> " + esc(active.name) +
          ' · vuelve en <strong data-ninja-countdown="' + esc(ninja.id) + '" data-ends="' + active.endsAt + '">' +
          U.formatClock(Math.max(0, (active.endsAt - now) / 1000)) + "</strong>";
      } else if (woundedSec > 0) {
        statusHtml = "<strong>Herido:</strong> descansa " +
          '<strong data-wounded-for="' + esc(ninja.id) + '" data-until="' + ninja.woundedUntil + '">' +
          U.formatClock(woundedSec) + "</strong>";
      } else {
        statusHtml = "<strong>Disponible</strong> en el Dojo.";
      }

      return '<article class="ninja-card">' +
        '<div class="avatar" style="--scarf:' + color + '"><span>' + esc(initials(ninja.name)) + "</span></div>" +
        '<div class="ninja-main">' +
          "<h4>" + esc(ninja.name) + "</h4>" +
          '<p class="ninja-meta">' + U.rankForLevel(ninja.level) + " · Nv. " + ninja.level +
            " · Poder " + U.ninjaPower(ninja) + " · " + (ninja.missionsDone || 0) + " misiones</p>" +
          '<p class="ninja-traits">' + esc(spec.label) + " · " + esc(trait.label) +
            '<small> ' + esc(trait.desc) + "</small></p>" +
          '<div class="progress dark-progress xp-bar"><span style="width:' + xpPct.toFixed(1) + '%"></span></div>' +
          '<p class="xp-line">' + ninja.xp + " / " + xpNext + " XP</p>" +
          '<p class="xp-line">Equipo: Arma Nv.' + eq.arma + " · Gi Nv." + eq.gi + " · Amuleto Nv." + eq.amuleto +
            (ninja.bonusPoder > 0 ? " · Poder +" + Math.round(ninja.bonusPoder * 100) + "%" : "") + "</p>" +
          '<p class="ninja-status">' + statusHtml + "</p>" +
          '<div class="ninja-actions">' +
            '<button class="btn-small btn-red" type="button" data-action="train" data-ninja="' + esc(ninja.id) + '"' +
              (canTrain ? "" : " disabled") + ">Entrenar +" + U.TRAINING_XP + " XP</button>" +
            '<span class="train-cost">' + fmtCost(trainCost) + " koku</span>" +
          "</div>" +
          (forgeNext
            ? '<div class="forge-row"><button class="btn-small btn-ghost forge-btn" type="button" data-action="forge" data-ninja="' + esc(ninja.id) + '"' +
                (canForge ? "" : " disabled") + ">Forjar " + esc(forgeNext.label) + " Nv." + forgeNext.nextLevel +
                " · " + forgeNext.matAmount + " " + esc(forgeNext.matLabel) + " + " + fmtCost(forgeNext.koku) + "k</button></div>"
            : '<p class="xp-line">Equipo al máximo</p>') +
          '<label class="routine-toggle">' +
            '<input type="checkbox" data-routine="' + esc(ninja.id) + '"' + (ninja.autoRepeat ? " checked" : "") +
              (routineLocked ? " disabled" : "") + ">" +
            " <span>Rutina automática</span>" +
            (routineLocked
              ? '<small>Desde el nivel ' + U.ROUTINE_UNLOCK_LEVEL + ": repite misiones solo.</small>"
              : "<small>Repite misiones mientras haya koku.</small>") +
          "</label>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

  function renderMap(state) {
    if (!el.provinceActive || !el.provinceList) return;
    U.ensureProvinces(state);
    const doneTotal = state.stats?.missionsDone || 0;
    const activeDefs = (U.PROVINCES || []).filter((d) => d.bossHpMax && U.isProvinceUnlocked(state, d.id));

    el.provinceActive.innerHTML = activeDefs.map((def) => {
    const prov = state.provinces[String(def.id)];
    const hpPct = Math.max(0, Math.min(100, (prov.bossHp / def.bossHpMax) * 100));
    const valleyMissions = U.MISSIONS.filter((m) => (m.province || 0) === def.id);

    const valleyRows = valleyMissions.map((m) => {
      const unlocked = doneTotal >= (m.unlockDone || 0);
      return "<li>" +
        '<span class="valley-name">' + esc(m.name) + "</span>" +
        '<span class="valley-meta">Poder rec. ' + m.powerRec + " · +" + fmtCost(m.reward) + " koku</span>" +
        '<span class="valley-state ' + (unlocked ? "is-on" : "is-off") + '">' +
          (unlocked ? "En el tablón" : "Tras " + m.unlockDone + " misiones") +
        "</span></li>";
    }).join("");

    return '<article class="province-card">' +
        '<div class="mission-top">' +
          '<div class="province-title"><span class="prov-num">' + (ROMAN[def.id - 1] || def.id) + "</span>" +
            "<div><h4>" + esc(def.name) + "</h4>" +
            '<p class="ninja-meta">' + esc(def.theme) + " · Poder rec. " + def.powerRec + "</p></div>" +
          "</div>" +
          (prov.bossDefeated
            ? '<span class="risk-tag riesgo-seguro">Liberada</span>'
            : '<span class="risk-tag riesgo-temerario">Jefe activo</span>') +
        "</div>" +
        '<div class="boss-row"><span>' + esc(def.bossName) + '</span><strong>' +
          (prov.bossDefeated ? "Caído" : prov.bossHp + " / " + def.bossHpMax + " de vida") +
        "</strong></div>" +
        '<div class="progress boss-bar" role="img" aria-label="Vida del jefe: ' + prov.bossHp + ' de ' + def.bossHpMax + '">' +
          '<span style="width:' + hpPct.toFixed(1) + '%"></span></div>' +
        '<p class="mission-meta">Misiones de esta provincia completadas: <strong>' + prov.provincialDone +
          "</strong> · Botín al caer al jefe: <strong>+" + fmtCost(def.bounty) + " koku</strong></p>" +
        (prov.bossDefeated
          ? '<p class="province-cleared">Provincia liberada. Secreto: «' + esc(def.lore) + "»</p>"
          : '<p class="mission-desc">Completa misiones <strong>' + esc(def.tag || "PROVINCIA") + '</strong> del tablón: cada éxito daña al jefe tanto como el poder del ninja enviado.</p>') +
        '<ul class="valley-list">' + valleyRows + "</ul>" +
      "</article>";
    }).join("");

    el.provinceList.innerHTML = (U.PROVINCES || [])
      .filter((p) => !U.isProvinceUnlocked(state, p.id))
      .map((p) => {
      const prevDef = U.provinceDef(p.id - 1);
      const prevState = prevDef ? state.provinces[String(prevDef.id)] : null;
      const located = !!(prevState && prevState.bossDefeated);
      const req = located
        ? "Localizada: " + p.bossName + " aguarda. Se abrirá en un paso posterior."
        : "Libera " + (prevDef ? prevDef.name : "la provincia anterior") + " para localizarla.";
      return '<article class="province-locked ' + (located ? "is-located" : "") + '">' +
        '<div class="mission-top"><span class="prov-num small">' + (ROMAN[p.id - 1] || p.id) + "</span>" +
        (located
          ? '<span class="provi-tag">Localizada</span>'
          : '<svg class="tag-lock big" viewBox="0 0 12 12" aria-hidden="true"><use href="#i-lock"/></svg>') +
        "</div>" +
        "<h4>" + esc(p.name) + "</h4>" +
        '<p class="locked-theme">' + esc(p.theme) + " · Poder rec. " + fmtCost(p.powerRec) + "</p>" +
        '<p class="locked-boss">Jefe: ' + esc(p.bossName) + "</p>" +
        '<p class="locked-req">' + esc(req) + "</p>" +
      "</article>";
    }).join("");
  }

  function renderMas(state) {
    if (el.sectorNeighbors) {
      let rows;
      const cloudMembers = G.UMN_CLOUD && Array.isArray(G.UMN_CLOUD.sectorMembers) && G.UMN_CLOUD.sectorMembers.length
        ? G.UMN_CLOUD.sectorMembers
        : null;
      if (cloudMembers) {
        rows = cloudMembers.map((m) => ({
          name: (m.displayName || "Jugador") + (m.self ? " (tú)" : ""),
          label: "Sector " + m.sector + " · Nivel " + (m.level || 1) + " · " + (m.worldId || ""),
          state: m.self ? "Tu mundo" : "En el Reino",
          on: !!m.self
        }));
      } else {
        rows = (typeof U.sectorNeighbors === "function" ? U.sectorNeighbors(state) : []).map((n) => ({
          name: n.name,
          label: n.label,
          state: "Próximamente",
          on: false
        }));
      }
      el.sectorNeighbors.innerHTML = rows.map((n) =>
        "<li>" +
          '<span class="valley-name">' + esc(n.name) + "</span>" +
          '<span class="valley-meta">' + esc(n.label) + "</span>" +
          '<span class="valley-state ' + (n.on ? "is-on" : "is-off") + '">' + esc(n.state) + "</span>" +
        "</li>"
      ).join("");
    }
    if (!el.legacyNodes) return;
    const legacy = U.ensureLegacy(state);
    el.legacyNodes.innerHTML = (U.LEGACY_NODES || []).map((node) => {
      const owned = !!legacy.nodes[node.id];
      const canBuy = !owned && legacy.balance >= node.cost;
      return '<article class="mission-card">' +
        '<div class="mission-top"><h4>' + esc(node.name) + '</h4>' +
        '<span class="provi-tag">' + fmtCost(node.cost) + " Legado</span></div>" +
        '<p class="mission-desc">' + esc(node.desc) + "</p>" +
        '<button class="btn-small ' + (owned ? "btn-ghost" : "btn-red") + '" type="button" data-action="buy-node" data-node="' + esc(node.id) + '"' +
          (owned || !canBuy ? " disabled" : "") + ">" +
          (owned ? "Comprada" : "Comprar máscara") + "</button>" +
      "</article>";
    }).join("");
  }

  function updateAccount(state) {
    if (!el.accountLvlNum) return;
    const player = U.ensurePlayer(state);
    const account = U.ensureAccount(state);
    const linked = account.status === "linked";
    const rank = U.playerRankForLevel(player.level);
    const next = U.playerXpForLevel(player.level);
    const maxed = player.level >= 100;

    setText("playerLvl", rank + " · Nv. " + player.level);
    setText("accountLvlNum", String(player.level));
    setText("accountRankText", rank + " · Nivel " + player.level + (linked ? " · " + account.displayName : " · Invitado"));
    setText("accountStateTag", linked ? (account.provider === "google" ? "Google" : account.provider === "demo" ? "Demo" : "Vinculada") : "Invitado");
    setText("accountXpText", maxed ? "Nivel máximo" : player.xp + " / " + next + " XP");
    setText("accountNextText", maxed ? "Nivel máximo" : "Faltan " + (next - player.xp) + " para Nv. " + (player.level + 1));
    setText(
      "accountEffects",
      (player.level >= 3 ? "✓" : "•") + " Nv. 3: 4 ofertas en el tablón · " +
      (player.level >= 6 ? "✓" : "•") + " Nv. 6: +5 % en recompensas · " +
      (player.level >= 10 ? "✓" : "•") + " Nv. 10: offline de 10 h"
    );
    setText("accountPlayerId", linked ? account.displayName + " (" + account.playerId + ")" : "—");
    setText("accountWorldId", account.worldId || "—");
    setText("accountSectorText", account.sector >= 1 ? "Sector " + account.sector + " del Reino compartido" : "Sector —");

    const pct = maxed ? 100 : Math.max(0, Math.min(100, (player.xp / next) * 100));
    const pctText = pct.toFixed(1) + "%";
    if (last.accountXpBar !== pctText) {
      last.accountXpBar = pctText;
      if (el.accountXpBar) el.accountXpBar.style.width = pctText;
    }

    if (el.accountGuest) el.accountGuest.hidden = linked;
    if (el.accountLinked) el.accountLinked.hidden = !linked;
  }

  function updateAvatar(state) {
    if (!el.avatarStatusText) return;
    const now = Date.now();
    const a = U.ensureAvatar(state, now);
    const island = U.islandById(a.islandId) || U.islandById("inicio");
    const target = a.targetIslandId ? U.islandById(a.targetIslandId) : null;
    const remaining = Math.max(0, ((a.modeEndsAt || now) - now) / 1000);

    let status;
    if (a.mode === "traveling" && target) status = "Viajando hacia " + target.name + "…";
    else if (a.mode === "resting") status = "Descansando en " + island.name;
    else status = "Explorando " + island.name + (a.decision ? " · espera tu decisión" : "");

    setText("avatarStatusText", status);
    setText("avatarTimer", U.formatClock(remaining));
    setText("avatarEnergyText", a.energy + "%");
    setText(
      "avatarIslandText",
      a.mode === "traveling" && target
        ? "De " + ((U.islandById(a.fromIslandId) || {}).name || island.name) + " a " + target.name + " · viajes: " + a.travels
        : "En " + island.name + " · viajes: " + a.travels + " · decisiones tuyas: " + a.decisionsMade
    );
    const ePct = a.energy + "%";
    if (last.avatarEnergy !== ePct) {
      last.avatarEnergy = ePct;
      if (el.avatarEnergyBar) el.avatarEnergyBar.style.width = ePct;
    }

    // Momento de decisión
    const pending = a.decision;
    if (el.avatarDecision) el.avatarDecision.hidden = !pending;
    if (pending) {
      if (lastDecisionUid !== pending.uid) {
        lastDecisionUid = pending.uid;
        const pIsland = U.islandById(pending.islandId) || island;
        const pDef = pIsland.province > 0 ? U.provinceDef(pIsland.province) : null;
        const pState = pIsland.province > 0 ? U.provinceState(state, pIsland.province) : null;
        const bossHint = pDef && pState && !pState.bossDefeated ? " Su jefe (" + pDef.bossName + ") sigue en pie." : "";
        setText("decisionText", "Tu Sombra llegó a " + pIsland.name + "." + bossHint + " ¿Cómo sigue?");
        const options = Array.isArray(pending.options) && pending.options.length
          ? pending.options
          : (typeof U.avatarDecisionOptions === "function" ? U.avatarDecisionOptions() : []);
        if (el.decisionOptions) {
          el.decisionOptions.innerHTML = options.map((o) =>
            '<button class="btn-small btn-ghost decision-btn" type="button" data-decision="' + esc(o.id) + '">' +
              "<strong>" + esc(o.label) + "</strong><small>" + esc(o.desc || "") + "</small>" +
            "</button>"
          ).join("");
        }
      }
      setText("decisionTimer", U.formatClock(Math.max(0, ((pending.expiresAt || now) - now) / 1000)));
    } else {
      lastDecisionUid = null;
    }

    // Hotspots del globo (proyección ortográfica compartida con world.js)
    if (el.worldHotspots && typeof U.projectIsland === "function") {
      const t = window.performance ? window.performance.now() : now;
      el.worldHotspots.forEach((btn) => {
        const isl = U.islandById(btn.dataset.island);
        if (!isl) return;
        const p = U.projectIsland(isl, t);
        btn.style.display = p.visible ? "" : "none";
        if (p.visible) {
          btn.style.left = (p.x / 480 * 100).toFixed(2) + "%";
          btn.style.top = (p.y / 250 * 100).toFixed(2) + "%";
        }
        btn.classList.toggle("is-locked", !U.islandUnlocked(state, isl));
      });
    }
  }

  function updateMas(state) {
    if (!el.templeReqVillage) return;
    const legacy = U.ensureLegacy(state);
    const check = U.canReincarnate(state);
    const village = check.village;
    const req = U.VILLAGE_LEVEL_REQ;

    setText("templeReqVillage", "Nivel de aldea: " + village + "/" + req);
    setText("reqVillageTxt", (village >= req ? "✓ " : "✗ ") + "Nivel de aldea " + req + " (arrozal + mercado): " + village + "/" + req);
    setText("reqOniTxt", (check.oniDown ? "✓ " : "✗ ") + "Derrotar al Oni del Bambú");
    setText("templeTag", check.ok ? "Abierto" : "Cerrado");
    setText("cycleInfo", "Vida " + (state.cycle?.number || 1));
    setText("cycleKoku", fmtCost(state.cycle?.lifetimeKoku || 0));
    setText("legacyPreview", "+" + fmtCost(check.gain));
    setText("legacyBalanceText", fmtCost(legacy.balance));
    setText("treeBalance", fmtCost(legacy.balance));
    setText(
      "masStats",
      "Ciclos completados: " + legacy.cycles +
        " · Legado total ganado: " + fmtCost(legacy.totalEarned) +
        " · Pasivo: +" + U.fmtOne(legacy.totalEarned * 0.5) + " % de producción"
    );
    setText(
      "reincarnateHint",
      check.ok
        ? "Renacerás con +" + fmtCost(check.gain) + " de Legado. Los ninjas conservan nivel, XP y nombre."
        : "Falta: " +
          [village < req ? "nivel de aldea " + req : null, !check.oniDown ? "derrotar al Oni del Bambú" : null]
            .filter(Boolean).join(" y ") + "."
    );

    if (el.btnReincarnate) el.btnReincarnate.disabled = !check.ok;
    if (el.temploLock) el.temploLock.style.display = check.ok ? "none" : "";
    setClass(el.hsTemplo, "affordable", check.ok);
    if (el.hsTemplo) {
      el.hsTemplo.setAttribute(
        "aria-label",
        check.ok ? "Templo de la Sombra abierto. Reencarnar." : "Templo de la Sombra cerrado."
      );
    }
    if (el.setReduceMotion && document.activeElement !== el.setReduceMotion) {
      el.setReduceMotion.checked = !!(state.settings && state.settings.reduceMotion);
    }
    if (el.setSound && document.activeElement !== el.setSound) {
      el.setSound.checked = !(state.settings && state.settings.sound === false);
    }
    updateAccount(state);
    updateAvatar(state);
  }

  function structSignature(state, now) {
    const missions = state.missions || { offers: [], active: [], log: [] };
    const provs = state.provinces || {};
    const provIds = (U.PROVINCES || []).filter((p) => p.playable !== false).map((p) => String(p.id));
    const provKeys = provIds.length ? provIds : Object.keys(provs).sort((a,b)=>Number(a)-Number(b));
    const provSeg = provKeys.map((k) => {
      const p = provs[k];
      return p ? p.bossHp + ":" + (p.bossDefeated ? 1 : 0) + ":" + (p.provincialDone || 0) : "-";
    }).join("|");
    const legacy = state.legacy || { balance: 0, totalEarned: 0, nodes: {}, cycles: 0 };
    const legacySeg = legacy.balance + ":" + legacy.totalEarned + ":" + legacy.cycles + ":" +
      Object.keys(legacy.nodes || {}).sort().join(",") + ":" + (state.cycle?.number || 1);
    const mats = state.resources?.materials || {};
    const matsSeg = [mats.acero || 0, mats.seda || 0, mats["bambú"] || 0, mats.tinta || 0, mats.esencia || 0].join("/");
    const accountSeg = (state.account?.status || "guest") + ":" + (state.account?.worldId || "") + ":" + (state.player?.level || 1);
    const parts = [
      (missions.offers || []).map((o) => o.uid + ":" + o.templateId).join(","),
      (missions.active || []).map((a) => a.uid + ":" + a.ninjaId + ":" + a.endsAt).join(","),
      provSeg + ":" + (state.stats?.missionsDone || 0),
      legacySeg,
      accountSeg,
      matsSeg,
      (state.ninjas || []).map((n) =>
        n.id + ":" + n.level + ":" + n.xp + ":" + n.missionsDone + ":" + (n.autoRepeat ? 1 : 0) +
        ":" + (U.woundedRemainingSec(n, now) > 0 ? Math.ceil(U.woundedRemainingSec(n, now)) : 0) +
        ":" + (state.resources.koku + 1e-9 >= U.trainingCost(n) ? 1 : 0)
      ).join(","),
      (missions.log || []).length + ":" + (missions.log?.[0]?.t || 0),
      U.recruitCost(state) === null ? "full" : (state.resources.koku + 1e-9 >= U.recruitCost(state) ? "afford" : "broke"),
      (missions.offers || []).map((o) => {
        const t = U.templateById(o.templateId);
        return t && state.resources.koku + 1e-9 >= t.cost ? 1 : 0;
      }).join(","),
      (state.ninjas || []).filter((n) => U.ninjaAvailable(state, n, now)).map((n) => n.id).join(",")
    ];
    return parts.join("|");
  }

  function updateRecruitAndBadges(state, now) {
    const cost = U.recruitCost(state);
    if (el.recruitCost) el.recruitCost.textContent = cost === null ? "—" : fmtCost(cost);
    if (el.btnRecruit) el.btnRecruit.disabled = cost === null || state.resources.koku + 1e-9 < cost;
    if (el.rosterCount) {
      el.rosterCount.textContent = "Roster " + (state.ninjas || []).length + "/" + U.rosterMax(state);
    }
    if (el.materialsLine) {
      const m = U.ensureMaterials(state);
      setText(
        "materialsLine",
        "Materiales: Acero " + m.acero + " · Seda " + m.seda + " · Bambú " + m["bambú"] +
        " · Tinta " + m.tinta + " · Esencia oni " + m.esencia
      );
    }
    if (el.recruitHint) {
      if (cost === null) el.recruitHint.textContent = "El Dojo está lleno. Ampliar huecos llegará con el clan (paso 4).";
      else if (!state.ninjas.length) el.recruitHint.textContent = "El primer ninja cuesta " + cost + " koku. Con él, el tablón cobra vida.";
      else el.recruitHint.textContent = state.resources.koku + 1e-9 >= cost
        ? "Un nuevo recluta espera bajo la farola."
        : "Faltan " + fmtCost(cost - state.resources.koku) + " koku para reclutar.";
    }
    if (el.dojoCount) el.dojoCount.textContent = String((state.ninjas || []).length);

    const activeCount = state.missions?.active?.length || 0;
    if (el.badgeMisiones) {
      el.badgeMisiones.hidden = activeCount === 0;
      el.badgeMisiones.textContent = String(activeCount);
    }
    const availableCount = (state.ninjas || []).filter((n) => U.ninjaAvailable(state, n, now)).length;
    if (el.badgeNinjas) {
      el.badgeNinjas.hidden = availableCount === 0;
      el.badgeNinjas.textContent = String(availableCount);
    }
    if (el.badgeMapa) {
      const provKeys = (U.PROVINCES || []).filter((p) => p.playable !== false).map((p) => String(p.id));
      const keys = provKeys.length ? provKeys : ["1", "2", "3", "4"];
      const anyDefeated = keys.some((k) => state.provinces?.[k]?.bossDefeated);
      el.badgeMapa.hidden = !(anyDefeated && !mapaSeenDefeat);
    }
    if (el.badgeMas) {
      const templeOpen = typeof U.canReincarnate === "function" && U.canReincarnate(state).ok;
      el.badgeMas.hidden = !(templeOpen && !masSeenOpen);
    }
  }

  function updateTimers(state, now) {
    const activeByUid = new Map((state.missions?.active || []).map((a) => [a.uid, a]));
    const activeByNinja = new Map((state.missions?.active || []).map((a) => [a.ninjaId, a]));

    document.querySelectorAll("[data-countdown]").forEach((node) => {
      const a = activeByUid.get(Number(node.dataset.countdown));
      if (!a) return;
      node.textContent = U.formatClock(Math.max(0, (a.endsAt - now) / 1000));
    });
    document.querySelectorAll("[data-bar-for]").forEach((node) => {
      const a = activeByUid.get(Number(node.dataset.barFor));
      if (!a || !a.durationSec) return;
      const remaining = Math.max(0, (a.endsAt - now) / 1000);
      const pct = Math.max(0, Math.min(100, (1 - remaining / a.durationSec) * 100));
      node.style.width = pct.toFixed(1) + "%";
    });
    document.querySelectorAll("[data-ninja-countdown]").forEach((node) => {
      const a = activeByNinja.get(node.dataset.ninjaCountdown);
      if (!a) return;
      node.textContent = U.formatClock(Math.max(0, (a.endsAt - now) / 1000));
    });
    document.querySelectorAll("[data-wounded-for]").forEach((node) => {
      const until = Number(node.dataset.until) || 0;
      node.textContent = U.formatClock(Math.max(0, (until - now) / 1000));
    });
  }

  function renderPanels(state, force) {
    if (!el.missionOffers) return;
    const now = Date.now();
    const sig = structSignature(state, now);
    if (force || sig !== lastStructSig) {
      lastStructSig = sig;
      renderOffers(state, now);
      renderActive(state, now);
      renderLog(state);
      renderNinjas(state, now);
      renderMap(state);
      renderMas(state);
    }
    updateRecruitAndBadges(state, now);
    updateTimers(state, now);
  }

  /* ------------------------------------------------------------
     HUD / arrozal (M1, sin cambios de comportamiento)
     ------------------------------------------------------------ */

  function updateMercado(state) {
    if (!el.mkLevel) return;
    const level = state.buildings.mercado || 0;
    const maxed = level >= 500;
    const cost = maxed ? 0 : U.mercadoCostFor(level);
    const koku = state.resources.koku;
    const ryo = state.resources.ryo || 0;
    const loot = Math.max(0, Math.floor(state.resources.loot || 0));
    const rate = U.mercadoRateFor(level, state.legacy?.totalEarned || 0);
    const affordable = !maxed && koku + 1e-9 >= cost;
    const built = level >= 1;

    setText("ryo", U.fmtInt(ryo));
    setText("ryoRate", "+" + U.formatRate(rate));
    setText("mkCount", String(level));
    setText("mkLevel", built ? "Nv. " + level : "Nv. 0");
    setText("mkRate", built ? U.formatRate(rate) : "—");
    setText("mkLootValue", built ? fmtCost(U.lootValueFor(level)) + " ryo/u" : "—");
    const nextMilestone = U.nextMilestoneFor(Math.max(1, level));
    setText("mkMilestone", nextMilestone ? "Nv. " + nextMilestone : "Completo");
    setText("mkBtnLabel", built ? "Mejorar mercado" : "Construir mercado");
    setText("mkCost", maxed ? "—" : fmtCost(cost));
    setText(
      "mkHint",
      maxed
        ? "El Mercado no puede crecer más (de momento)."
        : affordable
          ? (built ? "Listo para mejorar." : "Listo para construir.")
          : "Faltan " + fmtCost(cost - koku) + " koku para " + (built ? "mejorarlo" : "construirlo") + "."
    );
    setText("mkLoot", loot === 1 ? "1 pieza guardada" : loot + " piezas guardadas");
    setText("mkLootGain", fmtCost(U.lootValueFor(level) * loot));
    setText("buyKokuOut", fmtCost(U.buyKokuAmount(level)));

    const pct = maxed ? 100 : Math.max(0, Math.min(100, (koku / cost) * 100));
    const pctText = pct.toFixed(1) + "%";
    if (last.mkBar !== pctText) {
      last.mkBar = pctText;
      if (el.mkBar) el.mkBar.style.width = pctText;
    }

    if (el.btnMercado) el.btnMercado.disabled = !affordable;
    setClass(el.btnMercado, "ready", affordable);
    setClass(el.bcCardMercado, "affordable", affordable);
    if (el.btnSellLoot) el.btnSellLoot.disabled = !built || loot < 1;
    if (el.btnBuyKoku) el.btnBuyKoku.disabled = !built || ryo + 1e-9 < U.MERCADO_TRADE.buyRyoCost;
    if (el.btnSellKoku) el.btnSellKoku.disabled = !built || koku + 1e-9 < U.MERCADO_TRADE.sellKokuCost;

    if (el.hsMercado) {
      el.hsMercado.setAttribute(
        "aria-label",
        built
          ? "Mercado, nivel " + level + ". Abrir."
          : "Mercado sin construir. Cuesta " + fmtCost(cost) + " koku."
      );
    }
  }

  U.updateUI = function (state, force) {
    if (!state || !el.koku) return;
    currentState = state;

    const level = state.buildings.arrozal;
    const rate = U.rateFor(level, state.legacy?.totalEarned || 0);
    const cost = U.costFor(level);
    const koku = state.resources.koku;
    const affordable = koku + 1e-9 >= cost;
    const maxLevel = level >= 500;
    const nextMilestone = U.nextMilestoneFor(level);
    const nextGain = U.nextLevelGain(level);

    setText("koku", U.formatCompact(koku));
    setText("rate", "+" + U.formatRate(rate));
    setText("hsLvl", String(level));
    setText("bcLevel", "Nv. " + level);
    setText("bcRate", U.formatRate(rate));
    setText("bcNext", maxLevel ? "—" : "+" + Math.round(nextGain * 100) + "%");
    setText("bcMilestone", nextMilestone ? "Nv. " + nextMilestone : "Completo");
    setText("cost", maxLevel ? "—" : fmtCost(cost));
    setText(
      "buyHint",
      maxLevel
        ? "El arrozal ha llegado al nivel máximo."
        : affordable
          ? "Listo para mejorar."
          : "Faltan " + fmtCost(cost - koku) + " koku."
    );

    const pct = maxLevel ? 100 : Math.max(0, Math.min(100, (koku / cost) * 100));
    const pctText = pct.toFixed(1) + "%";
    if (last.bar !== pctText) {
      last.bar = pctText;
      if (el.buyBar) el.buyBar.style.width = pctText;
    }

    const disabled = !affordable || maxLevel;
    if (last.disabled !== disabled) {
      last.disabled = disabled;
      if (el.btnUpgrade) el.btnUpgrade.disabled = disabled;
    }

    const ready = affordable && !maxLevel;
    setClass(el.btnUpgrade, "ready", ready);
    setClass(el.hsArrozal, "affordable", ready);
    setClass(el.bcCard, "affordable", ready);

    if (el.hsArrozal) {
      el.hsArrozal.setAttribute(
        "aria-label",
        "Arrozal, nivel " + level + (ready ? ". Mejora disponible." : ". Abrir mejoras.")
      );
    }

    renderPanels(state, !!force);
    updateMercado(state);
    updateMas(state);
    updateObjective(state);

    if (force) {
      last.koku = null;
      last.rate = null;
      last.bar = null;
    }
  };

  function flashEl(node) {
    if (!node) return;
    node.classList.remove("flash");
    void node.offsetWidth;
    node.classList.add("flash");
  }

  function flashCard() {
    flashEl(el.bcCard);
  }

  U.initUI = function (state, cb) {
    callbacks = cb || {};
    currentState = state;

    el.koku = $("koku");
    el.rate = $("rate");
    el.ryo = $("ryo");
    el.ryoRate = $("ryoRate");
    el.walletRyo = $("walletRyo");
    el.wallet = $("wallet");
    el.saveState = $("saveState");
    el.hsArrozal = $("hsArrozal");
    el.hsMercado = $("hsMercado");
    el.mkCount = $("mkCount");
    el.bcCardMercado = $("buildingCardMercado");
    el.mkLevel = $("mkLevel");
    el.mkRate = $("mkRate");
    el.mkLootValue = $("mkLootValue");
    el.mkMilestone = $("mkMilestone");
    el.mkBtnLabel = $("mkBtnLabel");
    el.mkCost = $("mkCost");
    el.mkHint = $("mkHint");
    el.mkBar = $("mkBar");
    el.mkLoot = $("mkLoot");
    el.mkLootGain = $("mkLootGain");
    el.buyKokuOut = $("buyKokuOut");
    el.btnMercado = $("btnMercado");
    el.btnSellLoot = $("btnSellLoot");
    el.btnBuyKoku = $("btnBuyKoku");
    el.btnSellKoku = $("btnSellKoku");
    el.hsLvl = $("hsLvl");
    el.dojoCount = $("dojoCount");
    el.bcCard = $("buildingCard");
    el.bcLevel = $("bcLevel");
    el.bcRate = $("bcRate");
    el.bcNext = $("bcNext");
    el.bcMilestone = $("bcMilestone");
    el.btnUpgrade = $("btnUpgrade");
    el.cost = $("cost");
    el.buyHint = $("buyHint");
    el.buyBar = $("buyBar");
    el.toasts = $("toasts");
    el.panelMisiones = $("panelMisiones");
    el.panelNinjas = $("panelNinjas");
    el.panelMapa = $("panelMapa");
    el.provinceActive = $("provinceActive");
    el.provinceList = $("provinceList");
    el.missionOffers = $("missionOffers");
    el.activeMissions = $("activeMissions");
    el.missionLog = $("missionLog");
    el.ninjaList = $("ninjaList");
    el.btnRecruit = $("btnRecruit");
    el.recruitCost = $("recruitCost");
    el.recruitHint = $("recruitHint");
    el.rosterCount = $("rosterCount");
    el.badgeMisiones = $("badgeMisiones");
    el.badgeNinjas = $("badgeNinjas");
    el.badgeMapa = $("badgeMapa");
    el.badgeMas = $("badgeMas");
    el.playerLvl = $("playerLvl");
    el.accountLvlNum = $("accountLvlNum");
    el.accountRankText = $("accountRankText");
    el.accountStateTag = $("accountStateTag");
    el.accountXpText = $("accountXpText");
    el.accountNextText = $("accountNextText");
    el.accountXpBar = $("accountXpBar");
    el.accountEffects = $("accountEffects");
    el.accountGuest = $("accountGuest");
    el.accountLinked = $("accountLinked");
    el.accountName = $("accountName");
    el.btnLinkGoogle = $("btnLinkGoogle");
    el.btnUnlink = $("btnUnlink");
    el.btnCopyWorld = $("btnCopyWorld");
    el.accountPlayerId = $("accountPlayerId");
    el.accountWorldId = $("accountWorldId");
    el.accountSectorText = $("accountSectorText");
    el.sectorNeighbors = $("sectorNeighbors");
    el.objectiveCard = $("objectiveCard");
    el.objectiveTitle = $("objectiveTitle");
    el.objectiveDesc = $("objectiveDesc");
    el.summaryModal = $("summaryModal");
    el.summaryRows = $("summaryRows");
    el.summaryClose = $("summaryClose");
    el.materialsLine = $("materialsLine");
    el.setSound = $("setSound");
    el.btnExportSave = $("btnExportSave");
    el.importSaveFile = $("importSaveFile");
    el.avatarStatusText = $("avatarStatusText");
    el.avatarTimer = $("avatarTimer");
    el.avatarEnergyText = $("avatarEnergyText");
    el.avatarEnergyBar = $("avatarEnergyBar");
    el.avatarIslandText = $("avatarIslandText");
    el.avatarDecision = $("avatarDecision");
    el.decisionText = $("decisionText");
    el.decisionTimer = $("decisionTimer");
    el.decisionOptions = $("decisionOptions");
    el.worldHotspots = document.querySelectorAll("[data-island]");
    el.panelMas = $("panelMas");
    el.legacyNodes = $("legacyNodes");
    el.hsTemplo = $("hsTemplo");
    el.temploLock = $("temploLock");
    el.templeReqVillage = $("templeReqVillage");
    el.reqVillageTxt = $("reqVillageTxt");
    el.reqOniTxt = $("reqOniTxt");
    el.templeTag = $("templeTag");
    el.cycleInfo = $("cycleInfo");
    el.cycleKoku = $("cycleKoku");
    el.legacyPreview = $("legacyPreview");
    el.legacyBalanceText = $("legacyBalanceText");
    el.treeBalance = $("treeBalance");
    el.masStats = $("masStats");
    el.reincarnateHint = $("reincarnateHint");
    el.btnReincarnate = $("btnReincarnate");
    el.setReduceMotion = $("setReduceMotion");
    el.btnCopySave = $("btnCopySave");
    el.btnReset2 = $("btnReset2");
    el.templeCard = $("templeCard");

    if (el.btnUpgrade) {
      el.btnUpgrade.addEventListener("click", () => {
        if (callbacks.onUpgrade) callbacks.onUpgrade();
      });
    }

    if (el.btnRecruit) {
      el.btnRecruit.addEventListener("click", () => {
        if (callbacks.onRecruit) callbacks.onRecruit();
      });
    }

    if (el.btnMercado) {
      el.btnMercado.addEventListener("click", () => {
        if (callbacks.onUpgradeMercado) callbacks.onUpgradeMercado();
      });
    }
    if (el.btnSellLoot) {
      el.btnSellLoot.addEventListener("click", () => {
        if (callbacks.onSellLoot) callbacks.onSellLoot();
      });
    }
    if (el.btnBuyKoku) {
      el.btnBuyKoku.addEventListener("click", () => {
        if (callbacks.onBuyKoku) callbacks.onBuyKoku();
      });
    }
    if (el.btnSellKoku) {
      el.btnSellKoku.addEventListener("click", () => {
        if (callbacks.onSellKoku) callbacks.onSellKoku();
      });
    }
    if (el.btnReincarnate) {
      el.btnReincarnate.addEventListener("click", () => {
        if (callbacks.onReincarnate) callbacks.onReincarnate();
      });
    }
    if (el.panelMas) {
      el.panelMas.addEventListener("click", (event) => {
        const button = event.target.closest('[data-action="buy-node"]');
        if (!button || button.disabled) return;
        if (callbacks.onBuyNode) callbacks.onBuyNode(button.dataset.node);
      });
    }
    if (el.setReduceMotion) {
      el.setReduceMotion.addEventListener("change", () => {
        if (callbacks.onToggleReduceMotion) callbacks.onToggleReduceMotion(el.setReduceMotion.checked);
      });
    }
    if (el.btnCopySave) {
      el.btnCopySave.addEventListener("click", () => {
        if (callbacks.onCopySave) callbacks.onCopySave();
      });
    }
    if (el.btnLinkGoogle) {
      el.btnLinkGoogle.addEventListener("click", () => {
        if (callbacks.onLinkGoogle) {
          callbacks.onLinkGoogle(el.accountName ? el.accountName.value : "");
        }
      });
    }
    if (el.btnUnlink) {
      el.btnUnlink.addEventListener("click", () => {
        if (callbacks.onUnlinkGoogle) callbacks.onUnlinkGoogle();
      });
    }
    if (el.btnCopyWorld) {
      el.btnCopyWorld.addEventListener("click", () => {
        if (callbacks.onCopyWorld) callbacks.onCopyWorld();
      });
    }
    if (el.objectiveCard) {
      el.objectiveCard.addEventListener("click", () => {
        U.showView(currentObjectiveView || "aldea");
        scrollToPanel(currentObjectiveView === "aldea" ? el.bcCard : null);
      });
    }
    const closeSummary = () => { if (el.summaryModal) el.summaryModal.hidden = true; };
    if (el.summaryClose) el.summaryClose.addEventListener("click", closeSummary);
    if (el.summaryModal) {
      el.summaryModal.addEventListener("click", (event) => {
        if (event.target === el.summaryModal) closeSummary();
      });
    }
    if (el.setSound) {
      el.setSound.addEventListener("change", () => {
        if (callbacks.onToggleSound) callbacks.onToggleSound(el.setSound.checked);
      });
    }
    if (el.btnExportSave) {
      el.btnExportSave.addEventListener("click", () => {
        if (callbacks.onExportSave) callbacks.onExportSave();
      });
    }
    if (el.importSaveFile) {
      el.importSaveFile.addEventListener("change", () => {
        const file = el.importSaveFile.files && el.importSaveFile.files[0];
        if (file && callbacks.onImportSave) callbacks.onImportSave(file);
        el.importSaveFile.value = "";
      });
    }
    if (el.panelMapa) {
      el.panelMapa.addEventListener("click", (event) => {
        const decBtn = event.target.closest("[data-decision]");
        if (decBtn) {
          if (callbacks.onAvatarDecision) callbacks.onAvatarDecision(decBtn.dataset.decision);
          return;
        }
        const islBtn = event.target.closest("[data-island]");
        if (islBtn && callbacks.onTravelTo) {
          callbacks.onTravelTo(islBtn.dataset.island);
        }
      });
    }
    const btnAvatarHome = $("btnAvatarHome");
    if (btnAvatarHome) {
      btnAvatarHome.addEventListener("click", () => {
        if (callbacks.onTravelTo) callbacks.onTravelTo("inicio");
      });
    }

    document.querySelectorAll(".hotspot").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.target;
        if (target === "arrozal") {
          U.showView("aldea");
          flashCard();
          if (window.innerWidth < 640 && el.bcCard) {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            el.bcCard.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
          }
          return;
        }
        if (target === "dojo") {
          U.showView("ninjas");
          scrollToPanel(el.panelNinjas);
          return;
        }
        if (target === "mercado") {
          U.showView("aldea");
          flashEl(el.bcCardMercado);
          scrollToPanel(el.bcCardMercado);
          return;
        }
        if (target === "templo") {
          const check = currentState && typeof U.canReincarnate === "function"
            ? U.canReincarnate(currentState)
            : null;
          U.showView("mas");
          if (check && check.ok) {
            flashEl(el.templeCard);
            scrollToPanel(el.templeCard);
          } else {
            scrollToPanel(el.panelMas);
            U.toast("El Templo de la Sombra aún no se abre. Revisa los requisitos en Más.", "warn");
          }
          return;
        }
        const message = U.LOCKED_MESSAGES[target] || "Ese edificio aún duerme.";
        U.toast(message, "warn");
      });
    });

    document.querySelectorAll(".tab[data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        U.showView(button.dataset.view);
        if (currentState) renderPanels(currentState, true);
      });
    });

    document.querySelectorAll(".tab[data-locked]").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.locked;
        const message = U.LOCKED_MESSAGES[key] || "Esa sección llegará pronto.";
        U.toast(message, "warn");
      });
    });

    if (el.panelMisiones) {
      el.panelMisiones.addEventListener("change", (event) => {
        const select = event.target.closest(".ninja-select");
        if (!select) return;
        const offerUid = Number(select.dataset.offer);
        selections[offerUid] = select.value;
        refreshOfferCard(offerUid);
      });

      el.panelMisiones.addEventListener("click", (event) => {
        const button = event.target.closest("[data-action]");
        if (!button || button.disabled) return;
        const action = button.dataset.action;
        if (action === "send" && callbacks.onSend) {
          const offerUid = Number(button.dataset.offer);
          callbacks.onSend(offerUid, selections[offerUid] || "");
        } else if (action === "cancel" && callbacks.onCancelMission) {
          callbacks.onCancelMission(Number(button.dataset.active));
        }
      });
    }

    if (el.panelNinjas) {
      el.panelNinjas.addEventListener("click", (event) => {
        const button = event.target.closest("[data-action]");
        if (!button || button.disabled) return;
        if (button.dataset.action === "train" && callbacks.onTrain) {
          callbacks.onTrain(button.dataset.ninja);
        } else if (button.dataset.action === "forge" && callbacks.onForge) {
          callbacks.onForge(button.dataset.ninja);
        }
      });

      el.panelNinjas.addEventListener("change", (event) => {
        const input = event.target.closest("[data-routine]");
        if (!input) return;
        if (callbacks.onToggleRoutine) callbacks.onToggleRoutine(input.dataset.routine, input.checked);
      });
    }

    function askReset() {
      const ok = window.confirm("¿Reiniciar la partida? Se borrará todo el progreso guardado en este navegador.");
      if (ok && callbacks.onReset) callbacks.onReset();
    }

    const reset = $("btnReset");
    if (reset) reset.addEventListener("click", askReset);
    if (el.btnReset2) el.btnReset2.addEventListener("click", askReset);

    U.showView("aldea");
    U.updateUI(state, true);
  };
})(window);
