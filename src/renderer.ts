import { LOGICAL_H, LOGICAL_W, worldToScreen } from './camera.ts';
import { canClaimFortuneCookie } from './missions.ts';
import { DOLPHIN_COLORS } from './shop.ts';
import type { AssetKey, AssetMap, BoostKind, CameraState, GameState, SkinId } from './types.ts';
import { getZoneForY, MAX_GAUGE_Y } from './zones.ts';

const RAINBOW = ['#ff3b6b', '#ff9f1c', '#ffe66d', '#2ec4b6', '#3a86ff', '#a855f7'];
const OUT = '#261c47';

export const BUTTON_RECTS = {
  play: { x: LOGICAL_W / 2 - 216, y: 266, w: 158, h: 50 },
  shopTitle: { x: LOGICAL_W / 2 - 46, y: 266, w: 108, h: 50 },
  recordsTitle: { x: LOGICAL_W / 2 + 74, y: 266, w: 68, h: 50 },
  cookieTitle: { x: LOGICAL_W / 2 + 152, y: 266, w: 64, h: 50 },
  retry: { x: LOGICAL_W / 2 - 216, y: 282, w: 164, h: 46 },
  shopOver: { x: LOGICAL_W / 2 - 40, y: 282, w: 106, h: 46 },
  recordsOver: { x: LOGICAL_W / 2 + 76, y: 282, w: 66, h: 46 },
  shareOver: { x: LOGICAL_W / 2 + 152, y: 282, w: 64, h: 46 },
  mute: { x: LOGICAL_W - 84, y: 12, w: 32, h: 32 },
  music: { x: LOGICAL_W - 122, y: 12, w: 32, h: 32 },
  dive: { x: LOGICAL_W - 92, y: LOGICAL_H - 64, w: 48, h: 48 },
};

