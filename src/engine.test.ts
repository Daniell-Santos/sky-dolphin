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
  getNarwhalMood,
  launchRun,
  releaseLaunch,
  setDiving,
  startLaunchAim,
  stepWorld,
  togglePause,
} from './physics.ts';
import {
  buyComboObject,
  buyOrEquipColor,
  buyOrEquipSkin,
  buyUpgrade,
  getUpgradeCost,
  SKINS,
} from './shop.ts';
import { createDefaultSave, exportSaveCode, importSaveCode, loadSave, persistSave } from './storage.ts';
import { ensureChunks, getHazardPoolForY } from './worldGen.ts';
import { DIFFICULTY_CONFIG, getZoneForY } from './zones.ts';

test('getZoneForY resolves all 7 physical altitude zones including doces', () => {
  assert.equal(getZoneForY(-50).id, 'submarino');
  assert.equal(getZoneForY(0).id, 'cidade');
  assert.equal(getZoneForY(4500).id, 'ceu');
  assert.equal(getZoneForY(9000).id, 'doces');
  assert.equal(getZoneForY(16000).id, 'estratosfera');
  assert.equal(getZoneForY(24000).id, 'espaco');
  assert.equal(getZoneForY(31000).id, 'hiperespaco');
});

test('per-world hazard pools assign unique enemies to each biome', () => {
  assert.deepEqual(getHazardPoolForY(1000), ['seagull', 'plant']);
  assert.deepEqual(getHazardPoolForY(5000), ['plant', 'thunder', 'tnt']);
  assert.deepEqual(getHazardPoolForY(10000), ['thunder', 'tnt', 'drone']);
  assert.deepEqual(getHazardPoolForY(16000), ['drone', 'plasma']);
  assert.deepEqual(getHazardPoolForY(24000), ['ufo', 'asteroid']);
  assert.deepEqual(getHazardPoolForY(31000), ['jellyfish', 'asteroid']);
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

test('exportSaveCode and importSaveCode support SD6 and legacy SD5 backups', () => {
  const save = createDefaultSave();
  save.coins = 321;
  save.bestScore = 1999;
  save.equippedSkin = 'halloween';
  save.unlockedSkins.push('halloween');
  const code = exportSaveCode(save);
  assert.ok(code.startsWith('SD6-'));
  const restored = importSaveCode(code);
  assert.ok(restored !== null);
  assert.equal(restored!.coins, 321);
  assert.equal(restored!.bestScore, 1999);
  assert.equal(restored!.equippedSkin, 'halloween');
  const v5Legacy = `SD5-${btoa(unescape(encodeURIComponent(JSON.stringify({ coins: 77, unlockedBoosts: ['trampoline', 'balloon'] }))))}`;
  const restoredV5 = importSaveCode(v5Legacy);
  assert.ok(restoredV5 !== null);
  assert.equal(restoredV5!.coins, 77);
  assert.equal(restoredV5!.difficulty, 'hard');
  assert.ok(restoredV5!.unlockedBoosts.includes('pizza'));
  assert.ok(restoredV5!.unlockedBoosts.includes('money'));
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
  assert.ok(state.dolphin.vy >= 700);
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
    state.maxAltitudeM = i === 5 ? 5800 : 450;
    state.dolphin.x = (i + 1) * 1000;
    finishRun(state);
    checkAchievements(state);
  });
  assert.equal(save.totalRuns, 7);
  assert.equal(save.bestScore, 2100);
  assert.equal(save.highestZone, 'espaco');
  assert.equal(save.topRuns.length, 5);
  assert.deepEqual(save.topRuns.map((r) => r.score), [2100, 1500, 950, 620, 400]);
  assert.equal(save.topRuns[0].difficulty, save.difficulty);
  assert.ok(save.achievements.includes('first_flight'));
});

