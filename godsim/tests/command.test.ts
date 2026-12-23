import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { fromText, toText } from '../src/persistence/serialize';
import { fealty, garrison, general, launch, odds, placeHead, sides, superior, troops } from '../src/politics/command';
import { legalCase } from '../src/sim/cases';
import type { Command } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { P, type Kingdom } from '../src/sim/state';
import { sound } from './helpers';

const open = (id = 'militar', seed?: number): [Sim, Kingdom] => { const sim = legalCase(id, seed); return [sim, sim.livingKings().sort((a, b) => b.pop - a.pop)[0]]; };
const send = (sim: Sim, ...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
/** Fija la lealtad de toda la tropa y la de quien manda. */
const mood = (sim: Sim, k: Kingdom, men: number, head: number) => { for (const p of troops(sim, k)) { p.loyal = men; p.pers[P.LOY] = men; p.rel = []; p.unpaid = 0; } const g = general(sim, k)!; g.loyal = g.pers[P.LOY] = head; return g; };

test('hay una sola cabeza y toda la tropa llega a ella por sus superiores', () => {
  const [sim, k] = open(), l = troops(sim, k), g = general(sim, k)!, by = new Map(l.map((p) => [p.id, p])); expect(l.length).toBeGreaterThan(35); expect(l.filter((p) => p.rank === 4)).toEqual([g]); expect(g.boss).toBe(k.ruler);
  for (const p of l) { let q = p, n = 0; while (q !== g && n++ < 6) { const b = by.get(q.boss)!; expect(b, `${p.id}`).toBeTruthy(); expect(b.rank).toBeGreaterThan(q.rank); q = b; } expect(q).toBe(g); }
  for (const s of sim.livingSetts(k.id)) expect(garrison(sim, k, s).filter((p) => p.rank === 3).length).toBe(1);
});

test('si cae un mando, otro ocupa su lugar', () => {
  const [sim, k] = open(), g = general(sim, k)!; send(sim, { k: 'cargo', post: 'general', at: k.id, id: g.id, on: false }); for (let i = 0; i < 12; i++) sim.step(); const n = general(sim, k)!; expect(n).toBeTruthy(); expect(n).not.toBe(g); expect(g.rank).toBe(0); expect(k.mil.hist.length).toBeGreaterThan(0);
});

test('la lealtad de los mandos decide quién sigue un alzamiento', () => {
  const [sim, k] = open(); let g = mood(sim, k, 95, 10); k.legit = 80; const loyal = odds(sim, k, g, []); g = mood(sim, k, 8, 10); k.legit = 20; const angry = odds(sim, k, g, []); expect(angry.share).toBeGreaterThan(loyal.share + 0.3); expect(angry.reb.length).toBeGreaterThan(loyal.reb.length);
  // Un solo capitán leal arrastra a los suyos.
  mood(sim, k, 42, 10); k.legit = 45; const cap = troops(sim, k).find((p) => p.rank === 1 && p.set === k.capital)!, his = troops(sim, k).filter((p) => p.boss === cap.id), n = (m: Map<number, number>) => his.filter((p) => m.get(p.id) === 1).length;
  cap.loyal = 5; cap.pers[P.LOY] = 5; const a = n(sides(sim, k, g, [])); cap.loyal = 100; cap.pers[P.LOY] = 100; const b = n(sides(sim, k, g, [])); expect(his.length).toBeGreaterThan(0); expect(b).toBeLessThanOrEqual(a);
});

test('con la tropa harta el golpe triunfa y con la tropa leal fracasa', () => {
  let won = 0, lost = 0;
  for (let i = 0; i < 6; i++) {
    const [sim, k] = open('militar', 900 + i); let g = mood(sim, k, 6, 5); k.legit = 12; const old = k.ruler; send(sim, { k: 'mando', r: k.id, op: 'golpe', id: g.id }); if (k.ruler === g.id) { won++; expect(k.gov).toBe('dictadura'); expect(old).not.toBe(k.ruler); expect(k.legal.hist.some((h) => h.s.includes('Golpe militar'))).toBe(true); expect(general(sim, k)?.id).not.toBe(g.id); } expect(k.mil.plot).toBeNull();
    const [s2, k2] = open('militar', 900 + i); g = mood(s2, k2, 97, 5); k2.legit = 85; const r = k2.ruler; send(s2, { k: 'mando', r: k2.id, op: 'golpe', id: g.id }); if (k2.ruler === r) { lost++; if (!g.dead) { expect(g.rank).toBe(0); expect(s2.st.cases.some((c) => c.suspect === g.id && c.crime === 'rebelion')).toBe(true); } }
  }
  expect(won).toBeGreaterThanOrEqual(5); expect(lost).toBeGreaterThanOrEqual(5);
});

test('un general desleal conspira solo y uno leal no', () => {
  let bad = 0, good = 0; for (let i = 0; i < 4; i++) for (const v of [8, 96]) { const [sim, k] = open('militar', 70 + i), g = mood(sim, k, v, v); g.pers[P.AMB] = 90; for (let d = 0; d < TPY * 1.5; d++) { sim.step(); if (k.mil.plot || k.mil.last) { if (v < 50) bad++; else good++; break; } } } expect(bad).toBeGreaterThan(good); expect(bad).toBeGreaterThanOrEqual(2);
});

test('la cadena se respeta en campaña y el general puede volverse contra la capital', () => {
  const [sim, k] = open('republica'), foe = sim.livingKings().find((q) => q !== k)!; for (const s of sim.livingSetts(k.id)) s.quota.soldado = 20; for (let i = 0; i < 40; i++) sim.step(); send(sim, { k: 'guerra', a: k.id, b: foe.id });
  let a = sim.st.armies.find((q) => q.kingdom === k.id); for (let i = 0; i < TPY && !(a && a.state === 'marcha'); i++) { sim.step(); a = sim.st.armies.find((q) => q.kingdom === k.id); } expect(a).toBeTruthy();
  const army = a!, men = army.men.map((id) => sim.person(id)!); for (const p of men) { let id = p.id, n = 0; while (id !== army.general && n++ < 5) id = superior(sim, army, id); expect(id).toBe(army.general); }
  const g = sim.person(army.general)!; expect(g.rank).toBe(Math.max(...men.map((p) => p.rank))); for (const p of men) { p.loyal = 3; p.pers[P.LOY] = 3; } k.legit = 8; launch(sim, k, sim.person(k.ruler)!, g); expect(army.state).toBe('golpe'); expect(army.target).toBe(k.capital);
  for (let i = 0; i < TPY * 1.2 && army.state === 'golpe'; i++) sim.step(); expect(army.state).not.toBe('golpe'); expect(k.mil.plot).toBeNull(); expect(k.mil.hist.some((h) => /Golpe militar|Fracasa el golpe/.test(h.s))).toBe(true); sound(sim);
});

test('el jugador reparte mandos, paga a la tropa y desbarata conjuras', () => {
  const [sim, k] = open(), s = sim.sett(k.capital)!, civ = sim.mem(s.id).find((p) => sim.adult(p) && p.job !== 'soldado' && !p.office && !p.dead && k.ruler !== p.id && sim.age(p) < 35)!, old = general(sim, k)!; send(sim, { k: 'cargo', post: 'general', at: k.id, id: civ.id, on: true }); expect(general(sim, k)).toBe(civ); expect(civ.job).toBe('soldado'); expect(old.rank).toBeLessThan(4); for (let i = 0; i < 40; i++) sim.step(); if (!civ.dead && k.ruler !== civ.id) expect(general(sim, k)).toBe(civ);
  const sg = garrison(sim, k, s).find((p) => p.rank === 1)!; send(sim, { k: 'mando', r: k.id, op: 'ascender', id: sg.id }); expect(sg.rank).toBe(2); send(sim, { k: 'mando', r: k.id, op: 'degradar', id: sg.id }, { k: 'mando', r: k.id, op: 'degradar', id: sg.id }); expect(sg.rank).toBe(0);
  k.treasury = 50; const p = placeHead(garrison(sim, k, s))!, g0 = p.gold, f0 = fealty(sim, k, p); send(sim, { k: 'mando', r: k.id, op: 'paga' }); expect(p.gold).toBeGreaterThan(g0); expect(fealty(sim, k, p)).toBeGreaterThanOrEqual(f0); expect(k.treasury).toBeLessThan(50);
  k.mil.plot = { head: p.id, in: [], t: sim.tick, heat: 20, why: 'la ambición de mandar' }; send(sim, { k: 'mando', r: k.id, op: 'desbaratar' }); expect(k.mil.plot).toBeNull(); expect(p.rank).toBe(0);
});

test('con conjuras y golpes la partida sigue siendo reproducible y sana', () => {
  const [sim] = open(); for (let i = 0; i < TPY; i++) sim.step(); const b = fromText(toText(sim)); for (let i = 0; i < TPY; i++) { sim.step(); b.step(); } expect(toText(b)).toBe(toText(sim)); sound(sim);
  const o = JSON.parse(toText(sim)); o.version = 4; for (const p of [...o.people, ...o.graves]) { delete p.rank; delete p.boss; delete p.rankFix; } for (const k of o.kingdoms) delete k.mil; const c = fromText(JSON.stringify(o)); for (let i = 0; i < 20; i++) c.step(); expect(c.livingKings().some((k) => k.mil.gen > 0)).toBe(true);
});
