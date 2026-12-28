import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { inst } from '../src/law/institutions';
import { total } from '../src/law/taxes';
import { legalCase } from '../src/sim/cases';
import { run, sound } from './helpers';

test('4. imperio de 10.000: provincias, gobernadores y tributo sin perder el ritmo', () => {
  const sim = legalCase('imperio'), k = sim.livingKings().sort((a, b) => b.pop - a.pop)[0]; expect(k.pop).toBeGreaterThan(9000); expect(k.gov).toBe('imperio'); sim.st.off.push('rebeliones'); const t = performance.now(); run(sim, TPY * 1.25); const day = (performance.now() - t) / (TPY * 1.25);
  sound(sim); expect(inst(k, 'gobernadores')!.members.length).toBeGreaterThan(3); expect(sim.livingSetts(k.id).filter((s) => s.status === 'provincia').length).toBeGreaterThan(3); expect(total(k.legal.last.paid) + total(k.legal.fy.paid)).toBeGreaterThan(300); expect(sim.st.people.length).toBeGreaterThan(9000); console.log(`imperio: ${day.toFixed(1)} ms por día`); expect(day).toBeLessThan(400);
}, 90_000);