test('DIFFICULTY_CONFIG scales startDonuts and keeps cloud widths <= 90px', () => {
  for (const id of ['normal', 'hard', 'hardcore'] as const) {
    const save = createDefaultSave();
    save.difficulty = id;
    const state = createInitialState('playing', save);
    const cfg = DIFFICULTY_CONFIG[id];
    assert.equal(state.donuts, Math.min(cfg.maxStartDonuts, cfg.startDonutsBase + save.upgrades.startDonuts));
    for (const c of state.clouds) {
      assert.ok(c.w <= 90, `expected cloud width <= 90 for ${id}, got ${c.w}`);
    }
  }
  const normalSave = createDefaultSave();
  normalSave.difficulty = 'normal';
  const hardSave = createDefaultSave();
  hardSave.difficulty = 'hard';
  const hardcoreSave = createDefaultSave();
  hardcoreSave.difficulty = 'hardcore';
  assert.ok(createInitialState('playing', normalSave).donuts > createInitialState('playing', hardSave).donuts);
  assert.ok(createInitialState('playing', hardSave).donuts > createInitialState('playing', hardcoreSave).donuts);
});

test('fragile cloud breaks after 1 bounce', () => {
  const state = createInitialState('playing');
  const cloud = {
    id: 901,
    x: 300,
    y: 260,
    baseX: 300,
    baseY: 260,
    w: 75,
    variant: 0 as const,
    phase: 0,
    squish: 0,
    cooldown: 0,
    fragile: true,
  };
  state.clouds.push(cloud);
  applyCloudBounce(state, cloud);
  assert.equal(cloud.broken, true);
});

test('hazard drains donuts including plant across difficulties', () => {
  const hardSave = createDefaultSave();
  hardSave.difficulty = 'hard';
  const state = createInitialState('playing', hardSave);
  state.donuts = 5;
  const plant = { id: 910, x: 200, y: 300, baseY: 300, w: 50, kind: 'plant' as const, phase: 0, cooldown: 0, hit: false };
  assert.equal(applyHazardHit(state, plant), true);
  assert.equal(state.donuts, 3);
  assert.equal(state.dolphin.vy, -240);
  const seagull = { id: 911, x: 200, y: 300, baseY: 300, w: 56, kind: 'seagull' as const, phase: 0, cooldown: 0, hit: false };
  assert.equal(applyHazardHit(state, seagull), true);
  assert.equal(state.donuts, 2);
});

test('togglePause freezes stepWorld progression', () => {
  const state = createInitialState('playing');
  const x0 = state.dolphin.x;
  const t0 = state.time;
  assert.equal(togglePause(state), true);
  stepWorld(state, 0.05);
  assert.equal(state.dolphin.x, x0);
  assert.equal(state.time, t0);
  assert.equal(togglePause(state, false), false);
  stepWorld(state, 0.05);
  assert.ok(state.dolphin.x > x0);
  assert.ok(state.time > t0);
});

test('comboWords records bizarre chain and caps at 5 entries', () => {
  const state = createInitialState('playing');
  const make = (id: number, kind: 'pizza' | 'money' | 'monkey' | 'golden_toilet' | 'lips' | 'rocket') => ({
    id,
    x: 200,
    y: 300,
    baseY: 300,
    w: 52,
    kind,
    phase: 0,
    cooldown: 0,
    used: false,
  });
  applyBoostObject(state, make(1, 'pizza'));
  applyBoostObject(state, make(2, 'money'));
  applyBoostObject(state, make(3, 'monkey'));
  applyBoostObject(state, make(4, 'golden_toilet'));
  assert.deepEqual(state.comboWords, ['Pizza', 'Money', 'Monkey', 'Toilet']);
  applyBoostObject(state, make(5, 'golden_toilet'));
  assert.deepEqual(state.comboWords, ['Pizza', 'Money', 'Monkey', 'Double Toilet']);
  applyBoostObject(state, make(6, 'lips'));
  applyBoostObject(state, make(7, 'rocket'));
  assert.equal(state.comboWords.length, 5);
  assert.deepEqual(state.comboWords, ['Money', 'Monkey', 'Double Toilet', 'Kiss', 'Rocket']);
});

test('getNarwhalMood resolves all 6 moods with exact priority', () => {
  const state = createInitialState('playing');
  state.dolphin.vy = 100;
  state.donuts = 3;
  assert.equal(getNarwhalMood(state), 'happy');

  state.boostAnimTimer = 0.25;
  assert.equal(getNarwhalMood(state), 'boost');

  state.dolphin.vy = -240;
  assert.equal(getNarwhalMood(state), 'scared');

  state.dolphin.vy = 100;
  state.diving = true;
  assert.equal(getNarwhalMood(state), 'scared');

  state.diving = false;
  state.donuts = 0;
  state.dolphin.vy = -60;
  assert.equal(getNarwhalMood(state), 'scared');

  state.eatTimer = 0.2;
  assert.equal(getNarwhalMood(state), 'eat');

  state.comboCount = 3;
  assert.equal(getNarwhalMood(state), 'rush');
  state.comboCount = 0;
  state.rushTimer = 1.0;
  assert.equal(getNarwhalMood(state), 'rush');

  state.zapTimer = 0.3;
  assert.equal(getNarwhalMood(state), 'hurt');
});

