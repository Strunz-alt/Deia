import { expect, test } from 'vitest';
import { CITY_LAW } from '../src/law/city';
import { LAW } from '../src/law/catalog';
import { has, hasIn, repeal } from '../src/law/legal';
import { CLASH, clash, constitutional, entrench, ordinancesMonth, passes, sourceOf } from '../src/law/ranks';
import { restore, snapshot } from '../src/persistence/serialize';
import { CALMS, CAUSES, calm, ignite, storm, triumph, unrestParts, type Cause } from '../src/politics/revolt';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { AREAS, realmChart } from '../src/ui/orgchart';
import { cityRanks, realmRanks } from '../src/ui/ranks';
import { revoltTab } from '../src/ui/revolt';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); };
const top = (sim: Sim) => sim.livingKings().sort((a, b) => b.pop - a.pop)[0];
const world = (id: string, d = 20) => { const sim = legalCase(id as 'republica', 7); run(sim, d); const k = top(sim); return { sim, k, cap: sim.sett(k.capital)! }; };

test('los choques entre normas nombran leyes y ordenanzas que existen', () => { for (const id in CLASH) { expect(CITY_LAW[id], id).toBeTruthy(); for (const l of CLASH[id]) expect(LAW[l], l).toBeTruthy(); } for (const c of Object.values(CAUSES)) for (const l of [...c.ask, ...c.off]) expect(LAW[l], l).toBeTruthy(); });

test('lo que está en la constitución vale aunque la ciudad lo excluya, y pide tres de cada cinco votos', () => {
  const { sim, k, cap } = world('republica'), id = k.legal.laws.find((l) => !l.off && LAW[l.id].branch === 'penal')!.id;
  sim.send({ k: 'fuero', s: cap.id, id, on: false }); sim.flush(); expect(hasIn(sim, cap, id)).toBe(false);
  entrench(sim, k, id, true, 'Prueba:'); expect(hasIn(sim, cap, id)).toBe(true); expect(sourceOf(sim, cap, id)).toBe(5);
  expect(constitutional(k, { law: id, op: 'derogacion' })).toBe(true); expect(passes(k, { law: id, op: 'derogacion' }, 11, 9)).toBe(false); expect(passes(k, { law: id, op: 'derogacion' }, 12, 8)).toBe(true);
  repeal(sim, k, id, 'prueba'); expect(k.legal.consti).not.toContain(id);
});

test('una ordenanza que choca con una ley superior cae y queda registrada', () => {
  const { sim, k, cap } = world('republica'); cap.city.ord = [{ id: 'pregonero', t: sim.tick, by: 0, how: 'concejo', p: 0, ok: true, yes: 3, no: 1 } as (typeof cap.city.ord)[number]];
  sim.send({ k: 'ley', r: k.id, op: 'sancion', law: 'censura', now: true }); sim.flush(); expect(has(k, 'censura')).toBe(true); expect(clash(sim, cap, 'pregonero')).toBe('censura');
  ordinancesMonth(sim, cap, k); expect(cap.city.ord.some((o) => o.id === 'pregonero')).toBe(false); expect(k.legal.struck.at(-1)).toMatchObject({ id: 'pregonero', by: 'censura', rank: 2 });
});

test('cada motivo enciende una revuelta con gente real, y no se enciende dos veces', () => {
  for (const c of Object.keys(CAUSES) as Cause[]) { const { sim, k, cap } = world('republica', 3); for (const p of sim.mem(cap.id)) { p.loyal = 15; if (c === 'credo' && p.id % 2) p.religion = 9999; } const e = ignite(sim, cap, k, c); expect(e, c).toBe(''); const r = cap.riot!; expect(r.in).toContain(r.lead); for (const id of r.in) expect(sim.person(id)?.set).toBe(cap.id); expect(ignite(sim, cap, k, c)).not.toBe(''); expect(Object.values(revoltTab(sim, cap)!).join('')).not.toMatch(/undefined|NaN/); }
}, 60000);

