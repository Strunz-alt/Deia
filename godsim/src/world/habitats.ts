import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { B, isWater } from './biomes';
import { patches, sides, type Patch } from './patches';
import { CLIME, MUST, off, type BiomeMix } from './provinces';
import type { WorldData } from './world';

/**
 * Los ambientes que no salen de temperatura y lluvia: volcanes con su tierra quemada, oasis, bosques encantados, yermos y arrecifes. Son los
 * raros: aparecen seguido, pero no todos en el mismo mundo. Tienen su propio azar, para no correr el de lo demás.
 */
/** Mancha compacta alrededor de una casilla, creciendo sólo por donde `ok` deja. */
function grow(w: WorldData, c: number, size: number, rough: number, seed: number, ok: (i: number) => boolean): number[] {
  const W = w.w, cx = c % W, cy = (c / W) | 0, cost = (i: number) => Math.hypot((i % W) - cx, ((i / W) | 0) - cy) * (1 - rough / 2 + rough * fbm((i % W) / 5, ((i / W) | 0) / 5, seed, 2)); if (!ok(c)) return [];
  const got: number[] = [], seen = new Set([c]), edge: [number, number][] = [[0, c]]; while (edge.length && got.length < size) { let k = 0; for (let q = 1; q < edge.length; q++) if (edge[q][0] < edge[k][0] || (edge[q][0] === edge[k][0] && edge[q][1] < edge[k][1])) k = q; const [, i] = edge[k]; edge[k] = edge[edge.length - 1]; edge.pop(); got.push(i); sides(i, W, w.h, (j) => { if (!seen.has(j) && ok(j)) { seen.add(j); edge.push([cost(j), j]); } }); }
  return got;
}
/** El centro de una mancha: la casilla más lejos de su borde. */
const heart = (w: WorldData, p: Patch): number => { const inn = new Set(p.t); let l = p.t; for (let k = 0; k < 40; k++) { const next = l.filter((i) => { let m = 0; sides(i, w.w, w.h, (j) => { if (inn.has(j)) m++; }); return m === 4; }); if (!next.length) break; inn.clear(); for (const i of next) inn.add(i); l = next; } return l[l.length >> 1]; };

/** Montaña con cráter: la boca, la ladera de roca y alrededor la tierra volcánica. */
export function cone(w: WorldData, c: number, r: number, seed: number, put: (i: number, b: number) => void, ok: (i: number) => boolean): void {
  const W = w.w, cx = c % W, cy = (c / W) | 0; for (const i of grow(w, c, Math.round(3.14 * r * r), 0.5, seed, ok)) { const d = Math.hypot((i % W) - cx, ((i / W) | 0) - cy); put(i, d <= 1.5 ? B.VOLCANO : d <= Math.max(3.3, r * 0.5) ? B.MOUNTAIN : B.ASH); }
}

export function volcanoes(w: WorldData, seed: number, shore: Int16Array, mixOf: BiomeMix): void {
  if (mixOf[B.VOLCANO] === 0 || mixOf[B.MOUNTAIN] === 0) return; const rng = new Rng(seed ^ 0x3c19e7), W = w.w, n = W * w.h, high: number[] = [], big = n / 27648; for (let i = 0; i < n; i++) if ((w.biome[i] === B.HILLS || w.biome[i] === B.MOUNTAIN) && shore[i] > 6) high.push(i); if (!high.length) return;
  let k = Math.round((rng.chance(0.25) ? 0 : rng.chance(0.6) ? 1 : 2) * Math.max(1, big * 0.8)); if (mixOf[B.VOLCANO] === 2) k = Math.max(2, k + 1); const at: number[] = [];
  for (let t = 0; t < 90 && k > 0; t++) { const c = rng.pick(high), x = c % W, y = (c / W) | 0; if (at.some((q) => Math.hypot((q % W) - x, ((q / W) | 0) - y) < 34)) continue; let wet = 0; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) if (w.biome[(y + v) * W + x + u] <= B.RIVER) wet++; if (wet) continue; at.push(c); k--; cone(w, c, rng.float(5.4, 7), seed + 1700, (i, b) => { w.biome[i] = b; }, (i) => shore[i] > 2 && w.biome[i] > B.RIVER && w.biome[i] !== B.PEAK); }
}

