import { expect, it } from 'vitest';
import { hire, plead } from '../src/law/counsel';
import { openCase } from '../src/law/crime';
import { sentence } from '../src/law/justice';
import { cash } from '../src/law/legal';
import { propose } from '../src/law/reform';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import { VERSION, type Sim } from '../src/sim/sim';
import { S, type Person } from '../src/sim/state';
import { best, blankStars, measure, score } from '../src/society/renown';
import { starRows, starsPanel } from '../src/ui/stars';
import { arena, fight, type Host } from './arena';
import { run } from './helpers';

const town = () => { const sim = legalCase('antiguo', 5), k = sim.livingKings()[0], s = sim.sett(k.capital)!, l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && !p.army && !p.office && p.id !== k.ruler); return { sim, k, s, l }; };
const add = (sim: Sim, p: Person, w: number, n: number) => { for (let i = 0; i < n; i++) score(sim, 'general', p, i < w, `la batalla ${i}`); };

it('el mínimo sale del promedio: el doble, y sube con el nivel de los demás', () => {
  const { sim, l } = town(); sim.st.stars = blankStars(); expect(measure(sim, 'general')).toEqual({ n: 0, avg: 0, min: 3 });
  for (let i = 0; i < 6; i++) add(sim, l[i], 1, 2); add(sim, l[6], 5, 6); expect(measure(sim, 'general').min).toBe(Math.max(3, Math.ceil((11 / 7) * 2))); expect(best(sim, 'general').map((r) => r.id)).toEqual([l[6].id]);
  // Reconocido una sola vez, con noticia y en su biografía.
  expect(l[6].bio.filter((b) => b.s.includes('grandes generales'))).toHaveLength(1); expect(sim.st.events.some((e) => e.s.includes('grandes generales') && e.who?.includes(l[6].id))).toBe(true);
  // Pelear mucho y perder casi siempre no destaca a nadie.
  add(sim, l[7], 5, 14); expect(best(sim, 'general').some((r) => r.id === l[7].id)).toBe(false);
  for (let i = 0; i < 6; i++) add(sim, l[i], 6, 6); expect(measure(sim, 'general').min).toBeGreaterThan(9); expect(best(sim, 'general')).toHaveLength(0);
});
it('una batalla de verdad le cuenta al general y no a sus capitanes', () => {
  const h: Host = { doc: 'legion', roles: ['pesada', 'pesada', 'arqueros'], n: 14 }, won: [number, number] = [0, 0]; for (const seed of [11, 12, 13, 14, 15]) { const q = arena(seed, { ...h, gen: 80, xp: 60 }, { ...h, gen: 25 }), ids = [q.a.general, q.b.general]; q.sim.st.stars = blankStars(); fight(q); for (let i = 0; i < 90; i++) { run(q.sim, 1); for (const a of q.sim.st.armies) if (!ids.includes(a.general)) ids.push(a.general); } // La guerra sigue: otra hueste puede pelear con su propio general.
  const g = q.sim.st.stars.general; for (const id of ids.slice(0, 2)) expect(g[id]).toBeTruthy(); won[0] += g[ids[0]].w; won[1] += g[ids[1]].w; for (const id of Object.keys(g)) expect(ids).toContain(+id); expect(Object.values(g).reduce((a, r) => a + r.w, 0)).toBeLessThanOrEqual(q.sim.st.battles.length); }
  expect(won[0]).toBeGreaterThan(0); expect(won[1]).toBeGreaterThan(0); // En cinco guerras los dos ganan alguna, y cada victoria queda a nombre de quien mandaba.
}, 120000);
it('las partes pagan a sus abogados, el alegato pesa según lo que saben y el juicio les queda anotado', () => {
  const { sim, k, s, l } = town(), [judge, acc, sus, A, B] = l; for (const p of l) if (p.job === 'jurista') p.job = 'ninguno'; A.job = B.job = 'jurista'; A.skills[S.LORE] = 90; B.skills[S.LORE] = 30; acc.grain = sus.grain = 40; sim.st.stars = blankStars();
  expect(plead(A)).toBeGreaterThan(plead(B)); expect(plead(undefined)).toBe(0);
  const c = openCase(sim, s, k, { crime: 'robo', author: sus.id, victim: acc.id, x: s.x, y: s.y, ev: 50 })!; c.suspect = sus.id; c.accuser = acc.id; c.stage = 'juicio'; const all = () => [acc, sus, A, B].reduce((n, p) => n + cash(p), 0), had = all();
  hire(sim, s, c, judge, false); expect(all()).toBeCloseTo(had, 6); expect([...c.law!].sort()).toEqual([A.id, B.id].sort()); expect(cash(A) + cash(B)).toBeGreaterThan(0);
  sentence(sim, c, judge, k, { guilty: true, bribe: false }); const r = sim.st.stars.abogado, [d, a] = c.law!; expect(r[d]).toMatchObject({ n: 1, w: 0 }); expect(r[a]).toMatchObject({ n: 1, w: 1 });
});
it('una ley cuenta para quien la impulsó, salga o no, y no para quien gobierna', () => {
  const { sim, k, l } = town(); sim.st.stars = blankStars(); k.legal.bills = []; const p = l[0], ids = k.legal.laws.map((q) => q.id); let n = 0;
  for (const id of ids) { if (n >= 2) break; const b = propose(sim, k, { law: id, op: 'derogacion', by: n ? k.ruler : p.id, fac: 'aristocratas', why: 'prueba' }); if (b) { b.path = []; b.due = 0; n++; } }
  run(sim, 40); expect(sim.st.stars.legislador[p.id]).toMatchObject({ n: 1, w: 1 }); expect(sim.st.stars.legislador[k.ruler]).toBeUndefined();
}, 60000);
it('la ventana y la ficha lo muestran, se guarda, y una partida vieja conserva a sus generales', () => {
  const { sim, l } = town(); sim.st.stars = blankStars(); expect(starsPanel(sim)).toContain('Todavía nadie'); add(sim, l[0], 5, 6); add(sim, l[1], 1, 2); add(sim, l[2], 0, 2); expect(starsPanel(sim)).toContain(`persona:${l[0].id}`); expect(starRows(sim, l[0])).toContain('5 batallas ganadas de 6'); expect(starRows(sim, l[3])).toBe('');
  expect(fromText(toText(sim)).st.stars).toEqual(sim.st.stars);
  const o = JSON.parse(toText(sim)), st = o.st ?? o; st.version = 28; delete st.stars; const q = st.people.find((p: Person) => p.id === l[0].id); q.rank = 4; st.brass = { [l[0].id]: [7, 4, 3, 0] }; const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(VERSION); expect(b.st.stars.general[l[0].id]).toMatchObject({ n: 7, w: 4 });
});
