import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { COSMO, COSMOS, DEEDS } from '../src/culture/cosmos';
import { customPull, deeds, giftOf, knowsLaw, landAt, pull } from '../src/culture/culture';
import { ancientMonth, ancientYear } from '../src/culture/ancient';
import { A, ARMS, chooseArm } from '../src/entities/gear';
import { CATALOG, LAW } from '../src/law/catalog';
import { openCase } from '../src/law/crime';
import { sentence, trialDays } from '../src/law/justice';
import { enact, has, possible } from '../src/law/legal';
import { flood } from '../src/law/taxes';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { JOBS, P, R, S, type Kingdom, type Person } from '../src/sim/state';
import { cultureSheet, culturesPanel } from '../src/ui/culture';
import { newLawUi } from '../src/ui/law';
import { kingdom } from '../src/ui/kingdom';
import { run } from './helpers';

const rome = (sim: Sim, cos: string): Kingdom => sim.livingKings().find((k) => sim.culture(k.culture)?.cosmos === cos)!;
const put = (sim: Sim, k: Kingdom, id: string) => enact(sim, k, id, { auth: 'prueba', quiet: true });
const adults = (sim: Sim, k: Kingdom): Person[] => sim.mem(k.capital).filter((p) => !p.dead && sim.adult(p) && p.id !== k.ruler);

test('las catorce cosmovisiones están completas: arma, dos leyes, oficios y medidas que existen', () => {
  expect(COSMOS.length).toBe(14); const laws = COSMOS.flatMap((c) => c.laws); expect(new Set(laws).size).toBe(28); expect(CATALOG.filter((d) => d.cult).map((d) => d.id).sort()).toEqual([...laws].sort()); const groups = new Set(CATALOG.map((d) => d.group));
  for (const c of COSMOS) { expect(ARMS[A[c.arm]].cult).toBe(c.id); for (const l of c.laws) expect(LAW[l].cult).toBe(c.id); for (const g in c.grows) expect(DEEDS[g as keyof typeof DEEDS]).toBeTruthy(); for (const j in c.gift) expect(JOBS).toContain(j); for (const q in c.lean) expect(!!LAW[q] || groups.has(q), q).toBe(true); }
});

test('cada pueblo pelea con lo suyo, y recién cuando maduró', () => {
  const sim = legalCase('antiguo');
  for (const [cos, id] of [['roma', 'gladio'], ['esparta', 'xifos'], ['egipto', 'jopesh'], ['china', 'ge']]) {
    const k = rome(sim, cos), men = adults(sim, k).filter((p) => p.job === 'soldado'); expect(men.length, cos).toBeGreaterThan(3); expect(men.some((p) => ARMS[p.arm].id === id), cos).toBe(true); expect(men.every((p) => !ARMS[p.arm].cult || ARMS[p.arm].cult === cos)).toBe(true);
    const c = sim.culture(k.culture)!, was = c.ripe; c.ripe = 10; expect(men.every((p) => !ARMS[chooseArm(sim, p, k)].cult)).toBe(true); c.ripe = was;
  }
});

test('las leyes de una cultura sólo las dicta quien la vive, o quien las aprende de un vecino', () => {
  const sim = legalCase('antiguo'), r = rome(sim, 'roma'), e = rome(sim, 'egipto'); expect(knowsLaw(sim, r, 'pretor')).toBe('propia'); expect(has(r, 'pretor')).toBe(true); expect(knowsLaw(sim, r, 'wergeld')).toBe(''); expect(possible(sim, r, LAW.wergeld)).toBe(false);
  expect(customPull(sim, r, 'pretor')).toBeGreaterThan(0); r.rel[e.id].op = 0; expect(knowsLaw(sim, r, 'kenbet')).toBe(''); r.rel[e.id].op = 60; const t = sim.livingSetts(r.id)[0]; adults(sim, r).slice(0, 3).forEach((p) => (p.job = 'jurista')); expect(t.pop).toBeGreaterThan(0); expect(knowsLaw(sim, r, 'kenbet')).toBe('aprendida');
});

