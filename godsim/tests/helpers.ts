import { hashSeed } from '../src/core/rng';
import { scout } from '../src/economy/expansion';
import { Sim } from '../src/sim/sim';

export const make = (seed = 'prueba', w = 112, h = 84) => Sim.create({ seed: hashSeed(seed), w, h, shape: 'continentes', land: 0.5, warmth: 0 });
export function settle(sim: Sim, sps = [0, 1, 3]): void {
  for (const sp of sps) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 400)!; sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); run(sim, 30); }
}
export const run = (sim: Sim, days: number) => { for (let i = 0; i < days; i++) sim.step(); };
