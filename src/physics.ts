import type { SfxType } from './audio.ts';
import { createCamera, LOGICAL_H, updateCamera } from './camera.ts';
import { BOOST_CONFIGS, registerComboHit } from './combos.ts';
import { checkAchievements, pickMission, updateMissionProgress } from './missions.ts';
import { createDefaultSave, persistSave } from './storage.ts';
import type {
  BoostObject,
  CloudPlatform,
  DonutItem,
  GameMode,
  GameState,
  HazardItem,
  NarwhalMood,
  SaveData,
  TurboRing,
} from './types.ts';
import { ensureChunks, spawnUnderwaterRun } from './worldGen.ts';
import { DIFFICULTY_CONFIG, getZoneForY, worldXToMeters, worldYToMeters } from './zones.ts';

const RAINBOW = ['#ff3b6b', '#ff9f1c', '#ffe66d', '#2ec4b6', '#3a86ff', '#a855f7'];
const SPRINKLES = ['#ffe66d', '#2ec4b6', '#ff69b4', '#ffffff', '#60a5fa'];

const ZONE_RANK: Record<GameState['zoneId'], number> = {
  submarino: 0,
  cidade: 1,
  ceu: 2,
  doces: 3,
  estratosfera: 4,
  espaco: 5,
  hiperespaco: 6,
};

export function getNarwhalMood(state: GameState): NarwhalMood {
  if (state.zapTimer > 0) return 'hurt';
  if (state.rushTimer > 0 || state.comboCount >= 3) return 'rush';
  if (state.eatTimer > 0) return 'eat';
  if (
    state.mode === 'playing' &&
    (state.diving || state.dolphin.vy < -220 || (state.donuts === 0 && state.dolphin.vy < -40))
  ) {
    return 'scared';
  }
  if (state.boostAnimTimer > 0) return 'boost';
  return 'happy';
}

function addWaterArcSplash(state: GameState, x: number, y: number, count: number): void {
  const colors = ['#ffffff', '#bae6fd', '#7dd3fc', '#38bdf8'];
  for (let i = 0; i < count; i += 1) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const ang = Math.PI * (0.2 + t * 0.6) + (Math.random() - 0.5) * 0.14;
    const mag = 220 + Math.random() * 190;
    state.particles.push({
      x: x + (t - 0.5) * 28,
      y,
      vx: Math.cos(ang) * mag,
      vy: Math.sin(ang) * mag,
      size: 3.4 + Math.random() * 3.2,
      color: colors[i % colors.length],
      life: 0.48 + Math.random() * 0.34,
      maxLife: 0.82,
      glow: i % 2 === 0,
    });
  }
}

export function togglePause(state: GameState, forced?: boolean): boolean {
  state.paused = forced !== undefined ? forced : !state.paused;
  return state.paused;
}

function addBurst(
  state: GameState,
  x: number,
  y: number,
  colors: readonly string[],
  count: number,
  speed = 180,
  size = 4,
): void {
  for (let i = 0; i < count; i += 1) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const mag = speed * (0.4 + Math.random() * 0.75);
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * mag,
      vy: Math.sin(ang) * mag,
      size: size * (0.7 + Math.random() * 0.7),
      color: colors[i % colors.length],
      life: 0.42 + Math.random() * 0.34,
      maxLife: 0.76,
      glow: i % 2 === 0,
    });
  }
}

function addPopup(state: GameState, x: number, y: number, text: string, color: string): void {
  state.popups.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
}