test('madura más rápido quien vive según lo que su cosmovisión valora', () => {
  const sim = legalCase('antiguo'), k = rome(sim, 'esparta'), c = sim.culture(k.culture)!, d = deeds(sim, c)!; expect(pull(c, { ...d, armas: 1 })).toBeGreaterThan(pull(c, { ...d, armas: 0 }) + 1);
  c.ripe = 20; run(sim, TPY); expect(c.ripe).toBeGreaterThan(20); const land = landAt(sim, sim.livingSetts()[0].x, sim.livingSetts()[0].y); for (const v of Object.values(land)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  const p = adults(sim, k)[0]; p.job = 'soldado'; c.ripe = 100; expect(giftOf(sim, p)).toBeCloseTo(1.12); c.ripe = 0; expect(giftOf(sim, p)).toBe(1);
}, 60000);

test('cada tradición juzga y castiga a su manera', () => {
  const trial = (law: string[], set: (a: Person, v: Person, sim: Sim, k: Kingdom) => void = () => {}, crime = 'homicidio', wit = 2) => {
    const sim = legalCase('judicial', 5), k = sim.livingKings()[0], s = sim.livingSetts()[0], l = adults(sim, k), a = l[0], v = l.find((p) => p.fam !== a.fam)!; for (const id of law) put(sim, k, id); a.grain = 40; a.record = 0; a.civ = v.civ = 1; a.office = v.office = ''; set(a, v, sim, k);
    const c = openCase(sim, s, k, { crime, author: a.id, victim: v.id, suspect: a.id, x: s.x, y: s.y, ev: 95, loss: 0 }); c.wit = l.slice(5, 5 + wit).map((p) => p.id); sentence(sim, c, sim.person(k.ruler)!, k, crime === 'corrupcion' || wit === 2 ? { guilty: true, bribe: false } : undefined); return { a, v, c, sim, k };
  };
  const w = trial(['wergeld']); expect(w.c.pen).toContain('precio de sangre'); expect(w.a.hp).toBeGreaterThan(0); expect(w.v.grain).toBeGreaterThan(8);
  const eq = trial(['tarifa_rango']); expect(eq.a.hp).toBe(0); expect(eq.c.pen).toContain('muerte'); const low = trial(['tarifa_rango'], (_a, v) => { v.master = 1; }); expect(low.a.hp).toBeGreaterThan(0); expect(low.c.pen).toContain('tarifa en plata');
  expect(trial(['danda'], () => {}, 'robo').c.pen).toContain('multa escalonada'); expect(trial(['grupos_cinco'], (a, _v, sim) => { sim.mem(a.set).filter((p) => p !== a && sim.adult(p)).slice(0, 3).forEach((p) => (p.fam = a.fam)); }, 'robo').c.pen).toContain('responden sus vecinos');
  const n = trial(['rigor_nobles'], (a) => { a.civ = 2; }, 'robo'); if (n.c.pen.includes('pérdida del rango')) expect(n.a.civ).toBe(1); else expect(n.a.civ).toBe(2);
  const sim = legalCase('judicial', 5), k = sim.livingKings()[0], s = sim.livingSetts()[0], before = trialDays(sim, s, k); put(sim, k, 'pretor'); expect(trialDays(sim, s, k)).toBeLessThan(before);
});

test('tribunales antiguos: votan de verdad y sin dos testigos cuesta condenar', () => {
  const free = (laws: string[], ev: number, wit: number) => { let ok = 0; for (let i = 0; i < 12; i++) { const sim = legalCase('aldea', 20 + i), k = sim.livingKings()[0], s = sim.livingSetts()[0], l = adults(sim, k); for (const id of laws) put(sim, k, id); const c = openCase(sim, s, k, { crime: 'homicidio', author: l[0].id, victim: l[1].id, suspect: l[0].id, x: s.x, y: s.y, ev }); c.wit = l.slice(4, 4 + wit).map((p) => p.id); const j = sim.person(k.ruler)!; j.pers[P.LOY] = 90; sentence(sim, c, j, k); if (laws.includes('heliea')) { expect(c.how).toBe('tribunal popular'); expect(c.yes + c.no).toBeGreaterThan(10); } if (laws.includes('kenbet')) expect(c.yes + c.no).toBe(5); if (c.note.includes('absuelto')) ok++; } return ok; };
  expect(free(['dos_testigos'], 52, 1)).toBeGreaterThan(free([], 52, 1)); expect(free(['dos_testigos'], 52, 2)).toBe(free([], 52, 2)); expect(free(['dos_testigos'], 52, 2)).toBeLessThan(free(['dos_testigos'], 52, 1)); // Con los dos testigos la regla ya no protege: se juzga igual que sin ella. free(['heliea'], 60, 2); free(['kenbet'], 60, 2);
}, 60000);

test('las instituciones antiguas mueven el reino', () => {
  const sim = legalCase('antiguo'), k = rome(sim, 'roma'), s = sim.sett(k.capital)!, l = adults(sim, k), r = sim.person(k.ruler)!;
  put(sim, k, 'eforos'); k.legal.corr = 60; r.grain = 20; ancientYear(sim, k); expect(k.legal.corr).toBe(52); expect(r.grain).toBeLessThan(20); k.legit = 5; ancientYear(sim, k); expect(k.ruler).not.toBe(r.id); expect(k.legit).toBeGreaterThan(20);
  put(sim, k, 'edicto_deudas'); for (const p of l) p.tab = 3; s.work.owe = 0.9; ancientYear(sim, k); expect(l.every((p) => p.tab === 0)).toBe(true);
  put(sim, k, 'clientela'); const poor = l.slice(0, 5), rich = l[8]; for (const p of poor) { p.grain = 0; p.gold = 0; } rich.grain = 60; const f = rich.fame; ancientMonth(sim, s, k, l); expect(poor.some((p) => p.grain > 0)).toBe(true); expect(l.some((p) => p.fame > f || p.grain < 60)).toBe(true); put(sim, k, 'ayni'); expect(has(k, 'clientela')).toBe(false);
  put(sim, k, 'agoge'); const kid = sim.mem(s.id).find((p) => { const a = sim.age(p); return a > 7 && a < 18; })!; kid.skills[S.COMBAT] = 5; for (let i = 0; i < 40; i++) ancientMonth(sim, s, k, l); expect(kid.skills[S.COMBAT]).toBeGreaterThan(10);
  const g = rome(sim, 'egipto'), q = sim.sett(g.capital)!; q.stock[R.FOOD] = 0; expect(flood(sim, q)).toBe(0.4); q.stock[R.FOOD] = 1e4; expect(flood(sim, q)).toBe(1.25);
  put(sim, k, 'ostracismo'); const t = adults(sim, k).find((p) => p.civ === 1 && !p.army)!; const fac = k.legal.fac.find((o) => o.k !== 'gobernantes')!; for (const o of k.legal.fac) o.plot = 0; fac.plot = 80; fac.leader = t.id; t.pers[1] = 100; for (const p of adults(sim, k)) p.loyal = 95; if (Math.floor(sim.tick / TPY) % 2 !== k.id % 2) sim.st.tick += TPY; ancientYear(sim, k); expect(t.exiled).toBe(k.id); expect(fac.plot).toBe(0);
  put(sim, k, 'guerra_florida'); put(sim, k, 'thing'); ancientYear(sim, k);
});

test('se edita, se guarda igual, una partida vieja recibe culturas y las fichas salen enteras', () => {
  const a = legalCase('antiguo', 9), id = a.livingKings()[0].culture; a.send({ k: 'editar', what: 'cultura', id, f: 'cosmos', v: 'mexica' }); a.send({ k: 'editar', what: 'cultura', id, f: 'ripe', v: 60 }); a.send({ k: 'editar', what: 'cultura', id, f: 'cosmos', v: 'nada' }); a.flush(); expect(a.culture(id)!.cosmos).toBe('mexica'); expect(a.culture(id)!.ripe).toBe(60);
  run(a, 60); const b = fromText(toText(a)); run(a, 90); run(b, 90); expect(toText(b)).toBe(toText(a));
  for (const c of a.st.cultures) expect(cultureSheet(a, c.id)).not.toMatch(/undefined|NaN|\[object/); const h = culturesPanel(a); expect(h).not.toMatch(/undefined|NaN/); for (const c of COSMOS) expect(h).toContain(COSMO[c.id].name);
  expect(kingdom(a, a.livingKings()[0], { ...newLawUi(), tab: 'leyes', list: 'catalogo' as never })).not.toMatch(/undefined|NaN/);
  const o = JSON.parse(toText(a)); const st = o.st ?? o; st.version = 9; for (const c of st.cultures) { delete c.cosmos; delete c.ripe; } o.version = 9; const old = fromText(JSON.stringify(o)); for (const c of old.st.cultures) { expect(COSMO[c.cosmos]).toBeTruthy(); expect(c.ripe).toBeGreaterThanOrEqual(0); }
}, 60000);
