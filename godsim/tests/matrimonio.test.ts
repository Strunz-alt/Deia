import { expect, test } from 'vitest';
import { kill } from '../src/entities/life';
import { bereft, divorce } from '../src/law/family';
import { legalCase } from '../src/sim/cases';

/** Una casa con tres esposas: la principal y dos más. */
function house() { const sim = legalCase('antiguo', 5), l = sim.st.people.filter((p) => !p.dead && sim.adult(p)), h = l.find((p) => p.sex === 1)!, w = l.filter((p) => !p.sex).slice(0, 3); for (const p of [h, ...w]) { const q = sim.person(p.spouse); if (q) q.spouse = 0; p.spouse = 0; p.wives = []; } h.spouse = w[0].id; h.wives = [w[1].id, w[2].id]; for (const p of w) p.spouse = h.id; return { sim, h, w }; }

test('si cautivan a una de las esposas, las demás siguen casadas', () => {
  const { sim, h, w } = house(); bereft(sim, w[1]); expect(w[1].spouse).toBe(0); expect(h.spouse).toBe(w[0].id); expect(h.wives).toEqual([w[2].id]);
  bereft(sim, w[0]); expect(h.spouse).toBe(w[2].id); expect(h.wives).toEqual([]);
});
test('si cautivan al marido, nadie queda casada con quien ya no está', () => { const { sim, h, w } = house(); bereft(sim, h); for (const p of [h, ...w]) expect(p.spouse).toBe(0); expect(h.wives).toEqual([]); });
test('el divorcio de una no deshace la casa, lo pida quien lo pida', () => {
  const a = house(); divorce(a.sim, a.w[2], a.h); expect(a.h.spouse).toBe(a.w[0].id); expect(a.h.wives).toEqual([a.w[1].id]);
  const b = house(); divorce(b.sim, b.h, b.w[0]); expect(b.h.spouse).toBe(b.w[1].id); expect(b.w[0].spouse).toBe(0); expect(b.w[2].spouse).toBe(b.h.id);
});
test('una esposa muerta no ocupa después el lugar de la principal', () => {
  const { sim, h, w } = house(); kill(sim, w[1], 'hambre'); expect(h.wives).toEqual([w[2].id]); kill(sim, w[0], 'vejez'); expect(h.spouse).toBe(w[2].id); expect(sim.person(h.spouse)).toBeTruthy();
});