export function createInitialState(
  mode: GameMode = 'title',
  save: SaveData = createDefaultSave(),
): GameState {
  const difficulty = save.difficulty ?? 'hard';
  const diffCfg = DIFFICULTY_CONFIG[difficulty];
  const startDonuts = Math.min(diffCfg.maxStartDonuts, diffCfg.startDonutsBase + save.upgrades.startDonuts);
  const rushMax = 4.0 + save.upgrades.rushDuration * 1.0;
  const runSeed =
    (((Math.random() * 0x7fffffff) | 0) ^ (Date.now() & 0x7fffffff) ^ ((Math.random() * 0x7fffffff) | 0)) | 1;
  const c1x = 270 + Math.random() * 40;
  const c1y = 175 + Math.random() * 40;
  const c2x = 480 + Math.random() * 50;
  const c2y = 265 + Math.random() * 50;
  const c3x = 700 + Math.random() * 50;
  const c3y = 185 + Math.random() * 50;
  const c4x = 920 + Math.random() * 60;
  const c4y = 295 + Math.random() * 55;
  const c5x = 1150 + Math.random() * 60;
  const c5y = 195 + Math.random() * 50;
  const starterPool = save.unlockedBoosts.length > 0 ? save.unlockedBoosts : ['trampoline' as const];
  const starterBoostKind = starterPool[Math.floor(Math.random() * starterPool.length)];
  const starterBoostCfg = BOOST_CONFIGS[starterBoostKind];
  const bx = 610 + Math.random() * 40;
  const by = 435 + Math.random() * 35;

  const state: GameState = {
    mode,
    paused: false,
    difficulty,
    time: 0,
    runSeed,
    entitySeq: 0,
    launchPhase: 0,
    diving: false,
    worldDistance: 0,
    altitudeM: mode === 'title' ? 120 : 0,
    maxAltitudeM: mode === 'title' ? 120 : 0,
    score: 0,
    runCoins: 0,
    runBounces: 0,
    runDonuts: 0,
    runRainbows: 0,
    runRings: 0,
    donuts: startDonuts,
    comboCount: 0,
    comboTimer: 0,
    comboChain: [],
    comboWords: [],
    comboTitle: '',
    comboTitleTimer: 0,
    rushTimer: 0,
    rushMax,
    boostInvulnTimer: 0,
    eatTimer: 0,
    boostAnimTimer: 0,
    hitstopTimer: 0,
    zapTimer: 0,
    shakeTimer: 0,
    crowBlindTimer: 0,
    ufoGlowTimer: 0,
    underwaterUsed: false,
    underwaterTimer: 0,
    geyserX: 0,
    zoneId: 'cidade',
    zoneBannerText: '',
    zoneBannerTimer: 0,
    mission: pickMission(save.totalRuns),
    missionBannerText: '',
    missionBannerTimer: 0,
    generatedChunks: new Set<string>(),
    save,
    camera: createCamera(),
    dolphin: {
      x: 120,
      y: mode === 'title' ? 420 : mode === 'launching' ? 20 : 120,
      vx: mode === 'title' ? 250 : mode === 'launching' ? 0 : 355,
      vy: mode === 'title' ? 320 : mode === 'launching' ? 0 : 685,
      angle: mode === 'launching' ? -0.82 : -0.6,
      squash: 1,
      trail: [],
    },
    clouds: [
      { id: 1, x: c1x, y: c1y, baseX: c1x, baseY: c1y, w: 88, variant: 0, phase: Math.random() * Math.PI * 2, squish: 0, cooldown: 0, fragile: false },
      { id: 2, x: c2x, y: c2y, baseX: c2x, baseY: c2y, w: 86, variant: 0, phase: Math.random() * Math.PI * 2, squish: 0, cooldown: 0, fragile: false },
      { id: 3, x: c3x, y: c3y, baseX: c3x, baseY: c3y, w: 86, variant: 0, phase: Math.random() * Math.PI * 2, squish: 0, cooldown: 0, fragile: false },
      { id: 4, x: c4x, y: c4y, baseX: c4x, baseY: c4y, w: 84, variant: 0, phase: Math.random() * Math.PI * 2, squish: 0, cooldown: 0, fragile: false },
      { id: 5, x: c5x, y: c5y, baseX: c5x, baseY: c5y, w: 84, variant: 0, phase: Math.random() * Math.PI * 2, squish: 0, cooldown: 0, fragile: false },
    ],
    items: [
      { id: 6, x: 245, y: 265, vx: 0, vy: 0, kind: 'pink', phase: 0, collected: false },
      { id: 7, x: 315, y: 325, vx: 0, vy: 0, kind: 'pink', phase: 0.6, collected: false },
      { id: 8, x: 390, y: 355, vx: 0, vy: 0, kind: 'pink', phase: 1.2, collected: false },
    ],
    rings: [],
    boosts: [
      { id: 9, x: bx, y: by, baseY: by, w: starterBoostCfg.width, kind: starterBoostKind, phase: Math.random() * Math.PI * 2, cooldown: 0, used: false },
    ],
    hazards: [],
    particles: [],
    popups: [],
    ripples: [],
    cloudShards: [],
  };

  state.entitySeq = 20;
  ensureChunks(state);
  updateCamera(state.camera, state.dolphin, false, 1);
  return state;
}

export function startLaunchAim(state: GameState): void {
  state.mode = 'launching';
  state.launchPhase = 0;
  state.dolphin.x = 120;
  state.dolphin.y = 20;
  state.dolphin.vx = 0;
  state.dolphin.vy = 0;
  state.dolphin.angle = -0.85;
}

export function releaseLaunch(state: GameState): { quality: 'perfect' | 'great' | 'normal'; mult: number } {
  const power = Math.max(0, Math.sin(state.launchPhase));
  let quality: 'perfect' | 'great' | 'normal' = 'normal';
  let mult = 1.04;
  if (power >= 0.82) {
    quality = 'perfect';
    mult = 1.30;
    state.save.coins += 2;
    state.runCoins += 2;
    addPopup(state, state.dolphin.x + 28, 125, 'PERFECT! +2🪙', '#fde047');
  } else if (power >= 0.55) {
    quality = 'great';
    mult = 1.14;
    addPopup(state, state.dolphin.x + 28, 125, 'ÓTIMO!', '#7dd3fc');
  } else {
    addPopup(state, state.dolphin.x + 28, 115, 'SPLASH! VOA!', '#ffffff');
  }

  state.mode = 'playing';
  const boostMult = (1 + (state.save.upgrades.boostPower - 1) * 0.1) * mult;
  state.dolphin.vx = 375 * boostMult;
  state.dolphin.vy = 740 * boostMult;
  state.dolphin.y = 60;
  state.dolphin.squash = 1.28;
  state.boostAnimTimer = 0.45;
  addBurst(state, state.dolphin.x, 12, ['#ffffff', '#7dd3fc', '#bae6fd'], 18, 230, 4.6);
  addWaterArcSplash(state, state.dolphin.x, 10, 12);
  return { quality, mult };
}

