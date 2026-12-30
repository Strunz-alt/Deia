import { describe, expect, it } from 'vitest';
import { spawnAnimal } from '../src/ai/animals';
import { findFields } from '../src/economy/buildings';
import { mkTask } from '../src/ai/people';
import { PH, W, stepWork } from '../src/economy/jobs';
import { carryCap } from '../src/economy/storage';
import { draught, gearing, haulCap, soil, tends } from '../src/economy/yield';
import { ANIMALS } from '../src/entities/species';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, S, type Person, type Settlement } from '../src/sim/state';

function farm(): { sim: Sim; s: Settlement; p: Person } { const sim = legalCase('antiguo', 3), k = sim.livingKings()[0], s = sim.sett(k.capital)!, p = sim.mem(s.id).find((q) => !q.dead && sim.adult(q) && q.job === 'agricultor')!; for (const a of sim.st.animals) if (a.owner === s.id) a.hp = 0; for (const q of Object.keys(k.techs)) if (q === 'domesticacion' || q === 'irrigacion') delete k.techs[q]; return { sim, s, p }; }
const oxen = (sim: Sim, s: Settlement, n: number) => { const cow = ANIMALS.findIndex((a) => a.tame === 'ganado'); for (let i = 0; i < n; i++) spawnAnimal(sim, cow, s.x + 1, s.y + 1, s.id); sim.reindex(); sim.king(s.kingdom)!.techs.domesticacion = 0; };
/** Lo que trae esta persona de un solo campo maduro. */
function reapOne(sim: Sim, s: Settlement, p: Person): number { const i = s.fields[0]; sim.w.crop[i] = 220; sim.w.fert[i] = 70; p.carry = -1; p.carryN = 0; p.bag = []; p.x = i % sim.w.w; p.y = (i / sim.w.w) | 0; p.path = null; const t = (p.task = mkTask('trabajar', p.x, p.y, 1, i, W.HARVEST)); t.ph = PH.WORK; t.b = 9; for (let n = 0; n < 6 && !p.carryN; n++) stepWork(sim, p, t, s); return p.carryN; }

describe('rendimiento del campo', () => {
  it('la tierra buena rinde más, y la diferencia crece con el suelo', () => { expect(soil(80)).toBeGreaterThan(soil(40) * 1.4); expect(soil(0)).toBe(1); });
  it('los animales de tiro ayudan sólo a quien sabe domesticar, y según cuántos haya', () => {
    const { sim, s, p } = farm(); expect(draught(sim, s)).toBe(0); oxen(sim, s, 1); s.jobs.agricultor = 12; s.jobs.minero = s.jobs['leñador'] = 0; const one = draught(sim, s); expect(one).toBeGreaterThan(0); expect(one).toBeLessThan(1); oxen(sim, s, 5); expect(draught(sim, s)).toBe(1); expect(haulCap(sim, s, p, R.WOOD)).toBeCloseTo(carryCap(p, R.WOOD) * gearing(sim, s)); expect(gearing(sim, s)).toBeGreaterThanOrEqual(1.6); delete sim.king(s.kingdom)!.techs.domesticacion; expect(draught(sim, s)).toBe(0);
  });
  it('las bolsas y las carretillas dejan atender más campos con menos gente', () => { const { sim, s } = farm(), k = sim.king(s.kingdom)!; delete k.techs.almacenaje; delete k.techs.construccion; expect(gearing(sim, s)).toBe(1); expect(tends(sim, s)).toBe(5); k.techs.almacenaje = k.techs.construccion = 0; expect(tends(sim, s)).toBeGreaterThan(5.9); });
  it('con oficio, herramienta, animales y riego se cosecha bastante más del mismo campo', () => {
    const a = farm(); a.p.skills[S.FIELD] = 20; a.p.know = {}; const plain = reapOne(a.sim, a.s, a.p); expect(plain).toBeGreaterThan(0);
    const b = farm(); b.p.skills[S.FIELD] = 60; b.p.tool = 60; b.p.know = { yunta: 90, rotacion: 90 }; oxen(b.sim, b.s, 6); b.sim.king(b.s.kingdom)!.techs.irrigacion = 0; const rich = reapOne(b.sim, b.s, b.p); expect(rich).toBeGreaterThan(plain * 1.3);
  });
  it('con brazos de sobra se rotura tierra más lejana, siempre propia', () => { const { sim, s } = farm(), near = findFields(sim, s, 400), far = findFields(sim, s, 400, true); expect(far.length).toBeGreaterThanOrEqual(near.length); for (const i of far) expect(sim.w.owner[i]).toBe(s.id); });
});
