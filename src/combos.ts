import type { BoostKind, GameState } from './types.ts';

export interface BoostConfig {
  kind: BoostKind;
  name: string;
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
    vxAdd: 65,
    vyLaunch: 730,
    coins: 2,
    score: 65,
    width: 82,
    color: '#38bdf8',
  },
  balloon: {
    kind: 'balloon',
    name: 'BALÃO',
    vxAdd: 75,
    vyLaunch: 705,
    coins: 2,
    score: 70,
    width: 66,
    color: '#f472b6',
  },
  golden_toilet: {
    kind: 'golden_toilet',
    name: 'PRIVADA DOURADA',
    vxAdd: 120,
    vyLaunch: 860,
    coins: 5,
    score: 140,
    width: 72,
    color: '#fde047',
  },
  flying_moto: {
    kind: 'flying_moto',
    name: 'MOTO VOADORA',
    vxAdd: 175,
    vyLaunch: 760,
    coins: 6,
    score: 160,
    width: 84,
    color: '#fb923c',
  },
  rocket: {
    kind: 'rocket',
    name: 'FOGUETE',
    vxAdd: 145,
    vyLaunch: 985,
    coins: 8,
    score: 210,
    width: 72,
    color: '#ef4444',
  },
};

export function registerComboHit(
  state: GameState,
  kind: BoostKind,
): { title: string; mult: number; isInsane: boolean } {
  state.comboCount += 1;
  state.comboTimer = 4.2;
  state.comboChain.push(kind);
  if (state.comboChain.length > 3) state.comboChain.shift();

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

  const title = `${BOOST_CONFIGS[kind].name}!`;
  state.comboTitle = title;
  state.comboTitleTimer = 1.6;
  return { title, mult, isInsane: false };
}
