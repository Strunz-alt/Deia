import { B, BIOMES, isDeepWater } from '../world/biomes';
import { SPECIES } from '../entities/species';
import type { Person } from '../sim/state';
import type { WorldData } from '../world/world';

/** Cómo se mueve una raza, en un solo número para no frenar la búsqueda: un positivo abarata o encarece las alturas; desde `SWIM` además nada; `FLY` vuela. */
export const SWIM = 100, FLY = -1;
export const stride = (sp: number): number => { const d = SPECIES[sp]; return d.fly ? FLY : d.climb + (d.swim ? SWIM : 0); };
/** ¿Cruza el agua por sus medios? Quien va en una hueste, una expedición o una partida viaja con los demás, en barco. */
export const crosses = (p: Person): boolean => { const d = SPECIES[p.sp]; return (d.fly || d.swim) && (!p.army || !!p.ford) && !p.exp && p.party <= 0; };

/** Costo de entrar a un tile. `boat` habilita aguas profundas; `climb` es el paso de la raza (`stride`). */
export function stepCost(w: WorldData, i: number, boat: boolean, climb: number): number {
  const b = w.biome[i];
  if (climb < 0) return isDeepWater(b) ? (boat ? 1.2 : 99) : b === B.LAVA ? 99 : w.fire[i] ? 5 : w.road[i] ? 0.8 : 1.05;
  const swim = climb >= SWIM; if (swim) climb -= SWIM;
  if (isDeepWater(b)) return boat ? (swim ? 0.7 : 0.8) : 99;
  if (w.flood[i]) return swim ? 0.9 : boat ? 1.5 : 5;
  if (swim && b === B.RIVER) return 0.7; if (swim && b === B.SWAMP) return 1;
  let c = BIOMES[b].cost;
  if (c >= 99) return 99;
  if (w.fire[i]) c += 12;
  if (w.road[i]) return b === B.RIVER ? 0.9 : 0.6 + (c > 2 ? 0.4 : 0);
  if (b === B.MOUNTAIN || b === B.HILLS) c = 1 + (c - 1) * climb;
  return c;
}

// Memoria de trabajo reutilizada entre búsquedas. No es estado: no afecta el resultado.
let g = new Float32Array(0), from = new Int32Array(0), stamp = new Uint32Array(0), closed = new Uint32Array(0), run = 0;
// Montículo en arreglos fijos: mucho más rápido que empujar y sacar de listas.
let hk = new Float64Array(4096), hv = new Int32Array(4096), hn = 0;
function push(k: number, v: number) {
  if (hn === hk.length) { const a = new Float64Array(hn * 2), b = new Int32Array(hn * 2); a.set(hk); b.set(hv); hk = a; hv = b; }
  let i = hn++;
  while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
  hk[i] = k; hv[i] = v;
}
function pop(): number {
  const top = hv[0], n = --hn, k = hk[n], v = hv[n];
  if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; }
  return top;
}

/** Un poco menos que el paso más barato que existe (el camino). */
const CHEAP = 0.59;
/** Línea recta si el terreno es fácil: resuelve la mayoría de los viajes cortos sin A*. */
function straight(w: WorldData, x0: number, y0: number, x1: number, y1: number, climb: number): number[] | null {
  const out: number[] = []; let x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    x += Math.sign(x1 - x); y += Math.sign(y1 - y);
    const i = y * w.w + x;
    if (stepCost(w, i, false, climb) > 1.6) return null;
    out.push(i);
  }
  return out;
}

/**
 * A* de 8 vecinos con heurística octil. Devuelve los tiles a pisar (sin el origen)
 * o null si no hay ruta dentro del presupuesto de nodos. `avoid` da el costo extra de los tiles que conviene rodear.
 */
export function findPath(w: WorldData, x0: number, y0: number, x1: number, y1: number, boat = false, climb = 1, budget = 6000, avoid?: (i: number) => number): number[] | null {
  if (x0 === x1 && y0 === y1) return [];
  if (!boat && Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) < 40) { const s = straight(w, x0, y0, x1, y1, climb); if (s && !(avoid && s.some(avoid))) return s; }
  const n = w.w * w.h, W = w.w, H = w.h;
  if (g.length !== n) { g = new Float32Array(n); from = new Int32Array(n); stamp = new Uint32Array(n); closed = new Uint32Array(n); run = 0; }
  run++; hn = 0;
  const s = y0 * W + x0, goal = y1 * W + x1;
  if (stepCost(w, goal, boat, climb) >= 99) return null;
  const h = (i: number) => { const dx = Math.abs((i % W) - x1), dy = Math.abs(((i / W) | 0) - y1); return (Math.max(dx, dy) + 0.41 * Math.min(dx, dy)) * 0.95; };
  g[s] = 0; stamp[s] = run; push(h(s), s);
  let count = 0;
  while (hn) {
    const i = pop(); if (closed[i] === run) continue; closed[i] = run;
    if (i === goal) { const out: number[] = []; let c = i; while (c !== s) { out.push(c); c = from[c]; } return out.reverse(); }
    if (++count > budget) return null;
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx; if (closed[j] === run) continue;
      const seen = stamp[j] === run; if (seen && g[i] + (dx && dy ? CHEAP * 1.41 : CHEAP) >= g[j]) continue; // Ni por el mejor suelo mejora lo que ya se sabe.
      let c = stepCost(w, j, boat, climb); if (c >= 99) continue; if (avoid) { c += avoid(j); if (c >= 1e5) continue; }
      const ng = g[i] + c * (dx && dy ? 1.41 : 1);
      if (!seen || ng < g[j]) { stamp[j] = run; g[j] = ng; from[j] = i; push(ng + h(j), j); }
    }
  }
  return null;
}
