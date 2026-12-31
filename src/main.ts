import { loadAssets } from './assets.ts';
import { GameAudio } from './audio.ts';
import { LOGICAL_H, LOGICAL_W } from './camera.ts';
import { claimFortuneCookie } from './missions.ts';
import {
  applyTapBoost,
  createInitialState,
  releaseLaunch,
  setDiving,
  startLaunchAim,
  stepWorld,
} from './physics.ts';
import { BUTTON_RECTS, renderGame } from './renderer.ts';
import { loadSave, persistSave } from './storage.ts';
import { shareRecord, ShopModal } from './ui.ts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const stage = (canvas.parentElement || document.body) as HTMLElement;
const rotateHint = document.getElementById('rotate-hint') as HTMLDivElement | null;
const dismissRotate = document.getElementById('dismiss-rotate') as HTMLButtonElement | null;

const assets = loadAssets();
const audio = new GameAudio();
let state = createInitialState('title', loadSave());
const shop = new ShopModal(stage, state.save, () => audio.play('buy'));
let rotateDismissed = false;
let pointerStartY: number | null = null;
let divingByPointer = false;

function updateRotateHint(): void {
  if (!rotateHint) return;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isPortrait = window.innerHeight > window.innerWidth * 1.05;
  rotateHint.style.display = isTouch && isPortrait && !rotateDismissed ? 'flex' : 'none';
}

dismissRotate?.addEventListener('click', () => {
  rotateDismissed = true;
  updateRotateHint();
});

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round((rect.width || LOGICAL_W) * dpr));
  canvas.height = Math.max(1, Math.round((rect.height || LOGICAL_H) * dpr));
  updateRotateHint();
}

function toLogical(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W,
    y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H,
  };
}

function hit(pt: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }): boolean {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function prepareLaunch(): void {
  state = createInitialState('launching', loadSave());
  startLaunchAim(state);
}

canvas.addEventListener('pointerdown', (e) => {
  if (shop.open) return;
  e.preventDefault();
  audio.unlock();
  const pt = toLogical(e);
  pointerStartY = pt.y;

  if (state.mode === 'title') {
    if (hit(pt, BUTTON_RECTS.shopTitle)) {
      shop.show(state.save, 'upgrades');
      return;
    }
    if (hit(pt, BUTTON_RECTS.recordsTitle)) {
      shop.show(state.save, 'records');
      return;
    }
    if (hit(pt, BUTTON_RECTS.cookieTitle)) {
      const today = new Date().toISOString().slice(0, 10);
      const res = claimFortuneCookie(state.save, today);
      if (res.claimed) {
        persistSave(state.save);
        audio.play('combo');
        shop.showToast(`🥠 +${res.coins}🪙! "${res.message}"`, 4200);
      } else {
        shop.showToast(`🥠 ${res.message}`, 2400);
      }
      return;
    }
    prepareLaunch();
    return;
  }

  if (state.mode === 'launching') {
    const res = releaseLaunch(state);
    audio.play(res.quality === 'perfect' ? 'combo' : 'launch');
    audio.updateMusicState(state.zoneId, false);
    return;
  }

  if (state.mode === 'gameover') {
    if (hit(pt, BUTTON_RECTS.shopOver)) {
      shop.show(state.save, 'upgrades');
      return;
    }
    if (hit(pt, BUTTON_RECTS.recordsOver)) {
      shop.show(state.save, 'records');
      return;
    }
    if (hit(pt, BUTTON_RECTS.shareOver)) {
      shareRecord(state.save).then((res) => {
        shop.showToast(
          res === 'shared'
            ? 'Recorde compartilhado!'
            : res === 'copied'
              ? 'Copiado! Cole no WhatsApp 🚀'
              : 'Abra Recordes para compartilhar.',
        );
      });
      return;
    }
    prepareLaunch();
    return;
  }

  if (hit(pt, BUTTON_RECTS.mute)) {
    audio.toggleMute();
    return;
  }
  if (hit(pt, BUTTON_RECTS.music)) {
    audio.toggleMusic();
    return;
  }
  if (hit(pt, BUTTON_RECTS.dive)) {
    divingByPointer = true;
    setDiving(state, true);
    return;
  }

  if (applyTapBoost(state, pt.x, pt.y)) {
    audio.play('boost');
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (state.mode !== 'playing' || pointerStartY === null || divingByPointer) return;
  const pt = toLogical(e);
  if (pt.y - pointerStartY > 34) {
    setDiving(state, true);
  }
});

const stopDive = () => {
  pointerStartY = null;
  divingByPointer = false;
  setDiving(state, false);
};
canvas.addEventListener('pointerup', stopDive);
canvas.addEventListener('pointercancel', stopDive);

window.addEventListener('keydown', (e) => {
  if (shop.open) return;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    setDiving(state, true);
    return;
  }
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    audio.unlock();
    if (state.mode === 'title' || state.mode === 'gameover') {
      prepareLaunch();
    } else if (state.mode === 'launching') {
      const res = releaseLaunch(state);
      audio.play(res.quality === 'perfect' ? 'combo' : 'launch');
      audio.updateMusicState(state.zoneId, false);
    } else if (applyTapBoost(state)) {
      audio.play('boost');
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    setDiving(state, false);
  }
});

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resize).observe(canvas);
}
window.addEventListener('resize', resize);
resize();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.__INLINE_ASSETS__) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let last = performance.now();
function frame(now: number): void {
  try {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!shop.open) {
      stepWorld(state, dt, (sfx) => audio.play(sfx));
      if (state.mode === 'playing' || state.mode === 'underwater') {
        audio.updateMusicState(state.zoneId, state.rushTimer > 0);
      }
    }
    renderGame(ctx, state, assets, audio.muted, audio.musicMuted, canvas.width, canvas.height);
  } catch (err) {
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Erro: ${String(err instanceof Error ? err.message : err).slice(0, 48)}`,
        canvas.width / 2,
        canvas.height / 2,
      );
    } catch {
      // Ignore fallback error
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
