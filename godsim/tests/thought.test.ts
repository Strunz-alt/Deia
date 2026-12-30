import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { burnBuilding } from '../src/economy/buildings';
import { treaty } from '../src/divine/realm';
import { CONCEPT, CONCEPTS, knows } from '../src/juris/concepts';
import { FORUM_INFO, coin, learn, press } from '../src/juris/mind';
import { bench, benches, debate, found, schoolOf, sway } from '../src/juris/schools';
import { onCode, onTaken } from '../src/juris/spread';
import { TRADITIONS } from '../src/juris/traditions';
import { ban, carry, publish, recover, unearth, worksIn } from '../src/juris/works';
import { CATALOG, LAW } from '../src/law/catalog';
import { openCase } from '../src/law/crime';
import { sentence } from '../src/law/justice';
import { enact, has } from '../src/law/legal';
import { seatOf, setSeat } from '../src/law/seats';
import { setUsage } from '../src/law/usage';
import { living } from '../src/orgs/orgs';
import { migrate } from '../src/persistence/migrate';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import { VERSION, type Sim } from '../src/sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../src/sim/state';
import { orgSheet } from '../src/ui/guilds';
import { newLawUi } from '../src/ui/law';
import { kingdom } from '../src/ui/kingdom';
import { HIST_PANES, scholarBox } from '../src/ui/legalhist';
import { make, run, settle, sound } from './helpers';

const big = (s: Sim) => s.livingKings().sort((a, b) => b.pop - a.pop)[0], cap = (s: Sim, k: Kingdom) => s.sett(k.capital)!;
const until = (sim: Sim, years: number, ok: () => boolean) => { for (let m = 0; m < years * 12 && !ok(); m++) run(sim, 10); return ok(); };
/** Convierte a un adulto del pueblo en jurista formado. */
const jurist = (sim: Sim, s: Settlement, n = 0, lore = 80): Person => { const p = sim.mem(s.id).filter((q) => !q.dead && !q.army && !q.master && !q.office && sim.age(q) > 20 && sim.age(q) < 40 && q.job !== 'juez' && q.job !== 'jurista' && !q.exp && q.party === 0 && q.id !== sim.king(s.kingdom)!.ruler)[n]; p.job = 'jurista'; p.fix = 'jurista'; p.skills[S.LORE] = lore; return p; };

test('conceptos, tradiciones y corrientes sólo nombran leyes que existen, y nadie requiere algo imposible', () => {
  for (const c of CONCEPTS) { for (const l of c.push) expect(LAW[l], `${c.id}: ${l}`).toBeTruthy(); for (const r of c.req) expect(CONCEPT[r], r).toBeTruthy(); } expect(new Set(CONCEPTS.map((c) => c.branch)).size).toBeGreaterThanOrEqual(9); expect(TRADITIONS.length).toBeGreaterThanOrEqual(12);
  const sim = legalCase('aldea'), k = big(sim); for (const t of TRADITIONS) for (const [n, f] of t.marks) expect(typeof f(k), n).toBe('boolean'); expect(CATALOG.length).toBeGreaterThan(100);
});

test('1. una comunidad vive por costumbre sin tener ley escrita', () => {
  const sim = make('costumbre'); settle(sim, [0]); const k = sim.livingKings()[0]; until(sim, 12, () => sim.livingSetts(k.id).some((s) => s.city.rooted.length > 0)); const m = k.legal.mind; expect(k.techs.escritura).toBeUndefined(); expect(sim.livingSetts(k.id).some((s) => s.city.rooted.length > 0)).toBe(true); expect(m.src.costumbre).toBeGreaterThan(m.src.ley); expect(sim.st.texts.length).toBe(0); expect(m.con.every((c) => c.v < 40)).toBe(true);
}, 60000);

