import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { B, SEA_LEVEL, isSalt, isWater } from './biomes';
import { around, patches, sides } from './patches';
import type { WorldData } from './world';

/**
 * El clima no pinta casilla por casilla: define provincias. Cada una tiene un bioma principal y uno secundario, y donde se tocan dos que no
 * tienen nada que ver se mete en el medio uno que haga de puente. Al final, la temperatura y la humedad de cada casilla se acomodan a su
 * bioma, para que el clima del juego (`climateBiome`) diga lo mismo que se ve.
 */
/** Temperatura y humedad propias de cada bioma: [mín., máx.] de cada una. Tienen que caer adentro de lo que `climateBiome` le da. */
export const CLIME: Record<number, [number, number, number, number]> = {
  [B.SNOW]: [-26, -11, 50, 170], [B.TAIGA]: [-7, 4, 126, 205], [B.TUNDRA]: [-8, -3, 75, 116], [B.COLD]: [-7, 11, 8, 44], [B.PLAINS]: [6, 20, 90, 124], [B.FOREST]: [6, 20, 134, 210],
  [B.STEPPE]: [6, 20, 53, 80], [B.DESERT]: [23, 36, 5, 78], [B.SAVANNA]: [23, 34, 90, 136], [B.JUNGLE]: [23, 34, 146, 210], [B.SWAMP]: [6, 34, 226, 250],
};
export const CLIMES = Object.keys(CLIME).map(Number);
/** Qué tan lejos queda un clima del que pide un bioma. */
export const off = (b: number, t: number, m: number): number => { const [a, c, d, e] = CLIME[b]; return Math.hypot(Math.max(a - t, 0, t - c) / 7, Math.max(d - m, 0, m - e) / 34); };
const mid = (b: number): [number, number] => { const [a, c, d, e] = CLIME[b]; return [(a + c) / 2, (d + e) / 2]; };
const gulf = (a: number, b: number): number => { const [t, m] = mid(a), [u, v] = mid(b); return Math.hypot((t - u) / 13, (m - v) / 62); };
/** Vecinos de siempre: qué segundo bioma le va a cada uno. */
const MATE: Record<number, number[]> = { [B.PLAINS]: [B.FOREST, B.STEPPE], [B.FOREST]: [B.PLAINS, B.FOREST], [B.STEPPE]: [B.PLAINS, B.STEPPE], [B.SAVANNA]: [B.PLAINS, B.DESERT, B.JUNGLE], [B.DESERT]: [B.STEPPE, B.SAVANNA, B.DESERT], [B.JUNGLE]: [B.SWAMP, B.SAVANNA], [B.SWAMP]: [B.FOREST, B.JUNGLE], [B.TAIGA]: [B.TUNDRA, B.FOREST], [B.TUNDRA]: [B.TAIGA, B.SNOW, B.COLD], [B.SNOW]: [B.TUNDRA, B.SNOW], [B.COLD]: [B.STEPPE, B.TUNDRA] };
/** Lo que un mundo tiene que tener, si el clima lo permite: al menos uno de cada grupo. */
export const MUST: number[][] = [[B.PLAINS], [B.FOREST], [B.DESERT, B.SAVANNA], [B.TAIGA, B.TUNDRA, B.SNOW, B.COLD], [B.SWAMP, B.JUNGLE]];
/** Cuántos biomas de clima conviene que haya, según la variedad pedida. */
const KINDS = [6, 8, 10], SPACE = [27, 19, 14];

/** Lo que se eligió para cada bioma: 0 apagado, 2 reforzado. Lo que falta va normal. */
export type BiomeMix = Record<number, number>;
interface Prov { x: number; y: number; t: number; m: number; n: number; main: number; mate: number; share: number }