export function launchRun(state: GameState): void {
  state.mode = 'playing';
  const boostMult = 1 + (state.save.upgrades.boostPower - 1) * 0.1;
  state.dolphin.vx = 375 * boostMult;
  state.dolphin.vy = 740 * boostMult;
  state.dolphin.y = 60;
  state.dolphin.squash = 1.25;
  state.boostAnimTimer = 0.45;
  addBurst(state, state.dolphin.x, 12, ['#ffffff', '#7dd3fc', '#bae6fd'], 16, 220, 4.5);
  addWaterArcSplash(state, state.dolphin.x, 10, 10);
  addPopup(state, state.dolphin.x + 24, 110, 'SPLASH! VOA!', '#ffffff');
}

export function setDiving(state: GameState, active: boolean): void {
  state.diving = active && state.mode === 'playing' && state.rushTimer <= 0;
}

export function applyTapBoost(
  state: GameState,
  screenX?: number,
  screenY?: number,
): boolean {
  if (state.mode === 'underwater') {
    state.dolphin.vx = Math.min(640, state.dolphin.vx + 55);
    state.dolphin.vy = Math.max(state.dolphin.vy, 90);
    state.boostAnimTimer = 0.38;
    return true;
  }
  state.diving = false;
  if (state.rushTimer > 0) {
    state.dolphin.vx = Math.min(820, state.dolphin.vx + 35);
    state.dolphin.vy = Math.max(state.dolphin.vy, 380);
    state.dolphin.squash = 1.16;
    state.boostAnimTimer = 0.38;
    if (screenX !== undefined && screenY !== undefined) {
      state.ripples.push({ x: screenX, y: screenY, r: 8, life: 0.34, maxLife: 0.34 });
    }
    return true;
  }
  if (state.donuts <= 0) {
    addPopup(state, state.dolphin.x, state.dolphin.y + 42, 'SEM ROSQUINHAS!', '#fca5a5');
    return false;
  }
  const boostMult = 1 + (state.save.upgrades.boostPower - 1) * 0.09;
  const d = state.dolphin;
  state.donuts -= 1;
  d.vy = Math.max(d.vy * 0.16, 0) + 455 * boostMult;
  d.vx = Math.max(285, Math.min(545, d.vx + 42 * boostMult));
  d.squash = 1.24;
  state.boostAnimTimer = 0.38;
  if (screenX !== undefined && screenY !== undefined) {
    state.ripples.push({ x: screenX, y: screenY, r: 8, life: 0.38, maxLife: 0.38 });
  }
  addBurst(state, state.dolphin.x - 24, state.dolphin.y - 16, ['#ffffff', '#a5f3fc', '#fde68a'], 10, 145, 3.6);
  return true;
}

export function applyCloudBounce(state: GameState, cloud: CloudPlatform): void {
  const superBounce = state.diving;
  state.diving = false;
  cloud.cooldown = 0.35;
  cloud.squish = 1;
  state.dolphin.y = cloud.y + 26;
  state.dolphin.vy = Math.max(state.dolphin.vy, superBounce ? 700 : 540);
  state.dolphin.vx = Math.max(295, Math.min(590, state.dolphin.vx + (superBounce ? 62 : 34)));
  state.dolphin.squash = superBounce ? 0.72 : 0.78;
  state.boostAnimTimer = 0.42;
  state.comboCount += 1;
  state.runBounces += 1;
  state.comboTimer = 3.4;
  if (state.comboCount > state.save.bestCombo) state.save.bestCombo = state.comboCount;

  if (cloud.fragile) {
    cloud.broken = true;
    for (let i = 0; i < 7; i += 1) {
      state.cloudShards.push({
        x: cloud.x + (i - 3) * 10,
        y: cloud.y,
        vx: (i - 3) * 42 + (Math.random() - 0.5) * 28,
        vy: 60 + Math.random() * 120,
        r: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
        color: i % 2 === 0 ? '#e0e7ff' : '#c4b5fd',
        life: 0.7 + Math.random() * 0.35,
        maxLife: 1.05,
      });
    }
    addBurst(state, cloud.x, cloud.y + 10, ['#ffffff', '#e9d5ff', '#d8b4fe'], 18, 190, 4.2);
  }

  const mult = Math.min(5, 1 + Math.floor(state.comboCount / 3));
  if (state.mode === 'playing') {
    state.score += (superBounce ? 55 : 40) * mult;
    state.runCoins += superBounce ? 2 : 1;
    state.save.coins += superBounce ? 2 : 1;
    addPopup(
      state,
      cloud.x,
      cloud.y + 42,
      superBounce ? 'SUPER QUICADA!' : state.comboCount >= 3 ? `BOUNCE x${mult}!` : 'BOUNCE!',
      superBounce ? '#fde047' : '#ffffff',
    );
    updateMissionProgress(state, { type: 'bounce' });
    updateMissionProgress(state, { type: 'combo', count: state.comboCount });
    checkAchievements(state);
  }
  addBurst(
    state,
    cloud.x,
    cloud.y + 12,
    superBounce ? ['#fde047', '#ffffff', '#38bdf8'] : ['#ffffff', '#fce7f3', '#e0f2fe'],
    superBounce ? 16 : 12,
    165,
    4,
  );
}

