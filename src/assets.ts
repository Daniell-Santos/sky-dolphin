import type { AssetKey, AssetMap } from './types.ts';

const ASSET_PATHS: Record<AssetKey, string> = {
  dolphin_cute: './assets/dolphin_cute.png',
  donut_pink: './assets/donut_pink.png',
  donut_gold: './assets/donut_gold.png',
  donut_pile: './assets/donut_pile.png',
  donut_rainbow: './assets/donut_rainbow.png',
  cloud_bouncy: './assets/cloud_bouncy.png',
  thundercloud: './assets/thundercloud.png',
  tnt_hazard: './assets/tnt_hazard.png',
  octopus: './assets/octopus.png',
  crow: './assets/crow.png',
  boost_trampoline: './assets/boost_trampoline.png',
  boost_balloon: './assets/boost_balloon.png',
  boost_toilet: './assets/boost_toilet.png',
  boost_rocket: './assets/boost_rocket.png',
  boost_moto: './assets/boost_moto.png',
  bg_city_sky: './assets/bg_city_sky.jpg',
  bg_space: './assets/bg_space.jpg',
};

declare global {
  interface Window {
    __INLINE_ASSETS__?: Partial<Record<AssetKey, string>>;
  }
}

export function loadAssets(onProgress?: (loaded: number, total: number) => void): AssetMap {
  const keys = Object.keys(ASSET_PATHS) as AssetKey[];
  const inlineMap = typeof window !== 'undefined' ? window.__INLINE_ASSETS__ : undefined;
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
    img.src = inlineMap?.[key] || ASSET_PATHS[key];
    map[key] = img;
  }
  return map;
}
