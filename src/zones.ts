import type { DifficultyId, ZoneConfig } from './types.ts';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  shortLabel: string;
  color: string;
  startDonutsBase: number;
  maxStartDonuts: number;
  gravityMult: number;
  cloudScale: number;
  cloudFragileChance: number;
  cloudMoveChance: number;
  donutArcChance: number;
  hazardRateMult: number;
  hazardDonutDrain: number;
  speedScaleRate: number;
  scoreMult: number;
}

export const DIFFICULTY_CONFIG: Record<DifficultyId, DifficultyConfig> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: 'NORMAL',
    color: '#38bdf8',
    startDonutsBase: 5,
    maxStartDonuts: 10,
    gravityMult: 0.93,
    cloudScale: 1.05,
    cloudFragileChance: 0.15,
    cloudMoveChance: 0.10,
    donutArcChance: 0.78,
    hazardRateMult: 0.85,
    hazardDonutDrain: 1,
    speedScaleRate: 0.06,
    scoreMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    shortLabel: 'DIFÍCIL',
    color: '#f97316',
    startDonutsBase: 4,
    maxStartDonuts: 9,
    gravityMult: 1.0,
    cloudScale: 0.92,
    cloudFragileChance: 0.35,
    cloudMoveChance: 0.25,
    donutArcChance: 0.66,
    hazardRateMult: 1.15,
    hazardDonutDrain: 1,
    speedScaleRate: 0.12,
    scoreMult: 1.35,
  },
  hardcore: {
    id: 'hardcore',
    label: 'Hardcore',
    shortLabel: 'HARDCORE',
    color: '#ef4444',
    startDonutsBase: 3,
    maxStartDonuts: 7,
    gravityMult: 1.12,
    cloudScale: 0.80,
    cloudFragileChance: 0.55,
    cloudMoveChance: 0.40,
    donutArcChance: 0.52,
    hazardRateMult: 1.45,
    hazardDonutDrain: 2,
    speedScaleRate: 0.18,
    scoreMult: 1.8,
  },
};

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
    maxY: 3200,
    gravity: 1080,
    badgeColor: '#38bdf8',
    skyTop: '#0ea5e9',
    skyBottom: '#bae6fd',
  },
  {
    id: 'ceu',
    label: 'Céu',
    minY: 3200,
    maxY: 7600,
    gravity: 1000,
    badgeColor: '#22d3ee',
    skyTop: '#0284c7',
    skyBottom: '#7dd3fc',
  },
  {
    id: 'doces',
    label: 'Mundo Doce',
    minY: 7600,
    maxY: 13200,
    gravity: 930,
    badgeColor: '#e879f9',
    skyTop: '#c026d3',
    skyBottom: '#f472b6',
  },
  {
    id: 'estratosfera',
    label: 'Estratosfera',
    minY: 13200,
    maxY: 20400,
    gravity: 850,
    badgeColor: '#818cf8',
    skyTop: '#1e1b4b',
    skyBottom: '#3b82f6',
  },
  {
    id: 'espaco',
    label: 'Espaço',
    minY: 20400,
    maxY: 29600,
    gravity: 700,
    badgeColor: '#f472b6',
    skyTop: '#0f0728',
    skyBottom: '#31105c',
  },
  {
    id: 'hiperespaco',
    label: 'Galáxia',
    minY: 29600,
    maxY: Infinity,
    gravity: 590,
    badgeColor: '#fde047',
    skyTop: '#090418',
    skyBottom: '#581c87',
  },
];

export const MAX_GAUGE_Y = 34000;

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
