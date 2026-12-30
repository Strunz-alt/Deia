import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { createPerson, kill, marry } from '../src/entities/life';
import { enact } from '../src/law/legal';
import { settleEstate } from '../src/law/family';
import { fromText, toText } from '../src/persistence/serialize';
import { crisis, claimsYear } from '../src/society/dynasty';
import { CLS, flows, portraits, socialYear, stratumOf, tierOf } from '../src/society/classes';
import { bloodOf, bond, found, houseOf, housesYear, living, realmOf } from '../src/society/houses';
import { bloodLine, degree, kindred } from '../src/society/kin';
import { houseLock } from '../src/society/orders';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Person } from '../src/sim/state';
import { run, sound } from './helpers';

const grown = (sim: Sim, s = sim.livingSetts()[0]) => { const k = sim.king(s.kingdom)!; return sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && p.id !== k.ruler && !p.army); };
const child = (sim: Sim, ma: Person, pa: Person, ageYears: number, sex: 0 | 1 = 1) => { const c = createPerson(sim, { sp: pa.sp, x: pa.x, y: pa.y, set: pa.set, mother: ma, father: pa, ageYears, sex, culture: pa.culture } as Parameters<typeof createPerson>[1]); for (const q of [ma, pa]) if (!q.children.includes(c.id)) q.children.push(c.id); return c; };
const pair = (sim: Sim) => { const l = grown(sim).filter((p) => !p.spouse && !p.children.length), pa = l.find((p) => p.sex)!, ma = l.find((p) => !p.sex && p.sp === pa.sp)!; return [ma, pa] as const; };

