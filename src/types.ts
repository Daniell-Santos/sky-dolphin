export type GameMode = 'title' | 'launching' | 'playing' | 'underwater' | 'gameover';

export type DifficultyId = 'normal' | 'hard' | 'hardcore';

export type ZoneId =
  | 'submarino'
  | 'cidade'
  | 'ceu'
  | 'doces'
  | 'estratosfera'
  | 'espaco'
  | 'hiperespaco';

export type SkinId = 'classic' | 'halloween' | 'natal' | 'astronaut' | 'pirate' | 'narwhal';

export type NarwhalMood = 'happy' | 'boost' | 'eat' | 'scared' | 'hurt' | 'rush';

export type DolphinColorId = 'blue' | 'pink' | 'purple' | 'gold' | 'mint';

export type UpgradeId = 'startDonuts' | 'boostPower' | 'rushDuration' | 'magnet' | 'snorkel';

export type BoostKind =
  | 'trampoline'
  | 'balloon'
  | 'pizza'
  | 'money'
  | 'monkey'
  | 'lips'
  | 'golden_toilet'
  | 'rocket'
  | 'flying_moto';

export type HazardKind =
  | 'seagull'
  | 'mine'
  | 'plant'
  | 'thunder'
  | 'tnt'
  | 'drone'
  | 'plasma'
  | 'ufo'
  | 'asteroid'
  | 'jellyfish';

export type DonutKind = 'pink' | 'gold' | 'pile' | 'rainbow';

export interface ZoneConfig {
  id: ZoneId;
  label: string;
  minY: number;
  maxY: number;
  gravity: number;
  badgeColor: string;
  skyTop: string;
  skyBottom: string;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  anchorX: number;
  anchorY: number;
}

export interface Dolphin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  squash: number;
  trail: Array<{ x: number; y: number }>;
}

export interface CloudPlatform {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  w: number;
  variant: 0 | 1 | 2;
  phase: number;
  squish: number;
  cooldown: number;
  fragile?: boolean;
  broken?: boolean;
  moveAmp?: number;
  moveSpeed?: number;
}

export interface DonutItem {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: DonutKind;
  phase: number;
  collected: boolean;
  gravityBound?: boolean;
}

export interface TurboRing {
  id: number;
  x: number;
  y: number;
  r: number;
  used: boolean;
  phase: number;
}

export interface BoostObject {
  id: number;
  x: number;
  y: number;
  baseY: number;
  w: number;
  kind: BoostKind;
  phase: number;
  cooldown: number;
  used: boolean;
}

export interface HazardItem {
  id: number;
  x: number;
  y: number;
  baseY: number;
  w: number;
  kind: HazardKind;
  phase: number;
  cooldown: number;
  hit: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  glow: boolean;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Ripple {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface CloudShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface MissionState {
  id: string;
  label: string;
  target: number;
  progress: number;
  reward: number;
  completed: boolean;
}

export interface RunRecord {
  score: number;
  altitudeM: number;
  distanceM: number;
  zone: ZoneId;
  date: string;
  difficulty?: DifficultyId;
}

export interface SaveData {
  coins: number;
  bestAltitudeM: number;
  bestDistanceM: number;
  bestScore: number;
  totalRuns: number;
  totalDonuts: number;
  bestCombo: number;
  highestZone: ZoneId;
  topRuns: RunRecord[];
  lastCookieDate: string;
  achievements: string[];
  dolphinColor: DolphinColorId;
  unlockedColors: DolphinColorId[];
  upgrades: Record<UpgradeId, number>;
  unlockedBoosts: BoostKind[];
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  difficulty: DifficultyId;
}

export interface GameState {
  mode: GameMode;
  paused: boolean;
  difficulty: DifficultyId;
  time: number;
  runSeed: number;
  entitySeq: number;
  launchPhase: number;
  diving: boolean;
  worldDistance: number;
  altitudeM: number;
  maxAltitudeM: number;
  score: number;
  runCoins: number;
  runBounces: number;
  runDonuts: number;
  runRainbows: number;
  runRings: number;
  donuts: number;
  comboCount: number;
  comboTimer: number;
  comboChain: BoostKind[];
  comboWords: string[];
  comboTitle: string;
  comboTitleTimer: number;
  rushTimer: number;
  rushMax: number;
  boostInvulnTimer: number;
  eatTimer: number;
  boostAnimTimer: number;
  hitstopTimer: number;
  zapTimer: number;
  shakeTimer: number;
  crowBlindTimer: number;
  ufoGlowTimer: number;
  underwaterUsed: boolean;
  underwaterTimer: number;
  geyserX: number;
  zoneId: ZoneId;
  zoneBannerText: string;
  zoneBannerTimer: number;
  mission: MissionState;
  missionBannerText: string;
  missionBannerTimer: number;
  generatedChunks: Set<string>;
  save: SaveData;
  camera: CameraState;
  dolphin: Dolphin;
  clouds: CloudPlatform[];
  items: DonutItem[];
  rings: TurboRing[];
  boosts: BoostObject[];
  hazards: HazardItem[];
  particles: Particle[];
  popups: Popup[];
  ripples: Ripple[];
  cloudShards: CloudShard[];
}

export type AssetKey =
  | 'logo_title'
  | 'skin_classic'
  | 'skin_halloween'
  | 'skin_natal'
  | 'skin_astronaut'
  | 'skin_pirate'
  | 'skin_narwhal'
  | 'cloud_1'
  | 'cloud_2'
  | 'cloud_3'
  | 'cloud_fragile'
  | 'hz_seagull'
  | 'hz_mine'
  | 'hz_plant'
  | 'hz_thunder'
  | 'hz_tnt'
  | 'hz_drone'
  | 'hz_plasma'
  | 'hz_ufo'
  | 'hz_asteroid'
  | 'hz_jellyfish'
  | 'donut_pink'
  | 'donut_gold'
  | 'donut_pile'
  | 'donut_rainbow'
  | 'boost_trampoline'
  | 'boost_balloon'
  | 'boost_pizza'
  | 'boost_monkey'
  | 'boost_money'
  | 'boost_lips'
  | 'boost_toilet'
  | 'boost_rocket'
  | 'boost_moto'
  | 'skin_classic_sheet'
  | 'skin_halloween_sheet'
  | 'skin_natal_sheet'
  | 'skin_astronaut_sheet'
  | 'skin_pirate_sheet'
  | 'skin_narwhal_sheet'
  | 'hz_plant_sheet'
  | 'hz_seagull_sheet'
  | 'hz_jellyfish_sheet'
  | 'hz_thunder_sheet'
  | 'boost_monkey_sheet'
  | 'boost_lips_sheet';

export type AssetMap = Partial<Record<AssetKey, HTMLImageElement>>;
