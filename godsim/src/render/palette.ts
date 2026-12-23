import { B } from '../world/biomes';

/** [base, sombra, luz] por bioma, en #rrggbb. */
export const GROUND: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#1f4e79', '#1b4670', '#245784'], [B.SEA]: ['#3484a8', '#2e7a9e', '#4295b6'], [B.LAKE]: ['#3f93b5', '#3888aa', '#55a6c4'], [B.RIVER]: ['#4b9dbd', '#4292b3', '#69b3cd'],
  [B.BEACH]: ['#e2cf96', '#d6c186', '#eddcaa'], [B.PLAINS]: ['#86b04c', '#7aa443', '#95bd59'], [B.SAVANNA]: ['#bcae52', '#afa048', '#cabc62'], [B.FOREST]: ['#5f9444', '#54873c', '#6da24e'],
  [B.JUNGLE]: ['#3f8a45', '#367c3d', '#4d9a50'], [B.DESERT]: ['#dcb46c', '#cfa55d', '#e7c37e'], [B.TUNDRA]: ['#a3ad8e', '#959f81', '#b2bb9f'], [B.TAIGA]: ['#6f9470', '#638764', '#7da27d'],
  [B.SNOW]: ['#e8edf1', '#dae2e8', '#f5f8fa'], [B.SWAMP]: ['#5e7347', '#52663f', '#6c8152'], [B.HILLS]: ['#94975a', '#848750', '#a5a868'], [B.MOUNTAIN]: ['#8b8580', '#77716d', '#a09a94'],
  [B.PEAK]: ['#c9cdd3', '#aeb3bb', '#eef1f4'], [B.VOLCANO]: ['#4b3a38', '#3b2d2c', '#e2562c'], [B.LAVA]: ['#e8632a', '#c8441c', '#ffb03a'], [B.WASTE]: ['#7d6a5a', '#6e5c4e', '#8b7767'],
};
/** Colores de reino: distinguibles entre sí y sobre el terreno. */
export const KCOL = ['#d8433b', '#3b6fd8', '#f0b429', '#8e4fd0', '#17a398', '#ee7b30', '#e25fa8', '#5b6472', '#7ec23f', '#7a3e1d', '#59c3e8', '#b01e5b', '#2f7d4f', '#c9a0f0', '#ffe26b', '#1e2f6b'];
export const kcol = (c: number) => KCOL[c % KCOL.length];
export const RCOL = ['#f2c14e', '#6ec6ca', '#e4572e', '#b388eb', '#9bc53d', '#f78fb3', '#4f8ef7', '#c8a27c', '#2ec4b6', '#d7263d'];
export const rcol = (c: number) => RCOL[c % RCOL.length];
/** Color de cada recurso, en el mismo orden que RES. */
export const RESCOL = ['#e9c46a', '#8f5f34', '#b4b0a8', '#b5603c', '#2b2930', '#ffd94a', '#7f8fa6', '#cfd6df', '#c9714a', '#3fa58a', '#c3ccd6', '#bd7f56', '#d2a56a', '#9fb0c4', '#6f7f9c', '#8a5230', '#f4efe2', '#8e6fc0', '#57b0d6', '#d99a4e'];
/** #rrggbb -> entero ABGR (formato de ImageData en little-endian). */
export const abgr = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
export function mix(a: number, b: number, t: number): number {
  const f = (s: number) => { const x = (a >>> s) & 255, y = (b >>> s) & 255; return Math.round(x + (y - x) * t) << s; };
  return (0xff000000 | f(16) | f(8) | f(0)) >>> 0;
}