test('2. una necesidad política termina en ley escrita', () => {
  const sim = legalCase('politica', 5), k = big(sim), had = new Set(k.legal.laws.map((l) => l.id)); expect(until(sim, 12, () => k.legal.laws.some((l) => !had.has(l.id)) && k.legal.done.some((b) => b.res === 'aprobada' && b.why.length > 3))).toBe(true); expect(k.legal.mind.src.ley).toBeGreaterThan(5);
}, 60000);

test('3. los pleitos de plata y de tierra hacen nacer el contrato y la propiedad; sin pleitos no nacen', () => {
  const go = (n: number) => { const sim = legalCase('laboral', 5), k = big(sim), s = cap(sim, k); for (let i = 0; i < 30; i++) { const a = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)); for (let j = 0; j < n; j++) { const c = openCase(sim, s, k, { crime: j % 2 ? 'linderos' : 'deuda', author: a[j].id, suspect: a[j].id, accuser: a[j + 9].id, x: s.x, y: s.y, ev: 50 }); expect(c.stage).toBe('juicio'); } run(sim, 10); } return k.legal.mind; };
  const calm = go(0), busy = go(3); expect(busy.need.contrato).toBeGreaterThan((calm.need.contrato ?? 0) + 20); expect(busy.need.posesion).toBeGreaterThan((calm.need.posesion ?? 0) + 15); expect(busy.seen.posesion).toMatch(/linderos/);
  const sim = legalCase('laboral', 5), k = big(sim), p = jurist(sim, cap(sim, k)); press(k, 'contrato', 4, 'un pleito por deuda en la plaza'); coin(sim, k, 'contrato', p); expect(knows(k, 'contrato')).toBeGreaterThan(0.1); expect(k.legal.mind.hist.at(-1)!.s).toMatch(/pleito por deuda/); expect(k.legal.mind.con[0].by).toBe(p.id);
}, 90000);

test('4. un jurista piensa algo, lo escribe y lo pasa a sus discípulos', () => {
  const sim = legalCase('laboral', 7), k = big(sim), s = cap(sim, k), p = jurist(sim, s); for (let i = 1; i < 4; i++) jurist(sim, s, i, 40); coin(sim, k, 'garantias', p); const o = found(sim, s, p); publish(sim, k, s, p, 'tratado', 'De la defensa', ['garantias']); expect(schoolOf(sim, p)).toBe(o); expect(s.bench).toBe(o.id);
  expect(until(sim, 12, () => [...sim.st.people].some((q) => q.jur?.master === p.id && q.jur.org === o.id))).toBe(true); const q = sim.st.people.find((x) => x.jur?.master === p.id)!; expect(q.jur!.cur).toBe(o.idea); expect(q.bio.some((b) => b.s.includes('Estudió derecho'))).toBe(true); expect(scholarBox(sim, p)).toMatch(/Discípulos/); expect(scholarBox(sim, p)).toMatch(/De la defensa/);
}, 60000);

test('5. la escuela pesa en los tribunales y en el gobierno', () => {
  const condemned = (cur: string) => { const sim = legalCase('ciudad', 6), k = big(sim), s = cap(sim, k), j = jurist(sim, s), p = sim.mem(s.id).find((q) => !q.dead && sim.adult(q) && q !== j && q.civ === 1 && !q.office && q.id !== k.ruler)!; j.jur = { cur, org: 0, master: 0, won: 0, lost: 0, last: 0 }; j.pers[5] = 90; found(sim, s, j); let n = 0; for (let i = 0; i < 160; i++) { const c = openCase(sim, s, k, { crime: 'hurto', author: p.id, suspect: p.id, x: s.x, y: s.y, ev: 34 + (i % 30) }); k.legal.prec = {}; sentence(sim, c, j, k); if (c.pen.length) n++; p.jail = 0; p.forced = 0; p.hp = 100; } return n; };
  const soft = condemned('garantismo'), hard = condemned('decisionismo'); expect(hard).toBeGreaterThan(soft + 15);
  const sim = legalCase('liga', 5); expect(until(sim, 25, () => sim.livingKings().some((k) => [...k.legal.done, ...k.legal.bills].some((b) => /la Escuela de/.test(b.why))))).toBe(true); expect(living(sim, 'derecho').some((o) => sim.livingKings().some((k) => sway(sim, k, o) > 0.05))).toBe(true);
}, 120000);

