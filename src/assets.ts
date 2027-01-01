import type { AssetKey, AssetMap } from './types.ts';

export const ASSET_PATHS: Record<AssetKey, string> = {
  logo_title: './assets/logo_title.png',
  skin_classic: './assets/skin_classic.png',
  skin_halloween: './assets/skin_halloween.png',
  skin_natal: './assets/skin_natal.png',
  skin_astronaut: './assets/skin_astronaut.png',
  skin_pirate: './assets/skin_pirate.png',
  skin_narwhal: './assets/skin_narwhal.png',
  cloud_1: './assets/cloud_1.png',
  cloud_2: './assets/cloud_2.png',
  cloud_3: './assets/cloud_3.png',
  cloud_fragile: './assets/cloud_fragile.png',
  hz_seagull: './assets/hz_seagull.png',
  hz_mine: './assets/hz_mine.png',
  hz_plant: './assets/hz_plant.png',
  hz_thunder: './assets/hz_thunder.png',
  hz_tnt: './assets/hz_tnt.png',
  hz_drone: './assets/hz_drone.png',
  hz_plasma: './assets/hz_plasma.png',
  hz_ufo: './assets/hz_ufo.png',
  hz_asteroid: './assets/hz_asteroid.png',
  hz_jellyfish: './assets/hz_jellyfish.png',
  donut_pink: './assets/donut_pink.png',
  donut_gold: './assets/donut_gold.png',
  donut_pile: './assets/donut_pile.png',
  donut_rainbow: './assets/donut_rainbow.png',
  boost_trampoline: './assets/boost_trampoline.png',
  boost_balloon: './assets/boost_balloon.png',
  boost_pizza: './assets/boost_pizza.png',
  boost_monkey: './assets/boost_monkey.png',
  boost_money: './assets/boost_money.png',
  boost_lips: './assets/boost_lips.png',
  boost_toilet: './assets/boost_toilet.png',
  boost_rocket: './assets/boost_rocket.png',
  boost_moto: './assets/boost_moto.png',
  skin_classic_sheet: './assets/skin_classic_sheet.png',
  skin_halloween_sheet: './assets/skin_halloween_sheet.png',
  skin_natal_sheet: './assets/skin_natal_sheet.png',
  skin_astronaut_sheet: './assets/skin_astronaut_sheet.png',
  skin_pirate_sheet: './assets/skin_pirate_sheet.png',
  skin_narwhal_sheet: './assets/skin_narwhal_sheet.png',
  hz_plant_sheet: './assets/hz_plant_sheet.png',
  hz_seagull_sheet: './assets/hz_seagull_sheet.png',
  hz_jellyfish_sheet: './assets/hz_jellyfish_sheet.png',
  hz_thunder_sheet: './assets/hz_thunder_sheet.png',
  boost_monkey_sheet: './assets/boost_monkey_sheet.png',
  boost_lips_sheet: './assets/boost_lips_sheet.png',
};

declare global {
  interface Window {
    __INLINE_ASSETS__?: Partial<Record<AssetKey, string>>;
  }
}

export function getAssetUrl(key: AssetKey): string {
  const inlineMap = typeof window !== 'undefined' ? window.__INLINE_ASSETS__ : undefined;
  return inlineMap?.[key] || ASSET_PATHS[key];
}

export function loadAssets(onProgress?: (loaded: number, total: number) => void): AssetMap {
  const keys = Object.keys(ASSET_PATHS) as AssetKey[];
  const map: AssetMap = {};
  let loaded = 0;

  for (const key of keys) {
    const img = new Image();
    const done = () => {
      loaded += 1;
      onProgress?.(loaded, keys.length);
    };
    img.onload = done;
    img.onerror = done;
    img.src = getAssetUrl(key);
    map[key] = img;
  }
  return map;
}