test('hitstopTimer pauses physics briefly on heavy hazard hit then resumes cleanly', () => {
  const state = createInitialState('playing');
  const plant = { id: 950, x: 200, y: 300, baseY: 300, w: 50, kind: 'plant' as const, phase: 0, cooldown: 0, hit: false };
  assert.equal(applyHazardHit(state, plant), true);
  assert.equal(state.zapTimer, 0.65);
  assert.ok(state.hitstopTimer > 0.04);

  const x0 = state.dolphin.x;
  const t0 = state.time;
  stepWorld(state, 0.02);
  assert.equal(state.dolphin.x, x0);
  assert.equal(state.time, t0);
  assert.ok(state.hitstopTimer > 0);

  stepWorld(state, 0.04);
  assert.equal(state.hitstopTimer, 0);
  assert.equal(state.dolphin.x, x0);

  stepWorld(state, 0.05);
  assert.ok(state.dolphin.x > x0);
  assert.ok(state.time > t0);
});

test('fragile cloud bounce spawns cloudShards that fall with gravity and expire', () => {
  const state = createInitialState('playing');
  const cloud = {
    id: 960,
    x: 300,
    y: 260,
    baseX: 300,
    baseY: 260,
    w: 75,
    variant: 0 as const,
    phase: 0,
    squish: 0,
    cooldown: 0,
    fragile: true,
  };
  state.clouds.push(cloud);
  assert.equal(state.cloudShards.length, 0);
  applyCloudBounce(state, cloud);
  assert.equal(cloud.broken, true);
  assert.equal(state.cloudShards.length, 7);
  assert.equal(state.boostAnimTimer, 0.42);

  const vy0 = state.cloudShards[0].vy;
  stepWorld(state, 0.1);
  assert.ok(state.cloudShards.length > 0);
  assert.ok(state.cloudShards[0].vy < vy0);

  for (let i = 0; i < 20; i += 1) stepWorld(state, 0.1);
  assert.equal(state.cloudShards.length, 0);
});

test('exiting from pause via finishRun saves earned coins and records at pause point', () => {
  const save = createDefaultSave();
  save.coins = 50;
  const state = createInitialState('playing', save);
  state.save.coins += 25;
  state.runCoins = 25;
  state.score = 1350;
  state.maxAltitudeM = 920;
  state.dolphin.x = 4200;
  assert.equal(togglePause(state, true), true);
  finishRun(state);
  // 50 base + 25 runCoins + 20 (first_flight) + 30 (reach_ceu at 920m)
  assert.equal(save.coins, 125);
  assert.ok(save.achievements.includes('first_flight'));
  assert.ok(save.achievements.includes('reach_ceu'));
  assert.equal(save.bestScore, 1350);
  assert.equal(save.bestAltitudeM, 920);
  assert.equal(save.topRuns.length, 1);
  assert.equal(save.topRuns[0].score, 1350);
  assert.equal(save.topRuns[0].altitudeM, 920);
});

test('persistSave and loadSave preserve coins and records in memory without localStorage', () => {
  const save = createDefaultSave();
  save.coins = 215;
  save.bestScore = 1880;
  save.bestAltitudeM = 740;
  persistSave(save);
  const reloaded = loadSave();
  assert.equal(reloaded.coins, 215);
  assert.equal(reloaded.bestScore, 1880);
  assert.equal(reloaded.bestAltitudeM, 740);
});

test('each run uses a random runSeed producing different layouts', () => {
  const a = createInitialState('playing');
  const b = createInitialState('playing');
  const diffSeed = a.runSeed !== b.runSeed;
  const posA = a.clouds.slice(0, 6).map((c) => `${Math.round(c.x)},${Math.round(c.y)}`).join('|');
  const posB = b.clouds.slice(0, 6).map((c) => `${Math.round(c.x)},${Math.round(c.y)}`).join('|');
  assert.ok(diffSeed || posA !== posB);
  assert.notEqual(posA, posB);
});

