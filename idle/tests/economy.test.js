const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = globalThis;
const root = path.join(__dirname, '..');
for (const f of ['config.js', 'economy.js', 'state.js']) {
  eval(fs.readFileSync(path.join(root, 'js', f), 'utf8'));
}
const U = globalThis.UMN;

function ninjaStub(overrides) {
  return Object.assign({
    id: 'n1', name: 'Tester', colorIdx: 0, traitId: 'veloz', specialtyId: 'sigilo',
    level: 1, xp: 0, missionsDone: 0, autoRepeat: false, woundedUntil: 0,
    equipo: { arma: 0, gi: 0, amuleto: 0 }, bonusPoder: 0
  }, overrides || {});
}

test('rateFor: base, crecimiento e hitos x2', () => {
  assert.equal(U.rateFor(1), 0.5);
  const expected10 = 0.5 * Math.pow(1.17, 9) * 2;
  assert.ok(Math.abs(U.rateFor(10) - expected10) < 1e-9);
  assert.ok(U.rateFor(10, 8) > U.rateFor(10, 0)); // pasivo de Legado
});

test('legacyGainFor: ejemplos del GDD', () => {
  const st = (koku, nodes) => ({ cycle: { lifetimeKoku: koku }, legacy: { nodes: nodes || {} } });
  assert.equal(U.legacyGainFor(st(100000)), 5);
  assert.equal(U.legacyGainFor(st(1000000)), 14);
  assert.equal(U.legacyGainFor(st(250000)), 8);
  assert.equal(U.legacyGainFor(st(250000, { mil: true })), 10); // +25%
  assert.equal(U.legacyGainFor(st(0)), 0);
});

test('successChance: dentro de [0.10, 0.95] y premia especialidad', () => {
  const weak = ninjaStub({ level: 1 });
  const strong = ninjaStub({ level: 20, specialtyId: 'ninjutsu', traitId: 'prudente' });
  const hard = U.templateById('mapa');
  const easy = U.templateById('cueva');
  const pWeak = U.successChance(weak, hard);
  assert.ok(pWeak >= 0.1 && pWeak <= 0.95);
  assert.ok(U.successChance(strong, easy) >= 0.9);
});

test('sanitizeState: acota valores imposibles', () => {
  const clean = U.sanitizeState({
    resources: { koku: Infinity, ryo: -5, loot: 2.7, materials: { acero: 3.9, seda: -1 } },
    buildings: { arrozal: 99999, mercado: -3 },
    ninjas: [ninjaStub({ equipo: { arma: 9, gi: 1, amuleto: 0 } })],
    missions: { offers: [], active: [], log: [] },
    stats: {}
  }, 1000000);
  assert.equal(clean.resources.koku, 12);
  assert.equal(clean.resources.ryo, 0);
  assert.equal(clean.resources.loot, 2);
  assert.equal(clean.resources.materials.acero, 3);
  assert.equal(clean.resources.materials.seda, 0);
  assert.equal(clean.buildings.arrozal, 500);
  assert.equal(clean.buildings.mercado, 0);
  assert.equal(clean.ninjas[0].equipo.arma, 3);
  assert.ok(Math.abs(clean.ninjas[0].bonusPoder - 0.32) < 1e-9);
});

test('addPlayerXp: sube niveles y reparte el sobrante', () => {
  const state = { player: { level: 1, xp: 95 } };
  assert.equal(U.addPlayerXp(state, 20), 1);
  assert.equal(state.player.level, 2);
  assert.equal(state.player.xp, 15);
  assert.equal(U.playerRankForLevel(10), 'Chūnin');
  assert.equal(U.playerRankForLevel(50), 'Sombra del Kage');
});

test('forgeNinja: descuenta materiales/koku y suma poder', () => {
  const state = U.newGame(0);
  state.ninjas.push(ninjaStub());
  state.resources.koku = 100;
  state.resources.materials.acero = 5;
  const res = U.forgeNinja(state, 'n1', 0);
  assert.equal(res.ok, true);
  assert.equal(state.ninjas[0].equipo.arma, 1);
  assert.equal(state.resources.materials.acero, 3);
  assert.equal(state.resources.koku, 80);
  assert.ok(Math.abs(state.ninjas[0].bonusPoder - 0.08) < 1e-9);
  assert.ok(U.ninjaPower(state.ninjas[0]) >= 10);
});

test('avatar: viaje manual a isla desbloqueada y bloqueo de Monte Kuro', () => {
  const state = U.newGame(0);
  U.ensureAvatar(state, 1000);
  const ok = U.manualTravel(state, 'p1', 1000);
  assert.equal(ok.ok, true);
  const durSec = (state.avatar.modeEndsAt - state.avatar.modeStartedAt) / 1000;
  assert.ok(durSec >= 12 && durSec <= 55, durSec);

  const state2 = U.newGame(0);
  U.ensureAvatar(state2, 1000);
  const locked = U.manualTravel(state2, 'p4', 1000);
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /cerrada/);
});

test('currentObjective: guía los primeros pasos', () => {
  const state = U.newGame(0);
  assert.equal(U.currentObjective(state).id, 'arrozal2');
  state.buildings.arrozal = 2;
  assert.equal(U.currentObjective(state).id, 'primer-ninja');
  state.ninjas.push(ninjaStub());
  assert.equal(U.currentObjective(state).id, 'primera-mision');
  state.stats.missionsDone = 1;
  assert.equal(U.currentObjective(state).id, 'valle');
});
