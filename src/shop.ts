import type { AssetKey, BoostKind, DolphinColorId, SaveData, SkinId, UpgradeId } from './types.ts';

export interface UpgradeDef {
  id: UpgradeId;
  label: string;
  desc: string;
  baseCost: number;
  maxLevel: number;
  icon: string;
}

export interface ComboObjectDef {
  id: BoostKind;
  label: string;
  desc: string;
  cost: number;
  icon: string;
  assetKey: AssetKey;
}

export interface SkinDef {
  id: SkinId;
  label: string;
  desc: string;
  cost: number;
  assetKey: AssetKey;
  cardBg: string;
}

export interface ColorDef {
  id: DolphinColorId;
  label: string;
  swatch: string;
  filter: string;
  cost: number;
}

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'startDonuts', label: 'Rosquinhas Iniciais', desc: '+1 rosquinha na largada', baseCost: 30, maxLevel: 5, icon: '🍩' },
  { id: 'boostPower', label: 'Impulso Diagonal', desc: 'Salto mais alto e veloz', baseCost: 45, maxLevel: 5, icon: '⚡' },
  { id: 'rushDuration', label: 'Sugar Rush+', desc: '+1s de modo Arco-Íris', baseCost: 55, maxLevel: 5, icon: '🌈' },
  { id: 'magnet', label: 'Ímã Doce', desc: 'Puxa rosquinhas de longe', baseCost: 40, maxLevel: 5, icon: '🧲' },
  { id: 'snorkel', label: 'Snorkel Submarino', desc: 'Resgate no mar + gêiser!', baseCost: 60, maxLevel: 5, icon: '🤿' },
];

export const COMBO_OBJECTS: readonly ComboObjectDef[] = [
  { id: 'trampoline', label: 'Trampolim', desc: 'Quique diagonal clássico', cost: 0, icon: '🎪', assetKey: 'boost_trampoline' },
  { id: 'balloon', label: 'Balão Turbo', desc: 'Subida suave em arco', cost: 0, icon: '🎈', assetKey: 'boost_balloon' },
  { id: 'pizza', label: 'Pizza Voadora', desc: 'Fatia turbinada de queijo!', cost: 0, icon: '🍕', assetKey: 'boost_pizza' },
  { id: 'money', label: 'Money Bag', desc: 'Chuva de moedas no ar!', cost: 0, icon: '💰', assetKey: 'boost_money' },
  { id: 'monkey', label: 'Macaco Turbo', desc: 'Salto acrobático maluco!', cost: 65, icon: '🐒', assetKey: 'boost_monkey' },
  { id: 'lips', label: 'Beijo Explosivo', desc: 'Impulso cheio de charme!', cost: 80, icon: '💋', assetKey: 'boost_lips' },
  { id: 'golden_toilet', label: 'Privada Dourada', desc: 'Super jato estilo Sky Whale!', cost: 100, icon: '🚽', assetKey: 'boost_toilet' },
  { id: 'flying_moto', label: 'Moto Voadora', desc: 'Acelera horizontal + subida', cost: 135, icon: '🏍️', assetKey: 'boost_moto' },
  { id: 'rocket', label: 'Foguete Espacial', desc: 'Arremessa direto às nuvens!', cost: 185, icon: '🚀', assetKey: 'boost_rocket' },
];

export const SKINS: readonly SkinDef[] = [
  { id: 'classic', label: 'Narval Roxo', desc: 'Original do Sky Whale!', cost: 0, assetKey: 'skin_classic', cardBg: 'linear-gradient(180deg,#d8b4fe,#9333ea)' },
  { id: 'halloween', label: 'Halloween', desc: 'Bruxo + capa + abóbora', cost: 90, assetKey: 'skin_halloween', cardBg: 'linear-gradient(180deg,#d8b4fe,#6b21a8)' },
  { id: 'natal', label: 'Natal', desc: 'Gorro + cachecol + luzinhas', cost: 110, assetKey: 'skin_natal', cardBg: 'linear-gradient(180deg,#fca5a5,#dc2626)' },
  { id: 'astronaut', label: 'Astronauta', desc: 'Capacete + jetpack real', cost: 150, assetKey: 'skin_astronaut', cardBg: 'linear-gradient(180deg,#c7d2fe,#312e81)' },
  { id: 'pirate', label: 'Pirata', desc: 'Bandana + tapa-olho', cost: 130, assetKey: 'skin_pirate', cardBg: 'linear-gradient(180deg,#fed7aa,#c2410c)' },
  { id: 'narwhal', label: 'Narval Dourado', desc: 'Lenda dourada do Narby!', cost: 240, assetKey: 'skin_narwhal', cardBg: 'linear-gradient(180deg,#fef08a,#d97706)' },
];

export const DOLPHIN_COLORS: readonly ColorDef[] = [
  { id: 'blue', label: 'Original', swatch: '#38bdf8', filter: 'none', cost: 0 },
  { id: 'pink', label: 'Rosa Candy', swatch: '#f472b6', filter: 'hue-rotate(135deg) saturate(1.2)', cost: 45 },
  { id: 'purple', label: 'Roxo Narby', swatch: '#a855f7', filter: 'hue-rotate(85deg) saturate(1.25)', cost: 55 },
  { id: 'mint', label: 'Menta', swatch: '#2dd4bf', filter: 'hue-rotate(-40deg) saturate(1.2)', cost: 50 },
  { id: 'gold', label: 'Ouro', swatch: '#facc15', filter: 'hue-rotate(-145deg) saturate(1.45) brightness(1.08)', cost: 95 },
];

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return 9999;
  const effectiveLevel = id === 'snorkel' ? currentLevel + 1 : currentLevel;
  return Math.round(def.baseCost * Math.pow(1.65, Math.max(0, effectiveLevel - 1)));
}

export function buyUpgrade(save: SaveData, id: UpgradeId): boolean {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  const level = save.upgrades[id];
  if (level >= def.maxLevel) return false;
  const cost = getUpgradeCost(id, level);
  if (save.coins < cost) return false;
  save.coins -= cost;
  save.upgrades[id] = level + 1;
  return true;
}

export function buyComboObject(save: SaveData, id: BoostKind): boolean {
  if (save.unlockedBoosts.includes(id)) return false;
  const def = COMBO_OBJECTS.find((b) => b.id === id);
  if (!def || save.coins < def.cost) return false;
  save.coins -= def.cost;
  save.unlockedBoosts.push(id);
  return true;
}

export function buyOrEquipSkin(save: SaveData, id: SkinId): boolean {
  if (save.unlockedSkins.includes(id)) {
    save.equippedSkin = id;
    return true;
  }
  const def = SKINS.find((s) => s.id === id);
  if (!def || save.coins < def.cost) return false;
  save.coins -= def.cost;
  save.unlockedSkins.push(id);
  save.equippedSkin = id;
  return true;
}

export function buyOrEquipColor(save: SaveData, id: DolphinColorId): boolean {
  if (save.unlockedColors.includes(id)) {
    save.dolphinColor = id;
    return true;
  }
  const def = DOLPHIN_COLORS.find((c) => c.id === id);
  if (!def || save.coins < def.cost) return false;
  save.coins -= def.cost;
  save.unlockedColors.push(id);
  save.dolphinColor = id;
  return true;
}