test('el parentesco sale de la sangre y nombra a cada quien', () => {
  const sim = legalCase('aldea', 3), [ma, pa] = pair(sim), a = child(sim, ma, pa, 30), b = child(sim, ma, pa, 28, 0), mate = grown(sim).find((p) => !p.sex && p !== ma && p !== b && !p.spouse)!, n = child(sim, mate, a, 5), dad = grown(sim).find((p) => p.sex && p !== pa && p !== a && !p.spouse)!, c = child(sim, b, dad, 4);
  expect(kindred(sim, n).abuelos).toEqual(expect.arrayContaining([ma, pa])); expect(kindred(sim, n).tios).toEqual([b]); expect(kindred(sim, n).primos).toEqual([c]); expect(degree(sim, a, b)).toBe(2); expect(degree(sim, n, c)).toBe(4); expect(degree(sim, ma, pa)).toBe(0);
  expect(bloodLine(sim, a)[0]).toEqual([n, 'hijo', 100]); expect(bloodLine(sim, a).some(([q, w]) => q === b && w === 'hermana')).toBe(true);
});
test('una casa se funda, la heredan sus hijos y se extingue sin perder oro', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const [ma, pa] = pair(sim), son = child(sim, ma, pa, 25), h = found(sim, pa, 'por prueba'); expect(son.house).toBe(h.id); expect(ma.house).not.toBe(h.id);
  const mate = grown(sim).find((p) => !p.sex && p !== ma && !p.spouse && !p.house)!, kid = child(sim, mate, son, 2); expect(kid.house).toBe(h.id); expect(kid.fam).toBe(pa.fam);
  kill(sim, pa, 'vejez'); expect(h.head).toBe(son.id); expect(h.log.some((e) => /queda al frente/.test(e.s))).toBe(true); h.gold = 3; const s = sim.sett(h.seat)!, was = s.fisc[R.GOLD];
  for (const p of bloodOf(sim, h)) kill(sim, p, 'fiebre'); expect(h.dead).toBeGreaterThan(0); expect(h.gold).toBe(0); expect(s.fisc[R.GOLD]).toBeGreaterThanOrEqual(was + 3 - 1e-9);
});
test('las bodas acercan a las casas, un crimen las enfrenta y el rencor pasa a los hijos', () => {
  const sim = legalCase('aldea', 3), l = grown(sim).filter((p) => !p.spouse && !p.house), a = l.find((p) => p.sex)!, b = l.find((p) => !p.sex && p.sp === a.sp && p.fam !== a.fam)!, A = found(sim, a, 'x'), B = found(sim, b, 'x'); child(sim, b, a, 5);
  marry(sim, a, b); expect(A.rel[B.id]).toBeGreaterThanOrEqual(24); bond(sim, A, B, 30, 'un pacto'); expect(sim.st.events.at(-1)!.s).toMatch(/alianza/);
  const c = l.find((p) => p !== a && p !== b && !p.house)!, C = found(sim, c, 'x'); kill(sim, a, 'pelea', c.id); expect(C.rel[A.id]).toBeLessThanOrEqual(-45);
});
test('sin heredero directo dos casas se disputan el trono y los bandos eligen', () => {
  const sim = legalCase('aldea', 5); run(sim, TPY * 2); const k = sim.livingKings()[0], old = sim.person(k.ruler)!, l = grown(sim).filter((p) => p.house !== old.house); const [a, b] = l; for (const p of l) if (p !== a && p !== b) p.fame = 0; for (const p of [a, b]) { p.fame = 80; p.pers.fill(80); const h = found(sim, p, 'x'); h.prest = 80; }
  k.claims = [{ p: a.id, h: a.house, v: 90, why: 'es de sangre real', t: 0 }, { p: b.id, h: b.house, v: 90, why: 'lo juró el difunto', t: 0 }]; const n = sim.st.events.length; old.children = []; k.ruler = 0; crisis(sim, k, undefined, l);
  const e = sim.st.events.slice(n).find((q) => /Crisis sucesoria/.test(q.s))!; expect(e).toBeTruthy(); expect(e.s).toMatch(/Con .+ están .+; con /); expect([a.id, b.id]).toContain(k.ruler); const lost = k.ruler === a.id ? b : a, win = lost === a ? b : a; expect(k.house).toBe(win.house); expect(k.claims.some((c) => c.p === lost.id)).toBe(true); expect(houseOf(sim, win.house)!.rel[lost.house]).toBeLessThan(0);
  // El derecho se hereda, más débil.
  const heir = child(sim, l.find((p) => !p.sex && p !== a && p !== b)!, lost, 20), v = k.claims.find((c) => c.p === lost.id)!.v; k.legit = 90; kill(sim, lost, 'fiebre'); claimsYear(sim, k); const c = k.claims.find((q) => q.p === heir.id)!; expect(c.v).toBeLessThan(v); expect(heir.bio.some((q) => /derecho a reclamar/.test(q.s))).toBe(true);
});
test('ascenso social: quien parte del campo llega a comerciante y a los grandes', () => {
  const sim = legalCase('ciudad', 5); run(sim, TPY); const k = sim.livingKings()[0], p = grown(sim).find((q) => q.job === 'agricultor' && q.civ === 1 && !q.office)!, at = () => stratumOf(sim, k, p, true, 200, new Map());
  p.gold = 0; p.grain = 2; const low = at(); expect(tierOf(low)).toBeLessThanOrEqual(3); p.cls = p.orig = low; p.job = 'comerciante'; p.gold = 2; expect(at()).toBe(CLS.mercaderes); socialYear(sim, k); expect(k.soc.moves.some((m) => m.p === p.id && /comerciante|fortuna/.test(m.why)) || tierOf(p.cls) > tierOf(low)).toBe(true); expect(k.soc.rose).toBeGreaterThan(0);
  p.gold = 40; expect(at()).toBe(CLS.terratenientes); p.master = 1; expect(at()).toBe(CLS.esclavos); p.master = 0; const l = portraits(sim, k); expect(l.reduce((a, q) => a + q.n, 0)).toBe(k.soc.cls.reduce((a, b) => a + b, 0)); expect(flows(sim, k)).toHaveLength(4);
});
test('quien queda afuera de una herencia puede ir a juicio', () => {
  const tried = [1, 2, 3, 4, 5, 6].some((seed) => { const sim = legalCase('ciudad', seed); run(sim, TPY); const s = sim.livingSetts()[0], [ma, pa] = pair(sim); if (!s.judges.length || !pa) return false; const kids = [30, 28, 26].map((a) => child(sim, ma, pa, a)); for (const q of kids) q.pers[0] = 90; pa.grain = 300; enact(sim, sim.king(s.kingdom)!, 'primogenito'); settleEstate(sim, pa); return sim.st.cases.some((c) => c.crime === 'herencia' && kids.some((q) => q.id === c.accuser)); }); expect(tried).toBe(true);
});
test('las órdenes sobre las casas se validan y quedan en la historia', () => {
  const sim = legalCase('aldea', 3); run(sim, TPY); const k = sim.livingKings()[0], p = grown(sim).find((q) => !q.house)!, o = sim.livingKings()[0].house; sim.send({ k: 'casa', op: 'fundar', id: p.id }); sim.flush(); const h = houseOf(sim, p.house)!; expect(h.head).toBe(p.id); expect(houseLock(sim, { k: 'casa', op: 'fundar', id: p.id })).not.toBe('');
  sim.send({ k: 'casa', op: 'nombre', id: h.id, v: ' del   Roble ' }); sim.send({ k: 'casa', op: 'enfrentar', id: h.id, n: o }); sim.send({ k: 'casa', op: 'enfrentar', id: h.id, n: o }); sim.send({ k: 'casa', op: 'reclamar', id: p.id }); sim.send({ k: 'casa', op: 'jefe', id: h.id, n: 999999 }); sim.flush();
  expect(h.name).toBe('casa del Roble'); expect(h.rel[o]).toBeLessThanOrEqual(-60); expect(k.claims.find((c) => c.p === p.id)!.v).toBe(70); expect(h.head).toBe(p.id);
});
test('las casas viven décadas, se guardan enteras y el mundo sigue igual', () => {
  const sim = legalCase('aldea', 9); run(sim, TPY * 18); housesYear(sim); sound(sim); expect(living(sim).length).toBeGreaterThan(2); for (const h of living(sim)) { expect(h.gold).toBeGreaterThanOrEqual(0); expect(sim.person(h.head)?.house).toBe(h.id); if (sim.sett(sim.person(h.head)!.set)) expect(realmOf(sim, h)).toBeTruthy(); /* Quien está de viaje cuando muere su pueblo queda sin reino. */ }
  const b = fromText(toText(sim)); run(sim, 200); run(b, 200); expect(toText(b)).toBe(toText(sim));
});
test('una partida anterior a las casas se abre y las funda sola', () => {
  const sim = legalCase('aldea', 4); run(sim, TPY * 2); const o = JSON.parse(toText(sim)); o.version = 17; delete o.houses; for (const s of o.settlements) delete s.deco; for (const p of [...o.people, ...o.graves]) { delete p.house; delete p.cls; delete p.orig; } for (const k of o.kingdoms) { delete k.house; delete k.claims; delete k.soc; for (const r of k.rulers) delete r.h; }
  const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(33); run(b, TPY * 2); expect(living(b).length).toBeGreaterThan(0); expect(b.livingKings()[0].soc.cls.length).toBeGreaterThan(0);
});