/** Oasis, bosques encantados y yermos: cada uno dentro de una mancha grande que ya existe. */
export function rarities(w: WorldData, seed: number, mixOf: BiomeMix): void {
  const rng = new Rng(seed ^ 0x72c5a1), W = w.w, H = w.h, big = (W * H) / 27648, spots = (l: number[], least: number) => patches(W, H, (i) => (l.includes(w.biome[i]) ? w.biome[i] : -1)).filter((p) => p.t.length >= least);
  const odds = (b: number, p: number) => mixOf[b] !== 0 && (mixOf[b] === 2 || rng.chance(p)), roll = (b: number, p: number): number => { let k = 0; for (let q = Math.max(1, Math.round(big)); q > 0; q--) if (odds(b, p)) k += mixOf[b] === 2 ? 2 : 1; return k; };
  const blob = (l: Patch[], k: number, b: number, lo: number, hi: number, f?: (i: number) => void) => { for (; k > 0 && l.length; k--) { const p = l.splice(rng.int(l.length), 1)[0], c = heart(w, p), v = w.biome[c], size = Math.min(rng.range(lo, hi), Math.round(p.t.length * 0.45)); for (const i of grow(w, c, size, 0.6, seed + 1600 + k, (j) => w.biome[j] === v)) { w.biome[i] = b; f?.(i); } } };
  const forest = spots([B.FOREST, B.TAIGA, B.JUNGLE], 110); blob(forest, roll(B.MAGIC, 0.62), B.MAGIC, 40, 90);
  const waste = spots([B.COLD, B.STEPPE, B.DESERT, B.TUNDRA], 100); blob(waste, roll(B.WASTE, 0.6), B.WASTE, 36, 70);
  // El oasis no lleva un charco: es la vertiente misma, y de ahí se bebe.
  if (mixOf[B.OASIS] !== 0) for (const p of spots([B.DESERT], 70)) { let k = Math.max(1, Math.round((p.t.length / 210) * (mixOf[B.OASIS] === 2 ? 2 : 1))); const at: number[] = []; for (let t = 0; t < 60 && k > 0; t++) { const c = rng.pick(p.t), x = c % W, y = (c / W) | 0; if (x < 4 || y < 4 || x > W - 5 || y > H - 5 || at.some((q) => Math.hypot((q % W) - x, ((q / W) | 0) - y) < 11)) continue; let sand = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (w.biome[(y + v) * W + x + u] === B.DESERT) sand++; if (sand < 44) continue; at.push(c); k--; for (const i of grow(w, c, rng.range(9, 15), 0.4, seed + 1800, (j) => w.biome[j] === B.DESERT)) { w.biome[i] = B.OASIS; w.moist[i] = 200; } } }
}
/** Si sierras y ríos se comieron lo que un mundo no puede no tener, se le hace lugar en la mancha grande de clima más parecido. */
export function assure(w: WorldData, seed: number, mixOf: BiomeMix): void {
  const n = w.w * w.h, count = new Float64Array(32); let land = 0; for (let i = 0; i < n; i++) { count[w.biome[i]]++; if (!isWater(w.biome[i])) land++; }
  for (const g of MUST) {
    const l = g.filter((b) => mixOf[b] !== 0), have = l.reduce((a, b) => a + count[b], 0), want = Math.max(30, Math.round(land * 0.018)); if (!l.length || have >= want) continue;
    let best: Patch | null = null, what = l[0], top = 2.8; for (const p of patches(w.w, w.h, (i) => (CLIME[w.biome[i]] ? w.biome[i] : -1))) { if (p.t.length < want * 2.2 || count[p.v] < want * 3 || l.includes(p.v)) continue; const c = heart(w, p); for (const b of l) { const o = off(b, w.temp[c], w.moist[c]) - Math.min(0.5, p.t.length / 2000); if (o < top) { top = o; best = p; what = b; } } }
    if (!best) continue; const v = best.v, got = grow(w, heart(w, best), want, 0.5, seed + 1900, (j) => w.biome[j] === v); for (const i of got) w.biome[i] = what; count[v] -= got.length; count[what] += got.length;
  }
}
/** Arrecifes: bancos de coral cerca de las costas cálidas. */
export function reefs(w: WorldData, seed: number, mixOf: BiomeMix): void {
  if (mixOf[B.REEF] === 0) return; const W = w.w, n = W * w.h, cut = mixOf[B.REEF] === 2 ? 0.5 : 0.58; for (let i = 0; i < n; i++) if (w.biome[i] === B.SEA && w.temp[i] > 20 && fbm((i % W) / 13, ((i / W) | 0) / 13, seed + 1500, 2) > cut) w.biome[i] = B.REEF;
  for (const p of patches(W, w.h, (i) => (w.biome[i] === B.REEF ? 1 : -1))) if (p.t.length < 14) for (const i of p.t) w.biome[i] = B.SEA;
}
