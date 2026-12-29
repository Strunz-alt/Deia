import { hash2 } from '../core/rng';
import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { B, isFresh, isWater } from './biomes';
import { ORE, type WorldData } from './world';

/** Unidades de cada capa que equivalen a una unidad de recurso cargada por una persona. */
export const PER_WOOD = 25, PER_BERRY = 22, PER_FISH = 9;
/** Un arbolado por debajo de esto es un tocón con brotes. */
export const STUMP = 11;

const BUSH: Partial<Record<number, number>> = { [B.PLAINS]: 130, [B.FOREST]: 200, [B.SAVANNA]: 120, [B.JUNGLE]: 220, [B.HILLS]: 120, [B.TAIGA]: 130, [B.SWAMP]: 110, [B.TUNDRA]: 70, [B.STEPPE]: 80, [B.MAGIC]: 220, [B.OASIS]: 230, [B.ASH]: 60, [B.CLIFF]: 50 };
/** Frutos que puede dar un tile: sólo algunos tienen arbustos, siempre los mismos. */
export const bushCap = (w: WorldData, i: number): number => (w.crop[i] || w.bld[i] || w.road[i] || hash2(i, 77) > 0.24 ? 0 : BUSH[w.biome[i]] ?? 0);

export const fishCap = (b: number): number => (b === B.RIVER ? 110 : b === B.LAKE ? 200 : b === B.SEA ? 230 : b === B.DEEP ? 150 : b === B.REEF ? 255 : 0);
/** Crecimiento logístico: un banco casi vacío tarda años en rehacerse; uno sano repone rápido. */
export function growFish(w: WorldData, i: number): void {
  const c = fishCap(w.biome[i]), f = w.fish[i];
  w.fish[i] = f >= c ? c : Math.min(c, f + 1 + Math.round(f * 0.3 * (1 - f / c)));
}

/**
 * Completa el mapa con lo que explotan los oficios: cobre y estaño en las sierras, arcilla en las
 * riberas, rocas sueltas en el llano, arbustos y peces. Usa su propio azar, así también sirve
 * para actualizar mundos guardados con versiones anteriores sin alterar nada de lo construido.
 */
export function enrich(w: WorldData, seed: number): void {
  const rng = new Rng(seed ^ 0x2f9b71), n = w.w * w.h, W = w.w;
  for (let i = 0; i < n; i++) {
    const b = w.biome[i], x = i % W, y = (i / W) | 0;
    w.fish[i] = Math.round(fishCap(b) * (0.6 + 0.4 * rng.next())); w.berry[i] = Math.round(bushCap(w, i) * (0.6 + 0.4 * rng.next()));
    if (isWater(b) || w.crop[i] || w.bld[i] || w.road[i]) continue;
    const vein = (s: number) => fbm(x * 0.11, y * 0.11, seed + s, 2), r = rng.next();
    if (w.ore[i] === ORE.STONE && r < 0.55) {
      if (vein(1200) > 0.57) { w.ore[i] = ORE.COPPER; w.oreN[i] = 90 + rng.int(110); } else if (vein(1300) > 0.62) { w.ore[i] = ORE.TIN; w.oreN[i] = 60 + rng.int(80); }
    } else if (!w.ore[i] && ((b >= B.PLAINS && b <= B.HILLS && b !== B.SNOW) || b >= B.STEPPE)) {
      let wet = b === B.SWAMP; if (!wet) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < n && isFresh(w.biome[j])) wet = true;
      if (wet && r < 0.16) { w.ore[i] = ORE.CLAY; w.oreN[i] = 120 + rng.int(130); }
      else if (r > 0.984) { w.ore[i] = ORE.STONE; w.oreN[i] = 40 + rng.int(60); }
    }
  }
}
