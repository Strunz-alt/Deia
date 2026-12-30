import { readFileSync, readdirSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { CATALOG, LAW } from '../src/law/catalog';
import { active, enact, has, load, rate, repeal } from '../src/law/legal';
import { factionOf } from '../src/law/factions';
import { assess, total } from '../src/law/taxes';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R } from '../src/sim/state';
import { LAW_PARTS, newLawUi } from '../src/ui/law';
import { KTABS, kingdom } from '../src/ui/kingdom';
import { run } from './helpers';

const big = (s: Sim) => s.livingKings().sort((a, b) => b.pop - a.pop)[0];
const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? files(`${d}/${f}`) : [`${d}/${f}`]));

test('cada ley del catálogo la consulta algún sistema', () => {
  const src = files('src').filter((f) => f.endsWith('.ts') && !f.endsWith('law/catalog.ts') && !f.endsWith('sim/cases.ts')).map((f) => readFileSync(f, 'utf8').replace(/export const GOV_LAWS[\s\S]*?\n};\n[\s\S]*?\n};/, '')).join('\n');
  // Son la regla por defecto: existen para excluir a las otras de su casillero.
  const plain = ['mat_mono', 'contratos_lib', 'her_familiar'], idle = CATALOG.filter((d) => !plain.includes(d.id) && !src.includes(`'${d.id}'`) && !(d.id.startsWith('t_') && new RegExp(`\\b${d.id}\\b`).test(src))).map((d) => d.id);
  expect(idle).toEqual([]); expect(new Set(CATALOG.map((d) => d.id)).size).toBe(CATALOG.length); for (const d of CATALOG) for (const q of [...(d.vs ?? []), ...(d.with ?? [])]) expect(LAW[q], q).toBeTruthy();
});

test('sancionar, reformar, suspender y derogar deja registro y respeta incompatibilidades', () => {
  const sim = legalCase('aldea'), k = big(sim), send = (op: 'sancion' | 'derogacion' | 'reforma' | 'suspension' | 'restitucion', law: string, p?: number) => { sim.send({ k: 'ley', r: k.id, op, law, p, now: true }); sim.flush(); };
  expect(has(k, 'prop_comunal')).toBe(true); send('sancion', 'prop_privada'); expect(has(k, 'prop_privada')).toBe(true); expect(has(k, 'prop_comunal')).toBe(false); expect(k.legal.past.at(-1)!.id).toBe('prop_comunal');
  const l0 = load(sim, k); send('reforma', 't_cosechas', 0.2); expect(rate(k, 't_cosechas')).toBeCloseTo(0.2); send('reforma', 't_cosechas', 99); expect(rate(k, 't_cosechas')).toBe(LAW.t_cosechas.p![3]);
  send('suspension', 't_cosechas'); expect(has(k, 't_cosechas')).toBe(false); expect(load(sim, k)).toBeLessThan(l0); send('restitucion', 't_cosechas'); expect(has(k, 't_cosechas')).toBe(true); send('derogacion', 't_cosechas'); expect(k.legal.past.at(-1)!.id).toBe('t_cosechas'); expect(k.legal.hist.some((h) => h.s.includes('deroga'))).toBe(true);
  sim.send({ k: 'regimen', r: k.id, gov: 'democracia' }); sim.flush(); expect(k.gov).toBe('democracia'); expect(has(k, 'asamblea')).toBe(true); expect(has(k, 'suc_hered')).toBe(false);
});

test('un proyecto impulsado pasa por las instituciones antes de regir', () => {
  const sim = legalCase('republica'), k = big(sim); sim.send({ k: 'ley', r: k.id, op: 'sancion', law: 'f_obras', now: false }); sim.flush();
  const b = k.legal.bills.find((q) => q.law === 'f_obras')!; expect(b).toBeTruthy(); expect(has(k, 'f_obras')).toBe(false); expect(b.path).toContain('senado');
  for (let i = 0; i < TPY * 2 && !b.res; i++) sim.step(); expect(b.res).not.toBe(''); expect(b.votes.length).toBeGreaterThan(0); { const v = b.votes.filter((q) => q.i !== 'tribunado' && q.i !== 'ancianos').at(-1)!; if (b.res === 'aprobada') expect(v.yes).toBeGreaterThan(v.no); } // Los tribunos sólo vetan y los ancianos sólo aconsejan.
});

test('sin impuestos no se recauda y con ellos el grano sale de alguien', () => {
  const with_ = legalCase('aldea'), none = legalCase('aldea'), a = big(with_), b = big(none); enact(with_, a, 't_cosechas', { p: 0.2 }); for (const l of [...active(b)]) if (LAW[l.id].branch === 'tributaria' || l.id === 'multa' || l.id === 'prop_estatal') repeal(none, b, l.id, 'prueba', true);
  for (const s of none.livingSetts(b.id)) s.fisc.fill(0); run(with_, TPY - 5); run(none, 60); expect(total(a.legal.fy.paid) + total(a.legal.last.paid)).toBeGreaterThan(5); expect(b.legal.fy.paid.t_cosechas ?? 0).toBe(0);
});

test('todo el orden jurídico se guarda, se carga y sigue igual', () => {
  const a = legalCase('ciudad', 11); a.st.people.length; run(a, 100); const b = fromText(toText(a)); expect(b.st.kingdoms).toEqual(a.st.kingdoms); expect(b.st.cases).toEqual(a.st.cases); expect(b.st.debts).toEqual(a.st.debts);
  run(a, 50); run(b, 50); expect(toText(b)).toBe(toText(a));
});

test('cada pestaña del reino se dibuja sin datos rotos', () => {
  const sim = legalCase('judicial'); run(sim, TPY); const k = big(sim), ui = newLawUi();
  for (const [tab, part] of [...KTABS.map(([q]) => [q, 'normas'] as const), ...LAW_PARTS.map(([q]) => ['leyes', q] as const)]) for (const list of ['vigentes', 'propuestas', 'derogadas', 'posibles'] as const) for (const cases of ['abiertos', 'condenas', 'impunes', 'civiles'] as const) { const h = kingdom(sim, k, { ...ui, tab, part, list, cases }); expect(h.length).toBeGreaterThan(100); expect(h).not.toMatch(/undefined|NaN|\[object/); }
  expect(sim.livingSetts().every((s) => s.fisc[R.FOOD] >= 0)).toBe(true);
});

test('un bando exceptuado deja de deber el impuesto personal', () => {
  const sim = legalCase('aldea'), k = big(sim), s = sim.livingSetts(k.id)[0], adults = sim.mem(s.id).filter((p) => sim.adult(p)), owed = (f: string) => adults.filter((p) => factionOf(sim, k, p) === f).reduce((a, p) => a + p.due, 0);
  sim.send({ k: 'ley', r: k.id, op: 'sancion', law: 't_capita', p: 1, now: true }); sim.send({ k: 'ley', r: k.id, op: 'reforma', law: 't_capita', ex: ['campesinos'], now: true }); sim.flush();
  for (const p of adults) p.due = 0; assess(sim, s, k, adults); expect(owed('campesinos')).toBe(0); expect(adults.reduce((a, p) => a + p.due, 0)).toBeGreaterThan(5); expect(k.legal.hist.at(-1)!.s).toContain('salvo campesinado');
});
