/* ============================================================
   Un Millón de Ninjas · audio chiptune (M13)
   Sintetizador WebAudio mínimo: tonos cortos por evento.
   Sin archivos de audio; respeta el ajuste de sonido.
   ============================================================ */

(function (G) {
  "use strict";

  const U = G.UMN;
  let actx = null;
  let tried = false;
  let enabledFn = () => true;

  const SEQUENCES = {
    click: [[660, 0.05, "square", 0]],
    upgrade: [[523, 0.09, "square", 0], [659, 0.09, "square", 0.07], [784, 0.12, "square", 0.14]],
    success: [[659, 0.09, "triangle", 0], [784, 0.09, "triangle", 0.08], [988, 0.14, "triangle", 0.16]],
    fail: [[220, 0.12, "sawtooth", 0], [185, 0.16, "sawtooth", 0.1]],
    levelup: [[784, 0.09, "square", 0], [988, 0.09, "square", 0.08], [1175, 0.09, "square", 0.16], [1319, 0.16, "square", 0.24]],
    coin: [[988, 0.06, "square", 0], [1319, 0.12, "square", 0.06]],
    decision: [[880, 0.1, "triangle", 0], [880, 0.1, "triangle", 0.14]],
    forge: [[440, 0.07, "square", 0], [554, 0.07, "square", 0.07], [659, 0.12, "square", 0.14]]
  };

  function ensureCtx() {
    if (actx) {
      if (actx.state === "suspended") actx.resume().catch(() => {});
      return actx;
    }
    if (tried) return null;
    tried = true;
    try {
      const AC = G.AudioContext || G.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      return actx;
    } catch (_) {
      return null;
    }
  }

  // La política de autoplay exige un gesto del usuario: se crea el
  // contexto en el primer pointerdown y se reutiliza después.
  G.addEventListener("pointerdown", () => {
    if (enabledFn()) ensureCtx();
  }, { passive: true });

  U.setSoundEnabled = function (fn) {
    if (typeof fn === "function") enabledFn = fn;
  };

  U.playSfx = function (kind) {
    try {
      if (!enabledFn()) return;
      const ctx = ensureCtx();
      if (!ctx) return;
      const seq = SEQUENCES[kind] || SEQUENCES.click;
      const now = ctx.currentTime;
      for (const [freq, dur, type, delay] of seq) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + delay;
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(kind === "click" ? 0.05 : 0.1, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      }
    } catch (_) {}
  };
})(window);
