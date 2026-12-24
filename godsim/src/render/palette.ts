import { B } from '../world/biomes';

/** [base, sombra, luz] por bioma, en #rrggbb. */
export const GROUND: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#2f6fd0', '#2a66c4', '#3a7bdb'], [B.SEA]: ['#4a9bea', '#4392e2', '#58a8f1'], [B.LAKE]: ['#4fb0ee', '#47a6e6', '#62bdf5'], [B.RIVER]: ['#5bbcf2', '#50b1ea', '#74cbf8'],
  [B.BEACH]: ['#fbe3a0', '#f3d78c', '#fff0bd'], [B.PLAINS]: ['#8fd14f', '#83c645', '#a0dc5f'], [B.SAVANNA]: ['#e3c957', '#d8bc4a', '#eed770'], [B.FOREST]: ['#66b944', '#5bad3d', '#77c652'],
  [B.JUNGLE]: ['#35a04c', '#2e9445', '#45b05a'], [B.DESERT]: ['#fccf76', '#f4c263', '#ffdd92'], [B.TUNDRA]: ['#b4cfa8', '#a8c49c', '#c3dbb8'], [B.TAIGA]: ['#62b387', '#58a77c', '#76c398'],
  [B.SNOW]: ['#f4faff', '#e3effa', '#ffffff'], [B.SWAMP]: ['#7f9b4a', '#738f41', '#8fab58'], [B.HILLS]: ['#b5cc5c', '#a6be4f', '#c6da72'], [B.MOUNTAIN]: ['#a9a5b8', '#9894aa', '#bebacb'],
  [B.PEAK]: ['#e6ecf7', '#cfd8ea', '#ffffff'], [B.VOLCANO]: ['#6a4a58', '#5a3c4a', '#7e5a69'], [B.LAVA]: ['#ff7a2e', '#f0551f', '#ffd23f'], [B.WASTE]: ['#a78a76', '#987b68', '#b89c88'],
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
