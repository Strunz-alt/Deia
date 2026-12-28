import { beforeAll, describe, expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { PH, W } from '../src/economy/jobs';
import { ORE_RES } from '../src/economy/sources';
import { laden } from '../src/economy/storage';
import type { Sim } from '../src/sim/sim';
import { R, type Settlement } from '../src/sim/state';
import { valley } from '../src/sim/scenario';

const MINED = [R.STONE, R.IRON, R.COAL, R.COPPER, R.TIN, R.CLAY];
/** Todo lo que existe de un material ya extraído: depósitos, manos, suelo, campamentos y obras. */
const above = (sim: Sim, r: number) => sim.st.settlements.reduce((a, s) => a + s.stock[r], 0) + sim.st.people.reduce((a, p) => a + (p.carry === r ? p.carryN : 0) + p.bag.reduce((b, q) => b + (q[0] === r ? q[1] : 0), 0), 0) + sim.st.drops.reduce((a, d) => a + (d.r === r ? d.n : 0), 0) + sim.st.buildings.reduce((a, b) => a + (b.inv[r] ?? 0), 0);
const below = (sim: Sim, r: number) => { let n = 0; for (let i = 0; i < sim.w.ore.length; i++) if (ORE_RES[sim.w.ore[i]] === r) n += sim.w.oreN[i]; return n; };

describe('valle de 100 habitantes: el ciclo completo', () => {
  let sim: Sim, s: Settlement, stumps = 0, trees0 = 0, trees1 = 0, built0 = 0, ore0: number[] = [], up0: number[] = []; const seen = new Set<string>(), did = new Set<string>(); let stuck = 0;
  beforeAll(() => {
    sim = valley(100, { seed: 2 }); s = sim.livingSetts()[0]; const w = sim.w, big = () => w.trees.reduce((a, t) => a + (t >= 66 ? 1 : 0), 0);
    trees0 = big(); built0 = s.bld.filter((b) => sim.buildings.get(b)!.lvl).length; ore0 = MINED.map((r) => below(sim, r)); up0 = MINED.map((r) => above(sim, r));
    for (let d = 0; d < TPY * 4; d++) {
      for (const p of sim.st.people) p.magic = ''; // Sin magos de fuego que regalen lingotes: acá se mide el oficio.
      sim.step();
      for (const p of sim.st.people) {
        const t = p.task; if (!t) continue; if (sim.tick - (t.s ?? sim.tick) > 262 && t.k !== 'comerciar' && t.k !== 'migrar') stuck++;
        if (t.k === 'trabajar') { if (t.ph === PH.WORK) did.add(`${p.job}:${t.a}`); if (t.ph === PH.HAUL && laden(p)) seen.add(`acarrea:${p.carry}`); if (t.ph === PH.UNLOAD) seen.add('descarga'); }
        if (t.k === 'construir') { if (t.ph === PH.SITE && p.carry >= 0) seen.add(`obra:${p.carry}`); if (t.ph === PH.GO && !p.path) seen.add('construye'); }
      }
    }
    trees1 = big(); for (const t of w.trees) if (t > 0 && t < 30) stumps++;
  });
  test('1. los leñadores talan árboles que quedan en tocón', () => { expect(did.has(`leñador:${W.CHOP}`)).toBe(true); expect(trees1).toBeLessThan(trees0); expect(stumps).toBeGreaterThan(5); });
  test('2. los mineros extraen del yacimiento', () => { expect(did.has(`minero:${W.MINE}`)).toBe(true); expect(below(sim, R.IRON)).toBeLessThan(ore0[1]); expect(below(sim, R.STONE)).toBeLessThan(ore0[0]); });
  test('3. los trabajadores acarrean a pie lo que obtienen', () => { for (const r of [R.WOOD, R.STONE, R.IRON, R.FOOD]) expect(seen.has(`acarrea:${r}`)).toBe(true); });
  test('4. los depósitos reciben los bienes y respetan su capacidad', () => { expect(seen.has('descarga')).toBe(true); expect(s.prod[R.WOOD]).toBeGreaterThan(5); s.stock.forEach((n, r) => { expect(n).toBeGreaterThan(-0.001); expect(n).toBeLessThanOrEqual(Math.max(s.cap[r], 1) * 1.35); }); });
  test('5. los herreros convierten mineral en metal y herramientas', () => { expect(did.has(`herrero:${W.SMELT}`)).toBe(true); expect(did.has(`herrero:${W.SMITH}`)).toBe(true); expect(s.prod[R.TOOLS]).toBeGreaterThan(0); });
  test('6. los agricultores siembran y cosechan', () => { expect(did.has(`agricultor:${W.SOW}`)).toBe(true); expect(did.has(`agricultor:${W.HARVEST}`)).toBe(true); });
  test('7 y 8. los albañiles llevan materiales y las obras se terminan', () => { expect(seen.has(`obra:${R.WOOD}`)).toBe(true); expect(seen.has('construye')).toBe(true); expect(s.bld.filter((b) => sim.buildings.get(b)!.lvl).length).toBeGreaterThan(built0 + 3); });
  test('9. nada aparece de la nada: lo que hay arriba salió de abajo', () => { MINED.forEach((r, k) => { expect(above(sim, r) - up0[k]).toBeLessThanOrEqual(ore0[k] - below(sim, r) + 0.01); }); });
  test('10. el pueblo evoluciona de campamento a algo más', () => { expect(s.stage).toBeGreaterThanOrEqual(1); expect(s.pop).toBeGreaterThan(95); });
  test('nadie queda trabado en una tarea eterna', () => expect(stuck).toBe(0));
});