const BOOST_ASSET: Record<BoostKind, AssetKey> = {
  trampoline: 'boost_trampoline',
  balloon: 'boost_balloon',
  golden_toilet: 'boost_toilet',
  rocket: 'boost_rocket',
  flying_moto: 'boost_moto',
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetMap,
): void {
  const camY = state.camera.y;
  const camX = state.camera.x;
  const skyMidBlend = Math.max(0, Math.min(1, (camY - 900) / 900)) * (1 - Math.max(0, Math.min(1, (camY - 3100) / 1100)));
  const stratBlend = Math.max(0, Math.min(1, (camY - 2600) / 1100)) * (1 - Math.max(0, Math.min(1, (camY - 5200) / 1300)));
  const spaceBlend = Math.max(0, Math.min(1, (camY - 4700) / 1500));
  const galaxyBlend = Math.max(0, Math.min(1, (camY - 7600) / 1200));

  const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
  if (camY < -20) {
    g.addColorStop(0, '#0284c7');
    g.addColorStop(1, '#082f49');
  } else {
    g.addColorStop(0, '#0ea5e9');
    g.addColorStop(1, '#bae6fd');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Cidade (0-1100)
  const cityImg = assets.bg_city_sky;
  if (cityImg && cityImg.complete && cityImg.naturalWidth > 0 && spaceBlend < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - spaceBlend;
    const sc = Math.max(LOGICAL_W / cityImg.naturalWidth, LOGICAL_H / cityImg.naturalHeight) * 1.1;
    const dw = cityImg.naturalWidth * sc;
    const dh = cityImg.naturalHeight * sc;
    const offX = ((camX * 0.1) % dw + dw) % dw;
    const horizonShift = Math.min(dh * 0.72, Math.max(0, camY * 0.18));
    const dy = LOGICAL_H - dh + horizonShift;
    ctx.drawImage(cityImg, -offX, dy, dw, dh);
    ctx.drawImage(cityImg, dw - offX - 1, dy, dw, dh);
    ctx.restore();
  }

  // Céu (1100-2900)
  if (skyMidBlend > 0.03) {
    ctx.save();
    ctx.globalAlpha = skyMidBlend;
    ctx.save();
    ctx.translate(LOGICAL_W * 0.82, 72);
    ctx.rotate(state.time * 0.1);
    ctx.fillStyle = 'rgba(255, 248, 196, 0.16)';
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate((Math.PI * 2) / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-16, -240);
      ctx.lineTo(16, -240);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const bx = (((LOGICAL_W + 140) - ((camX * 0.14) % (LOGICAL_W + 260))) + (LOGICAL_W + 260)) % (LOGICAL_W + 260) - 80;
    const by = 115 + Math.sin(state.time * 1.2) * 10;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#d97706';
    ctx.fillRect(bx - 6, by + 28, 12, 9);
    ctx.strokeRect(bx - 6, by + 28, 12, 9);
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(bx, by, 8, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 5; i += 1) {
      const px = (((i * 220 - camX * (0.12 + (i % 2) * 0.08)) % (LOGICAL_W + 220)) + (LOGICAL_W + 220)) % (LOGICAL_W + 220) - 90;
      const py = 65 + (i % 3) * 105;
      ctx.beginPath();
      ctx.arc(px - 20, py + 6, 18, 0, Math.PI * 2);
      ctx.arc(px, py - 4, 24, 0, Math.PI * 2);
      ctx.arc(px + 24, py + 6, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Estratosfera (2900-5200)
  if (stratBlend > 0.02) {
    ctx.save();
    ctx.globalAlpha = stratBlend;
    const sg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    sg.addColorStop(0, '#0f172a');
    sg.addColorStop(0.55, '#312e81');
    sg.addColorStop(1, '#3b82f6');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const aur = ctx.createLinearGradient(0, 40, LOGICAL_W, 170);
    aur.addColorStop(0, 'rgba(45,212,191,0.28)');
    aur.addColorStop(0.5, 'rgba(168,85,247,0.34)');
    aur.addColorStop(1, 'rgba(56,189,248,0.26)');
    ctx.fillStyle = aur;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    for (let x = 0; x <= LOGICAL_W; x += 28) {
      ctx.lineTo(x, 78 + Math.sin(x * 0.015 + state.time * 1.4) * 20);
    }
    for (let x = LOGICAL_W; x >= 0; x -= 28) {
      ctx.lineTo(x, 148 + Math.sin(x * 0.018 + state.time * 1.1 + 1.4) * 16);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(125,211,252,0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(LOGICAL_W * 0.5, LOGICAL_H + 380, 445, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();

    const sx = (((LOGICAL_W + 120) - ((camX * 0.16) % (LOGICAL_W + 240))) + (LOGICAL_W + 240)) % (LOGICAL_W + 240) - 60;
    const sy = 102 + Math.sin(state.time * 2) * 8;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.22);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-30, -6, 18, 12);
    ctx.strokeRect(-30, -6, 18, 12);
    ctx.fillRect(12, -6, 18, 12);
    ctx.strokeRect(12, -6, 18, 12);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-10, -8, 20, 16);
    ctx.strokeRect(-10, -8, 20, 16);
    ctx.restore();
    ctx.restore();
  }

  // Espaço (5200-8200)
  const spaceImg = assets.bg_space;
  if (spaceImg && spaceImg.complete && spaceImg.naturalWidth > 0 && spaceBlend > 0.01) {
    ctx.save();
    ctx.globalAlpha = spaceBlend;
    const sc = Math.max(LOGICAL_W / spaceImg.naturalWidth, LOGICAL_H / spaceImg.naturalHeight);
    const dw = spaceImg.naturalWidth * sc;
    const dh = spaceImg.naturalHeight * sc;
    const offX = ((camX * 0.05) % dw + dw) % dw;
    const dy = (LOGICAL_H - dh) * 0.5;
    ctx.drawImage(spaceImg, -offX, dy, dw, dh);
    ctx.drawImage(spaceImg, dw - offX - 1, dy, dw, dh);
    ctx.restore();
  }

  // Galáxia (8200+)
  if (galaxyBlend > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = galaxyBlend * 0.42;
    const gg = ctx.createRadialGradient(LOGICAL_W * 0.3, LOGICAL_H * 0.3, 20, LOGICAL_W * 0.3, LOGICAL_H * 0.3, 280);
    gg.addColorStop(0, 'rgba(236,72,153,0.7)');
    gg.addColorStop(1, 'rgba(236,72,153,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    const gg2 = ctx.createRadialGradient(LOGICAL_W * 0.72, LOGICAL_H * 0.65, 20, LOGICAL_W * 0.72, LOGICAL_H * 0.65, 260);
    gg2.addColorStop(0, 'rgba(34,211,238,0.65)');
    gg2.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = gg2;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.restore();
  }

  if (camY > 2500) {
    const starAlpha = Math.max(0, Math.min(1, (camY - 2500) / 2000));
    ctx.save();
    for (let i = 0; i < 48; i += 1) {
      const sx = (((i * 197 - camX * (0.08 + (i % 3) * 0.05)) % LOGICAL_W) + LOGICAL_W) % LOGICAL_W;
      const sy = (((i * 83 + camY * (0.08 + (i % 3) * 0.04)) % LOGICAL_H) + LOGICAL_H) % LOGICAL_H;
      const a = starAlpha * (0.4 + 0.6 * Math.sin(state.time * 3.8 + i));
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 3) * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spaceBlend > 0.35) {
      const shootPhase = (state.time * 0.45) % 1;
      if (shootPhase < 0.28) {
        const sp = shootPhase / 0.28;
        const shx = LOGICAL_W - sp * (LOGICAL_W + 140);
        const shy = 36 + sp * 135;
        const sg = ctx.createLinearGradient(shx, shy, shx + 64, shy - 22);
        sg.addColorStop(0, 'rgba(255,255,255,0.95)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(shx, shy);
        ctx.lineTo(shx + 64, shy - 22);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Wind lines during Sugar Rush or Fast Dive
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
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 54);
        ctx.stroke();
      } else {
        const x = LOGICAL_W + 90 - p * (LOGICAL_W + 240);
        const y = ((i * 59 + p * 190) % (LOGICAL_H + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 74, y - 34);
        ctx.stroke();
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
  wg.addColorStop(0, 'rgba(14, 165, 233, 0.86)');
  wg.addColorStop(0.45, 'rgba(3, 105, 161, 0.94)');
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

  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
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
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i += 1) {
      const rx = ((i * 190 - cam.x * 0.25) % (LOGICAL_W + 200) + (LOGICAL_W + 200)) % (LOGICAL_W + 200) - 80;
      ctx.fillStyle = 'rgba(125,211,252,0.12)';
      ctx.beginPath();
      ctx.moveTo(rx, surface.y);
      ctx.lineTo(rx + 60, surface.y);
      ctx.lineTo(rx - 20, LOGICAL_H);
      ctx.lineTo(rx - 90, LOGICAL_H);
      ctx.closePath();
      ctx.fill();
    }
    const gPos = worldToScreen(state.geyserX, -110, cam);
    if (gPos.x > -40 && gPos.x < LOGICAL_W + 40) {
      ctx.fillStyle = 'rgba(34,211,238,0.65)';
      ctx.fillRect(gPos.x - 16, surface.y, 32, LOGICAL_H - surface.y);
    }
  }
  ctx.restore();
}

function drawSkinAccessory(
  ctx: CanvasRenderingContext2D,
  skin: SkinId,
  w: number,
  h: number,
): void {
  if (skin === 'classic') return;
  ctx.save();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.2;
  if (skin === 'sneakers') {
    ctx.fillStyle = '#ff3b6b';
    roundRect(ctx, -18, h * 0.22, 22, 11, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-16, h * 0.22 + 8, 18, 3);
    ctx.fillStyle = '#fde047';
    roundRect(ctx, 6, h * 0.19, 20, 10, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, h * 0.19 + 7, 16, 3);
  } else if (skin === 'aviator') {
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, w * 0.16, -h * 0.34, 16, 9, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(125,211,252,0.6)';
    ctx.fillRect(w * 0.18, -h * 0.32, 6, 4);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, -h * 0.02);
    ctx.quadraticCurveTo(-w * 0.14, -h * 0.22, -w * 0.34, -h * 0.14);
    ctx.stroke();
  } else if (skin === 'astronaut') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(w * 0.24, -h * 0.14, 24, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(w * 0.16, -h * 0.3, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'narwhal') {
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, -h * 0.22);
    ctx.lineTo(w * 0.72, -h * 0.42);
    ctx.lineTo(w * 0.4, -h * 0.12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawLaunchMeter(ctx: CanvasRenderingContext2D, state: GameState): void {
  const power = Math.max(0, Math.sin(state.launchPhase));
  const mx = LOGICAL_W * 0.5 - 120;
  const my = 148;
  const mw = 240;
  const mh = 22;

  ctx.save();
  ctx.font = '900 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUT;
  ctx.strokeText('TOQUE PARA LANÇAR!', LOGICAL_W / 2, my - 20);
  ctx.fillStyle = '#fde047';
  ctx.fillText('TOQUE PARA LANÇAR!', LOGICAL_W / 2, my - 20);

  // Meter background
  ctx.fillStyle = 'rgba(20,16,46,0.82)';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  roundRect(ctx, mx, my, mw, mh, 11);
  ctx.fill();
  ctx.stroke();

  // Sweet-spot highlight band (0.82..1.0)
  ctx.fillStyle = 'rgba(34,197,94,0.45)';
  roundRect(ctx, mx + mw * 0.82, my + 2, mw * 0.16, mh - 4, 8);
  ctx.fill();

  // Animated fill bar
  const fg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  fg.addColorStop(0, '#38bdf8');
  fg.addColorStop(0.65, '#facc15');
  fg.addColorStop(1, '#22c55e');
  ctx.fillStyle = fg;
  roundRect(ctx, mx + 3, my + 3, Math.max(8, (mw - 6) * power), mh - 6, 8);
  ctx.fill();

  // Indicator needle
  const nx = mx + 3 + (mw - 6) * power;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(nx - 2, my - 4, 4, mh + 8);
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
    ctx.fillStyle = 'rgba(20,16,46,0.82)';
    ctx.strokeStyle = bestSpecial.color;
    ctx.lineWidth = 2;
    roundRect(ctx, px - 16, py - 16, 32, 32, 16);
    ctx.fill();
    ctx.stroke();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bestSpecial.label, px, py + 1);
    ctx.restore();
  }
}

function drawVerticalAltitudeGauge(ctx: CanvasRenderingContext2D, state: GameState): void {
  const gx = LOGICAL_W - 24;
  const gy = 58;
  const gh = LOGICAL_H - 92;
  ctx.save();
  ctx.fillStyle = 'rgba(20,16,46,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, gx - 6, gy, 12, gh, 6);
  ctx.fill();
  ctx.stroke();

  const fg = ctx.createLinearGradient(0, gy + gh, 0, gy);
  fg.addColorStop(0, '#0ea5e9');
  fg.addColorStop(0.28, '#38bdf8');
  fg.addColorStop(0.54, '#a855f7');
  fg.addColorStop(0.84, '#f472b6');
  fg.addColorStop(1, '#fde047');
  const ratio = Math.max(0, Math.min(1, state.dolphin.y / MAX_GAUGE_Y));
  const fillH = Math.max(8, gh * ratio);
  ctx.fillStyle = fg;
  roundRect(ctx, gx - 4, gy + gh - fillH, 8, fillH, 4);
  ctx.fill();

  const milestones: Array<[number, string]> = [
    [0, '🌊'],
    [1100, '☁️'],
    [2900, '🌌'],
    [5200, '🪐'],
    [8200, '✨'],
  ];
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const [my, icon] of milestones) {
    const r = Math.max(0, Math.min(1, my / MAX_GAUGE_Y));
    const py = gy + gh - gh * r;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(gx - 9, py - 0.5, 4, 1);
    ctx.fillText(icon, gx - 11, py);
  }

  const dy = gy + gh - gh * ratio;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, dy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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

  drawSkyBackdrop(ctx, state, assets);
  const z = cam.zoom;

  // Clouds
  const cImg = assets.cloud_bouncy;
  for (const c of state.clouds) {
    const sp = worldToScreen(c.x, c.y, cam);
    if (sp.x < -160 || sp.x > LOGICAL_W + 160 || sp.y < -120 || sp.y > LOGICAL_H + 120) continue;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale((1 + c.squish * 0.16) * z, (1 - c.squish * 0.22) * z);
    if (cImg && cImg.complete && cImg.naturalWidth > 0) {
      const h = (cImg.naturalHeight / cImg.naturalWidth) * c.w;
      ctx.drawImage(cImg, -c.w / 2, -h / 2, c.w, h);
    }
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
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, rg.r, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, rg.r, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    if (im && im.complete && im.naturalWidth > 0) {
      const h = (im.naturalHeight / im.naturalWidth) * b.w;
      ctx.drawImage(im, -b.w / 2, -h / 2, b.w, h);
    }
    ctx.restore();
  }

  // Hazards
  for (const hz of state.hazards) {
    if (hz.hit) continue;
    const sp = worldToScreen(hz.x, hz.y, cam);
    if (sp.x < -130 || sp.x > LOGICAL_W + 130 || sp.y < -120 || sp.y > LOGICAL_H + 120) continue;
    const key: AssetKey =
      hz.kind === 'tnt' ? 'tnt_hazard' : hz.kind === 'octopus' ? 'octopus' : hz.kind === 'crow' ? 'crow' : 'thundercloud';
    const im = assets[key];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(z, z);
    if (hz.kind === 'tnt') ctx.rotate(Math.sin(state.time * 3.8 + hz.phase) * 0.12);
    if (im && im.complete && im.naturalWidth > 0) {
      const h = (im.naturalHeight / im.naturalWidth) * hz.w;
      ctx.drawImage(im, -hz.w / 2, -h / 2, hz.w, h);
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
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
      glow.addColorStop(0, it.kind === 'rainbow' ? 'rgba(255,230,109,0.88)' : 'rgba(253,224,71,0.7)');
      glow.addColorStop(0.55, 'rgba(244,114,182,0.38)');
      glow.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.rotate(Math.sin(state.time * 2.8 + it.phase) * 0.13);
    const key: AssetKey =
      it.kind === 'rainbow' ? 'donut_rainbow' : it.kind === 'pile' ? 'donut_pile' : it.kind === 'gold' ? 'donut_gold' : 'donut_pink';
    const im = assets[key];
    const sz = it.kind === 'pile' ? 58 : it.kind === 'rainbow' ? 46 : 36;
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
    if (state.rushTimer > 0) {
      RAINBOW.forEach((col, idx) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 6 * z;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        const off = (idx - 2.5) * 4.5 * z;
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
        ctx.fillStyle = `rgba(224,242,254,${(r * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r * 8.5 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Sleek Cute Dolphin + Color tint + Skin
  const dsp = worldToScreen(d.x, d.y, cam);
  ctx.save();
  ctx.translate(dsp.x, dsp.y);
  if (state.rushTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 62 * z);
    aura.addColorStop(0, 'rgba(255,230,109,0.55)');
    aura.addColorStop(0.55, 'rgba(236,72,153,0.3)');
    aura.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 62 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.rotate(d.angle);
  ctx.scale((2 - d.squash) * z, d.squash * z);
  const dImg = assets.dolphin_cute;
  const dw = 112;
  const dh = dImg && dImg.naturalWidth > 0 ? (dImg.naturalHeight / dImg.naturalWidth) * dw : 56;
  const colorDef = DOLPHIN_COLORS.find((c) => c.id === state.save.dolphinColor);
  if (dImg && dImg.complete && dImg.naturalWidth > 0) {
    if (colorDef && colorDef.filter !== 'none' && 'filter' in ctx) {
      ctx.save();
      ctx.filter = colorDef.filter;
      ctx.drawImage(dImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(dImg, -dw / 2, -dh / 2, dw, dh);
    }
  }
  drawSkinAccessory(ctx, state.save.equippedSkin, dw, dh);
  if (state.zapTimer > 0 && Math.floor(state.time * 24) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(253,224,71,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawOceanAndUnderwater(ctx, state, cam);

  // Particles
  for (const p of state.particles) {
    const sp = worldToScreen(p.x, p.y, cam);
    ctx.save();
    if (p.glow) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, p.size * 0.72 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Popups
  ctx.save();
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    const sp = worldToScreen(pop.x, pop.y, cam);
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUT;
    ctx.strokeText(pop.text, sp.x, sp.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, sp.x, sp.y);
  }
  ctx.restore();

  // Ripples
  for (const rp of state.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${(Math.max(0, rp.life / rp.maxLife) * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crow smudge
  if (state.crowBlindTimer > 0) {
    const a = Math.min(0.82, state.crowBlindTimer * 0.75);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(LOGICAL_W * 0.56, LOGICAL_H * 0.45, 76, 0, Math.PI * 2);
    ctx.arc(LOGICAL_W * 0.47, LOGICAL_H * 0.56, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CORVO!', LOGICAL_W * 0.53, LOGICAL_H * 0.46);
    ctx.restore();
  }

  if (state.mode === 'launching') {
    drawLaunchMeter(ctx, state);
  } else if (state.mode === 'playing' || state.mode === 'underwater') {
    drawEdgeRadar(ctx, state, cam);
    drawVerticalAltitudeGauge(ctx, state);
    drawHud(ctx, state, assets, muted, musicMuted);
  } else if (state.mode === 'title') {
    drawTitleOverlay(ctx, state);
  } else {
    drawGameOverOverlay(ctx, state);
  }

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

  // Donut fuel pill
  ctx.fillStyle = 'rgba(20,16,46,0.74)';
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, 16, 12, 86, 34, 17);
  ctx.fill();
  ctx.stroke();
  if (assets.donut_pink && assets.donut_pink.complete) {
    ctx.drawImage(assets.donut_pink, 23, 16, 26, 23);
  }
  ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = state.donuts <= 2 ? '#fca5a5' : '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(state.donuts), 56, 29.5);

  // Altitude + Zone pill
  ctx.fillStyle = 'rgba(20,16,46,0.74)';
  roundRect(ctx, LOGICAL_W / 2 - 104, 10, 208, 38, 19);
  ctx.fill();
  ctx.stroke();
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.altitudeM.toLocaleString('pt-BR')}m`, LOGICAL_W / 2 - 34, 29.5);
  ctx.font = '800 12px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = zone.badgeColor;
  ctx.fillText(zone.label, LOGICAL_W / 2 + 44, 29.5);

  // Coins & score pill
  ctx.fillStyle = 'rgba(20,16,46,0.74)';
  roundRect(ctx, LOGICAL_W - 266, 12, 136, 34, 17);
  ctx.fill();
  ctx.stroke();
  ctx.font = '800 13px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'left';
  ctx.fillText(`🪙${state.runCoins}`, LOGICAL_W - 252, 29.5);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.floor(state.score)), LOGICAL_W - 142, 29.5);

  // Music toggle
  const mu = BUTTON_RECTS.music;
  ctx.fillStyle = 'rgba(20,16,46,0.74)';
  roundRect(ctx, mu.x, mu.y, mu.w, mu.h, 16);
  ctx.fill(); ctx.stroke();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = musicMuted ? '#64748b' : '#7dd3fc';
  ctx.fillText('🎵', mu.x + mu.w / 2, mu.y + mu.h / 2 + 1);

  // Mute toggle
  const m = BUTTON_RECTS.mute;
  ctx.fillStyle = 'rgba(20,16,46,0.74)';
  roundRect(ctx, m.x, m.y, m.w, m.h, 16);
  ctx.fill(); ctx.stroke();
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = muted ? '#fca5a5' : '#e2e8f0';
  ctx.fillText(muted ? '🔇' : '🔊', m.x + m.w / 2, m.y + m.h / 2 + 1);

  // Sugar Rush bar
  if (state.rushTimer > 0) {
    const frac = Math.max(0, Math.min(1, state.rushTimer / Math.max(1, state.rushMax)));
    ctx.fillStyle = 'rgba(20,16,46,0.74)';
    roundRect(ctx, LOGICAL_W / 2 - 86, 54, 172, 10, 5);
    ctx.fill();
    const rg = ctx.createLinearGradient(LOGICAL_W / 2 - 84, 0, LOGICAL_W / 2 + 84, 0);
    rg.addColorStop(0, '#ff3b6b'); rg.addColorStop(0.5, '#ffe66d'); rg.addColorStop(1, '#38bdf8');
    ctx.fillStyle = rg;
    roundRect(ctx, LOGICAL_W / 2 - 84, 56, 168 * frac, 6, 3);
    ctx.fill();
  }

  // Mission pill bottom-left
  const mis = state.mission;
  ctx.fillStyle = mis.completed ? 'rgba(21,128,61,0.82)' : 'rgba(20,16,46,0.72)';
  ctx.strokeStyle = mis.completed ? '#86efac' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, 14, LOGICAL_H - 36, 212, 24, 12);
  ctx.fill(); ctx.stroke();
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    mis.completed ? `✅ ${mis.label} (+${mis.reward}🪙)` : `🎯 ${mis.label} (${mis.progress}/${mis.target})`,
    24,
    LOGICAL_H - 23.5,
  );

  // Fast Dive thumb button bottom-right
  const dv = BUTTON_RECTS.dive;
  ctx.fillStyle = state.diving ? 'rgba(14,165,233,0.92)' : 'rgba(20,16,46,0.72)';
  ctx.strokeStyle = state.diving ? '#fde047' : 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 2;
  roundRect(ctx, dv.x, dv.y, dv.w, dv.h, 24);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('⬇', dv.x + dv.w / 2, dv.y + dv.h / 2 + 1);

  // Celebration banner
  const banner =
    state.missionBannerTimer > 0
      ? state.missionBannerText
      : state.comboTitleTimer > 0
        ? state.comboTitle
        : state.zoneBannerTimer > 0
          ? state.zoneBannerText
          : '';
  if (banner) {
    ctx.font = '900 19px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUT;
    ctx.strokeText(banner, LOGICAL_W / 2, 88);
    ctx.fillStyle = state.missionBannerTimer > 0 ? '#86efac' : state.comboTitleTimer > 0 ? '#fde047' : zone.badgeColor;
    ctx.fillText(banner, LOGICAL_W / 2, 88);
  }

  ctx.restore();
}

function drawTitleOverlay(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.fillStyle = 'rgba(11,17,32,0.2)';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 48px system-ui, -apple-system, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = OUT;
  ctx.strokeText('SKY DOLPHIN', LOGICAL_W / 2, 96);
  const tg = ctx.createLinearGradient(LOGICAL_W / 2 - 140, 72, LOGICAL_W / 2 + 140, 120);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, '#7dd3fc');
  tg.addColorStop(1, '#fde047');
  ctx.fillStyle = tg;
  ctx.fillText('SKY DOLPHIN', LOGICAL_W / 2, 96);

  ctx.font = '800 13px system-ui, -apple-system, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUT;
  ctx.strokeText('Voo diagonal livre  •  Mergulho rápido  •  Anéis Turbo!', LOGICAL_W / 2, 138);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Voo diagonal livre  •  Mergulho rápido  •  Anéis Turbo!', LOGICAL_W / 2, 138);

  const p = BUTTON_RECTS.play;
  const pulse = 1 + Math.sin(state.time * 4.5) * 0.03;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.scale(pulse, pulse);
  const bg = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
  bg.addColorStop(0, '#ff69b4'); bg.addColorStop(1, '#db2777');
  ctx.fillStyle = bg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 25);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 20px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('JOGAR', 0, 1);
  ctx.restore();

  const s = BUTTON_RECTS.shopTitle;
  const sg = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
  sg.addColorStop(0, '#fbbf24'); sg.addColorStop(1, '#d97706');
  ctx.fillStyle = sg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  roundRect(ctx, s.x, s.y, s.w, s.h, 25);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 17px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#261c47';
  ctx.fillText('LOJA', s.x + s.w / 2, s.y + s.h / 2 + 1);

  const rc = BUTTON_RECTS.recordsTitle;
  const rcg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
  rcg.addColorStop(0, '#38bdf8'); rcg.addColorStop(1, '#0284c7');
  ctx.fillStyle = rcg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  roundRect(ctx, rc.x, rc.y, rc.w, rc.h, 25);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('🏆', rc.x + rc.w / 2, rc.y + rc.h / 2 + 1);

  // Daily Fortune Cookie button
  const ck = BUTTON_RECTS.cookieTitle;
  const canCookie = canClaimFortuneCookie(state.save, new Date().toISOString().slice(0, 10));
  ctx.fillStyle = canCookie ? '#22c55e' : '#334155';
  ctx.strokeStyle = canCookie ? '#fde047' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.6;
  roundRect(ctx, ck.x, ck.y, ck.w, ck.h, 25);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('🥠', ck.x + ck.w / 2, ck.y + ck.h / 2 + 1);
  if (canCookie) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(ck.x + ck.w - 10, ck.y + 10, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGameOverOverlay(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.fillStyle = 'rgba(11,17,32,0.68)';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  ctx.fillStyle = 'rgba(20,16,46,0.94)';
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2;
  roundRect(ctx, LOGICAL_W / 2 - 170, 68, 340, 198, 24);
  ctx.fill(); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 24px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FIM DA RODADA', LOGICAL_W / 2, 102);

  ctx.font = '800 14px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`Altitude máx: ${state.maxAltitudeM}m  •  Distância: ${state.worldDistance}m`, LOGICAL_W / 2, 142);
  ctx.fillStyle = '#fde047';
  ctx.fillText(`Recorde: ${state.save.bestAltitudeM}m  •  ${state.save.bestScore} pts`, LOGICAL_W / 2, 172);
  ctx.fillStyle = '#f9a8d4';
  ctx.fillText(`Rodada: ${Math.floor(state.score)} pts  •  🪙 +${state.runCoins}`, LOGICAL_W / 2, 204);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`Cofre total: 🪙 ${state.save.coins} moedas`, LOGICAL_W / 2, 238);

  const r = BUTTON_RECTS.retry;
  const rg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  rg.addColorStop(0, '#38bdf8'); rg.addColorStop(1, '#0284c7');
  ctx.fillStyle = rg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
  roundRect(ctx, r.x, r.y, r.w, r.h, 23);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Jogar de Novo', r.x + r.w / 2, r.y + r.h / 2 + 1);

  const s = BUTTON_RECTS.shopOver;
  const sg = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
  sg.addColorStop(0, '#fbbf24'); sg.addColorStop(1, '#d97706');
  ctx.fillStyle = sg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  roundRect(ctx, s.x, s.y, s.w, s.h, 23);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#261c47';
  ctx.fillText('LOJA', s.x + s.w / 2, s.y + s.h / 2 + 1);

  const rc = BUTTON_RECTS.recordsOver;
  const rcg = ctx.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
  rcg.addColorStop(0, '#a855f7'); rcg.addColorStop(1, '#7e22ce');
  ctx.fillStyle = rcg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  roundRect(ctx, rc.x, rc.y, rc.w, rc.h, 23);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('🏆', rc.x + rc.w / 2, rc.y + rc.h / 2 + 1);

  const sh = BUTTON_RECTS.shareOver;
  const shg = ctx.createLinearGradient(sh.x, sh.y, sh.x, sh.y + sh.h);
  shg.addColorStop(0, '#22c55e'); shg.addColorStop(1, '#15803d');
  ctx.fillStyle = shg; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  roundRect(ctx, sh.x, sh.y, sh.w, sh.h, 23);
  ctx.fill(); ctx.stroke();
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('📤', sh.x + sh.w / 2, sh.y + sh.h / 2 + 1);
  ctx.restore();
}
