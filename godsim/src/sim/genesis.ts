import { Rng, hashSeed } from '../core/rng';
import { siteScore } from '../economy/expansion';
import { SPECIES } from '../entities/species';
import { Sim } from './sim';
import type { GenOptions } from '../world/worldgen';

/** Cuánto vale, en puntos de sitio, cada tile de separación entre pueblos fundadores. */
const APART = 0.7, APART_MAX = 70, TRIES = 700, FOUNDERS = 16;

/** Elige cunas aptas y alejadas entre sí. Usa un azar propio derivado de la semilla: no altera el de la simulación. */
export function cradles(sim: Sim, species: number[]): { sp: number; x: number; y: number }[] {
  const rng = new Rng(hashSeed('cunas:' + sim.st.opts.seed)), out: { sp: number; x: number; y: number }[] = [];
  for (const sp of species) {
    let best: { x: number; y: number } | null = null, top = -Infinity;
    for (let k = 0; k < TRIES; k++) {
      const x = rng.int(sim.w.w), y = rng.int(sim.w.h), s = siteScore(sim, sp, x, y); if (s <= 0) continue;
      const near = Math.min(APART_MAX, ...out.map((o) => Math.hypot(o.x - x, o.y - y))), v = s + near * APART - (near < 22 ? 200 : 0);
      if (v > top) { top = v; best = { x, y }; }
    }
    if (best) out.push({ sp, ...best });
  }
  return out;
}

/** Mundo nuevo con sus pueblos fundadores ya colocados. */
export function genesis(o: GenOptions & { name: string; popCap: number }, species: number[]): Sim {
  const sim = Sim.create(o);
  for (const c of cradles(sim, species)) sim.send({ k: 'gente', x: c.x, y: c.y, sp: c.sp, n: FOUNDERS });
  sim.flush(); return sim;
}
export const ALL_SPECIES = SPECIES.map((_, i) => i);
