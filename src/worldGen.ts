import { BOOST_CONFIGS } from './combos.ts';
import type { BoostKind, GameState, HazardKind } from './types.ts';
import { DIFFICULTY_CONFIG } from './zones.ts';

export const CHUNK_W = 620;
export const BAND_H = 430;

interface Pos {
  x: number;
  y: number;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextId(state: GameState): number {
  state.entitySeq += 1;
  return state.entitySeq;
}

function isClear(x: number, y: number, list: readonly Pos[], minDist: number): boolean {
  const minD2 = minDist * minDist;
  for (let i = 0; i < list.length; i += 1) {
    const dx = x - list[i].x;
    const dy = y - list[i].y;
    if (dx * dx + dy * dy < minD2) return false;
  }
  return true;
}

function inLaunchCorridor(x: number, y: number, list: readonly Pos[]): boolean {
  for (let i = 0; i < list.length; i += 1) {
    const dx = x - list[i].x;
    const dy = y - list[i].y;
    if (dx >= 25 && dx <= 195 && dy >= 15 && dy <= 175) return true;
  }
  return false;
}

function tryPlace(
  attempts: number,
  sample: () => Pos,
  check: (x: number, y: number) => boolean,
): Pos | null {
  for (let i = 0; i < attempts; i += 1) {
    const p = sample();
    if (check(p.x, p.y)) return p;
  }
  return null;
}

export function getHazardPoolForY(y: number): readonly HazardKind[] {
  if (y < 3200) return ['seagull', 'plant'];
  if (y < 7600) return ['plant', 'thunder', 'tnt'];
  if (y < 13200) return ['thunder', 'tnt', 'drone'];
  if (y < 20400) return ['drone', 'plasma'];
  if (y < 29600) return ['ufo', 'asteroid'];
  return ['jellyfish', 'asteroid'];
}

function getHazardWidth(kind: HazardKind): number {
  switch (kind) {
    case 'thunder':
      return 74;
    case 'plant':
      return 50;
    case 'drone':
    case 'ufo':
    case 'seagull':
      return 56;
    case 'jellyfish':
    case 'plasma':
      return 54;
    case 'asteroid':
    case 'mine':
      return 50;
    case 'tnt':
    default:
      return 48;
  }
}

function generateChunk(state: GameState, cx: number, by: number): void {
  const key = `${cx}:${by}`;
  if (state.generatedChunks.has(key)) return;
  state.generatedChunks.add(key);

  const diff = DIFFICULTY_CONFIG[state.difficulty];
  const rng = seededRand(Math.imul(cx + 1, 73856093) ^ Math.imul(by + 1, 19349663) ^ state.runSeed);
  const x0 = cx * CHUNK_W;
  const y0 = Math.max(95, by * BAND_H + 50);
  const isOpening = cx <= 3 && by <= 1;

  // 1) Compact bouncy clouds (min 140px apart, friendlier opening runway across all difficulties)
  const cloudCount = isOpening ? (by === 0 ? 3 : 2) : state.difficulty === 'normal' && rng() < 0.35 ? 2 : 1;
  const altShrink = Math.max(0.80, 1 - Math.min(20, by) * 0.012);
  const variant: 0 | 1 | 2 = y0 >= 7600 && y0 < 13200 ? 1 : y0 >= 13200 ? 2 : 0;
  let firstCloud: Pos | null = null;
  for (let i = 0; i < cloudCount; i += 1) {
    const pos = tryPlace(
      8,
      () => ({
        x: x0 + 70 + i * (CHUNK_W / cloudCount) + rng() * Math.max(90, CHUNK_W / cloudCount - 110),
        y: y0 + 25 + rng() * (BAND_H - 130),
      }),
      (wx, wy) =>
        !(cx === 0 && by === 0 && wx < 290) &&
        isClear(wx, wy, state.clouds, 140) &&
        isClear(wx, wy, state.hazards, 145),
    );
    if (!pos) continue;
    if (!firstCloud) firstCloud = pos;
    const rawW = (66 + rng() * 18) * diff.cloudScale * altShrink;
    const w = isOpening ? Math.min(89, Math.max(76, rawW)) : rawW;
    state.clouds.push({
      id: nextId(state),
      x: pos.x,
      y: pos.y,
      baseX: pos.x,
      baseY: pos.y,
      w,
      variant,
      phase: rng() * Math.PI * 2,
      squish: 0,
      cooldown: 0,
      fragile: !isOpening && by >= 1 && rng() < diff.cloudFragileChance,
      moveAmp: !isOpening && by >= 1 && rng() < diff.cloudMoveChance ? 32 + rng() * 34 : 0,
      moveSpeed: 1.4 + rng() * 1.1,
    });
  }

  // 2) Turbo Rings (by >= 1, min 115px from clouds & rings)
  if (by >= 1 && rng() < 0.26) {
    const pos = tryPlace(
      8,
      () => ({
        x: x0 + 110 + rng() * (CHUNK_W - 220),
        y: y0 + 80 + rng() * (BAND_H - 160),
      }),
      (wx, wy) =>
        isClear(wx, wy, state.clouds, 115) &&
        isClear(wx, wy, state.rings, 115) &&
        isClear(wx, wy, state.hazards, 145),
    );
    if (pos) {
      state.rings.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        r: 36,
        used: false,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // 3) Crazy Combo Boost Objects (min 115px from clouds, rings & boosts)
  const unlocked = state.save.unlockedBoosts;
  const boostChance = isOpening ? 0.55 : by >= 1 ? 0.40 : 0.30;
  if (unlocked.length > 0 && cx >= 0 && rng() < boostChance) {
    const pos = tryPlace(
      8,
      () => ({
        x: x0 + 120 + rng() * (CHUNK_W - 240),
        y: y0 + 80 + rng() * (BAND_H - 160),
      }),
      (wx, wy) =>
        isClear(wx, wy, state.clouds, 115) &&
        isClear(wx, wy, state.rings, 115) &&
        isClear(wx, wy, state.boosts, 115) &&
        isClear(wx, wy, state.hazards, 145),
    );
    if (pos) {
      const kind: BoostKind = unlocked[Math.floor(rng() * unlocked.length)];
      const cfg = BOOST_CONFIGS[kind];
      state.boosts.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        baseY: pos.y,
        w: cfg.width,
        kind,
        phase: rng() * Math.PI * 2,
        cooldown: 0,
        used: false,
      });
    }
  }

  // 4) World-exclusive Hazards strictly clear of clouds/boosts/rings (145px), hazards (170px), and launch corridors!
  const hazardClear = (wx: number, wy: number): boolean =>
    isClear(wx, wy, state.clouds, 145) &&
    isClear(wx, wy, state.boosts, 145) &&
    isClear(wx, wy, state.rings, 145) &&
    isClear(wx, wy, state.hazards, 170) &&
    !inLaunchCorridor(wx, wy, state.boosts) &&
    !inLaunchCorridor(wx, wy, state.rings);

  const hazardChance = Math.min(
    0.88,
    (0.42 + by * 0.06 + Math.min(0.18, cx * 0.015)) * diff.hazardRateMult,
  );
  // Zero hazards for first ~125m (cx <= 1) across ALL difficulties; gentle ramp at cx === 2
  const openingHazMult = cx === 2 ? 0.50 : 1.0;
  if (cx >= 2 && rng() < hazardChance * openingHazMult) {
    const pos = tryPlace(
      8,
      () => ({
        x: x0 + 130 + rng() * (CHUNK_W - 220),
        y: y0 + 80 + rng() * (BAND_H - 160),
      }),
      hazardClear,
    );
    if (pos) {
      const pool = getHazardPoolForY(pos.y);
      const kind = pool[Math.floor(rng() * pool.length)];
      state.hazards.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        baseY: pos.y,
        w: getHazardWidth(kind),
        kind,
        phase: rng() * Math.PI * 2,
        cooldown: 0,
        hit: false,
      });
    }
  }
  if (cx >= 2 && (cx >= 3 || by >= 2) && rng() < Math.min(0.55, 0.22 * diff.hazardRateMult)) {
    const pos = tryPlace(
      8,
      () => ({
        x: x0 + 90 + rng() * (CHUNK_W - 180),
        y: y0 + 70 + rng() * (BAND_H - 140),
      }),
      hazardClear,
    );
    if (pos) {
      const pool = getHazardPoolForY(pos.y);
      const kind = pool[Math.floor(rng() * pool.length)];
      state.hazards.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        baseY: pos.y,
        w: getHazardWidth(kind),
        kind,
        phase: rng() * Math.PI * 2,
        cooldown: 0,
        hit: false,
      });
    }
  }

  // 5) Donuts (spawned AFTER hazards so every donut stays >= 62px clear of any hazard!)
  const arcChance = diff.donutArcChance * (by >= 3 ? 0.92 : 1.0);
  if (rng() < arcChance) {
    const arcX = x0 + 60 + rng() * (CHUNK_W - 260);
    const arcY = y0 + 45 + rng() * (BAND_H - 220);
    const slope = 0.55 + rng() * 0.45;
    const donutCount = 2 + (rng() < (state.difficulty === 'hardcore' ? 0.35 : 0.6) ? 1 : 0);
    for (let i = 0; i < donutCount; i += 1) {
      const t = donutCount > 1 ? i / (donutCount - 1) : 0.5;
      const wx = arcX + i * 66;
      const wy = arcY + i * 66 * slope + Math.sin(t * Math.PI) * 28 + (rng() - 0.5) * 40;
      if (!isClear(wx, wy, state.hazards, 62)) continue;
      const isGold = rng() < (by >= 3 ? 0.25 : 0.14);
      state.items.push({
        id: nextId(state),
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        kind: isGold ? 'gold' : 'pink',
        phase: i * 0.5 + rng(),
        collected: false,
      });
    }
  }

  // Cloud-top donut (Print 2)
  if (firstCloud && rng() < (state.difficulty === 'hardcore' ? 0.35 : 0.55)) {
    const wx = firstCloud.x;
    const wy = firstCloud.y + 36;
    if (isClear(wx, wy, state.hazards, 62)) {
      state.items.push({
        id: nextId(state),
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        kind: rng() < 0.2 ? 'gold' : 'pink',
        phase: rng() * Math.PI * 2,
        collected: false,
      });
    }
  }

  // Open-sky scattered solo donuts
  const soloCount = state.difficulty === 'hardcore' ? (rng() < 0.75 ? 1 : 0) : rng() < 0.55 ? 2 : 1;
  for (let i = 0; i < soloCount; i += 1) {
    const wx = x0 + 50 + rng() * (CHUNK_W - 100);
    const wy = y0 + 35 + rng() * (BAND_H - 70);
    if (!isClear(wx, wy, state.hazards, 62)) continue;
    state.items.push({
      id: nextId(state),
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      kind: rng() < (by >= 3 ? 0.22 : 0.12) ? 'gold' : 'pink',
      phase: rng() * Math.PI * 2,
      collected: false,
    });
  }

  // Rare Rainbow Donut & Donut Pile (kept >= 62px from hazards)
  if (cx >= 2 && rng() < 0.065) {
    const pos = tryPlace(
      6,
      () => ({
        x: x0 + 160 + rng() * (CHUNK_W - 260),
        y: y0 + 110 + rng() * (BAND_H - 220),
      }),
      (wx, wy) => isClear(wx, wy, state.hazards, 62),
    );
    if (pos) {
      state.items.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        kind: 'rainbow',
        phase: rng() * Math.PI * 2,
        collected: false,
      });
    }
  } else if (cx >= 2 && rng() < 0.055) {
    const pos = tryPlace(
      6,
      () => ({
        x: x0 + 160 + rng() * (CHUNK_W - 260),
        y: y0 + 110 + rng() * (BAND_H - 220),
      }),
      (wx, wy) => isClear(wx, wy, state.hazards, 62),
    );
    if (pos) {
      state.items.push({
        id: nextId(state),
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        kind: 'pile',
        phase: rng() * Math.PI * 2,
        collected: false,
      });
    }
  }
}

