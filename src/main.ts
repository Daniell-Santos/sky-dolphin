import { ASSET_PATHS, loadAssets } from './assets.ts';
import { GameAudio } from './audio.ts';
import { LOGICAL_H, LOGICAL_W } from './camera.ts';
import { claimFortuneCookie } from './missions.ts';
import {
  applyTapBoost,
  createInitialState,
  finishRun,
  releaseLaunch,
  setDiving,
  startLaunchAim,
  stepWorld,
  togglePause,
} from './physics.ts';
import { BUTTON_RECTS, renderGame, renderLoading } from './renderer.ts';
import { loadSave, persistSave } from './storage.ts';
import type { DifficultyId } from './types.ts';
import { shareRecord, ShopModal } from './ui.ts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const stage = (document.getElementById('stage') || canvas.parentElement || document.body) as HTMLElement;
const rotateGate = document.getElementById('rotate-gate') as HTMLDivElement | null;
const forceBtn = document.getElementById('force-landscape-btn') as HTMLButtonElement | null;
const exitRotateBtn = document.getElementById('exit-rotate-btn') as HTMLButtonElement | null;

const totalAssets = Object.keys(ASSET_PATHS).length;
let loadedAssets = 0;
const assets = loadAssets((n) => {
  loadedAssets = n;
});

const audio = new GameAudio();
let state = createInitialState('title', loadSave());
const shop = new ShopModal(
  stage,
  state.save,
  () => audio.play('buy'),
  (newSave) => {
    state.save = newSave;
  },
);

let forcedLandscape = false;
let pointerStartY: number | null = null;
let divingByPointer = false;

function updateRotateGate(): void {
  if (!rotateGate) return;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isPortrait = window.innerHeight > window.innerWidth * 1.05;
  stage.classList.toggle('forced-landscape', forcedLandscape && isPortrait);
  rotateGate.style.display = isTouch && isPortrait && !forcedLandscape ? 'flex' : 'none';
}

forceBtn?.addEventListener('click', () => {
  forcedLandscape = true;
  updateRotateGate();
  resize();
});

exitRotateBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  forcedLandscape = false;
  updateRotateGate();
  resize();
});

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const isForced = stage.classList.contains('forced-landscape');
  const cssW = isForced ? rect.height : rect.width;
  const cssH = isForced ? rect.width : rect.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round((cssW || LOGICAL_W) * dpr));
  canvas.height = Math.max(1, Math.round((cssH || LOGICAL_H) * dpr));
  updateRotateGate();
}

/** Accurately maps pointer coordinates into LOGICAL_W x LOGICAL_H even under CSS rotate(90deg)! */
function toLogical(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const isForced = stage.classList.contains('forced-landscape');
  if (isForced) {
    return {
      x: ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_W,
      y: ((rect.right - e.clientX) / Math.max(1, rect.width)) * LOGICAL_H,
    };
  }
  return {
    x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W,
    y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H,
  };
}

function hit(pt: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }): boolean {
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function hitPad(
  pt: { x: number; y: number },
  r: { x: number; y: number; w: number; h: number },
  pad: number,
): boolean {
  return pt.x >= r.x - pad && pt.x <= r.x + r.w + pad && pt.y >= r.y - pad && pt.y <= r.y + r.h + pad;
}

function prepareLaunch(): void {
  state = createInitialState('launching', state.save);
  startLaunchAim(state);
}

function setDifficulty(diff: DifficultyId): void {
  state.save.difficulty = diff;
  state.difficulty = diff;
  persistSave(state.save);
  audio.play('buy');
}

canvas.addEventListener('pointerdown', (e) => {
  if (shop.open || loadedAssets < totalAssets) return;
  e.preventDefault();
  audio.unlock();
  const pt = toLogical(e);
  pointerStartY = pt.y;

  if (state.mode === 'title') {
    if (hit(pt, BUTTON_RECTS.diffNormal)) {
      setDifficulty('normal');
      return;
    }
    if (hit(pt, BUTTON_RECTS.diffHard)) {
      setDifficulty('hard');
      return;
    }
    if (hit(pt, BUTTON_RECTS.diffHardcore)) {
      setDifficulty('hardcore');
      return;
    }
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

  if (state.paused) {
    if (hit(pt, BUTTON_RECTS.pauseResume)) {
      togglePause(state, false);
      return;
    }
    if (hit(pt, BUTTON_RECTS.pauseHome)) {
      const beforeCoins = state.save.coins - state.runCoins;
      const saved = state.save;
      finishRun(state);
      const totalEarned = Math.max(0, saved.coins - beforeCoins);
      state = createInitialState('title', saved);
      if (totalEarned > 0) {
        shop.showToast(`🪙 +${totalEarned} moedas salvas! Cofre: ${saved.coins}`, 2600);
      }
      return;
    }
    return;
  }

  if (hitPad(pt, BUTTON_RECTS.pause, 6)) {
    togglePause(state, true);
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
  if (state.mode !== 'playing' || state.paused || pointerStartY === null || divingByPointer) return;
  const pt = toLogical(e);
  if (pt.y - pointerStartY > 34) setDiving(state, true);
});

const stopDive = () => {
  pointerStartY = null;
  divingByPointer = false;
  setDiving(state, false);
};
canvas.addEventListener('pointerup', stopDive);
canvas.addEventListener('pointercancel', stopDive);

window.addEventListener('keydown', (e) => {
  if (shop.open || loadedAssets < totalAssets) return;
  if (
    (e.code === 'Escape' || e.code === 'KeyP') &&
    (state.mode === 'playing' || state.mode === 'underwater')
  ) {
    e.preventDefault();
    togglePause(state);
    return;
  }
  if (state.paused) return;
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
  if (e.code === 'ArrowDown' || e.code === 'KeyS') setDiving(state, false);
});

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resize).observe(stage);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

// Auto-update Service Worker so iPhone Home Screen never stays stuck on old cache!
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.__INLINE_ASSETS__) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {});
  });
}

let last = performance.now();
function frame(now: number): void {
  try {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (loadedAssets < totalAssets) {
      renderLoading(ctx, loadedAssets, totalAssets, canvas.width, canvas.height);
    } else {
      if (!shop.open && !state.paused) {
        stepWorld(state, dt, (sfx) => audio.play(sfx));
        if (state.mode === 'playing' || state.mode === 'underwater') {
          audio.updateMusicState(state.zoneId, state.rushTimer > 0);
        }
      }
      renderGame(ctx, state, assets, audio.muted, audio.musicMuted, canvas.width, canvas.height);
    }
  } catch (err) {
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#261c47';
      ctx.font = 'bold 22px system-ui, sans-serif';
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
