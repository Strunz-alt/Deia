import { fineness } from '../src/econ/realm';
import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { CATALOG, LAW } from '../src/law/catalog';
import { certainty, looseLaws } from '../src/law/codes';
import { lean } from '../src/law/justice';
import { strike, toil } from '../src/law/labour';
import { enact, has, hasIn, load, rateIn, repeal } from '../src/law/legal';
import { gauge } from '../src/law/policy';
import { PRINCIPLE, PRINCIPLES, holds } from '../src/law/principles';
import { DELEGABLE, REGIME, local, localLaws, seatOf } from '../src/law/seats';
import { CURRENTS, leaning, leans } from '../src/law/thought';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Command } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { R, type Government, type Kingdom } from '../src/sim/state';
import { cityTab } from '../src/ui/city';
import { newLawUi } from '../src/ui/law';
import { kingdom, placeKing } from '../src/ui/kingdom';
import { labourBox } from '../src/ui/juris';
import { run } from './helpers';

const big = (s: Sim) => s.livingKings().sort((a, b) => b.pop - a.pop)[0];
const go = (sim: Sim, c: Command) => { sim.send(c); sim.flush(); };
const impose = (sim: Sim, k: Kingdom, law: string, p?: number) => go(sim, { k: 'ley', r: k.id, op: 'sancion', law, p, now: true });
const town = (sim: Sim, k: Kingdom) => sim.livingSetts(k.id).sort((a, b) => b.pop - a.pop)[0];

test('las corrientes y los principios sólo nombran leyes y reglas que existen', () => {
  const groups = new Set(CATALOG.map((d) => d.group)), ids = new Set(CATALOG.map((d) => d.id)); expect(CURRENTS.length).toBeGreaterThanOrEqual(15);
  for (const c of CURRENTS) { for (const key of Object.keys(c.lean)) expect(key.startsWith('@') ? CATALOG.some((d) => d.branch === key.slice(1)) : groups.has(key) || ids.has(key), `${c.id}: ${key}`).toBe(true); for (const p of c.prin) expect(PRINCIPLE[p], p).toBeTruthy(); }
  for (const p of PRINCIPLES) expect(CURRENTS.some((c) => c.prin.includes(p.id)), p.id).toBe(true);
  expect(leans('positivismo', 'cod_civil')).toBeGreaterThan(0); expect(leans('nominalismo', 'cod_civil')).toBeLessThan(0); expect(leans('critica', 'huelga')).toBeGreaterThan(5); expect(leans('teologico', 'int_permit')).toBeLessThan(0);
});

test('la corriente de las escuelas cambia hacia dónde legisla el reino', () => {
  const out = ['positivismo', 'historicismo'].map((juris) => { const sim = legalCase('ciudad', 5), k = big(sim), s = town(sim, k); go(sim, { k: 'editar', what: 'pueblo', id: s.id, f: 'juris', v: juris } as Command); expect(s.juris).toBe(juris); run(sim, 40); expect(k.legal.jur[juris]).toBeGreaterThan(0.4); return leaning(k, 'cod_civil'); });
  expect(out[0]).toBeGreaterThan(2); expect(out[1]).toBeLessThan(-2);
});

test('cada forma de gobierno reparte las ramas a su manera y se puede cambiar', () => {
  const sim = legalCase('imperio'), k = big(sim), s = sim.livingSetts(k.id).find((q) => q.id !== k.capital)!; const go1 = (gov: Government) => go(sim, { k: 'regimen', r: k.id, gov });
  go1('dictadura'); for (const b of DELEGABLE) expect(seatOf(k, b)).toBe('reino'); go1('confederacion'); for (const b of DELEGABLE) expect(seatOf(k, b)).toBe(REGIME.confederacion[b]);
  // La ley penal local vale sólo en esa ciudad y se borra cuando el reino reclama la rama.
  const was = has(k, 'pena_muerte'); go(sim, { k: 'fuero', s: s.id, id: 'pena_muerte', on: !was }); expect(hasIn(sim, s, 'pena_muerte')).toBe(!was); expect(has(k, 'pena_muerte')).toBe(was);
  go(sim, { k: 'fuero', s: s.id, id: 't_cosechas', on: true, p: 0.2 }); expect(rateIn(sim, s, 't_cosechas')).toBeCloseTo(0.2);
  go(sim, { k: 'competencia', r: k.id, b: 'penal', seat: 'reino' }); expect(seatOf(k, 'penal')).toBe('reino'); expect(hasIn(sim, s, 'pena_muerte')).toBe(was); go1('monarquia'); go1('confederacion'); expect(seatOf(k, 'penal')).toBe('reino'); expect(seatOf(k, 'agraria')).toBe('ciudad');
  for (const id of localLaws()) expect(local(id)).toBe(true); expect(local('t_arancel')).toBe(false); expect(local('cod_penal')).toBe(false);
});