/** Devuelve el bioma climático de cada casilla de tierra. Lee `temp` y `moist`, que ya tienen el clima suave del mundo. `bare`: casillas que se van a ver, sin agua, sierra ni costa: son las que cuentan para repartir. */
export function provinces(w: WorldData, land: Uint8Array, bare: (i: number) => boolean, seed: number, variety: number, mixOf: BiomeMix): Uint8Array {
  const { w: W, h: H } = w, n = W * H, rng = new Rng(seed ^ 0x6b1f03), gap = SPACE[variety], out = new Uint8Array(n), allowed = CLIMES.filter((b) => mixOf[b] !== 0), pool = allowed.length ? allowed : [B.PLAINS];
  const cw = Math.ceil(W / gap), ch = Math.ceil(H / gap), P: Prov[] = []; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) P.push({ x: (x + rng.float(0.12, 0.88)) * gap, y: (y + rng.float(0.12, 0.88)) * gap, t: 0, m: 0, n: 0, main: 0, mate: 0, share: 0 });
  // Reparto: cada casilla va con el centro más cercano, sobre un plano apenas ondulado.
  const of = new Int16Array(n), warp = (x: number, y: number, k: number) => (fbm(x / 15, y / 15, seed + k, 2) - 0.5) * 15;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!land[i]) { of[i] = -1; continue; } const u = x + warp(x, y, 311), v = y + warp(x, y, 313), gx = Math.floor(u / gap), gy = Math.floor(v / gap); let b = 1e9; for (let c = Math.max(0, gy - 2); c <= Math.min(ch - 1, gy + 2); c++) for (let a = Math.max(0, gx - 2); a <= Math.min(cw - 1, gx + 2); a++) { const p = P[c * cw + a], d = (p.x - u) ** 2 + (p.y - v) ** 2; if (d < b) { b = d; of[i] = c * cw + a; } } const p = P[of[i]]; if (bare(i)) { p.t += w.temp[i]; p.m += w.moist[i]; p.n++; } }
  const live = P.filter((p) => p.n), size = new Map<number, number>(), pull = (b: number) => (mixOf[b] === 2 ? 0.8 : 0); let all = 0;
  for (const p of P) if (!p.n) { const i = Math.min(H - 1, Math.round(p.y)) * W + Math.min(W - 1, Math.round(p.x)); p.main = p.mate = pool.reduce((a, b) => (off(b, w.temp[i], w.moist[i]) < off(a, w.temp[i], w.moist[i]) ? b : a)); }
  for (const p of live) { p.t /= p.n; p.m /= p.n; all += p.n; p.main = pool.reduce((a, b) => (off(b, p.t, p.m) - pull(b) < off(a, p.t, p.m) - pull(a) ? b : a)); size.set(p.main, (size.get(p.main) ?? 0) + p.n); }
  // Lo que falta se le pide a la provincia cuyo clima queda más cerca, sin dejar a otro bioma sin ninguna.
  const quota = Math.max(70, all * 0.036), grant = (l: number[], far: number): void => { let who: Prov | null = null, what = 0, d = far; for (const p of live) { if (p.n < quota * 0.5 || (size.get(p.main) ?? 0) - p.n < quota * 1.2) continue; for (const b of l) { const o = off(b, p.t, p.m) - Math.min(0.4, p.n / 1200); if (o < d) { d = o; who = p; what = b; } } } if (!who) return; size.set(who.main, size.get(who.main)! - who.n); who.main = what; size.set(what, (size.get(what) ?? 0) + who.n); };
  const has = (l: number[]) => l.some((b) => (size.get(b) ?? 0) >= quota); for (let k = 0; k < 3; k++) { for (const g of MUST) { const l = g.filter((b) => pool.includes(b)); if (l.length && !has(l)) grant(l, 2.6); } for (const b of pool) if (mixOf[b] === 2 && (size.get(b) ?? 0) < quota * 3) grant([b], 3.4); }
  for (let k = 0; k < 6; k++) { const absent = pool.filter((b) => !has([b])); if (pool.length - absent.length >= KINDS[variety] || !absent.length) break; grant(absent, 2); }
  for (const p of live) { const l = (MATE[p.main] ?? []).filter((b) => pool.includes(b)); p.mate = l.length ? l.reduce((a, b) => (off(b, p.t, p.m) < off(a, p.t, p.m) ? b : a)) : p.main; if (mixOf[p.mate] !== 2 && variety === 0 && rng.chance(0.5)) p.mate = p.main; p.share = rng.float(0.4, 0.5); }
  for (let i = 0; i < n; i++) if (of[i] >= 0) { const p = P[of[i]], x = i % W, y = (i / W) | 0; out[i] = p.mate !== p.main && fbm(x / 13, y / 13, seed + 331, 2) < p.share ? p.mate : p.main; }
  // Puentes: una franja del bioma que quede a mitad de camino.
  const seen = new Map<number, number>(), bridge = (a: number, b: number): number => { const k = Math.min(a, b) * 64 + Math.max(a, b); let v = seen.get(k); if (v === undefined) { const g = gulf(a, b); v = -1; if (g > 1.15) { let best = g * 0.8; for (const c of pool) { const q = Math.max(gulf(a, c), gulf(b, c)); if (c !== a && c !== b && q < best) { best = q; v = c; } } } seen.set(k, v); } return v; };
  const was = out.slice(); for (let i = 0; i < n; i++) if (land[i]) { const x = i % W, y = (i / W) | 0; let hit = -1, d = 9; for (let v = Math.max(0, y - 2); v <= Math.min(H - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(W - 1, x + 2); u++) { const j = v * W + u, q = Math.abs(u - x) + Math.abs(v - y); if (q > 2 || q >= d || !land[j] || was[j] === was[i]) continue; const c = bridge(was[i], was[j]); if (c >= 0) { hit = c; d = q; } } if (hit >= 0) out[i] = hit; }
  return out;
}

