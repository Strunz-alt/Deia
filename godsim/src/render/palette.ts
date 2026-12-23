import { B } from '../world/biomes';

/** [base, sombra, luz] por bioma, en #rrggbb. */
export const GROUND: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#2c64a8', '#285d9f', '#326cb1'], [B.SEA]: ['#3f86c8', '#3a7fc1', '#4a92d1'], [B.LAKE]: ['#4a97d4', '#448fcc', '#57a4de'], [B.RIVER]: ['#52a0da', '#4b98d2', '#65b0e4'],
  [B.BEACH]: ['#f2dc98', '#e8ce86', '#f9e7ae'], [B.PLAINS]: ['#86c24c', '#7ab645', '#94cd58'], [B.SAVANNA]: ['#cdb950', '#c0ab47', '#dac75f'], [B.FOREST]: ['#66a944', '#5b9c3d', '#74b650'],
  [B.JUNGLE]: ['#439b47', '#3a8e40', '#51a952'], [B.DESERT]: ['#efc877', '#e4ba66', '#f7d68c'], [B.TUNDRA]: ['#b0bd98', '#a3b08a', '#bfcba8'], [B.TAIGA]: ['#73a878', '#679b6d', '#82b586'],
  [B.SNOW]: ['#edf3f9', '#dfe8f1', '#f9fcff'], [B.SWAMP]: ['#6a8249', '#5d743f', '#799255'], [B.HILLS]: ['#a2ad62', '#95a057', '#b3bd72'], [B.MOUNTAIN]: ['#9a96a0', '#89858f', '#adaab3'],
  [B.PEAK]: ['#dce2ec', '#c3cbd8', '#f7faff'], [B.VOLCANO]: ['#57434a', '#46343b', '#6b5259'], [B.LAVA]: ['#f0702c', '#d64f1e', '#ffc040'], [B.WASTE]: ['#8a7565', '#7a6656', '#9a8575'],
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
