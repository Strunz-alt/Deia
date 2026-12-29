import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { CRIMES } from '../src/law/crime';
import { inst } from '../src/law/institutions';
import { has } from '../src/law/legal';
import { total } from '../src/law/taxes';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import type { Kingdom } from '../src/sim/state';
import { run, sound } from './helpers';

const open = (id: string): [Sim, Kingdom] => { const s = legalCase(id); return [s, s.livingKings().sort((a, b) => b.pop - a.pop)[0]]; };
const convicted = (sim: Sim) => sim.st.cases.filter((c) => c.pen.length && CRIMES[c.crime].cat !== 'civil');

test('1. aldea de 100: monarquía, tierra comunal e impuesto que se entrega en grano', () => {
  const [sim, k] = open('aldea'); expect(k.gov).toBe('monarquia'); expect(has(k, 'prop_comunal')).toBe(true); expect(sim.livingSetts(k.id)[0].parcels.length).toBe(0);
  run(sim, TPY * 3); sound(sim); expect((k.legal.last.paid.t_cosechas ?? 0) + (k.legal.last.paid.atrasos ?? 0) + (k.legal.fy.paid.t_cosechas ?? 0)).toBeGreaterThan(3); expect(k.pop).toBeGreaterThan(80);
});
test('2. república de 500: vota, elige con votos contados y cobra al comercio', () => {
  const [sim, k] = open('republica'); for (const i of ['senado', 'asamblea', 'magistrados', 'tribunado'] as const) expect(inst(k, i), i).toBeTruthy(); expect(sim.st.people.some((p) => p.civ === 0)).toBe(true);
  let trade = 0; for (let y = 0; y < 5; y++) { run(sim, TPY); trade = Math.max(trade, (k.legal.last.paid.t_mercado ?? 0) + (k.legal.last.paid.t_arancel ?? 0)); } sound(sim); expect(k.legal.done.some((b) => b.votes.some((v) => v.i === 'senado' && v.yes + v.no > 3))).toBe(true); expect(k.legal.hist.some((h) => h.s.includes('votos'))).toBe(true); expect(trade).toBeGreaterThan(1); expect(sim.st.cases.some((c) => CRIMES[c.crime].cat === 'civil')).toBe(true);
});
test('3. ciudad de 2.000: jueces que juzgan, deudas y varios impuestos', () => {
  const [sim, k] = open('ciudad'); run(sim, TPY * 3); sound(sim); expect(sim.livingSetts(k.id)[0].judges.length).toBeGreaterThan(1); expect(convicted(sim).length).toBeGreaterThan(5); expect(sim.st.cases.some((c) => c.judge && c.guard)).toBe(true); expect(sim.st.debts.length).toBeGreaterThan(0); expect(Object.keys(k.legal.last.paid).length).toBeGreaterThan(3); expect(sim.livingSetts(k.id)[0].parcels.some((q) => q.o > 0)).toBe(true);
});
test('5. crisis política: conjuras o revueltas y reformas', () => {
  const [sim, k] = open('politica'), n = k.legal.laws.length + k.legal.past.length; run(sim, TPY * 7); sound(sim); expect(k.legal.hist.some((h) => h.k === 'revuelta' || h.s.includes('levantamiento'))).toBe(true); expect(k.legal.laws.length + k.legal.past.length).toBeGreaterThan(n);
});
test('6. crisis judicial: más impunidad y menos confianza que una ciudad con medios', () => {
  const [bad, a] = open('judicial'); run(bad, TPY * 5); let graft = false; const corrupt = legalCase('judicial', 12); /* Sólo se guardan los últimos casos: se mira en el camino, en un segundo mundo. */ for (let m = 0; m < 60; m++) { run(corrupt, TPY / 12); graft ||= corrupt.st.cases.some((c) => c.crime === 'malversacion' || c.crime === 'corrupcion'); } sound(bad); expect(bad.st.cases.filter((c) => c.stage === 'impune').length).toBeGreaterThan(10); expect(a.legal.impunity).toBeGreaterThan(0.3); expect(a.legal.trust).toBeLessThan(45); expect(graft).toBe(true);
});
test('7. crisis tributaria: no se cobra lo que no hay', () => {
  const [sim, k] = open('tributaria'); run(sim, TPY * 3); sound(sim); expect(k.legal.last.due).toBeGreaterThan(total(k.legal.last.paid)); expect(sim.st.people.filter((p) => p.due > 0.5).length).toBeGreaterThan(20); expect(k.legal.fac.find((f) => f.k === 'campesinos')!.support).toBeLessThan(45);
});
