import type { BoostKind, GameState } from './types.ts';

export interface BoostConfig {
  kind: BoostKind;
  name: string;
  word: string;
  vxAdd: number;
  vyLaunch: number;
  coins: number;
  score: number;
  width: number;
  color: string;
}

export const BOOST_CONFIGS: Record<BoostKind, BoostConfig> = {
  trampoline: {
    kind: 'trampoline',
    name: 'TRAMPOLIM',
    word: 'Mola',
    vxAdd: 55,
    vyLaunch: 670,
    coins: 2,
    score: 65,
    width: 56,
    color: '#38bdf8',
  },
  balloon: {
    kind: 'balloon',
    name: 'BALÃO',
    word: 'Balão',
    vxAdd: 65,
    vyLaunch: 650,
    coins: 2,
    score: 70,
    width: 48,
    color: '#f472b6',
  },
  pizza: {
    kind: 'pizza',
    name: 'PIZZA',
    word: 'Pizza',
    vxAdd: 85,
    vyLaunch: 690,
    coins: 3,
    score: 85,
    width: 52,
    color: '#fb923c',
  },
  money: {
    kind: 'money',
    name: 'MONEY',
    word: 'Money',
    vxAdd: 95,
    vyLaunch: 660,
    coins: 6,
    score: 90,
    width: 50,
    color: '#22c55e',
  },
  monkey: {
    kind: 'monkey',
    name: 'MONKEY',
    word: 'Monkey',
    vxAdd: 100,
    vyLaunch: 740,
    coins: 4,
    score: 115,
    width: 52,
    color: '#d97706',
  },
  lips: {
    kind: 'lips',
    name: 'KISS',
    word: 'Kiss',
    vxAdd: 110,
    vyLaunch: 720,
    coins: 4,
    score: 120,
    width: 48,
    color: '#ef4444',
  },
  golden_toilet: {
    kind: 'golden_toilet',
    name: 'PRIVADA DOURADA',
    word: 'Toilet',
    vxAdd: 120,
    vyLaunch: 820,
    coins: 5,
    score: 140,
    width: 52,
    color: '#fde047',
  },
  flying_moto: {
    kind: 'flying_moto',
    name: 'MOTO VOADORA',
    word: 'Moto',
    vxAdd: 165,
    vyLaunch: 730,
    coins: 6,
    score: 160,
    width: 58,
    color: '#fb923c',
  },
  rocket: {
    kind: 'rocket',
    name: 'FOGUETE',
    word: 'Rocket',
    vxAdd: 140,
    vyLaunch: 930,
    coins: 8,
    score: 210,
    width: 52,
    color: '#ef4444',
  },
};

export function registerComboHit(
  state: GameState,
  kind: BoostKind,
): { title: string; mult: number; isInsane: boolean } {
  const cfg = BOOST_CONFIGS[kind];
  state.comboCount += 1;
  state.comboTimer = 4.2;
  state.comboChain.push(kind);
  if (state.comboChain.length > 3) state.comboChain.shift();

  const prevWord = state.comboWords[state.comboWords.length - 1];
  if (prevWord === cfg.word) {
    state.comboWords[state.comboWords.length - 1] = `Double ${cfg.word}`;
  } else if (prevWord !== `Double ${cfg.word}`) {
    state.comboWords.push(cfg.word);
  }
  if (state.comboWords.length > 5) state.comboWords.shift();

  const distinct = new Set(state.comboChain).size;
  const mult = Math.min(6, 1 + state.comboCount - 1 + (distinct >= 2 ? 1 : 0));

  if (state.comboChain.length >= 2) {
    const names = state.comboChain.map((k) => BOOST_CONFIGS[k].name);
    const prefix = distinct >= 3 ? 'SUPER COMBO ' : distinct === 2 ? 'COMBO ' : 'DUPLO ';
    const title = `${prefix}${names.slice(-2).join(' ')}! x${mult}`;
    state.comboTitle = title;
    state.comboTitleTimer = 2.4;
    return { title, mult, isInsane: true };
  }

  const title = `${cfg.name}!`;
  state.comboTitle = title;
  state.comboTitleTimer = 1.6;
  return { title, mult, isInsane: false };
}
