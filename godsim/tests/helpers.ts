import { expect } from 'vitest';
import { total } from '../src/law/taxes';
import { hashSeed } from '../src/core/rng';
import { scout } from '../src/economy/expansion';
import { foundReligion } from '../src/politics/beliefs';
import { R } from '../src/sim/state';
import { spawnAnimal } from '../src/ai/animals';
import { ANIMALS } from '../src/entities/species';
import { openCase } from '../src/law/crime';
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
/** Deja un pueblo con trabajo para todos los oficios: materiales a medio usar, enfermos, un delito y un edificio dañado. */
export function furnish(sim: Sim): void {
  const s = sim.livingSetts()[0], k = sim.king(s.kingdom)!, l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && p.id !== k.ruler);
  s.stock.forEach((_, r) => { s.stock[r] = r === R.TOOLS || r === R.WEAPONS || r === R.ARMOR || r === R.CLOTH || r === R.BREAD || r === R.PLANKS || r === R.INGOTS || r === R.MATS ? 1 : 60; }); s.stock[R.FOOD] = 900; s.fields.slice(0, 12).forEach((i) => { sim.w.crop[i] = 220; }); { const cow = ANIMALS.findIndex((a) => a.tame === 'ganado'); for (let i = 0; i < 6; i++) spawnAnimal(sim, cow, s.x + 1, s.y + 1, s.id).ripe = 0; } if (!sim.st.religions.length) foundReligion(sim, l[14], s); l[3].hp = 25; l[4].due = 3; l[4].grain = 9; for (const p of l.slice(5, 9)) p.job = 'ninguno'; const c = openCase(sim, s, k, { crime: 'hurto', author: l[10].id, victim: l[11].id, x: s.x, y: s.y }); c.stage = 'denunciado';
  openCase(sim, s, k, { crime: 'hurto', author: l[12].id, victim: l[13].id, suspect: l[12].id, x: s.x, y: s.y, ev: 50 });
}