test('opening runway spawns at least 5 non-fragile clouds to build momentum', () => {
  const state = createInitialState('playing');
  const openingClouds = state.clouds.filter((c) => c.x < 1600 && c.y < 860 && !c.fragile);
  assert.ok(openingClouds.length >= 5, `expected >= 5 opening non-fragile clouds, got ${openingClouds.length}`);
});

test('world generator enforces spacing and clear boost launch corridors', () => {
  const state = createInitialState('playing');
  for (let cx = 0; cx <= 5; cx += 1) {
    state.dolphin.x = cx * 620 + 200;
    state.dolphin.y = 1800 + (cx % 3) * 1400;
    ensureChunks(state);
  }
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < state.hazards.length; i += 1) {
    const hz = state.hazards[i];
    for (const c of state.clouds) {
      assert.ok(dist(hz, c) >= 145 - 1e-6, `hazard too close to cloud: ${dist(hz, c)}`);
    }
    for (const b of state.boosts) {
      assert.ok(dist(hz, b) >= 145 - 1e-6, `hazard too close to boost: ${dist(hz, b)}`);
      const dx = hz.x - b.x;
      const dy = hz.y - b.y;
      assert.ok(!(dx >= 25 && dx <= 195 && dy >= 15 && dy <= 175), 'hazard inside boost launch corridor');
    }
    for (const rg of state.rings) {
      assert.ok(dist(hz, rg) >= 145 - 1e-6, `hazard too close to ring: ${dist(hz, rg)}`);
      const dx = hz.x - rg.x;
      const dy = hz.y - rg.y;
      assert.ok(!(dx >= 25 && dx <= 195 && dy >= 15 && dy <= 175), 'hazard inside ring launch corridor');
    }
    for (let j = i + 1; j < state.hazards.length; j += 1) {
      assert.ok(dist(hz, state.hazards[j]) >= 170 - 1e-6, `hazards too close: ${dist(hz, state.hazards[j])}`);
    }
  }
});

test('boostInvulnTimer protects player from instant damage after boost or ring', () => {
  const state = createInitialState('playing');
  state.donuts = 4;
  applyBoostObject(state, {
    id: 700,
    x: state.dolphin.x,
    y: state.dolphin.y,
    baseY: state.dolphin.y,
    w: 52,
    kind: 'pizza',
    phase: 0,
    cooldown: 0,
    used: false,
  });
  assert.ok(state.boostInvulnTimer >= 0.30);
  const hz = {
    id: 701,
    x: state.dolphin.x + 10,
    y: state.dolphin.y,
    baseY: state.dolphin.y,
    w: 50,
    kind: 'tnt' as const,
    phase: 0,
    cooldown: 0,
    hit: false,
  };
  assert.equal(applyHazardHit(state, hz), false);
  assert.equal(state.donuts, 4);
  for (let i = 0; i < 10; i += 1) stepWorld(state, 0.04);
  assert.equal(state.boostInvulnTimer, 0);
  const hz2 = { ...hz, id: 702, hit: false, cooldown: 0 };
  assert.equal(applyHazardHit(state, hz2), true);
  assert.ok(state.donuts < 4);
});

test('opening runway is safe, forgiving, and populated across all 3 difficulties', () => {
  for (const id of ['normal', 'hard', 'hardcore'] as const) {
    const save = createDefaultSave();
    save.difficulty = id;
    const state = createInitialState('playing', save);
    const earlyHazards = state.hazards.filter((h) => h.x < 1240);
    assert.equal(earlyHazards.length, 0, `expected 0 early hazards on ${id}, got ${earlyHazards.length}`);
    const openingClouds = state.clouds.filter((c) => c.x < 1600 && c.y < 860 && !c.fragile);
    assert.ok(openingClouds.length >= 5, `expected >= 5 opening non-fragile clouds on ${id}`);
    for (const c of openingClouds) {
      assert.ok(c.w >= 76 && c.w <= 90, `expected opening cloud width 76..90 on ${id}, got ${c.w}`);
    }
    assert.ok(state.items.length >= 3, `expected >= 3 starter donuts on ${id}`);
    assert.ok(state.boosts.length >= 1, `expected >= 1 starter boost on ${id}`);
  }
});