test('6. dos escuelas chocan por cómo se entiende una norma, y el resultado cambia algo', () => {
  const sim = legalCase('laboral', 9), k = big(sim), s = cap(sim, k), a = jurist(sim, s), b = jurist(sim, s, 1); for (const l of ['presuncion', 'pena_muerte']) if (!has(k, l)) enact(sim, k, l, {}); a.jur = { cur: 'garantismo', org: 0, master: 0, won: 0, lost: 0, last: 0 }; b.jur = { ...a.jur, cur: 'decisionismo' }; const A = found(sim, s, a), B = found(sim, s, b), rep = A.rep, trust = k.legal.trust, bills = k.legal.bills.length; expect(A).not.toBe(B); expect(s.bench).toBe(B.id);
  expect(debate(sim, k, s, a, b, true)).toBe(true); const d = k.legal.mind.debates.at(-1)!; expect(d.win).toBe(A.id); expect(d.what).toMatch(/cómo se entiende «/); expect(A.rep).toBeGreaterThan(rep); expect(a.jur!.won).toBe(1); expect(b.jur!.lost).toBe(1); expect(A.rel[B.id]).toBeLessThan(0); expect(k.legal.trust !== trust || k.legal.bills.length > bills || k.legal.codes.length > 0).toBe(true);
  const first = d.what; debate(sim, k, s, a, b, true); expect(k.legal.mind.debates.at(-1)!.what === first && k.legal.mind.debates.length > 1).toBe(false); // No repiten la misma discusión.
});

test('7. un código desplaza costumbres y las ciudades lo resisten', () => {
  const sim = legalCase('imperio'), k = big(sim), s = sim.livingSetts(k.id).find((q) => q.id !== k.capital && q.statute?.length)!; setUsage(sim, s, 'usufructo', 80); s.loyalty = 70; s.unrest = 5; const n = s.statute!.length; onCode(sim, k, { b: 'civil', name: 'Código de prueba', t: sim.tick, by: 0, done: 1, arts: ['prop_privada'], coh: 100, ed: 1 });
  expect(s.usage.find((u) => u.id === 'usufructo')!.v).toBeLessThan(80); expect(s.statute!.length).toBeLessThan(n); expect(s.loyalty).toBeLessThan(66); expect(s.unrest).toBeGreaterThan(9); expect(k.legal.mind.hist.at(-1)?.s ?? k.legal.mind.hist.map((h) => h.s).join()).toBeTruthy(); expect(k.legal.mind.hist.some((h) => h.k === 'codigo' && /resiste/.test(h.s))).toBe(true);
});

test('8. una conquista deja dos derechos en un reino y le enseña algo al vencedor', () => {
  const sim = legalCase('antiguo'), [win, old] = sim.livingKings(), s = cap(sim, old); learn(sim, old, 'contrato', 90, 'propio'); learn(sim, old, 'propiedad', 80, 'propio'); press(win, 'contrato', 4.5, 'x'); win.legal.mind.need.contrato = 80; win.legal.mind.need.propiedad = 80; s.statute = ['her_familiar']; onTaken(sim, win, old, s);
  expect(win.legal.mind.forums).toContain('pueblos'); expect(win.legal.mind.inf.length).toBeGreaterThan(0); expect(win.legal.mind.inf.every((i) => i.how === 'conquista' && i.from === old.id)).toBe(true); expect(knows(win, 'contrato') + knows(win, 'propiedad')).toBeGreaterThan(0); expect(win.legal.mind.hist.some((h) => /dos derechos/.test(h.s))).toBe(true);
  s.kingdom = win.id; s.conquered = Math.max(1, sim.tick); win.legal.mind.src.pacto = 60; win.legal.mind.forums = ['pueblos']; until(sim, 6, () => { const l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army); if (l.length > 9) for (let j = 0; j < 4; j++) openCase(sim, s, win, { crime: 'hurto', author: l[j].id, suspect: l[j].id, x: s.x, y: s.y, ev: 40 }); return win.legal.mind.clash.some((c) => c.a === 'pueblos'); }); expect(win.legal.mind.clash.some((c) => c.a === 'pueblos' && c.b === 'reino')).toBe(true);
}, 60000);

