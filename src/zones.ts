import type { ZoneConfig } from './types.ts';

export const ZONES: readonly ZoneConfig[] = [
  {
    id: 'submarino',
    label: 'Submarino',
    minY: -Infinity,
    maxY: 0,
    gravity: 260,
    badgeColor: '#22d3ee',
    skyTop: '#0369a1',
    skyBottom: '#082f49',
  },
  {
    id: 'cidade',
    label: 'Cidade',
    minY: 0,
    maxY: 1100,
    gravity: 990,
    badgeColor: '#38bdf8',
    skyTop: '#0ea5e9',
    skyBottom: '#bae6fd',
  },
  {
    id: 'ceu',
    label: 'Céu',
    minY: 1100,
    maxY: 2900,
    gravity: 900,
    badgeColor: '#7dd3fc',
    skyTop: '#0284c7',
    skyBottom: '#7dd3fc',
  },
  {
    id: 'estratosfera',
    label: 'Estratosfera',
    minY: 2900,
    maxY: 5200,
    gravity: 780,
    badgeColor: '#c084fc',
    skyTop: '#1e1b4b',
    skyBottom: '#3b82f6',
  },
  {
    id: 'espaco',
    label: 'Espaço',
    minY: 5200,
    maxY: 8200,
    gravity: 570,
    badgeColor: '#f472b6',
    skyTop: '#0f0728',
    skyBottom: '#31105c',
  },
  {
    id: 'hiperespaco',
    label: 'Galáxia',
    minY: 8200,
    maxY: Infinity,
    gravity: 480,
    badgeColor: '#fde047',
    skyTop: '#090418',
    skyBottom: '#581c87',
  },
];

export const MAX_GAUGE_Y = 9200;

export function getZoneForY(worldY: number): ZoneConfig {
  if (worldY < 0) return ZONES[0];
  for (let i = ZONES.length - 1; i >= 1; i -= 1) {
    if (worldY >= ZONES[i].minY) return ZONES[i];
  }
  return ZONES[1];
}

export function worldYToMeters(worldY: number): number {
  return Math.max(0, Math.round(worldY / 4));
}

export function worldXToMeters(worldX: number): number {
  return Math.max(0, Math.round(worldX / 10));
}
