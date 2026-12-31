import assert from 'node:assert/strict';
import test from 'node:test';
import { createCamera, updateCamera, worldToScreen } from './camera.ts';
import {
  canClaimFortuneCookie,
  checkAchievements,
  claimFortuneCookie,
  updateMissionProgress,
} from './missions.ts';
import {
  applyBoostObject,
  applyCloudBounce,
  applyHazardHit,
  applyTapBoost,
  applyTurboRing,
  collectDonut,
  createInitialState,
  enterUnderwaterRescue,
  finishRun,
  launchRun,
  releaseLaunch,
  setDiving,
  startLaunchAim,
  stepWorld,
} from './physics.ts';
import {
  buyComboObject,
  buyOrEquipColor,
  buyOrEquipSkin,
  buyUpgrade,
  getUpgradeCost,
  SKINS,
} from './shop.ts';
import { createDefaultSave, exportSaveCode, importSaveCode } from './storage.ts';
import { getHazardPoolForY } from './worldGen.ts';
import { getZoneForY } from './zones.ts';

test('getZoneForY resolves all 6 physical altitude zones', () => {
  assert.equal(getZoneForY(-50).id, 'submarino');
  assert.equal(getZoneForY(0).id, 'cidade');
  assert.equal(getZoneForY(1500).id, 'ceu');
  assert.equal(getZoneForY(3500).id, 'estratosfera');
  assert.equal(getZoneForY(6000).id, 'espaco');
  assert.equal(getZoneForY(8600).id, 'hiperespaco');
});

test('per-world hazard pools assign unique enemies to each biome', () => {
  assert.deepEqual(getHazardPoolForY(400), ['seagull', 'mine']);
  assert.deepEqual(getHazardPoolForY(1800), ['thunder', 'tnt']);
  assert.deepEqual(getHazardPoolForY(3800), ['drone', 'plasma']);
  assert.deepEqual(getHazardPoolForY(6200), ['ufo', 'asteroid']);
  assert.deepEqual(getHazardPoolForY(9000), ['jellyfish', 'asteroid']);
});

test('all 6 full-art illustrated skins are purchasable and equippable', () => {
  assert.equal(SKINS.length, 6);
  const save = createDefaultSave();
  save.coins = 1000;
  for (const s of SKINS) {
    assert.equal(buyOrEquipSkin(save, s.id), true);
    assert.equal(save.equippedSkin, s.id);
  }
});

test('exportSaveCode and importSaveCode round-trip safely', () => {
  const save = createDefaultSave();
  save.coins = 321;
  save.bestScore = 1999;
  save.equippedSkin = 'halloween';
  save.unlockedSkins.push('halloween');
  const code = exportSaveCode(save);
  assert.ok(code.startsWith('SD5-'));
  const restored = importSaveCode(code);
  assert.ok(restored !== null);
  assert.equal(restored!.coins, 321);
  assert.equal(restored!.bestScore, 1999);
  assert.equal(restored!.equippedSkin, 'halloween');
  assert.equal(importSaveCode('INVALID'), null);
});

test('launch timing meter awards sweet-spot bonus on perfect release', () => {
  const state = createInitialState('title');
  startLaunchAim(state);
  state.launchPhase = Math.PI / 2;
  const res = releaseLaunch(state);
  assert.equal(res.quality, 'perfect');
  assert.ok(res.mult > 1.2);
  assert.equal(state.mode, 'playing');
  assert.ok(state.runCoins >= 2);
});

test('fast dive triggers Super Quicada on cloud bounce', () => {
  const state = createInitialState('playing');
  launchRun(state);
  setDiving(state, true);
  applyCloudBounce(state, state.clouds[0]);
  assert.equal(state.diving, false);
  assert.ok(state.dolphin.vy >= 725);
});

test('turbo ring grants diagonal surge and advances mission', () => {
  const state = createInitialState('playing');
  state.mission = { id: 'ring_2', label: 'Atravesse 2 Anéis', target: 2, progress: 0, reward: 35, completed: false };
  const ring = { id: 99, x: 200, y: 300, r: 36, used: false, phase: 0 };
  applyTurboRing(state, ring);
  assert.equal(ring.used, true);
  assert.ok(state.dolphin.vy >= 610);
  assert.equal(updateMissionProgress(state, { type: 'ring' }), true);
  assert.equal(state.mission.completed, true);
});

test('applyTapBoost spends 1 donut fuel and drives medium steep diagonal hop', () => {
  const state = createInitialState('playing');
  state.donuts = 2;
  state.dolphin.vx = 300;
  state.dolphin.vy = -120;
  assert.equal(applyTapBoost(state), true);
  assert.equal(state.donuts, 1);
  assert.ok(state.dolphin.vy > state.dolphin.vx * 0.7);
  assert.equal(applyTapBoost(state), true);
  assert.equal(applyTapBoost(state), false);
});

