import { B } from '../world/biomes';

/** [base, sombra, luz] por bioma, en #rrggbb. */
export const GROUND: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#2f66bd', '#2a5db0', '#376fc8'], [B.SEA]: ['#4289d8', '#3b7ecd', '#549fe3'], [B.LAKE]: ['#479ede', '#3f93d4', '#5bb0e8'], [B.RIVER]: ['#4fa6e2', '#4599d8', '#6bbbec'],
  [B.BEACH]: ['#f0d997', '#e6cb84', '#f8e6b0'], [B.PLAINS]: ['#86b944', '#7bae3d', '#93c44f'], [B.SAVANNA]: ['#cdb351', '#c1a647', '#d9c162'], [B.FOREST]: ['#5f9e3e', '#569338', '#6caa47'],
  [B.JUNGLE]: ['#3b8a42', '#347e3b', '#47974c'], [B.DESERT]: ['#ecc577', '#e2b868', '#f5d28a'], [B.TUNDRA]: ['#a9b893', '#9dac88', '#b7c5a2'], [B.TAIGA]: ['#558f6b', '#4c8461', '#629b77'],
  [B.SNOW]: ['#eaf2fb', '#d8e5f3', '#f8fcff'], [B.SWAMP]: ['#6f8544', '#637a3f', '#7d924f'], [B.HILLS]: ['#9bb350', '#8fa748', '#a9c05d'], [B.MOUNTAIN]: ['#8f8c97', '#82808b', '#9e9ba6'],
  [B.PEAK]: ['#dbe5f1', '#c7d4e4', '#f2f7fd'], [B.VOLCANO]: ['#5d4751', '#523d47', '#6b545e'], [B.LAVA]: ['#f0702a', '#dc5420', '#ffc83f'], [B.WASTE]: ['#9c8069', '#8f745e', '#ac9079'],
  [B.STEPPE]: ['#b3bb58', '#a6ae4d', '#c1c86a'], [B.COLD]: ['#b9b7ad', '#aaa99f', '#c9c8c0'], [B.REEF]: ['#4fbfd6', '#43b1ca', '#74d6e2'], [B.ASH]: ['#5f5458', '#53494d', '#73676a'],
  [B.MAGIC]: ['#4c8f7c', '#42826f', '#66ab95'], [B.OASIS]: ['#7dbb4a', '#70ad40', '#90c95c'], [B.CLIFF]: ['#a7a58a', '#99977d', '#b8b69c'],
};
/** Colores de reino: distinguibles entre sí y sobre el terreno. */
export const KCOL = ['#d8433b', '#3b6fd8', '#f0b429', '#8e4fd0', '#17a398', '#ee7b30', '#e25fa8', '#5b6472', '#7ec23f', '#7a3e1d', '#59c3e8', '#b01e5b', '#2f7d4f', '#c9a0f0', '#ffe26b', '#1e2f6b'];
export const OWN = 0x1000000;
export const kcol = (c: number) => (c >= OWN ? '#' + (c - OWN).toString(16).padStart(6, '0') : KCOL[c % KCOL.length]);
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