test('donde legislan las ciudades, cada concejo termina con normas distintas', () => {
  const own = [2, 3].flatMap((seed) => { const sim = legalCase('republica', seed), k = big(sim); go(sim, { k: 'regimen', r: k.id, gov: 'confederacion' }); run(sim, TPY * 5); return sim.livingSetts(k.id).map((s) => Object.keys(s.city.fuero).filter((id) => s.city.fuero[id].how === 'concejo')); });
  expect(own.flat().length).toBeGreaterThan(2); for (const l of own) for (const id of l) expect(local(id)).toBe(true);
}, 60000);

test('un código se redacta, alivia la carga y se gasta con las reformas', () => {
  const sim = legalCase('ciudad', 5), k = big(sim); for (const id of ['pena_muerte', 'prision', 'multa', 'cod_penal']) if (!has(k, id)) enact(sim, k, id, {});
  const draft = k.legal.codes.find((c) => c.b === 'penal')!; expect(draft.done).toBeLessThan(1); expect(certainty(k, 'penal')).toBe(0); const heavy = load(sim, k);
  go(sim, { k: 'codigo', r: k.id, b: 'penal' }); const c = k.legal.codes.find((q) => q.b === 'penal')!; expect(c.done).toBe(1); expect(c.arts.length).toBeGreaterThanOrEqual(3); expect(load(sim, k)).toBeLessThan(heavy); expect(certainty(k, 'penal')).toBe(1);
  repeal(sim, k, c.arts[0], 'prueba'); expect(certainty(k, 'penal')).toBeLessThan(1); expect(k.legal.codes.find((q) => q.b === 'penal')!.arts).not.toContain(c.arts[0]); expect(looseLaws(k, 'penal')).not.toContain(c.arts[0]);
  repeal(sim, k, 'cod_penal', 'prueba'); expect(k.legal.codes.some((q) => q.b === 'penal')).toBe(false);
});

test('una costumbre rige donde la ley calla y cede ante la norma escrita', () => {
  const sim = legalCase('republica'), k = big(sim), s = town(sim, k); for (const id of ['int_permit', 'int_limite', 'int_prohib']) if (has(k, id)) repeal(sim, k, id, 'prueba', true);
  expect(hasIn(sim, s, 'int_prohib')).toBe(false); go(sim, { k: 'costumbre', s: s.id, id: 'int_prohib', v: 100 }); expect(hasIn(sim, s, 'int_prohib')).toBe(true); expect(has(k, 'int_prohib')).toBe(false);
  impose(sim, k, 'int_permit'); expect(hasIn(sim, s, 'int_prohib')).toBe(false); expect(hasIn(sim, s, 'int_permit')).toBe(true); go(sim, { k: 'costumbre', s: s.id, id: 'int_prohib', v: 0 }); expect(s.usage.some((u) => u.id === 'int_prohib')).toBe(false);
});

test('los principios se imponen, los precedentes inclinan los fallos', () => {
  const sim = legalCase('judicial'), k = big(sim); go(sim, { k: 'principio', r: k.id, id: 'dubio', on: true }); expect(holds(k, 'dubio')).toBe(true); go(sim, { k: 'principio', r: k.id, id: 'dubio', on: false }); expect(holds(k, 'dubio')).toBe(false);
  k.legal.prec = { hurto: { n: 20, g: 19 }, lesiones: { n: 20, g: 1 } }; expect(lean(k, 'hurto')).toBeGreaterThan(1); expect(lean(k, 'lesiones')).toBeLessThan(-1); expect(lean(k, 'homicidio')).toBe(0); for (let y = 0; y < 3 && Object.keys(k.legal.prec).length < 3; y++) run(sim, TPY); expect(Object.keys(k.legal.prec).length).toBeGreaterThan(2);
}, 60000);

