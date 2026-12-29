import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { B, climatic, isWater } from './biomes';
import type { WorldData } from './world';

/**
 * Los ambientes que no salen sólo de temperatura y lluvia: la tierra quemada al pie de un volcán, los arrecifes de aguas cálidas,
 * los acantilados, los oasis y los bosques encantados. Tiene su propio azar, para no correr el de lo demás.
 */
const disc = (w: WorldData, x: number, y: number, r: number, f: (i: number, d: number) => void): void => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = x + a, v = y + b, d = Math.hypot(a, b); if (d <= r + 0.3 && u >= 0 && v >= 0 && u < w.w && v < w.h) f(v * w.w + u, d); } };

export function habitats(w: WorldData, seed: number, dist: Int16Array): void {
  const rng = new Rng(seed ^ 0x3c19e7), W = w.w, n = W * w.h, noise = (i: number, f: number, k: number) => fbm((i % W) * f, ((i / W) | 0) * f, seed + k, 3);
  for (let i = 0; i < n; i++) {
    const b = w.biome[i];
    if (b === B.SEA && w.temp[i] > 20 && w.elev[i] > 88 && noise(i, 0.09, 1500) > 0.52) w.biome[i] = B.REEF;
    else if (dist[i] === 1 && climatic(b) && w.elev[i] >= 112) w.biome[i] = B.CLIFF;
    else if (b === B.VOLCANO) disc(w, i % W, (i / W) | 0, 5, (j, d) => { const q = w.biome[j]; if ((climatic(q) || q === B.HILLS || (q === B.MOUNTAIN && d > 1.5)) && rng.chance(1.15 - d * 0.16)) w.biome[j] = B.ASH; });
  }
  // Oasis: una vertiente en medio de la arena.
  const sand: number[] = []; for (let i = 0; i < n; i++) if (w.biome[i] === B.DESERT) sand.push(i);
  for (let k = Math.round(sand.length / 130); k > 0; k--) { const c = rng.pick(sand), x = c % W, y = (c / W) | 0; let ok = x > 3 && y > 3 && x < W - 4 && y < w.h - 4; let away = 0; disc(w, x, y, 3, (i) => { if (w.biome[i] !== B.DESERT) away++; }); if (away > 9) ok = false; if (ok) disc(w, x, y, 2, (i, d) => { if (w.biome[i] !== B.DESERT) return; w.biome[i] = d < 0.5 ? B.LAKE : B.OASIS; w.moist[i] = 200; }); }
  // Bosques encantados: no todos los mundos tienen, y siempre crecen donde ya había un bosque viejo y húmedo.
  const old: number[] = []; for (let i = 0; i < n; i++) if ((w.biome[i] === B.FOREST || w.biome[i] === B.TAIGA || w.biome[i] === B.JUNGLE) && w.moist[i] > 150 && dist[i] > 3) old.push(i);
  for (let k = old.length < 60 ? 0 : rng.range(0, Math.min(3, 1 + Math.floor(n / 24000))); k > 0; k--) { const c = rng.pick(old), r = rng.range(4, 7); disc(w, c % W, (c / W) | 0, r, (i, d) => { const q = w.biome[i]; if (!isWater(q) && (q === B.FOREST || q === B.TAIGA || q === B.JUNGLE || q === B.SWAMP) && d < r * (0.62 + noise(i, 0.3, 1600) * 0.7)) w.biome[i] = B.MAGIC; }); }
}
