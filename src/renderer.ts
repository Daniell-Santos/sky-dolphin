import { LOGICAL_H, LOGICAL_W, worldToScreen } from './camera.ts';
import { canClaimFortuneCookie } from './missions.ts';
import { getNarwhalMood } from './physics.ts';
import { DOLPHIN_COLORS } from './shop.ts';
import type {
  AssetKey,
  AssetMap,
  BoostKind,
  CameraState,
  DifficultyId,
  GameState,
  HazardKind,
  NarwhalMood,
  SkinId,
} from './types.ts';
import { DIFFICULTY_CONFIG, getZoneForY, MAX_GAUGE_Y } from './zones.ts';

const RAINBOW = ['#ff3b6b', '#ff9f1c', '#ffe66d', '#2ec4b6', '#3a86ff', '#a855f7'];
const OUT = '#261c47';

export const BUTTON_RECTS = {
  play: { x: LOGICAL_W / 2 - 96, y: 282, w: 192, h: 58 },
  shopTitle: { x: LOGICAL_W / 2 - 246, y: 288, w: 132, h: 50 },
  recordsTitle: { x: LOGICAL_W / 2 + 114, y: 288, w: 132, h: 50 },
  cookieTitle: { x: LOGICAL_W - 76, y: 284, w: 54, h: 54 },
  diffNormal: { x: LOGICAL_W / 2 - 148, y: 238, w: 94, h: 30 },
  diffHard: { x: LOGICAL_W / 2 - 47, y: 238, w: 94, h: 30 },
  diffHardcore: { x: LOGICAL_W / 2 + 54, y: 238, w: 98, h: 30 },
  retry: { x: LOGICAL_W / 2 - 224, y: 284, w: 170, h: 50 },
  shopOver: { x: LOGICAL_W / 2 - 42, y: 284, w: 112, h: 50 },
  recordsOver: { x: LOGICAL_W / 2 + 80, y: 284, w: 74, h: 50 },
  shareOver: { x: LOGICAL_W / 2 + 164, y: 284, w: 60, h: 50 },
  pause: { x: 14, y: 11, w: 42, h: 42 },
  pauseResume: { x: LOGICAL_W / 2 - 110, y: 172, w: 220, h: 46 },
  pauseHome: { x: LOGICAL_W / 2 - 110, y: 228, w: 220, h: 46 },
  mute: { x: LOGICAL_W - 304, y: 13, w: 34, h: 34 },
  music: { x: LOGICAL_W - 344, y: 13, w: 34, h: 34 },
  dive: { x: LOGICAL_W - 98, y: LOGICAL_H - 68, w: 52, h: 52 },
};

const SKIN_ASSET: Record<SkinId, AssetKey> = {
  classic: 'skin_classic',
  halloween: 'skin_halloween',
  natal: 'skin_natal',
  astronaut: 'skin_astronaut',
  pirate: 'skin_pirate',
  narwhal: 'skin_narwhal',
};

const SKIN_SHEET_ASSET: Partial<Record<SkinId, AssetKey>> = {
  classic: 'skin_classic_sheet',
  halloween: 'skin_halloween_sheet',
  natal: 'skin_natal_sheet',
  astronaut: 'skin_astronaut_sheet',
  pirate: 'skin_pirate_sheet',
  narwhal: 'skin_narwhal_sheet',
};

const MOOD_CELL: Record<NarwhalMood, [number, number]> = {
  happy: [0, 0],
  boost: [1, 0],
  eat: [2, 0],
  scared: [0, 1],
  hurt: [1, 1],
  rush: [2, 1],
};

const HAZARD_ASSET: Record<HazardKind, AssetKey> = {
  seagull: 'hz_seagull',
  mine: 'hz_mine',
  thunder: 'hz_thunder',
  tnt: 'hz_tnt',
  drone: 'hz_drone',
  plasma: 'hz_plasma',
  ufo: 'hz_ufo',
  asteroid: 'hz_asteroid',
  jellyfish: 'hz_jellyfish',
  plant: 'hz_plant',
};

const HAZARD_SHEET_ASSET: Partial<Record<HazardKind, AssetKey>> = {
  plant: 'hz_plant_sheet',
  seagull: 'hz_seagull_sheet',
  jellyfish: 'hz_jellyfish_sheet',
  thunder: 'hz_thunder_sheet',
};

const BOOST_SHEET_ASSET: Partial<Record<BoostKind, AssetKey>> = {
  monkey: 'boost_monkey_sheet',
  lips: 'boost_lips_sheet',
};

const BOOST_ASSET: Record<BoostKind, AssetKey> = {
  trampoline: 'boost_trampoline',
  balloon: 'boost_balloon',
  golden_toilet: 'boost_toilet',
  rocket: 'boost_rocket',
  flying_moto: 'boost_moto',
  pizza: 'boost_pizza',
  monkey: 'boost_monkey',
  money: 'boost_money',
  lips: 'boost_lips',
};