/** Dos copias del mismo reino con leyes laborales opuestas. */
function pair(years: number) {
  const make = (laws: [string, number?][], out: string[]) => { const sim = legalCase('ciudad', 7), k = big(sim); for (const id of out) if (has(k, id)) repeal(sim, k, id, 'prueba', true); for (const [l, p] of laws) impose(sim, k, l, p); for (const [l] of laws) expect(has(k, l), l).toBe(true); let tab = 0; for (let i = 0; i < TPY * years; i++) { sim.step(); if (i >= TPY && i % 10 === 9) { const q = town(sim, k); tab += q.work.tab / q.pop / 12; } } return { sim, k, s: town(sim, k), tab }; }; // `tab`: lo fiado por habitante, promedio del último año
  return { bad: make([['ec_laissez'], ['enganche'], ['sal_maximo', LAW.sal_maximo.p![2]], ['huelga_prohib']], ['jornada', 'descanso', 'seguridad', 'sal_minimo']), good: make([['jornada', 9], ['descanso'], ['seguridad'], ['sal_minimo', 1]], ['enganche', 'sal_maximo']) };
}
test('malas condiciones cansan, endeudan, achican el consumo y hacen rendir menos', () => {
  const { bad, good } = pair(2), rinde = (q: typeof bad) => { const l = q.sim.mem(q.s.id).filter((p) => !p.dead && q.sim.adult(p) && p.job !== 'ninguno'); return l.reduce((a, p) => a + toil(p, q.s) / (1 + (q.s.work.hours - 10) * 0.03), 0) / l.length; };
  expect(bad.s.work.hours).toBeGreaterThan(good.s.work.hours + 1); expect(bad.s.work.tired).toBeGreaterThan(good.s.work.tired + 8); expect(bad.s.work.wage).toBeLessThan(good.s.work.wage); expect(bad.tab).toBeGreaterThan(good.tab); expect(bad.s.work.spend).toBeLessThan(good.s.work.spend); expect(bad.s.goal[R.CLOTH]).toBeLessThan(good.s.goal[R.CLOTH]);
  expect(rinde(bad)).toBeLessThan(rinde(good)); expect(bad.s.work.hurt + bad.s.work.hurt0).toBeGreaterThan(good.s.work.hurt + good.s.work.hurt0); expect(bad.s.work.anger).toBeGreaterThan(good.s.work.anger); expect(labourBox(bad.sim, bad.s)).not.toMatch(/undefined|NaN/);
}, 90000);

test('una huelga para los oficios y termina en mejores jornales', () => {
  const sim = legalCase('ciudad', 7), k = big(sim), s = town(sim, k); run(sim, 12); const p = sim.mem(s.id).find((q) => !q.dead && q.job === 'albañil')!, raise = s.work.raise; strike(sim, s, k, p); expect(s.work.strike).toBeGreaterThan(sim.tick); expect(s.work.raise).toBeGreaterThan(raise);
  run(sim, 5); const busy = sim.mem(s.id).filter((q) => q.job === 'albañil' && !q.master && q.task?.k === 'trabajar').length; expect(busy).toBe(0); expect(k.legal.hist.some((h) => h.s.includes('Huelga'))).toBe(true);
});

test('las políticas económicas mueven los números que muestran', () => {
  const debase = legalCase('ciudad', 7), plain = legalCase('ciudad', 7), a = big(debase), b = big(plain); for (const id of ['moneda_oficial']) if (LAW[id]) impose(debase, a, id); impose(debase, a, 'ec_moneda'); expect(a.legal.plan?.id).toBe('ec_moneda'); run(debase, TPY); run(plain, TPY); expect(fineness(a)).toBeLessThan(0.97); expect(a.legal.infl).toBeGreaterThan(b.legal.infl); expect(Math.abs(b.legal.infl - 1)).toBeLessThan(0.1); expect(gauge(debase, a).price).toBeGreaterThan(a.legal.plan!.base.price);
  impose(debase, a, 'ec_autarq'); expect(has(a, 'ec_moneda')).toBe(false); expect(a.legal.plan?.id).toBe('ec_autarq');
}, 60000);

test('todo se guarda, se carga igual y se dibuja sin datos rotos', () => {
  const a = legalCase('republica', 3), k = big(a); go(a, { k: 'regimen', r: k.id, gov: 'democracia' }); go(a, { k: 'competencia', r: k.id, b: 'penal', seat: 'ciudad' }); impose(a, k, 'ec_obras'); run(a, 90); const b = fromText(toText(a)); run(a, 60); run(b, 60); expect(toText(b)).toBe(toText(a));
  for (const tab of ['doctrina', 'codigos', 'economia'] as const) { const h = ((q) => kingdom(a, big(a), { ...newLawUi(), tab: q[0], part: (q[1] as 'doctrina') }))(placeKing(tab)); expect(h).not.toMatch(/undefined|NaN|\[object/); expect(h.length).toBeGreaterThan(400); } for (const s of a.livingSetts()) expect(Object.values(cityTab(a, s)!).join('')).not.toMatch(/undefined|NaN|\[object/);
}, 60000);

test('el taller al límite estalla en huelga y la liga legisla ciudad por ciudad', () => {
  const a = legalCase('laboral'), s = a.livingSetts()[0]; for (let i = 0; i < 48 && !s.work.strikes; i++) run(a, 10); /* La huelga es un riesgo mensual, no una fecha. */ expect(s.work.strikes).toBeGreaterThan(0);
  const b = legalCase('liga', 2), k = big(b); expect(new Set(b.livingSetts(k.id).map((q) => q.juris)).size).toBe(3); run(b, TPY * 3); expect(b.livingSetts().filter((q) => Object.values(q.city.fuero).some((f) => f.how === 'concejo')).length).toBeGreaterThan(1);
}, 90000);
