import type { CameraState, Dolphin } from './types.ts';

export const LOGICAL_W = 844;
export const LOGICAL_H = 390;

export function createCamera(): CameraState {
  return {
    x: 0,
    y: 120,
    zoom: 0.88,
    anchorX: 0.22,
    anchorY: 0.62,
  };
}

export function updateCamera(
  cam: CameraState,
  dolphin: Dolphin,
  underwater: boolean,
  dt: number,
): void {
  const speed = Math.hypot(dolphin.vx, dolphin.vy);

  // Dynamic anchor: look up & ahead while climbing diagonally; look down while falling
  const targetAnchorX = dolphin.vx > 520 ? 0.19 : 0.24;
  const targetAnchorY = underwater
    ? 0.5
    : dolphin.vy > 90
      ? 0.67
      : dolphin.vy < -90
        ? 0.36
        : 0.54;

  // Dynamic zoom opens smoothly at high speed / high altitude
  const speedFactor = Math.max(0, Math.min(1, (speed - 280) / 520));
  const altFactor = Math.max(0, Math.min(1, dolphin.y / 14000));
  const targetZoom = underwater
    ? 0.96
    : Math.max(0.74, Math.min(0.90, 0.89 - speedFactor * 0.08 - altFactor * 0.07));

  const k = Math.min(1, dt * 6.5);
  cam.anchorX += (targetAnchorX - cam.anchorX) * Math.min(1, dt * 4.5);
  cam.anchorY += (targetAnchorY - cam.anchorY) * Math.min(1, dt * 3.8);
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 3.0);

  const visibleW = LOGICAL_W / cam.zoom;
  const visibleH = LOGICAL_H / cam.zoom;

  const targetX = dolphin.x - visibleW * cam.anchorX;
  const desiredY = dolphin.y - visibleH * (1 - cam.anchorY);

  const minY = underwater ? -275 : -45;
  const targetY = Math.max(minY, desiredY);

  cam.x += (targetX - cam.x) * Math.min(1, dt * 9.0);
  cam.y += (targetY - cam.y) * k;
}

/** Projects 2D world coordinates (worldY increases UPWARD) to logical screen coords. */
export function worldToScreen(
  wx: number,
  wy: number,
  cam: CameraState,
): { x: number; y: number } {
  return {
    x: (wx - cam.x) * cam.zoom,
    y: LOGICAL_H - (wy - cam.y) * cam.zoom,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: CameraState,
): { x: number; y: number } {
  return {
    x: cam.x + sx / cam.zoom,
    y: cam.y + (LOGICAL_H - sy) / cam.zoom,
  };
}