export function ensureChunks(state: GameState): void {
  const curChunk = Math.max(0, Math.floor(state.dolphin.x / CHUNK_W));
  const curBand = Math.max(0, Math.floor(state.dolphin.y / BAND_H));

  const minBand = Math.max(0, curBand - 2);
  const maxBand = curBand + 3;

  for (let cx = curChunk; cx <= curChunk + 3; cx += 1) {
    for (let by = minBand; by <= maxBand; by += 1) {
      generateChunk(state, cx, by);
    }
  }

  const minX = state.camera.x - 1000;
  const maxX = state.dolphin.x + CHUNK_W * 4.5;
  const pruneMinY = Math.max(-350, (curBand - 5) * BAND_H);
  const pruneMaxY = (curBand + 5) * BAND_H;

  state.clouds = state.clouds.filter(
    (c) => !c.broken && c.x > minX && c.x < maxX && c.y >= pruneMinY && c.y <= pruneMaxY,
  );
  state.items = state.items.filter(
    (it) => !it.collected && it.x > minX && it.x < maxX && it.y >= pruneMinY && it.y <= pruneMaxY,
  );
  state.rings = state.rings.filter(
    (rg) => !rg.used && rg.x > minX && rg.x < maxX && rg.y >= pruneMinY && rg.y <= pruneMaxY,
  );
  state.boosts = state.boosts.filter(
    (b) => !b.used && b.x > minX && b.x < maxX && b.y >= pruneMinY && b.y <= pruneMaxY,
  );
  state.hazards = state.hazards.filter(
    (h) => !h.hit && h.x > minX && h.x < maxX && h.y >= pruneMinY && h.y <= pruneMaxY,
  );
}

/** Spawns underwater bonus trail + 2 sea mines + geyser point during Snorkel rescue. */
export function spawnUnderwaterRun(state: GameState): void {
  const startX = state.dolphin.x + 120;
  for (let i = 0; i < 8; i += 1) {
    state.items.push({
      id: nextId(state),
      x: startX + i * 95,
      y: -125 + Math.sin(i * 0.9) * 32,
      vx: 0,
      vy: 0,
      kind: i % 3 === 0 ? 'gold' : 'pink',
      phase: i * 0.7,
      collected: false,
    });
  }
  state.hazards.push(
    { id: nextId(state), x: startX + 340, y: -155, baseY: -155, w: 50, kind: 'mine', phase: 0, cooldown: 0, hit: false },
    { id: nextId(state), x: startX + 640, y: -95, baseY: -95, w: 50, kind: 'mine', phase: 1.8, cooldown: 0, hit: false },
  );
  state.geyserX = startX + 860;
}
