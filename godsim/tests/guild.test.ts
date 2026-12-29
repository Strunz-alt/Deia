import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { bonus, give, make, maxLife } from '../src/entities/items';
import { kill } from '../src/entities/life';
import { census, stance } from '../src/law/factions';
import { M } from '../src/myth/bestiary';
import { spawnCreature, wound } from '../src/myth/creatures';
import { crown, dwellers, lairMonth, settle } from '../src/myth/lairs';
import { formParty, members } from '../src/myth/parties';
import { contract, post, openAt } from '../src/orgs/contracts';
import { accept, foundGuild, foundLock, guildMonth, join, rankOf, reckon } from '../src/orgs/guilds';
import { orgById } from '../src/orgs/orgs';
import { adopt, influence, regimeMonth, townsOf, wish } from '../src/orgs/thinkers';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, R, S, type Settlement } from '../src/sim/state';
import { run, sound } from './helpers';

const open = (): [Sim, Settlement] => { const sim = legalCase('republica', 5); run(sim, 20); const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0]; s.stock[R.FOOD] = 900; s.fisc[R.GOLD] = 60; return [sim, s]; };
/** Una ciudad con un gremio de ocho personas capaces. */
const house = () => {
  const [sim, s] = open(), l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.office && !p.master && sim.king(s.kingdom)!.ruler !== p.id && s.mayor !== p.id && !p.party).slice(0, 10); for (const p of l) { p.skills[S.COMBAT] = 75; p.skills[S.LEAD] = 60; p.pers[P.COU] = 85; p.fame = 40; p.gold = 12; p.weapon = 2; }
  expect(foundLock(sim, s)).toBe(''); const o = foundGuild(sim, s)!; for (const p of l.slice(0, 8)) join(sim, o, p); const a = formParty(sim, s, undefined, o)!; expect(a).toBeTruthy(); return { sim, s, o, a, men: members(sim, a) };
};
/** Un punto de tierra al que se llega a pie, a unas `d` casillas. */
const spot = (sim: Sim, s: Settlement, d: number) => { const reg = sim.regions(); for (let r = d; r < d + 20; r++) for (let k = 0; k < 32; k++) { const x = Math.round(s.x + Math.cos(k / 5) * r), y = Math.round(s.y + Math.sin(k / 5) * r); if (x > 1 && y > 1 && x < sim.w.w - 2 && y < sim.w.h - 2 && reg[sim.idx(x, y)] === reg[sim.idx(s.x, s.y)] && !sim.w.bld[sim.idx(x, y)]) return [x, y] as const; } throw Error('sin lugar'); };

