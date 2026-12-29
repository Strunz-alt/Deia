import { describe, expect, it } from 'vitest';
import { GOLD } from '../src/law/legal';
import { brokeBy, lasting, lavish, reserveOf, squeeze } from '../src/law/reserves';
import { assess, deliverRemit, fiscMonth, payrollOf, startRemit, wageOf } from '../src/law/taxes';
import { blankFiscal } from '../src/law/types';
import { chestOf } from '../src/military/chest';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../src/sim/state';
import { kingdom } from '../src/ui/inspector';
import { newLawUi } from '../src/ui/law';

const world = (seed = 3, id = 'antiguo'): { sim: Sim; k: Kingdom; cap: Settlement } => {
  const sim = legalCase(id, seed); sim.st.off = ['rebeliones', 'plagas']; const k = sim.livingKings().sort((a, b) => sim.livingSetts(b.id).length - sim.livingSetts(a.id).length)[0], r = sim.person(k.ruler)!; r.pers[P.AMB] = 50; r.pers[P.LOY] = 60; k.treasury = 0; k.legal.corr = 0;
  k.legal.laws = k.legal.laws.filter((l) => !['contrib_guerra', 'f_militar', 'tes_central', 'tes_local', 'reserva_grano', 'moneda_oficial', 'ec_austero', 'timar'].includes(l.id)); for (const s of sim.livingSetts()) { s.fisc.fill(0); s.hungry = 0; s.eco.nom = 1; } sim.st.tick++; return { sim, k, cap: sim.sett(k.capital)! };
};
const adults = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p));
const gold = (sim: Sim): number => sim.st.people.reduce((a, p) => a + p.gold + (p.carry === R.GOLD ? p.carryN : 0) + p.bag.reduce((n, [r, q]) => n + (r === R.GOLD ? q : 0), 0), 0) + sim.livingSetts().reduce((a, s) => a + s.fisc[R.GOLD] + s.stock[R.GOLD] + s.city.coin, 0) + sim.livingKings().reduce((a, k) => a + k.treasury, 0);

