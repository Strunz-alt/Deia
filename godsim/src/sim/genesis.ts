import { Rng, hashSeed } from '../core/rng';
import { siteScore } from '../economy/expansion';
import { SPECIES } from '../entities/species';
import { fitness } from '../entities/adapt';
import { bandSize, roster, type Peopling } from './peopling';
import { Sim } from './sim';
import { inMap, nearestFresh } from '../world/world';
import type { GenOptions } from '../world/worldgen';

/** Cuánto vale, en puntos de sitio, cada tile de separación entre pueblos fundadores. */
const APART = 0.7, APART_MAX = 70, TRIES = 700;

/** ¿Hay agua y comida a mano para esa raza? Nadie nace lejos de las dos si hay otro lugar. */
export function livable(sim: Sim, sp: number, x: number, y: number): boolean {
  const { w } = sim, d = SPECIES[sp]; if (d.drink && nearestFresh(w, x, y, 9) < 0) return false; if (!d.eat) return true;
  let n = 0, food = 0; for (let v = -6; v <= 6; v += 2) for (let u = -6; u <= 6; u += 2) { if (!inMap(w, x + u, y + v)) continue; const i = sim.idx(x + u, y + v); n++; if (w.fert[i] >= 20 || w.berry[i] > 40 || w.fish[i] > 60) food++; } return food >= n * 0.35;
}

/** Elige cunas aptas y alejadas entre sí. Usa un azar propio derivado de la semilla: no altera el de la simulación. */
export function cradles(sim: Sim, species: number[], near = false): { sp: number; x: number; y: number }[] {
  const rng = new Rng(hashSeed('cunas:' + sim.st.opts.seed)), out: { sp: number; x: number; y: number }[] = [];
  for (const sp of species) {
    const home = near ? out[0] : undefined;
    let best: { x: number; y: number } | null = null, top = -Infinity;
    for (let k = 0; k < TRIES; k++) {
      const x = rng.int(sim.w.w), y = rng.int(sim.w.h); let s = siteScore(sim, sp, x, y); if (s <= 0) continue; if (!livable(sim, sp, x, y)) s -= 260;
      if (home) { const d = Math.hypot(home.x - x, home.y - y), gap = Math.min(...out.map((o) => Math.hypot(o.x - x, o.y - y))), v = s - Math.max(0, d - 20) * 2.2 - (gap < 13 ? 400 : 0); if (v > top) { top = v; best = { x, y }; } continue; }
      const near = Math.min(APART_MAX, ...out.map((o) => Math.hypot(o.x - x, o.y - y))), v = s + near * APART - (near < 22 ? 200 : 0);
      if (v > top) { top = v; best = { x, y }; }
    }
    if (best) out.push({ sp, ...best });
  }
  return out;
}

/** Mundo nuevo con sus pueblos fundadores ya colocados. */
export function genesis(o: GenOptions & { name: string; popCap: number }, species: number[], how: Peopling = {}): Sim {
  const sim = Sim.create(o), list = roster(o.seed, species, how), mixed = how.spread === 'mezcladas' && species.length > 1, band = bandSize(how, list.length, o.popCap);
  // En una ciudad mezclada la segunda raza es la que mejor se lleva con ese lugar.
  for (const c of cradles(sim, list, how.spread === 'vecinas')) {
    const mate = mixed ? species.filter((q) => q !== c.sp).map((q) => [q, fitness(sim, q, c.x, c.y)] as const).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0] : -1;
    sim.send({ k: 'gente', x: c.x, y: c.y, sp: c.sp, n: mixed ? Math.round(band * 0.625) : band }); if (mixed) sim.send({ k: 'gente', x: c.x, y: c.y, sp: mate, n: Math.round(band * 0.5) });
  }
  sim.flush(); return sim;
}
export const ALL_SPECIES = SPECIES.map((_, i) => i);
