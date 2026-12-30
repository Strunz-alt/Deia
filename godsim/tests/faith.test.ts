import { expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { believes, devotion, hasMe, moodOf, stir } from '../src/faith/awe';
import { actOf } from '../src/faith/deeds';
import { interpret, right, saying } from '../src/faith/read';
import type { Act } from '../src/faith/types';
import { beliefsYear, foundReligion } from '../src/politics/beliefs';
import { fromText, toText } from '../src/persistence/serialize';
import { VERSION, type Sim } from '../src/sim/sim';
import { P } from '../src/sim/state';
import { valley } from '../src/sim/scenario';
import { startDrought } from '../src/world/environment';
import { beliefsOf, faithPanel } from '../src/ui/faith';
import { eventSheet } from '../src/ui/news';
import { run } from './helpers';

const open = (n = 90, seed = 3) => { const sim = valley(n, { seed }); run(sim, 20); return sim; };
const town = (sim: Sim) => sim.livingSetts()[0];
const cast = (sim: Sim, p: string, r = 6) => { const s = town(sim); sim.send({ k: 'poder', p: p as 'lluvia', x: s.x, y: s.y, r }); sim.flush(); };
const who = (a: Act) => a.reads.map((r) => r.who);

it('un poder queda como acto: qué, dónde, cuándo, a quién tocó y quién lo vio', () => {
  const sim = open(), s = town(sim), folk = sim.st.people.length, t = sim.tick; cast(sim, 'curacion'); const a = sim.st.god.acts.at(-1)!;
  expect(a).toMatchObject({ k: 'curacion', mine: true, t, x: s.x, y: s.y, done: false, dead: 0 }); expect(a.n).toBeGreaterThan(0); expect(a.saw).toBeGreaterThanOrEqual(a.n); expect(a.saw).toBeLessThanOrEqual(folk);
  const e = sim.st.events.find((q) => q.id === a.ev)!; expect(e.type).toBe('milagro'); expect(actOf(sim, e.id)).toBe(a); expect(beliefsOf(sim, e.id)).toContain('Todavía lo están hablando');
  run(sim, 12); expect(a.done).toBe(true); expect(a.eyes).toEqual([]); expect(a.reads.length).toBeGreaterThan(0); expect(a.reads.reduce((n, r) => n + r.n, 0)).toBeLessThanOrEqual(a.saw);
  const html = eventSheet(sim, e.id); expect(html).toContain('Fue obra tuya'); expect(html).toContain('Lo que creen que pasó'); expect(html).toContain(saying(a.reads[0]).slice(0, 12));
});
it('la fe sale de quien lo vio y el total es la suma de cada persona', () => {
  const sim = open(); expect(sim.st.people.some((p) => p.awe)).toBe(false); for (let i = 0; i < 4; i++) { cast(sim, 'curacion'); run(sim, 12); }
  const l = sim.st.people.filter((p) => p.awe); expect(l.length).toBeGreaterThan(5); expect(l.every((p) => p.awe!.s === 0 && p.awe!.l > p.awe!.m)).toBe(true); expect(moodOf(sim.st.people).f).toBeCloseTo(l.reduce((n, p) => n + p.awe!.f, 0)); expect(moodOf(sim.st.people).n).toBe(l.filter(believes).length); expect(faithPanel(sim)).toContain(sim.st.god.name);
});
it('los castigos dejan temor, no amor', () => { const sim = open(120); for (let i = 0; i < 4; i++) { const s = town(sim); sim.send({ k: 'poder', p: 'meteorito', x: s.x + s.radius + 6, y: s.y, r: 2 }); sim.flush(); run(sim, 12); } const m = moodOf(sim.st.people); expect(m.n).toBeGreaterThan(3); expect(m.m).toBeGreaterThan(m.l); });
it('le atribuyen a otro dios lo que hizo quien juega, y también al azar', () => {
  const seen = new Set<string>(); for (let seed = 1; seed <= 12 && seen.size < 3; seed++) { const sim = open(90, seed), s = town(sim), r = foundReligion(sim, sim.mem(s.id).find((p) => sim.adult(p))!, s); s.religion = r.id; cast(sim, 'lluvia'); run(sim, 12); const a = sim.st.god.acts.find((q) => q.mine)!; for (const q of a.reads) { seen.add(q.who); expect(right(a, q)).toBe(q.who === 'dios'); if (q.who === 'otro') { expect(r.gods.map((g) => g.name)).toContain(q.to); expect(q.to).not.toBe(sim.st.god.name); } } }
  expect(seen.has('otro')).toBe(true); expect(seen.has('nadie')).toBe(true); expect(seen.has('dios')).toBe(true);
});
it('una sequía natural se la cargan sólo quienes ya creen', () => {
  const dry = (faith: boolean, seed: number) => { const sim = open(90, seed), s = town(sim); if (faith) for (const p of sim.mem(s.id)) stir(p, sim.tick, 0, 0, 70, 40, 20); startDrought(sim, s.x, s.y, 14, TPY); const e = sim.st.events.at(-1)!; run(sim, 12); return actOf(sim, e.id)!; };
  let blamed = 0; for (let i = 1; i <= 5; i++) { const no = dry(false, i), yes = dry(true, i); expect(no.mine).toBe(false); expect(who(no)).not.toContain('dios'); if (who(yes).includes('dios')) { blamed++; expect(right(yes, yes.reads.find((r) => r.who === 'dios')!)).toBe(false); } } expect(blamed).toBeGreaterThan(2);
});
it('un rayo sobre un condenado se lee como castigo por su delito', () => {
  let ok = false; for (let seed = 1; seed < 10 && !ok; seed++) { const sim = open(90, seed), s = town(sim), p = sim.mem(s.id).find((q) => sim.adult(q))!; for (const q of sim.mem(s.id)) stir(q, sim.tick, 0, 0, 60, 10, 40); p.record = 1; const a: Act = { id: 9e6, t: sim.tick, k: 'rayo', name: 'Rayo', mine: true, mood: -1, clear: 0.35, x: s.x, y: s.y, r: 1, ev: 0, hit: [p.id], n: 1, dead: 0, saw: 30, eyes: sim.mem(s.id).map((q) => q.id), done: false, reads: [] }; interpret(sim, a); ok = a.reads.some((r) => r.who === 'dios' && r.k === 'castigo' && r.why.includes('condena')); } expect(ok).toBe(true);
});
it('lo que hace antes del primer día no lo recuerda nadie, y una orden sin testigos no cuenta', () => { const sim = valley(60, { seed: 2 }); expect(sim.tick).toBe(0); cast(sim, 'lluvia'); expect(sim.st.god.acts).toHaveLength(0); run(sim, 5); const s = town(sim); sim.send({ k: 'editar', what: 'asentamiento', id: s.id, f: 'name', v: 'Otra' } as never); sim.flush(); expect(sim.st.god.acts).toHaveLength(0); });
it('pinceladas seguidas en el mismo lugar son un solo acto', () => { const sim = open(), s = town(sim); for (let i = 0; i < 9; i++) sim.send({ k: 'terreno', x: s.x + s.radius + i, y: s.y, r: 2, op: 'fertil' }); sim.flush(); expect(sim.st.god.acts.filter((a) => a.k === 'fertil')).toHaveLength(1); });
it('un credo nace con quien juega como dios, y un cisma lo entiende distinto', () => {
  const sim = open(120), s = town(sim), m = sim.mem(s.id).filter((p) => sim.adult(p)); cast(sim, 'curacion'); run(sim, 12); for (const p of m) stir(p, sim.tick, sim.st.god.acts[0].id, 0, 80, 60, 5); const r = foundReligion(sim, m[0], s); expect(hasMe(r)).toBe(true); expect(r.gods[0].name).toBe(sim.st.god.name); expect(r.view).toBe('protector'); expect(r.myth).toContain(sim.st.god.name);
  const c = foundReligion(sim, m[1], s, r); expect(hasMe(c)).toBe(true); expect(c.view).not.toBe(r.view); expect(c.myth).toContain('habían entendido mal');
  sim.send({ k: 'dios', v: '  Nombre   Nuevo ' }); sim.flush(); expect(sim.st.god.name).toBe('Nombre Nuevo'); expect(r.gods[0].name).toBe('Nombre Nuevo');
});
it('sin fe en quien juega, los credos nacen con otros dioses', () => { const sim = open(120), s = town(sim), r = foundReligion(sim, sim.mem(s.id).find((p) => sim.adult(p))!, s); expect(hasMe(r)).toBe(false); });
it('el amor y el temor cambian los ritos y empujan leyes distintas', () => {
  const sim = open(120), s = town(sim), k = sim.king(s.kingdom)!, m = sim.mem(s.id), r = foundReligion(sim, m.find((p) => sim.adult(p))!, s); r.gods.push({ name: sim.st.god.name, domain: 'el cielo', me: true }); r.view = 'juez';
  for (const p of m) { p.religion = r.id; p.awe = { f: 80, l: 5, m: 70, a: 0, s: 0, t: 0 }; } const fear = devotion(sim, k); expect(fear.of('deberes_rel')).toBeGreaterThan(4); expect(fear.of('tolerancia')).toBeLessThan(0); beliefsYear(sim); expect(r.tone).toBe('temor'); const rite = r.rite;
  for (const p of m) p.awe = { f: 80, l: 70, m: 5, a: 0, s: 0, t: 0 }; const love = devotion(sim, k); expect(love.of('hospitalidad')).toBeGreaterThan(4); expect(love.of('pena_muerte')).toBeLessThan(0); beliefsYear(sim); expect(r.tone).toBe('amor'); expect(r.rite).not.toBe(rite);
});
it('la fe sin alimento se apaga', () => { // Por persona y con tres mundos: que nazca gente no alimenta la fe, y en uno solo un rayo cualquiera puede tomarse por obra del dios.
  let was = 0, now = 0; for (const seed of [3, 4, 5]) { const sim = open(90, seed); for (const p of sim.st.people) { p.pers[P.PIE] = 20; stir(p, 0, 0, 1, 30, 10, 10); } const l = [...sim.st.people]; was += moodOf(l).f / l.length; run(sim, TPY * 12); const o = sim.st.people; now += moodOf(o).f / o.length; } expect(now).toBeLessThan(was * 0.75);
}, 60000);
it('guardar en el medio y seguir da lo mismo, y la misma bitácora da el mismo mundo', () => {
  const play = () => { const sim = open(); cast(sim, 'curacion'); run(sim, 3); cast(sim, 'lluvia'); run(sim, 4); return sim; }, a = play(), b = play(), c = fromText(toText(a)); for (const s of [a, b, c]) { run(s, 130); cast(s, 'rayo', 1); run(s, 40); } expect(toText(b)).toBe(toText(a)); expect(toText(c)).toBe(toText(a));
});
it('una partida de la versión 30 abre con nombre divino y sin fe inventada', () => { const o = JSON.parse(toText(open())), st = o.st ?? o; st.version = 30; delete st.god; const b = fromText(JSON.stringify(o)); expect(b.st.version).toBe(VERSION); expect(b.st.god.name.length).toBeGreaterThan(2); expect(b.st.god.acts).toEqual([]); expect(moodOf(b.st.people).n).toBe(0); run(b, 30); });
it('nunca guarda más actos que el límite', () => { const sim = open(40); for (let i = 0; i < 200; i++) { cast(sim, i % 2 ? 'lluvia' : 'bendicion', 2); if (i % 5 === 0) run(sim, 1); } expect(sim.st.god.acts.length).toBeLessThanOrEqual(160); });
