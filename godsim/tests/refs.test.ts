import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { kill } from '../src/entities/life';
import { enact, has } from '../src/law/legal';
import { sweep } from '../src/sim/refs';
import { legalCase } from '../src/sim/cases';
import { valley } from '../src/sim/scenario';
import type { Sim } from '../src/sim/sim';

const free = (sim: Sim, set: number) => sim.mem(set).filter((p) => !p.dead && sim.adult(p) && !p.master && !p.army && !p.office && sim.kingOf(p)?.ruler !== p.id);
describe('nadie queda en un puesto después de muerto', () => {
  it('quien tiene dueño en otra ciudad no queda atado a un muerto: hereda, queda libre o pasa al Estado según la ley', () => {
    const sim = legalCase('antiguo', 5), [a, b] = sim.livingSetts(), k = sim.king(b.kingdom)!; const [own] = free(sim, a.id), [s1, s2] = free(sim, b.id); own.children = []; own.spouse = 0; own.wives = []; own.mother = own.father = 0;
    s1.master = own.id; s1.civ = 0; k.legal.laws = k.legal.laws.filter((l) => l.id !== 'esclav_hered'); sim.reindex(); kill(sim, own, 'prueba'); expect(s1.master).toBe(0); expect(s1.civ).toBe(3);
    const own2 = free(sim, a.id)[0], son = free(sim, a.id).find((p) => p !== own2)!; own2.spouse = 0; own2.wives = []; own2.children = [son.id]; s2.master = own2.id; s2.civ = 0; if (!has(k, 'esclav_hered')) enact(sim, k, 'esclav_hered', { auth: 'prueba' } as never); kill(sim, own2, 'prueba'); expect([son.id, 0]).toContain(s2.master); expect(s2.master).toBe(son.id);
  });
  it('si la ciudad desaparece, quien estaba lejos no sigue siendo su vecino', () => {
    const sim = legalCase('antiguo', 5); sim.step(); const s = sim.livingSetts()[0], p = free(sim, s.id)[0]; s.dead = sim.tick; (sim as never as { bury(): void }).bury(); expect(sim.st.people.filter((q) => q.set === s.id).length).toBe(0); expect(p.set).not.toBe(s.id);
  });
  it.each([['antiguo', 3], ['politica', 2]] as const)('tres años de vida, guerras y muertes sin referencias sueltas (%s)', (id, seed) => {
    const sim = legalCase(id as never, seed); const seen: string[] = []; for (let i = 0; i < TPY * 3; i++) { sim.step(); if (i % 7 === 0) for (const l of sweep(sim, false)) seen.push(`${l.where}: ${l.holder}`); } expect(sim.st.graves.length).toBeGreaterThan(5); expect([...new Set(seen)]).toEqual([]);
  });
  it('un valle que crece solo tampoco las deja', () => { const sim = valley(100, { seed: 9 }); for (let i = 0; i < TPY * 4; i++) sim.step(); expect(sweep(sim, false)).toEqual([]); });
});
