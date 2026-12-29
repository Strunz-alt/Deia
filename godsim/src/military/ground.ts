import type { Sim } from '../sim/sim';
import { B, walkable } from '../world/biomes';
import { SPECIES } from '../entities/species';
import { hurt } from '../entities/life';
import type { Person } from '../sim/state';
import { regionAt } from '../regions/life';
import { eco } from '../world/ecology';
import { inMap } from '../world/world';

/** El terreno de una batalla: qué tan quebrado es, dónde hay altura y dónde se angosta el paso. */
/** Qué tan quebrado es un lugar para quien quiere marchar formado, 0 a 1. */
export function rough(sim: Sim, x: number, y: number): number {
  const w = sim.w; x = Math.round(x); y = Math.round(y); if (!inMap(w, x, y)) return 1; const i = sim.idx(x, y), b = w.biome[i]; if (!walkable(b)) return 1; const t = w.trees[i];
  return Math.max(t > 110 ? 0.9 : t > 60 ? 0.6 : t > 25 ? 0.25 : 0, b === B.RIVER ? (w.road[i] ? 0.4 : 1) : b === B.SWAMP ? 0.9 : Math.max(eco(b).rough ?? 0, w.bld[i] ? 0.6 : 0));
}
export const ground = (sim: Sim, x: number, y: number): number => (rough(sim, x, y) * 2 + rough(sim, x + 2, y) + rough(sim, x - 2, y) + rough(sim, x, y + 2) + rough(sim, x, y - 2)) / 6;
export const high = (sim: Sim, x: number, y: number): number => (inMap(sim.w, Math.round(x), Math.round(y)) ? sim.w.elev[sim.idx(Math.round(x), Math.round(y))] : 0);
export interface Spot { x: number; y: number; /** Cuánto conviene, 0 a 1. */ v: number }
const free = (sim: Sim, x: number, y: number): boolean => inMap(sim.w, x, y) && walkable(sim.w.biome[sim.idx(x, y)]) && !sim.w.bld[sim.idx(x, y)];
/** La mejor altura a mano, sin meterse en la boca del enemigo. */
export function hilltop(sim: Sim, x: number, y: number, fx: number, fy: number, r = 7): Spot | undefined {
  const h0 = high(sim, x, y), hf = high(sim, fx, fy), dist = Math.hypot(fx - x, fy - y); let b: Spot | undefined; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) { const u = Math.round(x) + i, v = Math.round(y) + j; if (!free(sim, u, v)) continue; const h = high(sim, u, v), d = Math.hypot(i, j), df = Math.hypot(fx - u, fy - v); if (df < Math.min(5, dist * 0.6)) continue; const g = Math.min(1, Math.max(0, (h - hf) / 14)) * 0.7 + Math.min(1, Math.max(0, (h - h0) / 14)) * 0.3 - d * 0.02; if (g > 0.22 && (!b || g > b.v)) b = { x: u, y: v, v: Math.min(1, g) }; } return b;
}
/** El lugar más angosto cerca, de cara al enemigo: ahí sólo pelean los de adelante. */
export function narrow(sim: Sim, x: number, y: number, fx: number, fy: number, r = 6): Spot | undefined {
  const d = Math.max(1, Math.hypot(fx - x, fy - y)), px = -(fy - y) / d, py = (fx - x) / d; let b: Spot | undefined;
  for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) { const u = Math.round(x) + i, v = Math.round(y) + j; if (!free(sim, u, v)) continue; let w = 1; for (const s of [1, -1]) for (let q = 1; q <= 6; q++) { if (!free(sim, Math.round(u + px * q * s), Math.round(v + py * q * s))) break; w++; } if (w > 7) continue; const g = (8 - w) / 7 - Math.hypot(i, j) * 0.03; if (g > 0.1 && (!b || g > b.v)) b = { x: u, y: v, v: Math.min(1, g) }; } return b;
}
/** Marchar por tierra difícil: cuánta ración de más pide, y las fiebres que toma quien no nació en un lugar así. */
export function hardship(sim: Sim, men: Person[], x: number, y: number): number {
  const b = sim.w.biome[sim.idx(Math.round(x), Math.round(y))], e = eco(b); if (e.sick && e.sick > 0.4) for (const p of men) if (!SPECIES[p.sp].likes.includes(b) && SPECIES[p.sp].ill > 0 && sim.rng.chance(0.012 * e.sick)) hurt(sim, p, 6 + sim.rng.int(10), 'fiebres del camino');
  return 1 + (e.eat ?? 0) + (regionAt(sim, sim.idx(Math.round(x), Math.round(y)))?.kind === 'espejismos' ? 0.3 : 0); // Entre espejismos se camina el doble.
}