export function applyTurboRing(state: GameState, ring: TurboRing): void {
  ring.used = true;
  state.diving = false;
  state.runRings += 1;
  state.dolphin.vx = Math.max(360, Math.min(700, state.dolphin.vx + 145));
  state.dolphin.vy = Math.max(state.dolphin.vy + 240, 610);
  state.dolphin.squash = 1.28;
  state.boostAnimTimer = 0.48;
  state.boostInvulnTimer = Math.max(state.boostInvulnTimer, 0.30);
  state.score += 55;
  state.runCoins += 2;
  state.save.coins += 2;
  addBurst(state, ring.x, ring.y, ['#22d3ee', '#fde047', '#ffffff'], 16, 210, 4.2);
  addPopup(state, ring.x, ring.y + 38, 'ANEL TURBO!', '#22d3ee');
  updateMissionProgress(state, { type: 'ring' });
}

export function applyBoostObject(state: GameState, obj: BoostObject): void {
  const cfg = BOOST_CONFIGS[obj.kind];
  state.diving = false;
  obj.cooldown = 0.5;
  obj.used = obj.kind !== 'trampoline';
  state.dolphin.vx = Math.max(330, Math.min(760, state.dolphin.vx + cfg.vxAdd));
  state.dolphin.vy = Math.max(state.dolphin.vy, cfg.vyLaunch);
  state.dolphin.squash = 1.32;
  state.boostAnimTimer = 0.5;
  state.boostInvulnTimer = Math.max(state.boostInvulnTimer, 0.30);
  if (obj.kind === 'golden_toilet' || obj.kind === 'rocket' || obj.kind === 'flying_moto') {
    state.hitstopTimer = 0.042;
  }
  const { title, mult } = registerComboHit(state, obj.kind);
  if (state.comboCount > state.save.bestCombo) state.save.bestCombo = state.comboCount;
  state.score += cfg.score * mult;
  state.runCoins += cfg.coins;
  state.save.coins += cfg.coins;
  state.shakeTimer = 0.2;
  updateMissionProgress(state, { type: 'combo', count: state.comboCount });
  checkAchievements(state);
  addBurst(state, obj.x, obj.y, [cfg.color, '#ffffff', '#fde047'], 18, 230, 4.4);
  if (obj.kind === 'lips') {
    addBurst(state, obj.x, obj.y, ['#fb7185', '#f43f5e', '#fecdd3', '#ffffff'], 16, 200, 4.6);
  } else if (obj.kind === 'golden_toilet') {
    addBurst(state, obj.x, obj.y - 6, ['#22d3ee', '#7dd3fc', '#ffffff'], 20, 250, 4.6);
  }
  addPopup(state, obj.x, obj.y + 44, title, cfg.color);
}

export function collectDonut(state: GameState, item: DonutItem): DonutItem['kind'] {
  item.collected = true;
  state.eatTimer = 0.36;
  if (item.kind === 'rainbow') {
    state.hitstopTimer = 0.038;
    state.donuts += 3;
    state.runDonuts += 3;
    state.runRainbows += 1;
    state.save.totalDonuts += 3;
    state.score += 220;
    state.runCoins += 5;
    state.save.coins += 5;
    state.rushMax = 4.0 + state.save.upgrades.rushDuration * 1.0;
    state.rushTimer = state.rushMax;
    state.diving = false;
    state.dolphin.vx = Math.max(state.dolphin.vx, 540);
    state.dolphin.vy = Math.max(state.dolphin.vy, 320);
    state.dolphin.squash = 1.3;
    updateMissionProgress(state, { type: 'rainbow' });
    updateMissionProgress(state, { type: 'donut', count: 3 });
    checkAchievements(state);
    addBurst(state, item.x, item.y, RAINBOW, 26, 260, 4.8);
    addPopup(state, item.x + 18, item.y + 46, 'SUGAR RUSH!', '#ffe66d');
    return 'rainbow';
  }
  if (item.kind === 'pile') {
    state.hitstopTimer = 0.038;
    state.donuts += 4;
    state.runDonuts += 4;
    state.save.totalDonuts += 4;
    state.score += 180;
    state.runCoins += 6;
    state.save.coins += 6;
    updateMissionProgress(state, { type: 'donut', count: 4 });
    checkAchievements(state);
    addBurst(state, item.x, item.y, ['#fde047', '#ff69b4', '#ffffff'], 24, 260, 4.5);
    addPopup(state, item.x, item.y + 48, 'CHUVA DE ROSQUINHAS!', '#fde047');
    for (let i = 0; i < 10; i += 1) {
      const ang = -0.3 + (i / 9) * (Math.PI + 0.6);
      const speed = 135 + Math.random() * 135;
      state.entitySeq += 1;
      state.items.push({
        id: state.entitySeq,
        x: item.x + Math.cos(ang) * 24,
        y: item.y + Math.sin(ang) * 24 + 18,
        vx: Math.cos(ang) * speed + state.dolphin.vx * 0.55,
        vy: Math.abs(Math.sin(ang)) * speed + 185,
        kind: i % 4 === 0 ? 'gold' : 'pink',
        phase: i * 0.4,
        collected: false,
        gravityBound: true,
      });
    }
    return 'pile';
  }
  if (item.kind === 'gold') {
    state.donuts += 2;
    state.runDonuts += 2;
    state.save.totalDonuts += 2;
    state.score += 75;
    state.runCoins += 3;
    state.save.coins += 3;
    updateMissionProgress(state, { type: 'donut', count: 2 });
    checkAchievements(state);
    addBurst(state, item.x, item.y, ['#fde047', '#ffffff', '#f59e0b'], 12, 165, 3.6);
    if (state.mode === 'playing' || state.mode === 'underwater') {
      addPopup(state, item.x, item.y + 28, '+2 🪙+3', '#fde047');
    }
    return 'gold';
  }
  state.donuts += 1;
  state.runDonuts += 1;
  state.save.totalDonuts += 1;
  state.score += 25;
  state.runCoins += 1;
  state.save.coins += 1;
  updateMissionProgress(state, { type: 'donut', count: 1 });
  checkAchievements(state);
  addBurst(state, item.x, item.y, SPRINKLES, 10, 145, 3.2);
  if (state.mode === 'playing' || state.mode === 'underwater') {
    addPopup(state, item.x, item.y + 24, '+1', '#ff99c8');
  }
  return 'pink';
}