test('9. unificar la justicia cambia instituciones y relaciones de poder', () => {
  const sim = legalCase('imperio'), k = big(sim), s = sim.livingSetts(k.id).find((q) => q.statute?.length)!; setSeat(sim, k, 'penal', 'ciudad', 'reino'); k.legal.mind.forums = ['pueblos', 'municipal']; const loyal = s.loyalty, legit = k.legit; sim.send({ k: 'fueros', r: k.id }); sim.flush();
  expect(k.legal.mind.forums).toEqual([]); expect(seatOf(k, 'penal')).toBe('reino'); expect(s.statute).toBeNull(); expect(s.loyalty).toBeLessThan(loyal); expect(k.legit).toBeGreaterThanOrEqual(Math.min(100, legit + 2)); expect(k.legal.mind.hist.some((h) => /un solo tribunal/.test(h.s))).toBe(true);
});

test('10. sin escuela ni biblioteca se pierden los libros y el saber retrocede', () => {
  const sim = legalCase('laboral', 5), k = big(sim), s = cap(sim, k), p = jurist(sim, s); learn(sim, k, 'garantias', 80, 'propio'); const w = publish(sim, k, s, p, 'tratado', 'De la defensa', ['garantias']); for (const t of ['esc_derecho', 'biblioteca'] as const) for (const b of [...sim.ofType(s, t)]) burnBuilding(sim, b.id, 1e5, 'el fuego'); const v = knows(k, 'garantias'); run(sim, TPY * 3); expect(w.lost).toBeGreaterThan(0); expect(w.at).toEqual([]); expect(knows(k, 'garantias')).toBeLessThan(v - 0.08); expect(k.legal.mind.hist.some((h) => h.k === 'perdida' && h.s.includes('De la defensa'))).toBe(true);
}, 60000);

test('11. cada civilización hace su propia historia jurídica', () => {
  const sim = legalCase('antiguo', 8); run(sim, TPY * 18); const l = sim.livingKings().map((k) => k.legal.mind); expect(new Set(l.map((m) => m.trad + ':' + m.con.map((c) => c.id).sort().join())).size).toBe(l.length); expect(new Set(l.map((m) => m.trad)).size).toBeGreaterThan(1); expect(l.some((m) => m.inf.length > 0)).toBe(true); sound(sim);
}, 120000);

test('12. las ideas sobreviven a la caída del Estado que las produjo', () => {
  const sim = legalCase('antiguo', 6), [a, b] = sim.livingKings(), s = cap(sim, a), t = cap(sim, b), p = jurist(sim, s); learn(sim, a, 'contrato', 80, 'propio', p.id); const o = found(sim, s, p), w = publish(sim, a, s, p, 'tratado', 'De los contratos', ['contrato']); t.culture = s.culture; carry(sim, w, s, t); expect(w.at).toContain(t.id);
  treaty(sim, 'unir', sim.livingKings()[2].id, a.id); run(sim, 15); expect(a.dead).toBeGreaterThan(0); expect(worksIn(sim, b)).toContain(w); expect(o.dead).toBe(0); expect(until(sim, 25, () => knows(b, 'contrato') > 0)).toBe(true); expect(sim.st.kingdoms.find((k) => k.id === a.id)!.legal.mind.con.length).toBeGreaterThan(0); // Su historia queda registrada.
}, 120000);