test('una criatura vive, se instala, guarda su botín y pasa hambre', () => {
  const [sim, s] = open(), [x, y] = spot(sim, s, 18), c = spawnCreature(sim, M.ogro, x, y), l = settle(sim, c); expect(c.lair).toBe(l.id); expect(dwellers(sim, l)).toContain(c); c.gold = 5; const h = c.hunger ?? 0; for (let i = 0; i < 3; i++) { sim.st.tick += 10; lairMonth(sim); } expect(l.log.length).toBeGreaterThan(0); expect((c.hunger ?? 0) !== h || l.gold > 0).toBe(true);
});
test('al morir el jefe queda un vacío de poder y su nombre en la historia', () => {
  const [sim, s] = open(), [x, y] = spot(sim, s, 18), a = spawnCreature(sim, M.ogro, x, y), l = settle(sim, a); crown(sim, l, a); expect(a.lord?.title.length).toBeGreaterThan(3); expect(l.lord).toBe(a.id);
  const hero = sim.mem(s.id).find((p) => sim.adult(p))!; for (let i = 0; i < 400 && a.hp > 0; i++) wound(sim, a, 30, hero); expect(a.hp).toBeLessThanOrEqual(0); run(sim, 2); expect(l.lord).not.toBe(a.id); expect(l.log.some((e) => e.s.includes(a.name))).toBe(true); expect(hero.adv!.slain).toBeGreaterThan(0);
});
test('un encargo se publica con oro real, se viaja, se pelea y se cobra', () => {
  const { sim, s, o, a, men } = house(), [x, y] = spot(sim, s, 12), c = spawnCreature(sim, M.trasgo, x, y), l = settle(sim, c); l.gold = 9; const purse = s.fisc[R.GOLD] + s.city.coin + s.stock[R.GOLD];
  const k = post(sim, s, { kind: 'guarida', aim: l.id, x: l.x, y: l.y, why: 'Prueba.' }, 6, 1)!; expect(k.pay).toBeCloseTo(6); expect(purse - (s.fisc[R.GOLD] + s.city.coin + s.stock[R.GOLD])).toBeCloseTo(6, 3); expect(openAt(sim, s.id)).toContain(k);
  expect(accept(sim, a, k, o)).toBe(true); expect(k.state).toBe('tomado'); expect(a.goal).toBe('guarida'); expect(a.plan!.food).toBeGreaterThan(0); const t = sim.tick; let near = 0; for (let i = 0; i < 260 && a.goal !== 'descanso' && sim.st.parties.includes(a); i++) { sim.step(); if (!near && Math.hypot(men[0].x - l.x, men[0].y - l.y) < 4) near = sim.tick; }
  expect(near).toBeGreaterThan(t + 2); expect(k.state).toBe('cumplido'); { expect(l.state).toBe('limpia'); expect(o.done).toBe(1); expect(o.inc).toBeGreaterThan(0); expect(men.some((p) => p.adv!.done === 1)).toBe(true); } sound(sim);
});
test('repartir el botín no crea ni pierde oro', () => {
  const { sim, s, a, o, men } = house(), sum = () => o.gold + a.gold + s.stock[R.GOLD] + men.reduce((n, p) => n + p.gold, 0); a.gold = 20; const before = sum(); reckon(sim, a, men, s); expect(sum()).toBeCloseTo(before, 6); expect(a.gold).toBe(0);
});
test('un grupo muy inferior puede caer: la victoria no está escrita', () => {
  const { sim, s, a, men } = house(), [x, y] = spot(sim, s, s.radius + 10) /* lejos: adentro del ejido saldría el pueblo entero */, c = spawnCreature(sim, M.dragon, x, y), l = settle(sim, c); for (const p of men) { p.skills[S.COMBAT] = 5; p.weapon = 0; p.armor = 0; } const k = post(sim, s, { kind: 'guarida', aim: l.id, x: l.x, y: l.y, why: 'Prueba.' }, 3, 5)!; accept(sim, a, k); run(sim, 200); expect(k.state).not.toBe('cumplido'); expect(c.hp > 0 || men.some((p) => p.dead)).toBe(true);
});
test('los objetos dan ventaja, se heredan y conservan su historia', () => {
  const [sim, s] = open(), l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), p = l[0], q0 = l[1]; p.spouse = q0.id; q0.spouse = p.id;
  const i = make(sim, { n: 'Anillo de prueba', mat: 'plata', val: 8, w: 0.1, p: 1, slot: 'anillo', eff: { vida: 20 } }, 'De una cueva'); const base = maxLife(p); give(sim, p, i, 'Se lo dio'); expect(bonus(p, 'vida')).toBeGreaterThan(0); expect(maxLife(p)).toBeGreaterThan(base); kill(sim, p, 'prueba');
  const heir = sim.st.people.find((q) => q.items?.some((x) => x.n === i.n)); expect(heir).toBeTruthy(); expect(heir!.id).toBe(q0.id); expect(heir!.items!.find((x) => x.n === i.n)!.hist.length).toBeGreaterThan(1);
});
test('el rango se gana con hechos, y un gremio sin oro quiebra', () => {
  const { sim, o, men } = house(), p = men[0]; expect(rankOf(p)).toBe(0); p.adv!.xp = 300; expect(rankOf(p)).toBe(0); p.adv!.done = 12; expect(rankOf(p)).toBe(3);
  o.gold = 0; for (let i = 0; i < 40 && !o.dead; i++) { for (const q of o.men) { const h = sim.person(q); if (h) h.gold = 0; } o.gold = Math.min(o.gold, 0); guildMonth(sim, o); } expect(o.dead).toBeGreaterThan(0); expect(men.every((q) => !q.adv?.org)).toBe(true);
});
test('una escuela con discípulos en los cargos mueve votos y puede cambiar el régimen', () => {
  const [sim, s] = open(), k = sim.livingKings().find((q) => q.capital === s.id)!, head = sim.mem(s.id).find((p) => !p.dead && sim.adult(p))!, st = (l: string) => stance(sim, k, head, l, 'sancion', 0, census(sim, k), 0); k.gov = 'dictadura'; k.legit = 20; k.reform = undefined;
  const o = adopt(sim, s, head, 'humanista'); expect(townsOf(sim, o)).toContain(s); const p0 = st('esclav_prohib'), was = head.creed; head.creed = 0; s.school = 0; const p1 = st('esclav_prohib'); head.creed = was; s.school = o.id; expect(p0).toBeGreaterThan(p1);
  for (const id of [k.ruler, ...s.city.council, ...s.judges, s.mayor]) { const q = sim.person(id); if (q) { q.creed = o.id; o.men.push(q.id); } } expect(influence(sim, k, o)).toBeGreaterThan(0.5); expect(wish(sim, k, o)[0]).toBe('democracia'); sim.st.tick += TPY * 9; for (let i = 0; i < 200 && k.gov === 'dictadura'; i++) { k.legit = 20; regimeMonth(sim, k); } expect(k.gov).toBe('democracia'); expect(o.log.some((e) => e.s.includes('democracia'))).toBe(true);
});
test('un gobierno persigue a la escuela que lo discute, y las ideas sobreviven en sus libros', () => {
  const [sim, s] = open(), k = sim.livingKings().find((q) => q.capital === s.id)!, r = sim.person(k.ruler)!, head = sim.mem(s.id).find((p) => !p.dead && sim.adult(p) && p.id !== r.id && !p.office)!; k.gov = 'dictadura'; k.legal.laws = k.legal.laws.filter((l) => l.id !== 'catedra_libre'); r.pers[P.AGR] = 95; r.creed = 0; const o = adopt(sim, s, head, 'humanista'); k.legit = 80; for (let i = 0; i < 300 && o.foe !== k.id; i++) { r.creed = 0; regimeMonth(sim, k); } expect(o.foe).toBe(k.id); expect(s.school).toBeFalsy();
  o.works.push({ t: 'Sobre la dignidad', s: '', by: head.id, y: sim.tick }); o.dead = sim.tick; head.creed = 0; let back = false; for (let i = 0; i < 12 && !back; i++) { const q = adopt(sim, s, head, 'humanista'); back = q === o && !o.dead; if (!back) { q.dead = sim.tick; head.creed = 0; s.school = 0; } } expect(back).toBe(true);
});
test('gremios, encargos y guaridas se guardan enteros y el mundo sigue igual', () => {
  const { sim, s, a, o } = house(), [x, y] = spot(sim, s, 12), l = settle(sim, spawnCreature(sim, M.ogro, x, y)), k = post(sim, s, { kind: 'guarida', aim: l.id, x: l.x, y: l.y, why: 'Prueba.' }, 5, 2)!; accept(sim, a, k, o); run(sim, 6); const t = toText(sim), b = fromText(t); expect(toText(b)).toBe(t); run(sim, 90); run(b, 90); expect(toText(b)).toBe(toText(sim)); expect(orgById(b, o.id)?.name).toBe(o.name); expect(contract(b, k.id)?.kind ?? 'guarida').toBe('guarida');
});
