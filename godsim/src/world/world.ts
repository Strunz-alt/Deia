import { B, BIOMES, SEA_LEVEL, climateBiome, isDeepWater, isFresh, isWater, walkable } from './biomes';

/** Depósitos minerales de un tile. */
export const ORE = { NONE: 0, STONE: 1, IRON: 2, COAL: 3, GOLD: 4, COPPER: 5, TIN: 6, CLAY: 7, /** Mina agotada: queda el hoyo. */ PIT: 8 } as const;
export const ORE_NAMES = ['Ninguno', 'Piedra', 'Hierro', 'Carbón', 'Oro', 'Cobre', 'Estaño', 'Arcilla', 'Cantera agotada'];

/** Capas del mapa: una entrada por tile, índice = y * w + x. Todo es serializable tal cual. */
export interface WorldData {
  w: number; h: number;
  elev: Uint8Array; moist: Uint8Array;
  /** Temperatura media anual en °C. */
  temp: Int8Array;
  fert: Uint8Array; biome: Uint8Array;
  grass: Uint8Array; trees: Uint8Array;
  ore: Uint8Array; oreN: Uint8Array;
  /** Id del asentamiento dueño (0 = nadie). */
  owner: Uint16Array;
  /** Id del edificio (0 = ninguno). */
  bld: Int32Array;
  road: Uint8Array; traffic: Uint16Array;
  /** 0 sin campo, 1 en barbecho, 2-199 creciendo, >= 200 maduro. */
  crop: Uint8Array;
  fire: Uint8Array;
  /** Contaminación persistente. */
  rad: Uint8Array; corr: Uint8Array;
  /** Días de inundación restantes. */
  flood: Uint8Array;
  /** Frutos en los arbustos y peces en el agua. */
  berry: Uint8Array; fish: Uint8Array;
  /** El bioma que le toca por naturaleza y cuánto lo gastaron la sequía, el hacha y el ganado (world/ecology.ts). */
  base: Uint8Array; wear: Uint8Array;
}

const LAYERS = ['elev', 'moist', 'temp', 'fert', 'biome', 'grass', 'trees', 'ore', 'oreN', 'owner', 'bld', 'road', 'traffic', 'crop', 'fire', 'rad', 'corr', 'flood', 'berry', 'fish', 'base', 'wear'] as const;
export const WORLD_LAYERS = LAYERS;

export function emptyWorld(w: number, h: number): WorldData {
  const n = w * h, u8 = () => new Uint8Array(n);
  return {
    w, h, elev: u8(), moist: u8(), temp: new Int8Array(n), fert: u8(), biome: u8(), grass: u8(), trees: u8(),
    ore: u8(), oreN: u8(), owner: new Uint16Array(n), bld: new Int32Array(n), road: u8(),
    traffic: new Uint16Array(n), crop: u8(), fire: u8(), rad: u8(), corr: u8(), flood: u8(), berry: u8(), fish: u8(), base: u8(), wear: u8(),
  };
}

export const inMap = (w: WorldData, x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h;

/** Reclasifica el bioma según elevación y clima (no toca lagos ni ríos existentes). */
export function classify(w: WorldData, i: number): number {
  const e = w.elev[i];
  if (e < SEA_LEVEL - 14) return B.DEEP;
  if (e < SEA_LEVEL) return B.SEA;
  if (e >= 222) return B.PEAK;
  if (e >= 192) return B.MOUNTAIN;
  if (e >= 168) return w.temp[i] < -8 ? B.SNOW : B.HILLS;
  return climateBiome(w.temp[i], w.moist[i]);
}

/** Ajusta fertilidad y recorta vegetación al bioma actual. */
export function settleTile(w: WorldData, i: number): void {
  const def = BIOMES[w.biome[i]];
  const wet = w.moist[i] / 255;
  w.fert[i] = Math.min(100, Math.round(def.fert * (0.65 + 0.6 * wet)));
  if (w.grass[i] > def.grass) w.grass[i] = def.grass;
  if (w.trees[i] > def.trees) w.trees[i] = def.trees;
}

export function habitability(w: WorldData, i: number): number {
  const b = w.biome[i];
  if (isWater(b)) return 0;
  const t = w.temp[i];
  const climate = 1 - Math.min(1, Math.abs(t - 14) / 34);
  return Math.max(0, Math.round((BIOMES[b].hab * 0.6 + w.fert[i] * 0.4) * climate * (1 - w.rad[i] / 255) * (1 - w.corr[i] / 300)));
}

/** ¿Hay agua dulce a distancia <= r? Devuelve el índice del tile más cercano o -1. */
export function nearestFresh(w: WorldData, x: number, y: number, r: number): number {
  let best = -1, bd = 1e9;
  for (let yy = Math.max(0, y - r); yy <= Math.min(w.h - 1, y + r); yy++)
    for (let xx = Math.max(0, x - r); xx <= Math.min(w.w - 1, x + r); xx++) {
      const i = yy * w.w + xx;
      if (!isFresh(w.biome[i])) continue;
      const d = (xx - x) ** 2 + (yy - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  return best;
}

/** Etiqueta masas de tierra conectadas; sirve para descartar destinos inalcanzables a pie. */
export function computeRegions(w: WorldData): Int32Array {
  const n = w.w * w.h, reg = new Int32Array(n), stack: number[] = [];
  let id = 0;
  for (let s = 0; s < n; s++) {
    if (reg[s] || !walkable(w.biome[s])) continue;
    reg[s] = ++id; stack.push(s);
    while (stack.length) {
      const i = stack.pop()!, x = i % w.w, y = (i / w.w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (!inMap(w, nx, ny)) continue;
        const j = ny * w.w + nx;
        if (!reg[j] && walkable(w.biome[j])) { reg[j] = id; stack.push(j); }
      }
    }
  }
  return reg;
}

export function coastal(w: WorldData, x: number, y: number, r: number): boolean {
  for (let yy = Math.max(0, y - r); yy <= Math.min(w.h - 1, y + r); yy++)
    for (let xx = Math.max(0, x - r); xx <= Math.min(w.w - 1, x + r); xx++)
      if (isDeepWater(w.biome[yy * w.w + xx])) return true;
  return false;
}