export function applyHazardHit(state: GameState, hazard: HazardItem): boolean {
  if (state.rushTimer > 0 || state.boostInvulnTimer > 0) {
    hazard.hit = true;
    state.score += 90;
    addBurst(state, hazard.x, hazard.y, RAINBOW, 16, 200, 4.0);
    addPopup(state, hazard.x, hazard.y + 30, 'SMASH!', '#fde047');
    return false;
  }
  hazard.cooldown = 0.85;
  hazard.hit = hazard.kind !== 'thunder' && hazard.kind !== 'ufo';
  state.comboCount = 0;
  state.comboChain = [];
  state.comboWords = [];
  state.comboTimer = 0;
  state.zapTimer = 0.65;
  state.hitstopTimer = 0.045;
  state.shakeTimer = 0.3;

  const diffCfg = DIFFICULTY_CONFIG[state.difficulty];
  const heavy = ['mine', 'tnt', 'asteroid', 'plant'].includes(hazard.kind);
  const drain = Math.min(
    state.donuts,
    diffCfg.hazardDonutDrain + (heavy && state.difficulty !== 'normal' ? 1 : 0),
  );
  state.donuts -= drain;
  const drainTag = drain > 0 ? ` -${drain}🍩` : '';

  switch (hazard.kind) {
    case 'seagull':
      state.dolphin.vx = Math.max(195, state.dolphin.vx * 0.78);
      state.dolphin.vy = -120;
      state.crowBlindTimer = 1.1;
      addBurst(state, hazard.x, hazard.y, ['#ffffff', '#cbd5e1', '#fbbf24'], 14, 175, 3.8);
      addPopup(state, hazard.x, hazard.y + 30, `GAIVOTA!${drainTag}`, '#f8fafc');
      break;
    case 'plant':
      state.dolphin.vx = Math.max(180, state.dolphin.vx * 0.62);
      state.dolphin.vy = -240;
      addBurst(state, hazard.x, hazard.y, ['#4ade80', '#ef4444', '#fde047'], 16, 195, 4.2);
      addPopup(state, hazard.x, hazard.y + 30, `MORDIDA!${drainTag}`, '#4ade80');
      break;
    case 'mine':
      state.dolphin.vx = Math.max(185, state.dolphin.vx * 0.65);
      state.dolphin.vy = -260;
      addBurst(state, hazard.x, hazard.y, ['#fb923c', '#ef4444', '#94a3b8'], 18, 220, 4.4);
      addPopup(state, hazard.x, hazard.y + 30, `MINA!${drainTag}`, '#fb923c');
      break;
    case 'tnt':
      state.dolphin.vy = -340;
      state.dolphin.vx = Math.max(195, state.dolphin.vx * 0.7);
      addBurst(state, hazard.x, hazard.y, ['#fde047', '#fb923c', '#ef4444', '#ffffff'], 22, 240, 4.8);
      addPopup(state, hazard.x, hazard.y + 34, `BOOM!${drainTag}`, '#fb923c');
      break;
    case 'drone':
      state.dolphin.vx = Math.max(185, state.dolphin.vx * 0.6);
      state.dolphin.vy = -180;
      addBurst(state, hazard.x, hazard.y, ['#38bdf8', '#fde047', '#475569'], 16, 190, 4.0);
      addPopup(state, hazard.x, hazard.y + 30, `DRONE!${drainTag}`, '#7dd3fc');
      break;
    case 'plasma':
      state.dolphin.vy = -280;
      state.dolphin.vx = Math.max(185, state.dolphin.vx * 0.62);
      addBurst(state, hazard.x, hazard.y, ['#e879f9', '#a855f7', '#ffffff'], 20, 230, 4.6);
      addPopup(state, hazard.x, hazard.y + 32, `PLASMA!${drainTag}`, '#e879f9');
      break;
    case 'ufo':
      state.dolphin.vx = Math.max(170, state.dolphin.vx * 0.48);
      state.ufoGlowTimer = 1.6;
      addBurst(state, hazard.x, hazard.y, ['#4ade80', '#22d3ee', '#fef08a'], 18, 200, 4.2);
      addPopup(state, hazard.x, hazard.y + 32, `ABDUZIDO!${drainTag}`, '#4ade80');
      break;
    case 'asteroid':
      state.dolphin.vy = -350;
      state.dolphin.vx = Math.max(185, state.dolphin.vx * 0.72);
      addBurst(state, hazard.x, hazard.y, ['#f97316', '#fde047', '#78350f'], 22, 240, 4.8);
      addPopup(state, hazard.x, hazard.y + 32, `METEORO!${drainTag}`, '#fb923c');
      break;
    case 'jellyfish':
      state.dolphin.vy = -220;
      state.dolphin.vx = Math.max(190, state.dolphin.vx * 0.66);
      addBurst(state, hazard.x, hazard.y, ['#f472b6', '#22d3ee', '#c084fc'], 18, 200, 4.2);
      addPopup(state, hazard.x, hazard.y + 32, `CHOQUE CÓSMICO!${drainTag}`, '#f472b6');
      break;
    case 'thunder':
    default:
      state.dolphin.vy = -250;
      addBurst(state, hazard.x, hazard.y, ['#fde047', '#67e8f9', '#c084fc'], 16, 190, 3.8);
      addPopup(state, hazard.x, hazard.y + 30, `ZAP!${drainTag}`, '#fde047');
      break;
  }
  return true;
}