/** Tamaño mínimo de una mancha. Lo que no está acá puede ser chico a propósito. */
const LEAST = 28, MIN: Record<number, number> = { [B.PEAK]: 14, [B.MOUNTAIN]: 20, [B.HILLS]: 20, [B.ASH]: 14 }, KEEP = new Set<number>([B.BEACH, B.CLIFF, B.OASIS, B.VOLCANO, B.LAVA]);
/** Une cada mancha chica con el vecino que más la rodea, hasta que no quede ninguna. */
export function merge(w: WorldData): number[] {
  const { w: W, h: H, biome: b } = w, moved: number[] = [];
  for (let round = 0; round < 14; round++) {
    let done = true; for (const p of patches(W, H, (i) => (isWater(b[i]) || KEEP.has(b[i]) ? -1 : b[i])).sort((a, c) => a.t.length - c.t.length || a.t[0] - c.t[0])) {
      if (b[p.t[0]] !== p.v || p.t.length >= (MIN[p.v] ?? LEAST)) continue; const by = new Map<number, number>(); let strip = -1, wet = -1, crater = false;
      for (const i of p.t) sides(i, W, H, (j) => { const q = b[j]; if (q === p.v) return; if (isWater(q)) { if (q === B.RIVER || q === B.LAKE) wet = q; } else if (KEEP.has(q)) { if (q === B.VOLCANO) crater = true; if (q === B.BEACH || q === B.CLIFF) strip = q; } else by.set(q, (by.get(q) ?? 0) + (p.v === B.PEAK && q === B.MOUNTAIN ? 9 : 1)); });
      if (crater && p.v === B.MOUNTAIN) continue; // La ladera del volcán.
      // Una lonja entre dos aguas se la queda la costa; un islote en medio del río, el río.
      let to = -1, top = 0; for (const [q, c] of by) if (c > top || (c === top && q < to)) { top = c; to = q; } if (to < 0) { if (p.t.length > 12) continue; to = strip >= 0 ? strip : wet; if (to < 0) continue; }
      for (const i of p.t) { b[i] = to; moved.push(i); } done = false;
    }
    if (done) break;
  }
  return moved;
}

/** Deja altura y clima de una casilla dentro de lo que su bioma pide: si no, el primer cambio de clima la devolvería a lo que era. */
export function fitClimate(w: WorldData, i: number): void {
  const b = w.biome[i], c = CLIME[b]; if (c) { w.temp[i] = Math.max(c[0], Math.min(c[1], w.temp[i])); w.moist[i] = Math.max(c[2], Math.min(c[3], w.moist[i])); }
}
/** Altura que le toca a un bioma puesto a mano o por una región. */
export const levelOf = (b: number, now: number): number => (b === B.DEEP ? 60 : isSalt(b) ? 92 : isWater(b) ? SEA_LEVEL + 3 : b === B.HILLS ? 176 : b === B.MOUNTAIN ? 205 : b === B.PEAK || b === B.VOLCANO ? 236 : Math.max(SEA_LEVEL + 6, Math.min(160, now)));

/** La costa: una franja continua, con tramos largos de playa y tramos largos de roca. */
export function shoreline(w: WorldData, seed: number, mixOf: BiomeMix): void {
  const { w: W, h: H, biome: b } = w, n = W * H, strip: number[] = [], on = new Int8Array(n).fill(-1);
  for (let i = 0; i < n; i++) { if (isWater(b[i]) || b[i] === B.MOUNTAIN || b[i] === B.PEAK || b[i] === B.VOLCANO) continue; let sea = false; around(i, W, H, (j) => { if (isSalt(b[j])) sea = true; }); if (sea) strip.push(i); } if (!strip.length || (mixOf[B.BEACH] === 0 && mixOf[B.CLIFF] === 0)) return;
  const lean = (mixOf[B.CLIFF] === 2 ? 0.09 : 0) - (mixOf[B.BEACH] === 2 ? 0.09 : 0); for (const i of strip) { const x = i % W, y = (i / W) | 0; on[i] = mixOf[B.BEACH] === 0 ? 1 : mixOf[B.CLIFF] === 0 ? 0 : fbm(x / 24, y / 24, seed + 341, 2) + lean + (b[i] === B.HILLS ? 0.2 : 0) + (w.temp[i] < -4 ? 0.16 : 0) > 0.55 ? 1 : 0; }
  const look = (i: number, r: number): [number, number] => { const x = i % W, y = (i / W) | 0; let a = 0, c = 0; for (let v = Math.max(0, y - r); v <= Math.min(H - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(W - 1, x + r); u++) { const q = on[v * W + u]; if (q >= 0) { c++; a += q; } } return [a, c]; };
  for (let k = 0; k < 3; k++) { const next = strip.map((i) => { const [a, c] = look(i, 4); return a * 2 === c ? on[i] : a * 2 > c ? 1 : 0; }); strip.forEach((i, q) => { on[i] = next[q]; }); }
  for (let k = 0; k < 4; k++) for (const p of patches(W, H, (i) => on[i], around)) if (p.t.length < 9) { let other = false; for (const i of p.t) { const [a, c] = look(i, 3); if (p.v ? a < c : a > 0) other = true; } if (other) for (const i of p.t) on[i] = 1 - p.v; }
  for (const i of strip) b[i] = on[i] ? B.CLIFF : B.BEACH;
}