function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  col: number,
  row: number,
  cols: number,
  rows: number,
  dw: number,
  dh: number,
): void {
  const cw = img.naturalWidth / cols;
  const ch = img.naturalHeight / rows;
  ctx.drawImage(img, col * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
}

const CLOUD_KEYS: readonly AssetKey[] = ['cloud_1', 'cloud_2', 'cloud_3'];

const FONT_DISPLAY = "'Fredoka', 'Arial Rounded MT Bold', ui-rounded, system-ui, sans-serif";

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

function sampleSkyPalette(camY: number): { top: string; mid: string; bot: string } {
  const stops: Array<[number, [number, number, number], [number, number, number], [number, number, number]]> = [
    [-220, [2, 118, 178], [4, 78, 128], [6, 36, 68]],           // Underwater
    [0, [56, 189, 248], [135, 222, 255], [254, 240, 215]],      // Sunny Ocean/City
    [3400, [31, 200, 235], [76, 217, 245], [186, 242, 255]],    // Bright Cyan Sky
    [8200, [216, 70, 239], [232, 121, 249], [244, 114, 182]],   // Mundo Doce start
    [12600, [192, 38, 211], [236, 72, 153], [249, 168, 212]],   // Deep Mundo Doce
    [15500, [26, 27, 82], [68, 56, 152], [96, 165, 250]],       // Stratosphere Twilight
    [22500, [14, 8, 46], [42, 18, 92], [76, 29, 149]],          // Outer Space
    [31000, [20, 6, 48], [88, 28, 135], [190, 24, 93]],         // Candy Galaxy
  ];
  if (camY <= stops[0][0]) {
    const [, t, m, b] = stops[0];
    return { top: `rgb(${t})`, mid: `rgb(${m})`, bot: `rgb(${b})` };
  }
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [y0, t0, m0, b0] = stops[i];
    const [y1, t1, m1, b1] = stops[i + 1];
    if (camY <= y1) {
      const f = (camY - y0) / (y1 - y0);
      return { top: lerpRgb(t0, t1, f), mid: lerpRgb(m0, m1, f), bot: lerpRgb(b0, b1, f) };
    }
  }
  const [, t, m, b] = stops[stops.length - 1];
  return { top: `rgb(${t})`, mid: `rgb(${m})`, bot: `rgb(${b})` };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCandyButton(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  label: string,
  topCol: string,
  botCol: string,
  shadowCol: string,
  textCol = '#ffffff',
  fontSize = 18,
  pulse = 1,
): void {
  const { x, y, w, h } = rect;
  const r = h * 0.44;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(pulse, pulse);

  // Outer drop shadow
  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  roundRect(ctx, -w / 2, -h / 2 + 5, w, h, r);
  ctx.fill();

  // Bottom 3D bevel lip
  ctx.fillStyle = shadowCol;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  roundRect(ctx, -w / 2, -h / 2 + 3, w, h, r);
  ctx.fill();
  ctx.stroke();

  // Main glossy face
  const fg = ctx.createLinearGradient(0, -h / 2, 0, h / 2 - 4);
  fg.addColorStop(0, topCol);
  fg.addColorStop(1, botCol);
  ctx.fillStyle = fg;
  roundRect(ctx, -w / 2, -h / 2 - 2, w, h - 4, r);
  ctx.fill();
  ctx.stroke();

  // Top gloss shine
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  roundRect(ctx, -w / 2 + 12, -h / 2 + 3, w - 24, (h - 4) * 0.34, r * 0.6);
  ctx.fill();

  // Bold cartoon text
  ctx.font = `700 ${fontSize}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = textCol === OUT ? 'rgba(255,255,255,0.5)' : OUT;
  ctx.strokeText(label, 0, -2);
  ctx.fillStyle = textCol;
  ctx.fillText(label, 0, -2);

  ctx.restore();
}

function drawDonutPlanet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  frostColor: string,
  ringColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.24);
  // Back ring
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = r * 0.24;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  // Donut planet body
  ctx.fillStyle = '#f3b768';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = frostColor;
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.85, 0, Math.PI * 2);
  ctx.fill();
  // Hole
  ctx.fillStyle = '#2e1065';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Front ring
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = r * 0.24;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawCandySilhouettes(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  time: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fdf4ff';
  ctx.strokeStyle = '#f0abfc';
  const spanX = LOGICAL_W + 260;
  const spanY = LOGICAL_H + 220;

  for (let i = 0; i < 10; i += 1) {
    const basePx = ((i * 157 + (i % 3) * 41 - camX * (0.06 + (i % 3) * 0.025)) % spanX + spanX) % spanX - 130;
    const basePy = ((i * 119 + camY * (0.05 + (i % 2) * 0.03) + Math.sin(time * 0.8 + i) * 10) % spanY + spanY) % spanY - 110;
    const kind = i % 4;
    const s = 0.78 + (i % 3) * 0.16;
    ctx.save();
    ctx.translate(basePx, basePy);
    ctx.rotate(Math.sin(time * 0.55 + i * 1.7) * 0.18 + (i % 2 === 0 ? -0.14 : 0.14));
    ctx.scale(s, s);

    if (kind === 0) {
      // Spiral lollipop
      ctx.fillRect(-3.5, 16, 7, 40);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let t = 0; t <= Math.PI * 4.5; t += 0.25) {
        const rr = t * 1.25;
        const sx = Math.cos(t) * rr;
        const sy = Math.sin(t) * rr;
        if (t === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    } else if (kind === 1) {
      // Waffle grid
      roundRect(ctx, -20, -20, 40, 40, 9);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(192,38,211,0.55)';
      ctx.beginPath();
      ctx.moveTo(-10, -18); ctx.lineTo(-10, 18);
      ctx.moveTo(0, -18); ctx.lineTo(0, 18);
      ctx.moveTo(10, -18); ctx.lineTo(10, 18);
      ctx.moveTo(-18, -10); ctx.lineTo(18, -10);
      ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
      ctx.moveTo(-18, 10); ctx.lineTo(18, 10);
      ctx.stroke();
    } else if (kind === 2) {
      // Popsicle
      ctx.fillRect(-4, 18, 8, 22);
      ctx.beginPath();
      ctx.arc(0, -8, 16, Math.PI, 0);
      ctx.lineTo(16, 18);
      ctx.lineTo(-16, 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(192,38,211,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -4); ctx.lineTo(-6, 13);
      ctx.moveTo(6, -4); ctx.lineTo(6, 13);
      ctx.stroke();
    } else {
      // Ice cream cone
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(14, 2);
      ctx.lineTo(0, 34);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -4, 16, 0, Math.PI * 2);
      ctx.arc(-8, 1, 9, 0, Math.PI * 2);
      ctx.arc(8, 1, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawSeamlessBiomes(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetMap,
  cam: CameraState,
): void {
  const camY = cam.y;
  const camX = cam.x;

  // 1) Continuous RGB vertical gradient sky (ZERO hard edges ever!)
  const pal = sampleSkyPalette(camY);
  const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
  bg.addColorStop(0, pal.top);
  bg.addColorStop(0.55, pal.mid);
  bg.addColorStop(1, pal.bot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // 2) Bright Sun + soft beams in low/mid sky
  const sunAlpha = Math.max(0, Math.min(1, 1 - (camY - 6500) / 5000));
  if (sunAlpha > 0.02 && camY > -150) {
    ctx.save();
    ctx.globalAlpha = sunAlpha;
    const sunX = LOGICAL_W * 0.78;
    const sunY = 74 + Math.max(0, camY * 0.015);
    ctx.translate(sunX, sunY);
    ctx.rotate(state.time * 0.08);
    ctx.fillStyle = 'rgba(255, 250, 205, 0.16)';
    for (let i = 0; i < 10; i += 1) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-16, -240);
      ctx.lineTo(16, -240);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 68);
    sg.addColorStop(0, `rgba(255,252,220,${sunAlpha})`);
    sg.addColorStop(0.45, `rgba(254,240,138,${sunAlpha * 0.75})`);
    sg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3) Seamless Rainbow Arch in Sky (visible across 0..9000)
  const rainbowAlpha =
    Math.max(0, Math.min(1, (camY + 60) / 1000)) * (1 - Math.max(0, Math.min(1, (camY - 6800) / 2200)));
  if (rainbowAlpha > 0.03) {
    ctx.save();
    ctx.globalAlpha = rainbowAlpha * 0.34;
    const rcx = (((LOGICAL_W * 0.55 - camX * 0.04) % (LOGICAL_W + 460)) + (LOGICAL_W + 460)) % (LOGICAL_W + 460) - 230;
    const rcy = worldToScreen(camX, 40, cam).y + Math.min(200, camY * 0.14);
    RAINBOW.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(rcx, rcy, 290 - i * 10, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    });
    ctx.restore();
  }

  // 3b) Cyan Sky soft horizontal wave ribbons (camY 600..7800)
  const cyanWaveAlpha =
    Math.max(0, Math.min(1, (camY - 600) / 1200)) * (1 - Math.max(0, Math.min(1, (camY - 6600) / 1200)));
  if (cyanWaveAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = cyanWaveAlpha;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 3; i += 1) {
      const baseY = 92 + i * 108 + (((camY * (0.04 + i * 0.015)) % 90) - 45);
      const thick = 26 + i * 8;
      ctx.beginPath();
      for (let x = 0; x <= LOGICAL_W + 30; x += 30) {
        const y = baseY + Math.sin((x + camX * (0.1 + i * 0.03)) * 0.012 + state.time * (0.8 + i * 0.15) + i * 2) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = LOGICAL_W + 30; x >= 0; x -= 30) {
        const y = baseY + thick + Math.sin((x + camX * (0.1 + i * 0.03)) * 0.011 + state.time * (0.7 + i * 0.15) + i * 2 + 1.1) * 11;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3c) Mundo Doce translucent parallax silhouettes (camY 7000..14200, alpha 0.22)
  const candyAlpha =
    Math.max(0, Math.min(1, (camY - 7000) / 1000)) * (1 - Math.max(0, Math.min(1, (camY - 12800) / 1400)));
  if (candyAlpha > 0.02) {
    drawCandySilhouettes(ctx, camX, camY, state.time, candyAlpha * 0.22);
  }

  // 4) Soft far-parallax Sky Whale clouds floating transparently (no square tiles!)
  const farCloudAlpha = Math.max(0, Math.min(0.15, (1 - (camY - 7600) / 4500) * 0.15));
  if (farCloudAlpha > 0.015 && camY > -80) {
    ctx.save();
    ctx.globalAlpha = farCloudAlpha;
    for (let i = 0; i < 5; i += 1) {
      const ck = assets[CLOUD_KEYS[i % 3]];
      const span = LOGICAL_W + 220;
      const px = (((i * 215 - camX * (0.09 + (i % 2) * 0.05)) % span) + span) % span - 110;
      const py = (((i * 92 + camY * (0.06 + (i % 2) * 0.04)) % (LOGICAL_H + 120)) + (LOGICAL_H + 120)) % (LOGICAL_H + 120) - 60;
      if (ck && ck.complete && ck.naturalWidth > 0) {
        const w = 52 + (i % 3) * 13;
        const h = (ck.naturalHeight / ck.naturalWidth) * w;
        ctx.drawImage(ck, px, py, w, h);
      }
    }
    ctx.restore();
  }

  // 5) Seamless Looping Coastal City Skyline anchored directly to worldY = 0 (transparent sky above!)
  const horizonY = worldToScreen(camX, 0, cam).y;
  if (horizonY > -80 && horizonY < LOGICAL_H + 220) {
    const cityColors = ['#f9a8d4', '#fde68a', '#bae6fd', '#c4b5fd', '#86efac', '#fdba74'];
    const tileW = 360;
    const parallaxX = ((camX * 0.22) % tileW + tileW) % tileW;
    ctx.save();
    for (let copy = -1; copy <= Math.ceil(LOGICAL_W / tileW) + 1; copy += 1) {
      const bx0 = copy * tileW - parallaxX;
      // Distant pastel hills
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(bx0, horizonY);
      ctx.quadraticCurveTo(bx0 + 90, horizonY - 68, bx0 + 185, horizonY - 22);
      ctx.quadraticCurveTo(bx0 + 275, horizonY - 82, bx0 + tileW, horizonY);
      ctx.closePath();
      ctx.fill();

      // Colorful coastal buildings
      const buildings = [
        [18, 42, 62], [68, 36, 92], [112, 48, 56], [168, 38, 108],
        [214, 44, 72], [266, 36, 84], [308, 40, 52],
      ];
      buildings.forEach(([ox, bw, bh], idx) => {
        const bx = bx0 + ox;
        const by = horizonY - bh * cam.zoom;
        ctx.fillStyle = cityColors[idx % cityColors.length];
        ctx.strokeStyle = 'rgba(38,28,71,0.45)';
        ctx.lineWidth = 2;
        ctx.fillRect(bx, by, bw, bh * cam.zoom + 8);
        ctx.strokeRect(bx, by, bw, bh * cam.zoom + 8);
        // Cute lit windows
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (let wy = by + 10; wy < horizonY - 12; wy += 16) {
          for (let wx = bx + 7; wx < bx + bw - 10; wx += 12) {
            ctx.fillRect(wx, wy, 6, 8);
          }
        }
      });
    }
    ctx.restore();
  }

  // 6) Stratosphere: Curved Cyan Earth Horizon + Aurora Borealis (12400..21800)
  const auroraAlpha =
    Math.max(0, Math.min(1, (camY - 12400) / 2400)) * (1 - Math.max(0, Math.min(1, (camY - 19600) / 2200)));
  if (auroraAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = auroraAlpha;
    const aur = ctx.createLinearGradient(0, 30, LOGICAL_W, 180);
    aur.addColorStop(0, 'rgba(45,212,191,0.34)');
    aur.addColorStop(0.5, 'rgba(168,85,247,0.38)');
    aur.addColorStop(1, 'rgba(56,189,248,0.3)');
    ctx.fillStyle = aur;
    ctx.beginPath();
    ctx.moveTo(0, 130);
    for (let x = 0; x <= LOGICAL_W; x += 28) {
      ctx.lineTo(x, 82 + Math.sin(x * 0.015 + state.time * 1.4) * 22);
    }
    for (let x = LOGICAL_W; x >= 0; x -= 28) {
      ctx.lineTo(x, 165 + Math.sin(x * 0.018 + state.time * 1.1 + 1.4) * 18);
    }
    ctx.closePath();
    ctx.fill();

    // Glowing curved Earth atmospheric limb
    const limbDrop = Math.max(0, (camY - 13000) * 0.03);
    ctx.strokeStyle = 'rgba(125,211,252,0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(LOGICAL_W * 0.5, LOGICAL_H + 380 + limbDrop, 445, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
    ctx.restore();
  }

  // 7) Space & Candy Galaxy: Stars + Shooting Stars + Ringed Donut-Planets!
  if (camY > 12200) {
    const starAlpha = Math.max(0, Math.min(1, (camY - 12200) / 4500));
    ctx.save();
    for (let i = 0; i < 64; i += 1) {
      const sx = (((i * 197 - camX * (0.06 + (i % 3) * 0.04)) % LOGICAL_W) + LOGICAL_W) % LOGICAL_W;
      const sy = (((i * 83 + camY * (0.06 + (i % 3) * 0.04)) % LOGICAL_H) + LOGICAL_H) % LOGICAL_H;
      const a = starAlpha * (0.4 + 0.6 * Math.sin(state.time * 3.6 + i));
      ctx.fillStyle = i % 5 === 0 ? `rgba(254,240,138,${a.toFixed(3)})` : `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 3) * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shooting stars / rainbow comets
    if (camY > 18500) {
      const p = (state.time * 0.42) % 1;
      if (p < 0.34) {
        const sp = p / 0.34;
        const shx = LOGICAL_W + 60 - sp * (LOGICAL_W + 220);
        const shy = 34 + sp * 140;
        const sg = ctx.createLinearGradient(shx, shy, shx + 76, shy - 26);
        sg.addColorStop(0, 'rgba(255,255,255,0.95)');
        sg.addColorStop(0.4, camY > 27500 ? 'rgba(244,114,182,0.7)' : 'rgba(125,211,252,0.7)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(shx, shy);
        ctx.lineTo(shx + 76, shy - 26);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Space ringed planets & Candy Galaxy Donut-Planets
  if (camY > 18500) {
    const pAlpha = Math.max(0, Math.min(1, (camY - 18500) / 3500));
    ctx.save();
    ctx.globalAlpha = pAlpha;
    const span = LOGICAL_W + 320;
    const px1 = (((LOGICAL_W * 0.76 - camX * 0.05) % span) + span) % span - 160;
    const py1 = 105 + Math.sin(state.time * 0.5) * 8;
    drawDonutPlanet(ctx, px1, py1, 34, '#f472b6', '#fde047');

    if (camY > 26500) {
      const px2 = (((LOGICAL_W * 0.25 - camX * 0.07) % span) + span) % span - 160;
      const py2 = 225 + Math.cos(state.time * 0.4) * 10;
      drawDonutPlanet(ctx, px2, py2, 26, '#a855f7', '#22d3ee');
    }
    ctx.restore();
  }

  // Candy Galaxy nebula glow blooms
  if (camY > 27500) {
    const ga = Math.max(0, Math.min(0.45, (camY - 27500) / 4500));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ga;
    const n1 = ctx.createRadialGradient(LOGICAL_W * 0.3, LOGICAL_H * 0.35, 20, LOGICAL_W * 0.3, LOGICAL_H * 0.35, 260);
    n1.addColorStop(0, 'rgba(236,72,153,0.75)');
    n1.addColorStop(1, 'rgba(236,72,153,0)');
    ctx.fillStyle = n1;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    const n2 = ctx.createRadialGradient(LOGICAL_W * 0.74, LOGICAL_H * 0.65, 20, LOGICAL_W * 0.74, LOGICAL_H * 0.65, 260);
    n2.addColorStop(0, 'rgba(34,211,238,0.7)');
    n2.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = n2;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.restore();
  }

  // Wind lines for Sugar Rush / Fast Dive
  if (state.rushTimer > 0 || state.diving) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = state.diving ? 'rgba(125,211,252,0.52)' : 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 10; i += 1) {
      const p = (state.time * 3.2 + i * 0.27) % 1;
      if (state.diving) {
        const x = (i * 93 + 30) % LOGICAL_W;
        const y = p * (LOGICAL_H + 80) - 40;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 54); ctx.stroke();
      } else {
        const x = LOGICAL_W + 90 - p * (LOGICAL_W + 240);
        const y = ((i * 59 + p * 190) % (LOGICAL_H + 80)) - 40;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 74, y - 34); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawOceanAndUnderwater(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: CameraState,
): void {
  const surface = worldToScreen(cam.x, 0, cam);
  if (surface.y >= LOGICAL_H + 40) return;
  const waterTop = Math.max(-40, surface.y);
  ctx.save();

  const wg = ctx.createLinearGradient(0, waterTop, 0, LOGICAL_H);
  wg.addColorStop(0, 'rgba(34, 211, 238, 0.85)');
  wg.addColorStop(0.45, 'rgba(2, 132, 199, 0.94)');
  wg.addColorStop(1, 'rgba(8, 47, 73, 0.98)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(0, LOGICAL_H);
  for (let sx = 0; sx <= LOGICAL_W + 24; sx += 24) {
    const wx = cam.x + sx / cam.zoom;
    const wave = Math.sin(wx * 0.018 + state.time * 4.2) * 6 * cam.zoom;
    ctx.lineTo(sx, surface.y + wave);
  }
  ctx.lineTo(LOGICAL_W, LOGICAL_H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 4 * cam.zoom;
  ctx.beginPath();
  for (let sx = 0; sx <= LOGICAL_W + 24; sx += 24) {
    const wx = cam.x + sx / cam.zoom;
    const wave = Math.sin(wx * 0.018 + state.time * 4.2) * 6 * cam.zoom;
    if (sx === 0) ctx.moveTo(sx, surface.y + wave);
    else ctx.lineTo(sx, surface.y + wave);
  }
  ctx.stroke();

  if (state.mode === 'underwater') {
    // Colorful cartoon coral reef floor
    const reefSpan = 240;
    const rOff = ((cam.x * 0.45) % reefSpan + reefSpan) % reefSpan;
    for (let copy = -1; copy <= Math.ceil(LOGICAL_W / reefSpan) + 1; copy += 1) {
      const rx = copy * reefSpan - rOff;
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.ellipse(rx + 60, LOGICAL_H - 6, 70, 26, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(rx + 140, LOGICAL_H - 18, 16, 0, Math.PI * 2);
      ctx.arc(rx + 160, LOGICAL_H - 26, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(rx + 205, LOGICAL_H - 16, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Light shafts + geyser
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i += 1) {
      const rx = (((i * 190 - cam.x * 0.25) % (LOGICAL_W + 200)) + (LOGICAL_W + 200)) % (LOGICAL_W + 200) - 80;
      ctx.fillStyle = 'rgba(125,211,252,0.14)';
      ctx.beginPath();
      ctx.moveTo(rx, surface.y);
      ctx.lineTo(rx + 56, surface.y);
      ctx.lineTo(rx - 20, LOGICAL_H);
      ctx.lineTo(rx - 86, LOGICAL_H);
      ctx.closePath();
      ctx.fill();
    }
    const gPos = worldToScreen(state.geyserX, -110, cam);
    if (gPos.x > -40 && gPos.x < LOGICAL_W + 40) {
      ctx.fillStyle = 'rgba(34,211,238,0.68)';
      ctx.fillRect(gPos.x - 16, surface.y, 32, LOGICAL_H - surface.y);
    }
  }
  ctx.restore();
}

function drawLaunchMeter(ctx: CanvasRenderingContext2D, state: GameState): void {
  const power = Math.max(0, Math.sin(state.launchPhase));
  const mx = LOGICAL_W * 0.5 - 125;
  const my = 148;
  const mw = 250;
  const mh = 26;

  ctx.save();
  ctx.font = `700 22px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUT;
  ctx.strokeText('TOQUE PARA LANÇAR!', LOGICAL_W / 2, my - 22);
  ctx.fillStyle = '#fde047';
  ctx.fillText('TOQUE PARA LANÇAR!', LOGICAL_W / 2, my - 22);

  ctx.fillStyle = '#fff7e6';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  roundRect(ctx, mx, my, mw, mh, 13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(34,197,94,0.35)';
  roundRect(ctx, mx + mw * 0.82, my + 3, mw * 0.16, mh - 6, 9);
  ctx.fill();

  const fg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  fg.addColorStop(0, '#38bdf8');
  fg.addColorStop(0.65, '#facc15');
  fg.addColorStop(1, '#22c55e');
  ctx.fillStyle = fg;
  roundRect(ctx, mx + 4, my + 4, Math.max(10, (mw - 8) * power), mh - 8, 9);
  ctx.fill();

  const nx = mx + 4 + (mw - 8) * power;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.fillRect(nx - 3, my - 5, 6, mh + 10);
  ctx.strokeRect(nx - 3, my - 5, 6, mh + 10);
  ctx.restore();
}

function drawEdgeRadar(ctx: CanvasRenderingContext2D, state: GameState, cam: CameraState): void {
  if (state.mode !== 'playing') return;
  let bestSpecial: { x: number; y: number; color: string; label: string } | null = null;
  let bestDist = Infinity;
  for (const it of state.items) {
    if (it.collected || (it.kind !== 'rainbow' && it.kind !== 'pile')) continue;
    const sp = worldToScreen(it.x, it.y, cam);
    if (sp.x >= 0 && sp.x <= LOGICAL_W && sp.y >= 0 && sp.y <= LOGICAL_H) continue;
    const dist = Math.hypot(it.x - state.dolphin.x, it.y - state.dolphin.y);
    if (dist < 1400 && dist < bestDist) {
      bestDist = dist;
      bestSpecial = {
        x: sp.x,
        y: sp.y,
        color: it.kind === 'rainbow' ? '#f472b6' : '#fde047',
        label: it.kind === 'rainbow' ? '🌈' : '🍩',
      };
    }
  }
  if (bestSpecial) {
    const px = Math.max(26, Math.min(LOGICAL_W - 52, bestSpecial.x));
    const py = Math.max(66, Math.min(LOGICAL_H - 26, bestSpecial.y));
    ctx.save();
    ctx.fillStyle = '#fff7e6';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    roundRect(ctx, px - 17, py - 17, 34, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.font = '17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bestSpecial.label, px, py + 1);
    ctx.restore();
  }
}

function drawVerticalAltitudeGauge(ctx: CanvasRenderingContext2D, state: GameState): void {
  const gx = LOGICAL_W - 24;
  const gy = 60;
  const gh = LOGICAL_H - 96;
  ctx.save();
  ctx.fillStyle = 'rgba(255,247,230,0.92)';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  roundRect(ctx, gx - 7, gy, 14, gh, 7);
  ctx.fill();
  ctx.stroke();

  const fg = ctx.createLinearGradient(0, gy + gh, 0, gy);
  fg.addColorStop(0, '#0ea5e9');
  fg.addColorStop(0.22, '#22d3ee');
  fg.addColorStop(0.38, '#e879f9');
  fg.addColorStop(0.6, '#a855f7');
  fg.addColorStop(0.84, '#f472b6');
  fg.addColorStop(1, '#fde047');
  const ratio = Math.max(0, Math.min(1, state.dolphin.y / MAX_GAUGE_Y));
  const fillH = Math.max(8, (gh - 4) * ratio);
  ctx.fillStyle = fg;
  roundRect(ctx, gx - 4.5, gy + gh - 2 - fillH, 9, fillH, 4.5);
  ctx.fill();

  const milestones: Array<[number, string]> = [
    [0, '🌊'],
    [3200, '☁️'],
    [7600, '🍭'],
    [13200, '🌌'],
    [20400, '🪐'],
    [29600, '✨'],
  ];
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const [my, icon] of milestones) {
    const r = Math.max(0, Math.min(1, my / MAX_GAUGE_Y));
    const py = gy + gh - gh * r;
    ctx.fillText(icon, gx - 12, py);
  }

  const dy = gy + gh - gh * ratio;
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(gx, dy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderLoading(
  ctx: CanvasRenderingContext2D,
  loaded: number,
  total: number,
  canvasW: number,
  canvasH: number,
): void {
  ctx.save();
  ctx.setTransform(canvasW / LOGICAL_W, 0, 0, canvasH / LOGICAL_H, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(1, '#bae6fd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  ctx.font = `700 32px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = OUT;
  ctx.strokeText('SKY DOLPHIN', LOGICAL_W / 2, LOGICAL_H / 2 - 36);
  ctx.fillStyle = '#fde047';
  ctx.fillText('SKY DOLPHIN', LOGICAL_W / 2, LOGICAL_H / 2 - 36);

  const bw = 260;
  const bh = 22;
  const bx = LOGICAL_W / 2 - bw / 2;
  const by = LOGICAL_H / 2 + 4;
  ctx.fillStyle = '#fff7e6';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  roundRect(ctx, bx, by, bw, bh, 11);
  ctx.fill();
  ctx.stroke();
  const frac = Math.max(0.08, Math.min(1, loaded / Math.max(1, total)));
  ctx.fillStyle = '#22c55e';
  roundRect(ctx, bx + 4, by + 4, (bw - 8) * frac, bh - 8, 7);
  ctx.fill();

  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = OUT;
  ctx.fillText(`Carregando... ${Math.round(frac * 100)}%`, LOGICAL_W / 2, by + 40);
  ctx.restore();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetMap,
  muted: boolean,
  musicMuted: boolean,
  canvasW: number,
  canvasH: number,
): void {
  const cam = state.camera;
  ctx.save();
  ctx.setTransform(canvasW / LOGICAL_W, 0, 0, canvasH / LOGICAL_H, 0, 0);

  if (state.shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
  }

  drawSeamlessBiomes(ctx, state, assets, cam);
  const z = cam.zoom;

  // Clouds (3 real Sky Whale pastel variations + fragile cloud!)
  for (const c of state.clouds) {
    if (c.broken) continue;
    const sp = worldToScreen(c.x, c.y, cam);
    if (sp.x < -160 || sp.x > LOGICAL_W + 160 || sp.y < -120 || sp.y > LOGICAL_H + 120) continue;
    const cImg = c.fragile
      ? assets.cloud_fragile || assets[CLOUD_KEYS[c.variant % 3]]
      : assets[CLOUD_KEYS[c.variant % 3]];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    if (c.fragile) {
      const shimmer = 0.8 + Math.sin(state.time * 7 + c.phase) * 0.14;
      ctx.globalAlpha = shimmer;
    }
    ctx.scale((1 + c.squish * 0.16) * z, (1 - c.squish * 0.22) * z);
    if (cImg && cImg.complete && cImg.naturalWidth > 0) {
      const h = (cImg.naturalHeight / cImg.naturalWidth) * c.w;
      ctx.drawImage(cImg, -c.w / 2, -h / 2, c.w, h);
    }
    ctx.restore();
  }

  // Cloud shards (fragile cloud shatter puffs)
  for (const sh of state.cloudShards) {
    const sp = worldToScreen(sh.x, sh.y, cam);
    if (sp.x < -80 || sp.x > LOGICAL_W + 80 || sp.y < -80 || sp.y > LOGICAL_H + 80) continue;
    const alpha = Math.max(0, Math.min(1, sh.life / Math.max(0.01, sh.maxLife)));
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sh.rot);
    ctx.scale(z, z);
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = sh.color;
    ctx.beginPath();
    ctx.arc(-sh.r * 0.35, sh.r * 0.08, sh.r * 0.62, 0, Math.PI * 2);
    ctx.arc(sh.r * 0.35, sh.r * 0.08, sh.r * 0.58, 0, Math.PI * 2);
    ctx.arc(0, -sh.r * 0.18, sh.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-sh.r * 0.15, -sh.r * 0.25, sh.r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Turbo Rings
  for (const rg of state.rings) {
    if (rg.used) continue;
    const sp = worldToScreen(rg.x, rg.y, cam);
    if (sp.x < -100 || sp.x > LOGICAL_W + 100 || sp.y < -100 || sp.y > LOGICAL_H + 100) continue;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-0.48);
    ctx.scale(z, z);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, rg.r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, rg.r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Crazy Boost Objects
  for (const b of state.boosts) {
    if (b.used) continue;
    const sp = worldToScreen(b.x, b.y, cam);
    if (sp.x < -120 || sp.x > LOGICAL_W + 120 || sp.y < -120 || sp.y > LOGICAL_H + 120) continue;
    const im = assets[BOOST_ASSET[b.kind]];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(Math.sin(state.time * 3 + b.phase) * 0.08);
    ctx.scale(z, z);

    if (b.kind === 'money') {
      const flut = Math.sin(state.time * 9 + b.phase);
      ctx.scale(1 + flut * 0.08, 1 - flut * 0.06);
    } else if (b.kind === 'monkey') {
      const cheer = Math.sin(state.time * 4.5 + b.phase);
      ctx.rotate(cheer * 0.09);
      ctx.scale(1 + cheer * 0.04, 1 - cheer * 0.04);
    } else if (b.kind === 'lips') {
      const kiss = 1 + Math.sin(state.time * 3.6 + b.phase) * 0.07;
      ctx.scale(kiss, kiss);
    } else if (b.kind === 'rocket' || b.kind === 'flying_moto') {
      const flick = 0.8 + Math.sin(state.time * 42 + b.phase) * 0.25;
      const fx = -b.w * 0.38;
      const fy = b.kind === 'flying_moto' ? b.w * 0.1 : 0;
      const flameLen = b.w * 0.56 * flick;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(251,146,60,0.92)';
      ctx.beginPath();
      ctx.moveTo(fx, fy - b.w * 0.15);
      ctx.lineTo(fx - flameLen, fy);
      ctx.lineTo(fx, fy + b.w * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(254,240,138,0.95)';
      ctx.beginPath();
      ctx.moveTo(fx, fy - b.w * 0.08);
      ctx.lineTo(fx - flameLen * 0.62, fy);
      ctx.lineTo(fx, fy + b.w * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const bSheetKey = BOOST_SHEET_ASSET[b.kind];
    const bSheetImg = bSheetKey ? assets[bSheetKey] : undefined;
    const hasBSheet = Boolean(bSheetImg && bSheetImg.complete && bSheetImg.naturalWidth > 0);
    if (hasBSheet && bSheetImg) {
      const bFrame =
        b.kind === 'monkey'
          ? Math.floor(state.time * 4.5 + b.phase) % 2
          : Math.floor(state.time * 3.6 + b.phase) % 2;
      drawSheetFrame(ctx, bSheetImg, bFrame, 0, 2, 1, b.w, b.w);
    } else if (im && im.complete && im.naturalWidth > 0) {
      const h = (im.naturalHeight / im.naturalWidth) * b.w;
      ctx.drawImage(im, -b.w / 2, -h / 2, b.w, h);
    }
    ctx.restore();
  }

  // World-exclusive Hazards & Animals (10 illustrated sprites + animated 2-frame sheets!)
  for (const hz of state.hazards) {
    if (hz.hit) continue;
    const sp = worldToScreen(hz.x, hz.y, cam);
    if (sp.x < -140 || sp.x > LOGICAL_W + 140 || sp.y < -140 || sp.y > LOGICAL_H + 140) continue;
    const sheetKey = HAZARD_SHEET_ASSET[hz.kind];
    const sheetImg = sheetKey ? assets[sheetKey] : undefined;
    const hasSheet = Boolean(sheetImg && sheetImg.complete && sheetImg.naturalWidth > 0);
    const im = assets[HAZARD_ASSET[hz.kind]];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(z, z);

    let hzFrame = 0;
    if (hz.kind === 'thunder') {
      const active = Math.sin(state.time * 3.2 + hz.phase) > -0.25;
      hzFrame = active ? 1 : 0;
      if (active) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const auraR = hz.w * 0.72;
        const ag = ctx.createRadialGradient(0, 0, auraR * 0.18, 0, 0, auraR);
        ag.addColorStop(0, 'rgba(254,240,138,0.85)');
        ag.addColorStop(0.55, 'rgba(250,204,21,0.42)');
        ag.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.globalAlpha = hasSheet ? 0.78 : 0.52;
      }
    } else if (hz.kind === 'plant') {
      const wave = Math.sin(state.time * 7.5 + hz.phase);
      hzFrame = wave > 0.35 ? 1 : 0;
      const chomp = 1 + wave * 0.08;
      ctx.scale(2 - chomp, chomp);
    } else if (hz.kind === 'seagull') {
      hzFrame = Math.floor(state.time * 8.5 + hz.phase) % 2;
    } else if (hz.kind === 'jellyfish') {
      hzFrame = Math.floor(state.time * 3.8 + hz.phase) % 2;
    } else if (hz.kind === 'ufo') {
      const beamPulse = 0.22 + (Math.sin(state.time * 6 + hz.phase) * 0.5 + 0.5) * 0.16;
      const bh = hz.w * 0.95;
      const bg = ctx.createLinearGradient(0, hz.w * 0.1, 0, bh);
      bg.addColorStop(0, `rgba(74,222,128,${beamPulse.toFixed(3)})`);
      bg.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-hz.w * 0.22, hz.w * 0.1);
      ctx.lineTo(hz.w * 0.22, hz.w * 0.1);
      ctx.lineTo(hz.w * 0.52, bh);
      ctx.lineTo(-hz.w * 0.52, bh);
      ctx.closePath();
      ctx.fill();
    } else if (hz.kind === 'tnt' || hz.kind === 'mine') {
      ctx.rotate(Math.sin(state.time * 3.5 + hz.phase) * 0.14);
    } else if (hz.kind === 'asteroid') {
      const flick = 0.85 + Math.sin(state.time * 34 + hz.phase) * 0.2;
      const tx = hz.w * 0.88 * flick;
      const ty = -hz.w * 0.72 * flick;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createLinearGradient(0, 0, tx, ty);
      fg.addColorStop(0, 'rgba(254,240,138,0.9)');
      fg.addColorStop(0.45, 'rgba(251,146,60,0.65)');
      fg.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-hz.w * 0.22, -hz.w * 0.24);
      ctx.lineTo(tx, ty);
      ctx.lineTo(hz.w * 0.26, hz.w * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.rotate(state.time * 1.4 + hz.phase);
    }

    if (hasSheet && sheetImg) {
      drawSheetFrame(ctx, sheetImg, hzFrame, 0, 2, 1, hz.w, hz.w);
    } else if (im && im.complete && im.naturalWidth > 0) {
      const h = (im.naturalHeight / im.naturalWidth) * hz.w;
      ctx.drawImage(im, -hz.w / 2, -h / 2, hz.w, h);
    }

    if (hz.kind === 'mine' && Math.sin(state.time * 10 + hz.phase) > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(0, -hz.w * 0.36, 1, 0, -hz.w * 0.36, hz.w * 0.24);
      mg.addColorStop(0, 'rgba(255,90,90,0.95)');
      mg.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, -hz.w * 0.36, hz.w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff2a2a';
      ctx.beginPath();
      ctx.arc(0, -hz.w * 0.36, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Donuts
  for (const it of state.items) {
    if (it.collected) continue;
    const iy = it.y + Math.sin(state.time * 3.4 + it.phase) * (it.gravityBound ? 0 : 7);
    const sp = worldToScreen(it.x, iy, cam);
    if (sp.x < -90 || sp.x > LOGICAL_W + 90 || sp.y < -90 || sp.y > LOGICAL_H + 90) continue;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(z, z);
    if (it.kind === 'rainbow' || it.kind === 'pile') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 30);
      glow.addColorStop(0, it.kind === 'rainbow' ? 'rgba(255,230,109,0.88)' : 'rgba(253,224,71,0.72)');
      glow.addColorStop(0.55, 'rgba(244,114,182,0.4)');
      glow.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(Math.sin(state.time * 2.8 + it.phase) * 0.13);
    const key: AssetKey =
      it.kind === 'rainbow' ? 'donut_rainbow' : it.kind === 'pile' ? 'donut_pile' : it.kind === 'gold' ? 'donut_gold' : 'donut_pink';
    const im = assets[key];
    const sz = it.kind === 'pile' ? 44 : it.kind === 'rainbow' ? 34 : it.kind === 'gold' ? 26 : 24;
    if (im && im.complete && im.naturalWidth > 0) {
      const h = (im.naturalHeight / im.naturalWidth) * sz;
      ctx.drawImage(im, -sz / 2, -h / 2, sz, h);
    }
    ctx.restore();
  }

  // Trail
  const d = state.dolphin;
  if (d.trail.length >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (state.rushTimer > 0 || state.comboCount >= 2) {
      RAINBOW.forEach((col, idx) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = (state.rushTimer > 0 ? 5.2 : 4.2) * z;
        ctx.globalAlpha = state.rushTimer > 0 ? 0.85 : 0.72;
        ctx.beginPath();
        const off = (idx - 2.5) * 3.6 * z;
        d.trail.forEach((pt, i) => {
          const sp = worldToScreen(pt.x, pt.y, cam);
          if (i === 0) ctx.moveTo(sp.x, sp.y + off);
          else ctx.lineTo(sp.x, sp.y + off);
        });
        ctx.stroke();
      });
    } else {
      for (let i = 0; i < d.trail.length - 1; i += 1) {
        const sp = worldToScreen(d.trail[i].x, d.trail[i].y, cam);
        const r = 1 - i / d.trail.length;
        ctx.fillStyle = `rgba(255,255,255,${(r * 0.48).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, r * 7.5 * z, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Full-Art Animated Sprite-Sheet Skin Dolphin / Narval Roxo
  const mood = getNarwhalMood(state);
  const panicX = mood === 'scared' ? Math.sin(state.time * 52) * 2.2 : 0;
  const panicY = mood === 'scared' ? Math.cos(state.time * 58) * 1.8 : 0;
  const chompScale = mood === 'eat' ? 1 + Math.sin(state.eatTimer * 28) * 0.11 : 1;
  const dsp = worldToScreen(d.x, d.y, cam);
  ctx.save();
  ctx.translate(dsp.x + panicX, dsp.y + panicY);
  if (state.rushTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 52 * z);
    aura.addColorStop(0, 'rgba(255,230,109,0.55)');
    aura.addColorStop(0.55, 'rgba(236,72,153,0.32)');
    aura.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 52 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (state.ufoGlowTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(74,222,128,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 42 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(d.angle);
  ctx.scale((2 - d.squash) * chompScale * z, d.squash * chompScale * z);
  const skinSheetKey = SKIN_SHEET_ASSET[state.save.equippedSkin];
  const skinSheet = skinSheetKey ? assets[skinSheetKey] : undefined;
  const hasSkinSheet = Boolean(skinSheet && skinSheet.complete && skinSheet.naturalWidth > 0);
  const skinImg = assets[SKIN_ASSET[state.save.equippedSkin]] || assets.skin_classic;
  const dw = 74;
  const dh = hasSkinSheet
    ? (140 / 200) * dw
    : skinImg && skinImg.naturalWidth > 0
      ? (skinImg.naturalHeight / skinImg.naturalWidth) * dw
      : 52;
  // Subtle spinning propeller ellipse shimmer above back when moving
  if (Math.hypot(d.vx, d.vy) > 60) {
    ctx.save();
    const spinRx = 5 + Math.abs(Math.sin(state.time * 30)) * 11;
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = 'rgba(56,189,248,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4, -dh * 0.42, spinRx, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-4, -dh * 0.42, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const colorDef = DOLPHIN_COLORS.find((c) => c.id === state.save.dolphinColor);
  const [mCol, mRow] = MOOD_CELL[mood];
  if (hasSkinSheet && skinSheet) {
    if (colorDef && colorDef.filter !== 'none' && 'filter' in ctx && state.save.equippedSkin === 'classic') {
      ctx.save();
      ctx.filter = colorDef.filter;
      drawSheetFrame(ctx, skinSheet, mCol, mRow, 3, 2, dw, dh);
      ctx.restore();
    } else {
      drawSheetFrame(ctx, skinSheet, mCol, mRow, 3, 2, dw, dh);
    }
  } else if (skinImg && skinImg.complete && skinImg.naturalWidth > 0) {
    if (colorDef && colorDef.filter !== 'none' && 'filter' in ctx && state.save.equippedSkin === 'classic') {
      ctx.save();
      ctx.filter = colorDef.filter;
      ctx.drawImage(skinImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(skinImg, -dw / 2, -dh / 2, dw, dh);
    }
  }
  // Scared comic cyan sweat drop near forehead
  if (mood === 'scared') {
    const dropProg = (state.time * 2.8) % 1;
    const sx = dw * 0.16;
    const sy = -dh * 0.36 + dropProg * 12;
    ctx.save();
    ctx.globalAlpha = Math.max(0.28, Math.sin(dropProg * Math.PI));
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.quadraticCurveTo(sx + 5, sy + 2, sx, sy + 5);
    ctx.quadraticCurveTo(sx - 5, sy + 2, sx, sy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (state.zapTimer > 0 && Math.floor(state.time * 24) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(253,224,71,0.52)';
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Hurt comic orbiting golden stars above the narwhal's head
  if (mood === 'hurt') {
    ctx.save();
    ctx.translate(dsp.x + panicX, dsp.y + panicY - 30 * z);
    ctx.scale(z, z);
    for (let i = 0; i < 3; i += 1) {
      const a = state.time * 6.5 + (i * Math.PI * 2) / 3;
      drawSpinningStar(ctx, Math.cos(a) * 24, Math.sin(a) * 7.5, 6.2, state.time * 5 + i, '#fde047');
    }
    ctx.restore();
  }

  drawOceanAndUnderwater(ctx, state, cam);

  // Particles
  for (const p of state.particles) {
    const sp = worldToScreen(p.x, p.y, cam);
    ctx.save();
    if (p.glow) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, p.size * 0.72 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Popups
  ctx.save();
  ctx.font = `700 17px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    const sp = worldToScreen(pop.x, pop.y, cam);
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = OUT;
    ctx.strokeText(pop.text, sp.x, sp.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, sp.x, sp.y);
  }
  ctx.restore();

  // Ripples
  for (const rp of state.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${(Math.max(0, rp.life / rp.maxLife) * 0.72).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
  }

  // Mild feather splash smudge when hitting Seagull
  if (state.crowBlindTimer > 0) {
    const a = Math.min(0.62, state.crowBlindTimer * 0.65);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(LOGICAL_W * 0.56, LOGICAL_H * 0.45, 58, 0, Math.PI * 2);
    ctx.arc(LOGICAL_W * 0.49, LOGICAL_H * 0.54, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (state.mode === 'launching') {
    drawLaunchMeter(ctx, state);
  } else if (state.mode === 'playing' || state.mode === 'underwater') {
    drawEdgeRadar(ctx, state, cam);
    drawVerticalAltitudeGauge(ctx, state);
    drawHud(ctx, state, assets, muted, musicMuted);
    if (state.paused) {
      drawPauseOverlay(ctx);
    }
  } else if (state.mode === 'title') {
    drawTitleOverlay(ctx, state, assets);
  } else {
    drawGameOverOverlay(ctx, state);
  }

  ctx.restore();
}

function drawSpinningStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetMap,
  muted: boolean,
  musicMuted: boolean,
): void {
  const zone = getZoneForY(state.dolphin.y);
  ctx.save();

  // Top-left: Chunky white '||' Pause button
  drawCandyButton(ctx, BUTTON_RECTS.pause, '||', '#ffffff', '#e2e8f0', '#94a3b8', OUT, 16);

  // Top-left: Compact purple/cream pill showing altitude + mini zone chip
  const pillGrad = ctx.createLinearGradient(66, 12, 66, 48);
  pillGrad.addColorStop(0, '#fff7e6');
  pillGrad.addColorStop(1, '#f3e8ff');
  ctx.fillStyle = pillGrad;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  roundRect(ctx, 66, 12, 198, 36, 18);
  ctx.fill(); ctx.stroke();
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#4c1d95';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.altitudeM.toLocaleString('pt-BR')}m`, 106, 30.5);

  ctx.fillStyle = zone.badgeColor;
  roundRect(ctx, 146, 17, 110, 26, 13);
  ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3; ctx.strokeText(zone.label, 201, 30.5);
  ctx.fillText(zone.label, 201, 30.5);

  // Top-right: Music & Mute buttons neatly tucked left of coins/score pill
  drawCandyButton(ctx, BUTTON_RECTS.music, '🎵', musicMuted ? '#94a3b8' : '#7dd3fc', musicMuted ? '#64748b' : '#0284c7', musicMuted ? '#475569' : '#0369a1', '#ffffff', 14);
  drawCandyButton(ctx, BUTTON_RECTS.mute, muted ? '🔇' : '🔊', muted ? '#fca5a5' : '#fde68a', muted ? '#ef4444' : '#f59e0b', muted ? '#b91c1c' : '#b45309', '#ffffff', 14);

  // Top-right: Compact Coins & Score pill
  ctx.fillStyle = '#fff7e6';
  ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  roundRect(ctx, LOGICAL_W - 262, 12, 136, 36, 18);
  ctx.fill(); ctx.stroke();
  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#d97706';
  ctx.textAlign = 'left';
  ctx.fillText(`🪙${state.runCoins}`, LOGICAL_W - 250, 30.5);
  ctx.fillStyle = OUT;
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.floor(state.score)), LOGICAL_W - 138, 30.5);

  // Far top-right: Prominent Donut counter pill ('x4', pulses red when donuts <= 1)
  const lowDonuts = state.donuts <= 1;
  const donutPulse = lowDonuts ? 1 + Math.sin(state.time * 10) * 0.08 : 1;
  ctx.save();
  ctx.translate(LOGICAL_W - 66, 30);
  ctx.scale(donutPulse, donutPulse);
  ctx.fillStyle = lowDonuts ? '#fee2e2' : '#fff7e6';
  ctx.strokeStyle = lowDonuts ? '#dc2626' : OUT;
  ctx.lineWidth = 3.2;
  roundRect(ctx, -52, -20, 104, 40, 20);
  ctx.fill(); ctx.stroke();
  if (assets.donut_pink && assets.donut_pink.complete && assets.donut_pink.naturalWidth > 0) {
    ctx.drawImage(assets.donut_pink, -43, -15, 31, 29);
  }
  ctx.font = `700 20px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(`x${state.donuts}`, -6, 1);
  ctx.fillStyle = lowDonuts ? '#dc2626' : OUT;
  ctx.fillText(`x${state.donuts}`, -6, 1);
  ctx.restore();

  // Sugar Rush bar
  if (state.rushTimer > 0) {
    const frac = Math.max(0, Math.min(1, state.rushTimer / Math.max(1, state.rushMax)));
    ctx.fillStyle = '#fff7e6';
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
    roundRect(ctx, LOGICAL_W / 2 - 86, 56, 172, 12, 6);
    ctx.fill(); ctx.stroke();
    const rg = ctx.createLinearGradient(LOGICAL_W / 2 - 84, 0, LOGICAL_W / 2 + 84, 0);
    rg.addColorStop(0, '#ff3b6b'); rg.addColorStop(0.5, '#ffe66d'); rg.addColorStop(1, '#38bdf8');
    ctx.fillStyle = rg;
    roundRect(ctx, LOGICAL_W / 2 - 83, 59, 166 * frac, 6, 3);
    ctx.fill();
  }

  // Mission pill bottom-left
  const mis = state.mission;
  ctx.fillStyle = mis.completed ? '#dcfce7' : '#fff7e6';
  ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
  roundRect(ctx, 14, LOGICAL_H - 38, 224, 26, 13);
  ctx.fill(); ctx.stroke();
  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = mis.completed ? '#15803d' : OUT;
  ctx.fillText(
    mis.completed ? `✅ ${mis.label} (+${mis.reward}🪙)` : `🎯 ${mis.label} (${mis.progress}/${mis.target})`,
    25,
    LOGICAL_H - 24.5,
  );

  // Bottom Combo Word Strip (bouncy tilted yellow/gold cartoon words + spinning stars)
  if (state.comboWords.length > 0 && state.comboTimer > 0) {
    const words = state.comboWords.slice(-5);
    const stripY = LOGICAL_H - 30;
    const centerX = 492;
    ctx.save();
    ctx.font = `700 15px ${FONT_DISPLAY}`;
    const widths = words.map((w) => ctx.measureText(w).width);
    const gap = 18;
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    const maxW = 440;
    const fitScale = totalW > maxW ? maxW / totalW : 1;

    ctx.translate(centerX, stripY);
    ctx.scale(fitScale, fitScale);

    drawSpinningStar(ctx, -totalW / 2 - 18, 0, 8.5, state.time * 4.2, '#fde047');
    drawSpinningStar(ctx, totalW / 2 + 18, 0, 8.5, -state.time * 4.2, '#f472b6');

    let curX = -totalW / 2;
    words.forEach((word, i) => {
      const ww = widths[i];
      const wx = curX + ww / 2;
      const bounce = Math.sin(state.time * 9 + i * 1.1) * 3.5;
      const tilt = (i % 2 === 0 ? -0.09 : 0.09) + Math.sin(state.time * 6 + i) * 0.03;
      ctx.save();
      ctx.translate(wx, bounce);
      ctx.rotate(tilt);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = OUT;
      ctx.strokeText(word, 0, 0);
      const wg = ctx.createLinearGradient(0, -10, 0, 10);
      wg.addColorStop(0, '#fef08a');
      wg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = wg;
      ctx.fillText(word, 0, 0);
      ctx.restore();

      if (i < words.length - 1) {
        drawSpinningStar(ctx, curX + ww + gap / 2, -1, 5.2, state.time * 5 + i, '#ffffff');
      }
      curX += ww + gap;
    });
    ctx.restore();
  }

  // Chunky Fast Dive button bottom-right
  drawCandyButton(
    ctx,
    BUTTON_RECTS.dive,
    '⬇',
    state.diving ? '#fde047' : '#38bdf8',
    state.diving ? '#f59e0b' : '#0284c7',
    state.diving ? '#b45309' : '#0369a1',
    '#ffffff',
    22,
  );

  // Banner
  const banner =
    state.missionBannerTimer > 0
      ? state.missionBannerText
      : state.comboTitleTimer > 0
        ? state.comboTitle
        : state.zoneBannerTimer > 0
          ? state.zoneBannerText
          : '';
  if (banner) {
    ctx.font = `700 22px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUT;
    ctx.strokeText(banner, LOGICAL_W / 2, 92);
    ctx.fillStyle = state.missionBannerTimer > 0 ? '#86efac' : state.comboTitleTimer > 0 ? '#fde047' : '#ffffff';
    ctx.fillText(banner, LOGICAL_W / 2, 92);
  }
  ctx.restore();
}

function drawPauseOverlay(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.56)';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Candy cream card with sky-blue bevel frame
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  roundRect(ctx, LOGICAL_W / 2 - 150, 88, 300, 214, 26);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#fff7e6';
  ctx.lineWidth = 2.5;
  roundRect(ctx, LOGICAL_W / 2 - 140, 98, 280, 194, 20);
  ctx.fill(); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 26px ${FONT_DISPLAY}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUT;
  ctx.strokeText('PAUSADO', LOGICAL_W / 2, 126);
  ctx.fillStyle = '#fde047';
  ctx.fillText('PAUSADO', LOGICAL_W / 2, 126);

  ctx.font = `600 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#475569';
  ctx.fillText('Moedas e recorde são salvos ao sair!', LOGICAL_W / 2, 150);

  drawCandyButton(ctx, BUTTON_RECTS.pauseResume, '▶ Continuar', '#4ade80', '#16a34a', '#166534', '#ffffff', 17);
  drawCandyButton(ctx, BUTTON_RECTS.pauseHome, '🏠 Voltar ao Início', '#7dd3fc', '#0284c7', '#0369a1', '#ffffff', 16);
  ctx.restore();
}

function drawDifficultyPill(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  id: DifficultyId,
  active: boolean,
): void {
  const cfg = DIFFICULTY_CONFIG[id];
  const color = cfg.color;
  const shadowMap: Record<DifficultyId, string> = {
    normal: '#0369a1',
    hard: '#c2410c',
    hardcore: '#991b1b',
  };
  ctx.save();
  if (!active) {
    ctx.globalAlpha = 0.78;
  }
  drawCandyButton(
    ctx,
    rect,
    cfg.label,
    active ? color : '#fff7e6',
    active ? color : '#e2e8f0',
    active ? shadowMap[id] : '#94a3b8',
    active ? '#ffffff' : OUT,
    13,
    active ? 1.04 : 1,
  );
  ctx.restore();
}

function drawTitleOverlay(ctx: CanvasRenderingContext2D, state: GameState, assets: AssetMap): void {
  ctx.save();

  // Bubbly 3D Logo floating near top (lw=256 at y=10)
  const logo = assets.logo_title;
  const floatY = Math.sin(state.time * 2.2) * 4;
  if (logo && logo.complete && logo.naturalWidth > 0) {
    const lw = 256;
    const lh = (logo.naturalHeight / logo.naturalWidth) * lw;
    ctx.drawImage(logo, LOGICAL_W / 2 - lw / 2, 10 + floatY, lw, lh);
  } else {
    ctx.font = `700 46px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 8; ctx.strokeStyle = OUT;
    ctx.strokeText('SKY DOLPHIN', LOGICAL_W / 2, 76 + floatY);
    ctx.fillStyle = '#fde047';
    ctx.fillText('SKY DOLPHIN', LOGICAL_W / 2, 76 + floatY);
  }

  // Hero mascot preview inside golden ring (ringY=178, clear of difficulty pills at y=238!)
  const ringY = 178 + Math.sin(state.time * 2.8) * 5;
  ctx.save();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(LOGICAL_W / 2, ringY, 54, 38, -0.15, 0, Math.PI * 2); ctx.stroke();
  const previewPhase = state.time % 8.4;
  const previewMood: NarwhalMood =
    previewPhase > 6.8 && previewPhase < 7.8
      ? 'rush'
      : previewPhase > 3.2 && previewPhase < 4.4
        ? 'boost'
        : 'happy';
  const [pCol, pRow] = MOOD_CELL[previewMood];
  const previewSheetKey = SKIN_SHEET_ASSET[state.save.equippedSkin];
  const previewSheet = previewSheetKey ? assets[previewSheetKey] : undefined;
  const hasPreviewSheet = Boolean(previewSheet && previewSheet.complete && previewSheet.naturalWidth > 0);
  const skinImg = assets[SKIN_ASSET[state.save.equippedSkin]] || assets.skin_classic;
  const colorDef = DOLPHIN_COLORS.find((c) => c.id === state.save.dolphinColor);
  ctx.translate(LOGICAL_W / 2, ringY - 2);
  if (previewMood !== 'happy') {
    const pScale = 1 + Math.sin(state.time * 12) * 0.04;
    ctx.scale(pScale, pScale);
  }
  if (hasPreviewSheet && previewSheet) {
    const pw = 116;
    const ph = (140 / 200) * pw;
    if (colorDef && colorDef.filter !== 'none' && 'filter' in ctx && state.save.equippedSkin === 'classic') {
      ctx.save();
      ctx.filter = colorDef.filter;
      drawSheetFrame(ctx, previewSheet, pCol, pRow, 3, 2, pw, ph);
      ctx.restore();
    } else {
      drawSheetFrame(ctx, previewSheet, pCol, pRow, 3, 2, pw, ph);
    }
  } else if (skinImg && skinImg.complete && skinImg.naturalWidth > 0) {
    const h = 84;
    const w = (skinImg.naturalWidth / skinImg.naturalHeight) * h;
    ctx.drawImage(skinImg, -w / 2, -h / 2, w, h);
  }
  ctx.restore();

  // Difficulty pills row (y=238, h=30)
  drawDifficultyPill(ctx, BUTTON_RECTS.diffNormal, 'normal', state.difficulty === 'normal');
  drawDifficultyPill(ctx, BUTTON_RECTS.diffHard, 'hard', state.difficulty === 'hard');
  drawDifficultyPill(ctx, BUTTON_RECTS.diffHardcore, 'hardcore', state.difficulty === 'hardcore');

  // Chunky beveled arcade buttons at y=282
  const pulse = 1 + Math.sin(state.time * 4.2) * 0.03;
  drawCandyButton(ctx, BUTTON_RECTS.shopTitle, '🛍 LOJA', '#fde047', '#f59e0b', '#b45309', OUT, 17);
  drawCandyButton(ctx, BUTTON_RECTS.play, 'JOGAR', '#4ade80', '#16a34a', '#166534', '#ffffff', 24, pulse);
  drawCandyButton(ctx, BUTTON_RECTS.recordsTitle, '🏆 RECORDES', '#7dd3fc', '#0284c7', '#0369a1', '#ffffff', 14);

  // Fortune cookie badge bottom-right
  const canCookie = canClaimFortuneCookie(state.save, new Date().toISOString().slice(0, 10));
  drawCandyButton(
    ctx,
    BUTTON_RECTS.cookieTitle,
    '🥠',
    canCookie ? '#c084fc' : '#cbd5e1',
    canCookie ? '#7e22ce' : '#64748b',
    canCookie ? '#581c87' : '#475569',
    '#ffffff',
    24,
    canCookie ? 1 + Math.sin(state.time * 5.2) * 0.06 : 1,
  );
  if (canCookie) {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BUTTON_RECTS.cookieTitle.x + BUTTON_RECTS.cookieTitle.w - 6, BUTTON_RECTS.cookieTitle.y + 6, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // Coin badge top-right + v7.0 badge bottom-left
  ctx.fillStyle = '#fff7e6';
  ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  roundRect(ctx, LOGICAL_W - 126, 16, 108, 36, 18);
  ctx.fill(); ctx.stroke();
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#d97706';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🪙 ${state.save.coins}`, LOGICAL_W - 72, 34.5);

  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(38,28,71,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('v8.0', 14, LOGICAL_H - 14);
  ctx.restore();
}

function drawGameOverOverlay(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.52)';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Cream candy card with sky-blue frame
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  roundRect(ctx, LOGICAL_W / 2 - 186, 56, 372, 212, 26);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#fff7e6';
  ctx.lineWidth = 2.5;
  roundRect(ctx, LOGICAL_W / 2 - 176, 66, 352, 192, 20);
  ctx.fill(); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 28px ${FONT_DISPLAY}`;
  ctx.lineWidth = 5; ctx.strokeStyle = OUT;
  ctx.strokeText('FIM DA RODADA!', LOGICAL_W / 2, 98);
  ctx.fillStyle = '#fde047';
  ctx.fillText('FIM DA RODADA!', LOGICAL_W / 2, 98);

  ctx.font = `700 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#0284c7';
  ctx.fillText(`Altitude: ${state.maxAltitudeM}m   •   Distância: ${state.worldDistance}m`, LOGICAL_W / 2, 138);
  ctx.fillStyle = '#d97706';
  ctx.fillText(`Recorde: ${state.save.bestAltitudeM}m   •   ${state.save.bestScore} pts`, LOGICAL_W / 2, 170);
  ctx.fillStyle = '#db2777';
  ctx.fillText(`Pontos: ${Math.floor(state.score)}   •   🪙 +${state.runCoins}`, LOGICAL_W / 2, 202);
  ctx.font = `600 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#475569';
  ctx.fillText(`Cofre total: 🪙 ${state.save.coins} moedas`, LOGICAL_W / 2, 234);

  drawCandyButton(ctx, BUTTON_RECTS.retry, 'Jogar de Novo', '#4ade80', '#16a34a', '#166534', '#ffffff', 17);
  drawCandyButton(ctx, BUTTON_RECTS.shopOver, '🛍 LOJA', '#fde047', '#f59e0b', '#b45309', OUT, 16);
  drawCandyButton(ctx, BUTTON_RECTS.recordsOver, '🏆', '#7dd3fc', '#0284c7', '#0369a1', '#ffffff', 20);
  drawCandyButton(ctx, BUTTON_RECTS.shareOver, '📤', '#c084fc', '#7e22ce', '#581c87', '#ffffff', 19);
  ctx.restore();
}