export function enterUnderwaterRescue(state: GameState): void {
  state.mode = 'underwater';
  state.diving = false;
  state.underwaterUsed = true;
  state.underwaterTimer = 0;
  state.donuts += 5;
  state.dolphin.y = -110;
  state.dolphin.vy = 0;
  state.dolphin.vx = Math.max(420, state.dolphin.vx * 0.85);
  spawnUnderwaterRun(state);
  checkAchievements(state);
  addBurst(state, state.dolphin.x, 0, ['#ffffff', '#7dd3fc', '#22d3ee'], 20, 220, 4.5);
  addPopup(state, state.dolphin.x + 28, -50, 'SNORKEL! +5 🍩', '#22d3ee');
}

export function finishRun(state: GameState): void {
  state.mode = 'gameover';
  state.diving = false;
  state.dolphin.y = 0;
  state.dolphin.vy = 0;
  const distM = worldXToMeters(state.dolphin.x);
  const altM = Math.round(state.maxAltitudeM);
  const sc = Math.floor(state.score);
  const maxZoneId = getZoneForY(state.maxAltitudeM * 4).id;
  state.save.totalRuns += 1;
  if (altM > state.save.bestAltitudeM) state.save.bestAltitudeM = altM;
  if (distM > state.save.bestDistanceM) state.save.bestDistanceM = distM;
  if (sc > state.save.bestScore) state.save.bestScore = sc;
  if (ZONE_RANK[maxZoneId] > ZONE_RANK[state.save.highestZone]) {
    state.save.highestZone = maxZoneId;
  }
  const dateStr = new Date().toLocaleDateString('pt-BR');
  state.save.topRuns = [
    ...state.save.topRuns,
    { score: sc, altitudeM: altM, distanceM: distM, zone: maxZoneId, date: dateStr, difficulty: state.difficulty },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  checkAchievements(state);
  persistSave(state.save);
}

export function stepWorld(
  state: GameState,
  dt: number,
  onSfx?: (sfx: SfxType) => void,
): void {
  if (state.paused) return;
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }
  const diffCfg = DIFFICULTY_CONFIG[state.difficulty];
  const distSpeedMult = 1 + Math.min(0.6, (state.worldDistance / 400) * diffCfg.speedScaleRate);

  state.time += dt;
  const d = state.dolphin;
  const launching = state.mode === 'launching';
  const playing = state.mode === 'playing';
  const underwater = state.mode === 'underwater';
  const title = state.mode === 'title';
  const rushing = state.rushTimer > 0;

  if (state.rushTimer > 0) state.rushTimer = Math.max(0, state.rushTimer - dt);
  if (state.boostInvulnTimer > 0) state.boostInvulnTimer = Math.max(0, state.boostInvulnTimer - dt);
  if (state.eatTimer > 0) state.eatTimer = Math.max(0, state.eatTimer - dt);
  if (state.boostAnimTimer > 0) state.boostAnimTimer = Math.max(0, state.boostAnimTimer - dt);
  if (state.zapTimer > 0) state.zapTimer = Math.max(0, state.zapTimer - dt);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.crowBlindTimer > 0) state.crowBlindTimer = Math.max(0, state.crowBlindTimer - dt);
  if (state.ufoGlowTimer > 0) state.ufoGlowTimer = Math.max(0, state.ufoGlowTimer - dt);
  if (state.zoneBannerTimer > 0) state.zoneBannerTimer = Math.max(0, state.zoneBannerTimer - dt);
  if (state.missionBannerTimer > 0) state.missionBannerTimer = Math.max(0, state.missionBannerTimer - dt);
  if (state.comboTitleTimer > 0) state.comboTitleTimer = Math.max(0, state.comboTitleTimer - dt);
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) {
      state.comboCount = 0;
      state.comboChain = [];
      state.comboWords = [];
    }
  }

  if (launching) {
    state.launchPhase += dt * 2.9;
    d.y = 18 + Math.sin(state.time * 4) * 8;
    d.angle = -0.82 - Math.sin(state.launchPhase) * 0.16;
  } else if (state.mode !== 'gameover') {
    if (underwater) {
      state.underwaterTimer += dt;
      d.vx = Math.max(400, d.vx);
      const targetY = -125 + Math.sin(state.time * 4.2) * 28;
      d.vy += (targetY - d.y) * 8 * dt;
      d.vy *= Math.pow(0.08, dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      if (d.x >= state.geyserX || state.underwaterTimer > 4.2) {
        state.mode = 'playing';
        d.y = 30;
        d.vx = 480;
        d.vy = 860;
        addBurst(state, d.x, 0, ['#ffffff', '#22d3ee', '#7dd3fc'], 26, 260, 5.2);
        addPopup(state, d.x + 24, 96, 'GÊISER TURBO!', '#22d3ee');
        onSfx?.('geyser');
      }
    } else if (title) {
      d.vx = 250;
      const targetY = 480 + Math.sin(state.time * 1.1) * 220;
      d.vy = (targetY - d.y) * 2.2;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    } else if (rushing) {
      const targetVx = 540;
      const targetVy = 320 + Math.sin(state.time * 6.5) * 90;
      d.vx += (targetVx - d.vx) * Math.min(1, dt * 6);
      d.vy += (targetVy - d.vy) * Math.min(1, dt * 6);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      state.score += 110 * dt;
      if (Math.random() < 0.85) {
        state.particles.push({
          x: d.x - 32,
          y: d.y + (Math.random() - 0.5) * 32,
          vx: -120 - Math.random() * 80,
          vy: (Math.random() - 0.5) * 90,
          size: 3.5 + Math.random() * 4,
          color: RAINBOW[Math.floor(Math.random() * RAINBOW.length)],
          life: 0.45,
          maxLife: 0.45,
          glow: true,
        });
      }
    } else {
      const zone = getZoneForY(d.y);
      d.vy -= zone.gravity * diffCfg.gravityMult * dt;
      if (state.diving) {
        d.vy -= 1480 * dt;
        d.vx = Math.min(620, d.vx + 35 * dt);
      } else {
        d.vx = Math.max(205 * distSpeedMult, d.vx - 26 * dt);
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      state.score += (Math.max(0, d.vx) * 0.02 + Math.max(0, d.vy) * 0.015) * diffCfg.scoreMult * dt;
    }

    state.worldDistance = worldXToMeters(d.x);
    state.altitudeM = worldYToMeters(d.y);
    if (playing && state.altitudeM > state.maxAltitudeM) {
      state.maxAltitudeM = state.altitudeM;
    }
    const newZone = getZoneForY(d.y);
    if (playing && newZone.id !== state.zoneId) {
      const advanced = ZONE_RANK[newZone.id] > ZONE_RANK[state.zoneId];
      state.zoneId = newZone.id;
      if (advanced) {
        state.zoneBannerText = `ZONA: ${newZone.label.toUpperCase()}!`;
        state.zoneBannerTimer = 2.2;
        if (ZONE_RANK[newZone.id] > ZONE_RANK[state.save.highestZone]) {
          state.save.highestZone = newZone.id;
        }
        updateMissionProgress(state, { type: 'zone', zoneId: newZone.id });
        checkAchievements(state);
        onSfx?.('zoneUp');
      }
    }

    const targetAng = Math.max(-0.95, Math.min(0.95, Math.atan2(-d.vy, Math.max(100, d.vx)) * 0.65));
    d.angle += (targetAng - d.angle) * Math.min(1, dt * 11);
    d.squash += (1 - d.squash) * Math.min(1, dt * 9);

    d.trail.unshift({
      x: d.x - Math.cos(d.angle) * 38,
      y: d.y + Math.sin(d.angle) * 38,
    });
    const maxTrail = rushing ? 32 : 16;
    while (d.trail.length > maxTrail) d.trail.pop();

    if (playing && d.y <= 0 && d.vy < 0) {
      if (state.save.upgrades.snorkel > 0 && !state.underwaterUsed) {
        enterUnderwaterRescue(state);
        onSfx?.('splash');
      } else {
        addBurst(state, d.x, 8, ['#ffffff', '#7dd3fc', '#38bdf8'], 24, 240, 5);
        finishRun(state);
        onSfx?.('splash');
      }
    }
  }

  ensureChunks(state);
  updateCamera(state.camera, d, state.mode === 'underwater', dt);

  for (const c of state.clouds) {
    if (c.broken) continue;
    if (c.moveAmp && c.moveAmp > 0) {
      c.x = c.baseX + Math.sin(state.time * (c.moveSpeed ?? 1.5) + c.phase) * c.moveAmp;
    }
    c.y = c.baseY + Math.sin(state.time * 1.9 + c.phase) * 7;
    if (c.squish > 0) c.squish = Math.max(0, c.squish - dt * 4.2);
    if (c.cooldown > 0) c.cooldown -= dt;

    if (playing && c.cooldown <= 0 && d.vy <= 80) {
      const dx = Math.abs(d.x - c.x);
      const dy = d.y - c.y;
      if (dx < c.w * 0.43 && dy > -12 && dy < 34) {
        applyCloudBounce(state, c);
        onSfx?.('bounce');
      }
    }
  }

  for (const rg of state.rings) {
    if (playing && !rg.used) {
      if (Math.hypot(d.x - rg.x, d.y - rg.y) < rg.r + 28) {
        applyTurboRing(state, rg);
        onSfx?.('combo');
      }
    }
  }

  for (const b of state.boosts) {
    b.y = b.baseY + Math.sin(state.time * 2.5 + b.phase) * 10;
    if (b.cooldown > 0) b.cooldown -= dt;
    if (playing && !b.used && b.cooldown <= 0) {
      if (Math.abs(d.x - b.x) < b.w * 0.55 + 24 && Math.abs(d.y - b.y) < 44) {
        applyBoostObject(state, b);
        onSfx?.(state.comboCount >= 2 ? 'combo' : 'bounce');
      }
    }
  }

  // Per-world hazard movement patterns
  for (const hz of state.hazards) {
    hz.y = hz.baseY + Math.sin(state.time * 2.4 + hz.phase) * (hz.kind === 'seagull' || hz.kind === 'jellyfish' ? 22 : 10);
    if (hz.kind === 'seagull') {
      hz.x -= 105 * distSpeedMult * dt;
      hz.baseY += Math.sign(d.y - hz.baseY) * 28 * dt;
    } else if (hz.kind === 'drone') {
      hz.x -= 135 * distSpeedMult * dt;
      hz.baseY += Math.sign(d.y - hz.baseY) * 28 * dt;
    } else if (hz.kind === 'asteroid') {
      hz.x -= 130 * distSpeedMult * dt;
      hz.baseY -= 95 * dt;
    }
    if (hz.cooldown > 0) hz.cooldown -= dt;

    const thunderActive = hz.kind !== 'thunder' || Math.sin(state.time * 3.2 + hz.phase) > -0.25;
    if ((playing || underwater) && !hz.hit && hz.cooldown <= 0 && thunderActive) {
      if (Math.abs(d.x - hz.x) < hz.w * 0.42 + 18 && Math.abs(d.y - hz.y) < 30) {
        const damaged = applyHazardHit(state, hz);
        if (damaged) onSfx?.(hz.kind === 'tnt' || hz.kind === 'mine' || hz.kind === 'asteroid' ? 'boom' : 'zap');
        else onSfx?.('bounce');
      }
    }
  }

  const magnetBase = 32 + (state.save.upgrades.magnet - 1) * 32;
  const magnetRange = rushing ? 240 + magnetBase : magnetBase;
  for (const it of state.items) {
    if (it.collected) continue;
    if (it.gravityBound) {
      it.vy -= 480 * dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
    }
    const iy = it.y + Math.sin(state.time * 3.4 + it.phase) * (it.gravityBound ? 0 : 7);

    if ((playing || underwater) && magnetRange > 32) {
      const dx = d.x - it.x;
      const dy = d.y - iy;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRange && dist > 1) {
        const pull = rushing ? 620 : 350;
        it.x += (dx / dist) * pull * dt;
        it.y += (dy / dist) * pull * dt;
      }
    }

    if ((playing || underwater) && Math.hypot(d.x - it.x, d.y - iy) < (rushing ? 52 : 36)) {
      const kind = collectDonut(state, it);
      onSfx?.(kind === 'rainbow' ? 'rush' : kind === 'pile' ? 'pile' : 'donut');
    }
  }

  if (playing && getNarwhalMood(state) === 'scared' && Math.random() < dt * 11) {
    state.particles.push({
      x: d.x + 8,
      y: d.y + 18,
      vx: -30 - Math.random() * 35,
      vy: 65 + Math.random() * 45,
      size: 2.6 + Math.random() * 1.8,
      color: Math.random() < 0.5 ? '#e0f2fe' : '#7dd3fc',
      life: 0.38,
      maxLife: 0.38,
      glow: true,
    });
  }

  for (const s of state.cloudShards) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy -= 520 * dt;
    s.rot += s.vrot * dt;
    s.life -= dt;
  }
  state.cloudShards = state.cloudShards.filter((s) => s.life > 0);

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 180 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  for (const pop of state.popups) {
    pop.y += 52 * dt;
    pop.life -= dt;
  }
  state.popups = state.popups.filter((pop) => pop.life > 0);

  for (const rp of state.ripples) {
    rp.r += 110 * dt;
    rp.life -= dt;
  }
  state.ripples = state.ripples.filter((rp) => rp.life > 0);

  if (title && d.y < 140) d.y = 140;
  void LOGICAL_H;
}