test('ceder, repartir grano y cargar contra la gente cambian el ardor y el mundo', () => {
  const { sim, k, cap } = world('republica'); for (const p of sim.mem(cap.id)) p.loyal = 15; cap.fisc[0] = cap.pop; ignite(sim, cap, k, 'hambre'); cap.riot!.heat = 80; const f = cap.fisc[0];
  expect(calm(sim, cap, 'repartir')).toBe(''); expect(cap.fisc[0]).toBeLessThan(f); expect(cap.riot!.heat).toBeLessThan(60); const t = cap.riot!.tried.length; const no = CALMS.find((c) => c.id === 'reprimir')!.lock(sim, cap, k, cap.riot!);
  if (!no) { const l = cap.loyalty; calm(sim, cap, 'reprimir'); expect(cap.loyalty).toBeLessThan(l); } expect(cap.riot ? cap.riot.tried.length >= t : cap.riots.length === 1).toBe(true);
});

test('si gana contra la corona en la capital cambia quien gobierna; si pierde, juzgan a quien la encabezó', () => {
  const a = world('republica'); for (const p of a.sim.mem(a.cap.id)) p.loyal = 10; ignite(a.sim, a.cap, a.k, 'mando'); const was = a.k.ruler, r = a.cap.riot!; r.foe = 'corona'; r.who = was;
  const L = a.sim.person(r.lead)!; triumph(a.sim, a.cap, a.k, L, r.in.map((id) => a.sim.person(id)!)); expect(a.k.ruler).not.toBe(was); expect(a.cap.riot).toBeNull(); expect(a.cap.riots.at(-1)!.res).toContain('Ganó el pueblo');
  let lost = false; /* Con guardia leal, cinco alzados casi nunca pueden. */ for (let i = 0; i < 12 && !lost; i++) { const b = world('militar', 5 + i); for (const p of b.sim.mem(b.cap.id)) p.loyal = p.job === 'guardia' || p.job === 'soldado' ? 90 : 10; if (ignite(b.sim, b.cap, b.k, 'impuestos')) continue; const h = b.cap.riot!.lead, n = b.sim.st.cases.length; b.cap.riot!.in = b.cap.riot!.in.slice(0, 5); storm(b.sim, b.cap, b.k); if (b.cap.riots.at(-1)!.res.includes('aplastó')) { lost = true; expect(b.sim.st.cases.length > n || b.sim.person(h)?.dead).toBeTruthy(); } }
  expect(lost).toBe(true);
}, 90000);

test('con las rebeliones apagadas no estalla nada, y la partida guardada conserva una revuelta', () => {
  const { sim, k, cap } = world('republica'); ignite(sim, cap, k, 'mando'); const b = restore(snapshot(sim)); expect(b.sett(cap.id)!.riot).toEqual(cap.riot); run(b, 40); run(sim, 40); expect(b.sett(cap.id)!.riot).toEqual(sim.sett(cap.id)!.riot);
  const o = world('republica'); o.sim.st.off.push('rebeliones'); o.cap.unrest = 100; run(o.sim, 60); expect(o.cap.riot).toBeNull(); expect(unrestParts(o.sim, o.cap, o.k).every(([, v]) => v > 0)).toBe(true);
}, 30000);

test('el organigrama y la jerarquía se leen en todos los casos', () => {
  for (const id of ['republica', 'imperio', 'militar', 'liga', 'antiguo']) { const { sim } = world(id, 15); for (const k of sim.livingKings()) { for (const a of ['todo', ...AREAS.map((q) => q[0])] as const) { const h = realmChart(sim, k, a); expect(h).not.toMatch(/undefined|NaN|\[object/); expect(h).toContain('class="org"'); } if (k.ruler) expect(realmChart(sim, k, 'guerra')).toContain(`persona:${k.ruler}`); expect(realmRanks(sim, k)).not.toMatch(/undefined|NaN|\[object/); } for (const s of sim.livingSetts()) { expect(cityRanks(sim, s)).not.toMatch(/undefined|NaN|\[object/); expect(Object.values(revoltTab(sim, s)!).join('')).not.toMatch(/undefined|NaN|\[object/); } }
}, 60000);
