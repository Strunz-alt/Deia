import { B } from '../world/biomes';

/** [base, sombra, luz] por bioma, en #rrggbb. */
export const GROUND: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#2b4f72', '#274969', '#31587d'], [B.SEA]: ['#3d6c8c', '#386583', '#467896'], [B.LAKE]: ['#437793', '#3e708b', '#4d839f'], [B.RIVER]: ['#4b829c', '#457a94', '#5990a9'],
  [B.BEACH]: ['#cdb984', '#c2ad77', '#d7c594'], [B.PLAINS]: ['#75924b', '#6c8945', '#7f9b54'], [B.SAVANNA]: ['#a89a55', '#9d904d', '#b3a562'], [B.FOREST]: ['#5c7d45', '#54743f', '#66884d'],
  [B.JUNGLE]: ['#466f43', '#40673e', '#4f7a4b'], [B.DESERT]: ['#cfae72', '#c4a267', '#d8ba81'], [B.TUNDRA]: ['#95a083', '#8b967a', '#a1ab90'], [B.TAIGA]: ['#64856a', '#5c7c62', '#6f9075'],
  [B.SNOW]: ['#dbe2e7', '#ced7de', '#e8edf0'], [B.SWAMP]: ['#5d6d46', '#54633f', '#687950'], [B.HILLS]: ['#8b9159', '#818750', '#979d66'], [B.MOUNTAIN]: ['#85817f', '#777371', '#94908d'],
  [B.PEAK]: ['#c9cfd6', '#b3bbc4', '#e4e8ec'], [B.VOLCANO]: ['#4f3f42', '#413336', '#604e51'], [B.LAVA]: ['#d9632c', '#bd4820', '#eeab42'], [B.WASTE]: ['#7c6a5c', '#6f5e51', '#8a7869'],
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