test('una obra prohibida se pierde, queda bajo las ruinas y puede volver con su escuela', () => {
  const sim = legalCase('laboral', 5), k = big(sim), s = cap(sim, k), p = jurist(sim, s), o = found(sim, s, p), w = publish(sim, k, s, p, 'tratado', 'De la prueba', ['prueba'], { org: o.id }); for (let i = 0; i < 40 && w.at.length; i++) ban(sim, k, w); expect(w.lost).toBeGreaterThanOrEqual(0); expect(w.at).toEqual([]); expect(w.ban).toContain(k.id);
  w.lost = 1; w.hid = 999; expect(unearth(sim, 999, p)).toBe(w); expect(w.at.length).toBe(1); expect(w.lost).toBe(0); expect(w.found).toBe(sim.tick); w.lost = 5; w.at = []; recover(sim, w, k, s, 'Aparece');
  o.dead = 9; o.men = []; p.jur!.org = 0; s.bench = 0; const q = jurist(sim, s, 0); q.jur = { cur: o.idea, org: 0, master: 0, won: 0, lost: 0, last: 0 }; expect(found(sim, s, q)).toBe(o); expect(o.dead).toBe(0); expect(benches(sim, o)).toContain(s); expect(typeof bench(q)).toBe('number');
});

test('guardar y seguir da lo mismo que seguir, y una partida de la versión 15 empieza su historia en blanco', () => {
  const sim = legalCase('liga', 5); run(sim, TPY * 3); const b = fromText(toText(sim)); run(sim, 90); run(b, 90); expect(toText(b)).toBe(toText(sim));
  const st = JSON.parse(JSON.stringify(b.st)) as { version: number; texts?: unknown; kingdoms: { legal: { mind?: unknown } }[] }; st.version = 15; delete st.texts; for (const k of st.kingdoms) delete k.legal.mind; const n = migrate(st as never); expect(n.version).toBe(VERSION); expect(n.texts).toEqual([]); for (const k of n.kingdoms) expect(k.legal.mind.con).toEqual([]);
}, 60000);

test('la historia jurídica se lee entera y sus botones mandan órdenes que valen', () => {
  const sim = legalCase('liga', 5); run(sim, TPY * 8); const k = big(sim), ui = { ...newLawUi(), tab: 'leyes' as const, part: 'pensamiento' as const }; for (const [jh] of HIST_PANES) { const h = kingdom(sim, k, { ...ui, jh }); expect(h).not.toMatch(/undefined|NaN|\[object/); expect(h.length).toBeGreaterThan(300); }
  for (const o of sim.st.orgs.filter((q) => q.kind === 'derecho')) expect(orgSheet(sim, o.id)).not.toMatch(/undefined|NaN/); for (const p of sim.st.people) if (p.jur) expect(scholarBox(sim, p)).not.toMatch(/undefined|NaN/);
  sim.send({ k: 'concepto', r: k.id, id: 'guerra_justa', v: 60 }); sim.flush(); expect(knows(k, 'guerra_justa')).toBeCloseTo(0.6); sim.send({ k: 'concepto', r: k.id, id: 'guerra_justa', v: 0 }); sim.flush(); expect(knows(k, 'guerra_justa')).toBe(0); expect(k.legal.mind.gone).toContain('guerra_justa');
  const s = cap(sim, k), w = publish(sim, k, s, undefined, 'tratado', 'Prueba', ['contrato']); sim.send({ k: 'obra', id: w.id, op: 'perder', s: 0 }); sim.flush(); expect(w.lost).toBeGreaterThan(0); sim.send({ k: 'obra', id: w.id, op: 'hallar', s: s.id }); sim.flush(); expect(w.at).toEqual([s.id]); expect(Object.keys(FORUM_INFO).length).toBe(6);
}, 60000);