test('2D chunk generator populates donuts across multiple vertical bands', () => {
  const state = createInitialState('playing');
  state.dolphin.x = 1200;
  state.dolphin.y = 2200;
  stepWorld(state, 0.016);
  const above = state.items.filter((it) => it.y > state.dolphin.y + 180);
  const below = state.items.filter((it) => it.y < state.dolphin.y - 180);
  assert.ok(above.length > 0 && below.length > 0);
});

test('camera look-ahead shifts anchor when climbing vs falling', () => {
  const cam = createCamera();
  const climbing = { x: 1000, y: 1200, vx: 500, vy: 500, angle: -0.5, squash: 1, trail: [] };
  for (let i = 0; i < 40; i += 1) updateCamera(cam, climbing, false, 0.05);
  const climbAnchor = cam.anchorY;
  const falling = { ...climbing, vy: -500 };
  for (let i = 0; i < 40; i += 1) updateCamera(cam, falling, false, 0.05);
  assert.ok(climbAnchor > cam.anchorY);
  assert.ok(worldToScreen(1000, 1400, cam).y < worldToScreen(1000, 1000, cam).y);
});

test('donut pile explodes into 10 donuts and rainbow rush gives invincibility', () => {
  const state = createInitialState('playing');
  const before = state.items.length;
  collectDonut(state, { id: 9001, x: 300, y: 400, vx: 0, vy: 0, kind: 'pile', phase: 0, collected: false });
  assert.equal(state.items.length, before + 10);
  collectDonut(state, { id: 9002, x: 300, y: 400, vx: 0, vy: 0, kind: 'rainbow', phase: 0, collected: false });
  assert.ok(state.rushTimer >= 5.0);
  const hazard = { id: 9003, x: 320, y: 400, baseY: 400, w: 62, kind: 'plasma' as const, phase: 0, cooldown: 0, hit: false };
  assert.equal(applyHazardHit(state, hazard), false);
});

test('insane combo chaining increases multiplier and unlocks combo_3 achievement', () => {
  const state = createInitialState('playing');
  applyBoostObject(state, { id: 1, x: 200, y: 300, baseY: 300, w: 72, kind: 'golden_toilet', phase: 0, cooldown: 0, used: false });
  applyBoostObject(state, { id: 2, x: 400, y: 600, baseY: 600, w: 72, kind: 'rocket', phase: 0, cooldown: 0, used: false });
  applyBoostObject(state, { id: 3, x: 600, y: 900, baseY: 900, w: 72, kind: 'balloon', phase: 0, cooldown: 0, used: false });
  assert.ok(state.comboTitle.includes('COMBO'));
  assert.ok(state.save.achievements.includes('combo_3'));
});

test('snorkel rescue spawns underwater mines and relaunches via geyser', () => {
  const save = createDefaultSave();
  save.upgrades.snorkel = 1;
  const state = createInitialState('playing', save);
  enterUnderwaterRescue(state);
  assert.equal(state.mode, 'underwater');
  assert.ok(state.hazards.some((h) => h.kind === 'mine'));
  assert.ok(state.save.achievements.includes('snorkel_save'));
  state.dolphin.x = state.geyserX + 10;
  stepWorld(state, 0.016);
  assert.equal(state.mode, 'playing');
});

test('daily fortune cookie claims once per day and blocks duplicate', () => {
  const save = createDefaultSave();
  assert.equal(canClaimFortuneCookie(save, '2026-12-31'), true);
  const first = claimFortuneCookie(save, '2026-12-31');
  assert.equal(first.claimed, true);
  assert.equal(claimFortuneCookie(save, '2026-12-31').claimed, false);
});

test('shop buys upgrades, combos, and colors', () => {
  const save = createDefaultSave();
  save.coins = 500;
  const cost = getUpgradeCost('boostPower', save.upgrades.boostPower);
  assert.equal(buyUpgrade(save, 'boostPower'), true);
  assert.equal(save.coins, 500 - cost);
  assert.equal(buyComboObject(save, 'golden_toilet'), true);
  assert.equal(buyOrEquipColor(save, 'pink'), true);
});

test('finishRun tracks topRuns (max 5), highestZone, and first_flight achievement', () => {
  const save = createDefaultSave();
  [120, 950, 400, 1500, 620, 2100, 300].forEach((sc, i) => {
    const state = createInitialState('playing', save);
    state.score = sc;
    state.maxAltitudeM = i === 5 ? 1400 : 250;
    state.dolphin.x = (i + 1) * 1000;
    finishRun(state);
    checkAchievements(state);
  });
  assert.equal(save.totalRuns, 7);
  assert.equal(save.bestScore, 2100);
  assert.equal(save.highestZone, 'espaco');
  assert.equal(save.topRuns.length, 5);
  assert.deepEqual(save.topRuns.map((r) => r.score), [2100, 1500, 950, 620, 400]);
  assert.ok(save.achievements.includes('first_flight'));
});