describe('las reservas del Estado', () => {
  it('el oro que cobra una provincia viaja a la capital aunque no sobre grano, y no se pierde ni una moneda', () => {
    const { sim, k, cap } = world(3, 'republica'), s = sim.livingSetts(k.id).find((q) => q !== cap)!; s.status = 'propia'; k.legal.comp = {}; cap.alarm = -9999; s.fisc[R.GOLD] = 40; const p = adults(sim, s).find((q) => !q.army && q.carry < 0)!; const all = gold(sim);
    expect(startRemit(sim, p, s, k)).toBe(true); expect(s.fisc[R.GOLD]).toBeLessThan(20); expect(s.fisc[R.GOLD]).toBeCloseTo((payrollOf(sim, s) * 3) / GOLD, 5); expect(s.fisc[R.FOOD]).toBe(0); expect(gold(sim)).toBeCloseTo(all, 6);
    const before = cap.fisc[R.GOLD]; deliverRemit(sim, p, s, cap); expect(cap.fisc[R.GOLD]).toBeGreaterThan(before + 20); expect(gold(sim)).toBeCloseTo(all, 6);
  });
  it('con pocas monedas no sale nadie', () => { const { sim, k, cap } = world(3, 'republica'), s = sim.livingSetts(k.id).find((q) => q !== cap)!; s.fisc[R.GOLD] = (payrollOf(sim, s) * 3) / GOLD + 0.5; expect(startRemit(sim, adults(sim, s)[0], s, k)).toBe(false); expect(s.fisc[R.GOLD]).toBeGreaterThan(0.4); });

  it('con poca reserva la guardia cobra entera y la corte recorta; el grano sólo cambia de mano', () => {
    const { sim, k, cap } = world(), l = adults(sim, cap), ruler = sim.person(k.ruler)!, g = l.filter((p) => p !== ruler && !p.master && !p.oath && !p.army && !p.office && p.id !== cap.mayor).slice(0, 6); for (const p of l) { p.unpaid = 0; if (p.job === 'soldado' || p.job === 'guardia') p.job = 'ninguno'; } for (const p of g) p.job = 'guardia'; ruler.job = 'gobernante';
    const pay = payrollOf(sim, cap); for (const s of sim.livingSetts(k.id)) if (s !== cap) for (const p of adults(sim, s)) p.job = 'ninguno'; cap.fisc[R.FOOD] = pay * 1.2; cap.stock[R.FOOD] = cap.pop * 0.5; sim.st.tick++; expect(squeeze(sim, k)).toBe(2);
    const was = new Map(l.map((p) => [p, p.grain])), sum = () => cap.fisc[R.FOOD] + cap.stock[R.FOOD] + cap.tithe + sim.mem(cap.id).reduce((a, p) => a + p.grain, 0) + sim.mem(cap.id).reduce((a, p) => a + p.gold * GOLD, 0) + k.treasury * GOLD, all = sum(), rot = cap.fisc[R.FOOD] * 0.016 + cap.tithe * 0.01 + l.reduce((a, p) => a + Math.max(0, p.grain - 20) * 0.01, 0); fiscMonth(sim, cap, k, l);
    for (const p of g) { expect(p.grain - was.get(p)!).toBeGreaterThan(wageOf(p) * 0.95); expect(p.unpaid).toBe(0); } expect(ruler.grain - was.get(ruler)!).toBeLessThan(wageOf(ruler) * 0.3); expect(sum()).toBeLessThanOrEqual(all + 1e-6); expect(sum()).toBeGreaterThan(all - rot - 0.5);
  });
  it('el ajuste llega antes de quedar en cero, y quien gobierna para lucirse se da cuenta tarde', () => {
    const { sim, k, cap } = world(), r = sim.person(k.ruler)!, at = (m: number) => { cap.fisc[R.FOOD] = m * chestOf(sim, k, true).pay; sim.st.tick++; return squeeze(sim, k); }; expect(at(12)).toBe(0); expect(at(3.5)).toBe(1); expect(at(1)).toBe(2); expect(lavish(r)).toBe(false); r.pers[P.AMB] = 90; r.pers[P.LOY] = 20; expect(lavish(r)).toBe(true); expect(at(3.5)).toBe(0); expect(at(0.1)).toBe(2);
  });
  it('lo que quedó debiendo en especie quien dejó el campo pasa a su cuenta', () => {
    const { sim, k, cap } = world(), l = adults(sim, cap), [a, b] = l.filter((p) => !p.army && !p.exp); a.job = 'investigador'; a.owe = [[R.FOOD, 3]]; a.due = 0; b.job = 'agricultor'; b.owe = [[R.FOOD, 3]]; k.legal.laws = k.legal.laws.filter((q) => !q.id.startsWith('t_')); assess(sim, cap, k, l); expect(a.owe).toHaveLength(0); expect(a.due).toBeCloseTo(3); expect(b.owe).toEqual([[R.FOOD, 3]]);
  });
  it('la crisis fiscal dice por qué', () => {
    const { sim, k } = world(), y = (paid: number, spent: Record<string, number>, stolen = 0) => ({ ...blankFiscal(), paid: { t_cosechas: paid }, spent, stolen }); k.exhaustion = 0; for (const w of sim.st.wars) w.end ||= 1; expect(brokeBy(sim, k, y(100, { guardia: 30, corte: 5 }, 40))).toMatch(/manos ajenas/); expect(brokeBy(sim, k, y(5, { guardia: 30 }))).toMatch(/casi no entran/); expect(brokeBy(sim, k, y(50, { ejército: 80, guardia: 5 }))).toMatch(/tropa/); k.exhaustion = 40; expect(brokeBy(sim, k, y(50, { guardia: 5 }))).toMatch(/guerra/);
  });
  it('la interfaz suma oro y grano', () => { const { sim, k, cap } = world(); cap.fisc[R.FOOD] = 60; k.treasury = 2; const q = reserveOf(sim, k); expect(q.all).toBeCloseTo(100); expect(kingdom(sim, k, newLawUi())).toMatch(/Reservas en grano/); expect(lasting({ ...q, months: 1.2 })).toBe('1 mes de sueldos'); expect(lasting({ ...q, months: 3.7 })).toBe('3 meses de sueldos'); });
});
