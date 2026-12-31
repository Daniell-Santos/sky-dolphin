import type { GameState, MissionState, SaveData } from './types.ts';

export interface AchievementDef {
  id: string;
  label: string;
  icon: string;
  reward: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_flight', label: '1º Voo', icon: '🐣', reward: 20 },
  { id: 'reach_ceu', label: 'No Céu', icon: '☁️', reward: 30 },
  { id: 'reach_doces', label: 'Mundo Doce', icon: '🍭', reward: 40 },
  { id: 'reach_estrat', label: 'Estratosfera', icon: '🌌', reward: 45 },
  { id: 'reach_espaco', label: 'Astronauta', icon: '🪐', reward: 65 },
  { id: 'reach_galaxia', label: 'Galáxia', icon: '✨', reward: 100 },
  { id: 'combo_3', label: 'Combo x3', icon: '🔥', reward: 35 },
  { id: 'donut_50', label: '50 Rosquinhas', icon: '🍩', reward: 50 },
  { id: 'snorkel_save', label: 'Resgate Sub', icon: '🤿', reward: 40 },
];

const MISSION_POOL: Array<Omit<MissionState, 'progress' | 'completed'>> = [
  { id: 'bounce_4', label: 'Quique em 4 nuvens', target: 4, reward: 25 },
  { id: 'donut_8', label: 'Colete 8 rosquinhas', target: 8, reward: 25 },
  { id: 'reach_ceu', label: 'Chegue no Céu', target: 1, reward: 30 },
  { id: 'reach_estrat', label: 'Chegue na Estratosfera', target: 1, reward: 45 },
  { id: 'combo_3', label: 'Faça Combo x3', target: 3, reward: 35 },
  { id: 'ring_2', label: 'Atravesse 2 Anéis', target: 2, reward: 35 },
  { id: 'rainbow_1', label: 'Pegue 1 Arco-Íris', target: 1, reward: 40 },
];

const FORTUNES = [
  'Hoje uma Privada Dourada vai cruzar seu céu!',
  'Um golfinho paciente sempre acha a nuvem certa.',
  'Cuidado com corvos invejosos de suas rosquinhas!',
  'O segredo da Galáxia está no mergulho certo.',
  'Duas rosquinhas no ar valem mais que dez no mar.',
  'A sorte favorece quem acerta o timing da largada!',
];

export function pickMission(seedNumber: number): MissionState {
  const def = MISSION_POOL[Math.abs(seedNumber) % MISSION_POOL.length];
  return { ...def, progress: 0, completed: false };
}

export type MissionEvent =
  | { type: 'bounce' }
  | { type: 'donut'; count: number }
  | { type: 'rainbow' }
  | { type: 'ring' }
  | { type: 'combo'; count: number }
  | { type: 'zone'; zoneId: GameState['zoneId'] };

export function updateMissionProgress(state: GameState, ev: MissionEvent): boolean {
  const m = state.mission;
  if (m.completed) return false;

  if (m.id === 'bounce_4' && ev.type === 'bounce') m.progress += 1;
  else if (m.id === 'donut_8' && ev.type === 'donut') m.progress += ev.count;
  else if (m.id === 'rainbow_1' && ev.type === 'rainbow') m.progress += 1;
  else if (m.id === 'ring_2' && ev.type === 'ring') m.progress += 1;
  else if (m.id === 'combo_3' && ev.type === 'combo') m.progress = Math.max(m.progress, ev.count);
  else if (
    m.id === 'reach_ceu' &&
    ev.type === 'zone' &&
    (ev.zoneId === 'ceu' || ev.zoneId === 'doces' || ev.zoneId === 'estratosfera' || ev.zoneId === 'espaco' || ev.zoneId === 'hiperespaco')
  ) {
    m.progress = 1;
  } else if (
    m.id === 'reach_estrat' &&
    ev.type === 'zone' &&
    (ev.zoneId === 'estratosfera' || ev.zoneId === 'espaco' || ev.zoneId === 'hiperespaco')
  ) {
    m.progress = 1;
  }

  if (m.progress >= m.target) {
    m.progress = m.target;
    m.completed = true;
    state.save.coins += m.reward;
    state.runCoins += m.reward;
    state.missionBannerText = `MISSÃO OK! +${m.reward} 🪙`;
    state.missionBannerTimer = 2.6;
    return true;
  }
  return false;
}

export function checkAchievements(state: GameState): string[] {
  const unlockedNow: string[] = [];
  const grant = (id: string) => {
    if (state.save.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    state.save.achievements.push(id);
    state.save.coins += def.reward;
    state.runCoins += def.reward;
    unlockedNow.push(id);
    state.missionBannerText = `CONQUISTA: ${def.icon} ${def.label} (+${def.reward}🪙)`;
    state.missionBannerTimer = 2.8;
  };

  if (state.save.totalRuns >= 1) grant('first_flight');
  if (state.zoneId === 'ceu' || state.save.highestZone === 'ceu') grant('reach_ceu');
  if (state.zoneId === 'doces' || state.save.highestZone === 'doces') grant('reach_doces');
  if (state.zoneId === 'estratosfera' || state.save.highestZone === 'estratosfera') grant('reach_estrat');
  if (state.zoneId === 'espaco' || state.save.highestZone === 'espaco') grant('reach_espaco');
  if (state.zoneId === 'hiperespaco' || state.save.highestZone === 'hiperespaco') grant('reach_galaxia');
  if (state.save.bestCombo >= 3) grant('combo_3');
  if (state.save.totalDonuts >= 50) grant('donut_50');
  if (state.underwaterUsed) grant('snorkel_save');
  return unlockedNow;
}

export function canClaimFortuneCookie(save: SaveData, todayStr: string): boolean {
  return save.lastCookieDate !== todayStr;
}

export function claimFortuneCookie(
  save: SaveData,
  todayStr: string,
): { claimed: boolean; coins: number; message: string } {
  if (!canClaimFortuneCookie(save, todayStr)) {
    return { claimed: false, coins: 0, message: 'Volte amanhã para outro biscoito!' };
  }
  const hash = Array.from(todayStr).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const coins = 50 + (hash % 8) * 10; // 50..120
  const message = FORTUNES[hash % FORTUNES.length];
  save.lastCookieDate = todayStr;
  save.coins += coins;
  return { claimed: true, coins, message };
}
