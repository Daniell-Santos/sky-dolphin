import type { BoostKind, DifficultyId, DolphinColorId, RunRecord, SaveData, SkinId, ZoneId } from './types.ts';

export const STORAGE_KEY = 'sky_dolphin_save_v2';

const VALID_ZONES: readonly ZoneId[] = ['submarino', 'cidade', 'ceu', 'doces', 'estratosfera', 'espaco', 'hiperespaco'];
const VALID_COLORS: readonly DolphinColorId[] = ['blue', 'pink', 'purple', 'gold', 'mint'];
const VALID_SKINS: readonly SkinId[] = ['classic', 'halloween', 'natal', 'astronaut', 'pirate', 'narwhal'];
const VALID_DIFFICULTIES: readonly DifficultyId[] = ['normal', 'hard', 'hardcore'];

export function createDefaultSave(): SaveData {
  return {
    coins: 0,
    bestAltitudeM: 0,
    bestDistanceM: 0,
    bestScore: 0,
    totalRuns: 0,
    totalDonuts: 0,
    bestCombo: 0,
    highestZone: 'cidade',
    topRuns: [],
    lastCookieDate: '',
    achievements: [],
    dolphinColor: 'blue',
    unlockedColors: ['blue'],
    upgrades: {
      startDonuts: 1,
      boostPower: 1,
      rushDuration: 1,
      magnet: 1,
      snorkel: 0,
    },
    unlockedBoosts: ['trampoline', 'balloon', 'pizza', 'money'],
    unlockedSkins: ['classic'],
    equippedSkin: 'classic',
    difficulty: 'hard',
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function mapLegacySkin(id: string): SkinId | null {
  if (VALID_SKINS.includes(id as SkinId)) return id as SkinId;
  if (id === 'sneakers' || id === 'aviator') return 'classic';
  return null;
}

export function normalizeSave(raw: Partial<SaveData> | null | undefined): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;

  const up = raw.upgrades ?? ({} as SaveData['upgrades']);
  const unlockedBoosts = Array.isArray(raw.unlockedBoosts)
    ? (Array.from(new Set([...def.unlockedBoosts, ...raw.unlockedBoosts])) as BoostKind[])
    : def.unlockedBoosts;

  const mappedSkins = Array.isArray(raw.unlockedSkins)
    ? raw.unlockedSkins.map((s) => mapLegacySkin(String(s))).filter((s): s is SkinId => s !== null)
    : [];
  const unlockedSkins = Array.from(new Set(['classic', ...mappedSkins])) as SkinId[];
  const mappedEq = raw.equippedSkin ? mapLegacySkin(String(raw.equippedSkin)) : 'classic';
  const equippedSkin = mappedEq && unlockedSkins.includes(mappedEq) ? mappedEq : 'classic';

  const unlockedColors = Array.isArray(raw.unlockedColors)
    ? (Array.from(new Set(['blue', ...raw.unlockedColors])).filter((c) =>
        VALID_COLORS.includes(c as DolphinColorId),
      ) as DolphinColorId[])
    : def.unlockedColors;
  const dolphinColor =
    raw.dolphinColor && unlockedColors.includes(raw.dolphinColor) ? raw.dolphinColor : 'blue';

  const highestZone =
    raw.highestZone && VALID_ZONES.includes(raw.highestZone) ? raw.highestZone : 'cidade';

  const difficulty: DifficultyId =
    raw.difficulty && VALID_DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : 'hard';

  const topRuns: RunRecord[] = Array.isArray(raw.topRuns)
    ? raw.topRuns
        .filter((r): r is RunRecord => !!r && typeof r === 'object')
        .map((r) => ({
          score: Math.max(0, Math.floor(Number(r.score) || 0)),
          altitudeM: Math.max(0, Math.floor(Number(r.altitudeM) || 0)),
          distanceM: Math.max(0, Math.floor(Number(r.distanceM) || 0)),
          zone: VALID_ZONES.includes(r.zone) ? r.zone : 'cidade',
          date: typeof r.date === 'string' ? r.date : '',
          ...(r.difficulty && VALID_DIFFICULTIES.includes(r.difficulty)
            ? { difficulty: r.difficulty }
            : {}),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
    : [];

  const achievements = Array.isArray(raw.achievements)
    ? Array.from(new Set(raw.achievements.filter((id): id is string => typeof id === 'string')))
    : [];

  return {
    coins: Math.max(0, Math.floor(Number(raw.coins) || 0)),
    bestAltitudeM: Math.max(0, Math.floor(Number(raw.bestAltitudeM) || 0)),
    bestDistanceM: Math.max(0, Math.floor(Number(raw.bestDistanceM) || 0)),
    bestScore: Math.max(0, Math.floor(Number(raw.bestScore) || 0)),
    totalRuns: Math.max(0, Math.floor(Number(raw.totalRuns) || 0)),
    totalDonuts: Math.max(0, Math.floor(Number(raw.totalDonuts) || 0)),
    bestCombo: Math.max(0, Math.floor(Number(raw.bestCombo) || 0)),
    highestZone,
    topRuns,
    lastCookieDate: typeof raw.lastCookieDate === 'string' ? raw.lastCookieDate : '',
    achievements,
    dolphinColor,
    unlockedColors,
    upgrades: {
      startDonuts: clampInt(up.startDonuts, 1, 5, 1),
      boostPower: clampInt(up.boostPower, 1, 5, 1),
      rushDuration: clampInt(up.rushDuration, 1, 5, 1),
      magnet: clampInt(up.magnet, 1, 5, 1),
      snorkel: clampInt(up.snorkel, 0, 5, 0),
    },
    unlockedBoosts,
    unlockedSkins,
    equippedSkin,
    difficulty,
  };
}

let memorySave: SaveData | null = null;

export function loadSave(): SaveData {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeSave(JSON.parse(raw) as Partial<SaveData>);
      memorySave = parsed;
      return parsed;
    }
  } catch {
    // Fallback to in-memory save inside sandboxed WKWebView iframes / Private Mode
  }
  return memorySave ? normalizeSave(memorySave) : createDefaultSave();
}

export function persistSave(data: SaveData): void {
  memorySave = normalizeSave(data);
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(memorySave));
  } catch {
    // Ignore storage errors inside sandboxed WKWebView iframes
  }
}

export function exportSaveCode(save: SaveData): string {
  try {
    const json = JSON.stringify(save);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return `SD6-${b64}`;
  } catch {
    return '';
  }
}

export function importSaveCode(code: string): SaveData | null {
  try {
    const clean = code.trim();
    if (!clean.startsWith('SD6-') && !clean.startsWith('SD5-')) return null;
    const json = decodeURIComponent(escape(atob(clean.slice(4))));
    const parsed = JSON.parse(json) as Partial<SaveData>;
    return normalizeSave(parsed);
  } catch {
    return null;
  }
}
