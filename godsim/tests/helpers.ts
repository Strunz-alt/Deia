import { expect } from 'vitest';
import { total } from '../src/law/taxes';
import { hashSeed } from '../src/core/rng';
import { scout } from '../src/economy/expansion';
import { Sim } from '../src/sim/sim';

export const make = (seed = 'prueba', w = 112, h = 84) => Sim.create({ seed: hashSeed(seed), w, h, shape: 'continentes', land: 0.5, warmth: 0 });
export function settle(sim: Sim, sps = [0, 1, 3]): void {
  for (const sp of sps) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 400)!; sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); run(sim, 30); }
}
export const run = (sim: Sim, days: number) => { for (let i = 0; i < days; i++) sim.step(); };
/** Nada negativo ni indefinido en cuentas, bienes ni expedientes. */
export function sound(sim: Sim): void {
  for (const k of sim.livingKings()) { const l = k.legal; for (const v of [l.stab, l.corr, l.trust, l.cap, l.load, l.gini, l.burden, l.evasion, l.impunity, k.legit, k.treasury, total(l.fy.paid), total(l.last.spent)]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(-1e-6); } expect(new Set(l.laws.map((q) => q.id)).size).toBe(l.laws.length); }
  for (const s of sim.livingSetts()) for (const v of [...s.fisc, ...s.stock, s.tithe]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(-1e-6); }
  for (const p of sim.st.people) for (const v of [p.grain, p.gold, p.due]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(-1e-6); }
}
