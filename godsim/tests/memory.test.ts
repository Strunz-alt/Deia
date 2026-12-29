import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { psy } from '../src/entities/body';
import { createPerson, kill, marry } from '../src/entities/life';
import { calling, choose, goalMonth, makeGoal, progress } from '../src/mind/goals';
import { CAP, appease, charge, enshrine, fadeYear, heirloom, loreYear, memoirs, mood, ordeal, remember, spirit, tell, told } from '../src/mind/memory';
import { mindLock } from '../src/mind/orders';
import { migrate } from '../src/persistence/migrate';
import { fromText, toText } from '../src/persistence/serialize';
import { relOf } from '../src/politics/diplomacy';
import { comeOfAge } from '../src/society/classes';
import { castPower } from '../src/divine/powers';
import { openCase } from '../src/law/crime';
import { legalCase } from '../src/sim/cases';
import { VERSION, type Sim } from '../src/sim/sim';
import { P, S, type Person } from '../src/sim/state';
import { inspect } from '../src/ui/inspector';
import { memoryBox } from '../src/ui/mind';
import { run, sound } from './helpers';

const grown = (sim: Sim, s = sim.livingSetts()[0]) => { const k = sim.king(s.kingdom)!; return sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && p.id !== k.ruler && !p.army); };
const child = (sim: Sim, ma: Person, pa: Person, ageYears: number, sex: 0 | 1 = 1) => { const c = createPerson(sim, { sp: pa.sp, x: pa.x, y: pa.y, set: pa.set, mother: ma, father: pa, ageYears, sex, culture: pa.culture } as Parameters<typeof createPerson>[1]); for (const q of [ma, pa]) if (!q.children.includes(c.id)) q.children.push(c.id); return c; };
const family = (sim: Sim) => { const l = grown(sim).filter((p) => !p.spouse && !p.children.length), pa = l.find((p) => p.sex)!, ma = l.find((p) => !p.sex && p.sp === pa.sp)!, foe = l.find((p) => p !== pa && p !== ma)!; for (const p of [pa, ma, foe]) { p.mem = []; p.rel = []; p.goal = null; p.aims = []; p.bent = undefined; } return { ma, pa, foe }; };
const story = (p: Person) => p.mem.map((m) => told(m, m.o === p.id)).join(' ');

test('un asesinato presenciado se recuerda décadas después y llega a los nietos por boca de otros', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim), kid = child(sim, ma, pa, 9), wed = marry(sim, pa, ma), name = `${pa.name} ${pa.fam}`; void wed; kid.mem = []; kill(sim, pa, 'asesinato', foe.id);
  const m = kid.mem.find((q) => q.k === 'sangre')!; expect(m).toMatchObject({ a: foe.id, b: pa.id, g: 0, o: kid.id, s: 'su padre' }); expect(m.w).toBeGreaterThan(55); expect(m.e).toBeLessThan(-50); expect(ma.mem.some((q) => q.k === 'sangre' || q.k === 'testigo')).toBe(true); expect(kid.rel.find((r) => r.id === foe.id)!.v).toBeLessThan(-50); expect(foe.mem.some((q) => q.k === 'mato' && q.b === pa.id)).toBe(true);
  // Treinta años de olvido: queda, más gastado.
  const w0 = m.w, e0 = m.e; for (let y = 0; y < 30; y++) { sim.st.tick += TPY; kid.pers[P.PIE] = 20; fadeYear(sim, kid); } const old = kid.mem.find((q) => q.k === 'sangre')!; expect(old.w).toBeLessThan(w0); expect(old.w).toBeGreaterThan(40); expect(Math.abs(old.e)).toBeLessThan(Math.abs(e0));
  // Los nietos nacen sin saber nada; se enteran si alguien se los cuenta, y a cada boca pesa menos.
  const mate = grown(sim).find((p) => p.sex !== kid.sex && p !== foe && p !== ma && p.sp === kid.sp)!, son = child(sim, mate, kid, 12); expect(son.mem).toEqual([]); expect(tell(sim, kid, son)).toBe(true); const h = son.mem[0]; expect(h).toMatchObject({ k: 'sangre', a: foe.id, b: pa.id, o: kid.id, g: 1 }); expect(h.w).toBeLessThan(old.w); expect(h.via).toContain('su padre'); expect(story(son)).toContain(name); expect(tell(sim, kid, son)).toBe(false);
  h.w = 60; const last = child(sim, mate, son, 7); expect(tell(sim, son, last)).toBe(true); expect(last.mem[0].g).toBe(2); expect(last.mem[0].on).toBe(`${kid.name} ${kid.fam}`); expect(memoryBox(sim, last)).toContain('y antes pasó por otra persona');
  // Aunque los registros olviden a los muertos, el nombre sigue en el relato.
  sim.graves.delete(pa.id); expect(story(last)).toContain(name);
});
test('el carácter decide cuánto pesa lo vivido, y lo vivido cambia el carácter', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim); pa.pers[P.AMB] = pa.pers[P.COU] = 95; ma.pers[P.AMB] = ma.pers[P.COU] = 10; pa.gen = ma.gen; const a = remember(sim, pa, 'agravio', { a: foe, s: 'robo' })!, b = remember(sim, ma, 'agravio', { a: foe, s: 'robo' })!; expect(psy(pa, 'orgullo')).toBeGreaterThan(psy(ma, 'orgullo')); expect(a.w).toBeGreaterThan(b.w); expect(a.e).toBeLessThan(b.e);
  const was = psy(foe, 'desconfianza'); remember(sim, foe, 'traicion', { a: pa }); remember(sim, foe, 'injusticia', { a: ma, s: 'hurto' }); expect(psy(foe, 'desconfianza')).toBeGreaterThan(was + 5); for (let n = 0; n < 40; n++) remember(sim, foe, 'traicion', { a: pa }); expect(foe.bent!.desconfianza).toBeLessThanOrEqual(24.1);
  const kid = child(sim, ma, pa, 2); expect(remember(sim, kid, 'hambre')).toBeNull();
});
test('la memoria tiene un tope: lo parecido se funde y lo débil se olvida', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { pa, foe } = family(sim); for (let n = 0; n < 3; n++) remember(sim, pa, 'hambre'); expect(pa.mem).toHaveLength(1); expect(pa.mem[0].n).toBe(3); expect(story(pa)).toContain('en total, 3 hambrunas');
  remember(sim, pa, 'cautiverio', { a: foe }); for (const q of grown(sim).filter((p) => p !== pa).slice(0, 30)) remember(sim, pa, 'golpe', { a: q, f: 0.8 }); expect(pa.mem).toHaveLength(CAP); expect(pa.mem.some((m) => m.k === 'cautiverio')).toBe(true); expect(pa.mem.some((m) => m.k === 'golpe' && m.n > 1)).toBe(true);
  for (let y = 0; y < 45; y++) fadeYear(sim, pa); expect(pa.mem.some((m) => m.k === 'cautiverio')).toBe(true); expect(pa.mem.filter((m) => m.k === 'golpe' && m.n < 3).length).toBe(0);
});
test('el recuerdo sostiene el rencor y la gratitud, y también se puede perdonar', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim); foe.pers[P.PIE] = 5; pa.pers[P.PIE] = 5; pa.pers[P.AGR] = 90; remember(sim, pa, 'traicion', { a: foe }); remember(sim, pa, 'favor', { a: ma, s: 'pan', f: 1.6 }); pa.rel = [];
  for (let y = 0; y < 4; y++) fadeYear(sim, pa); expect(pa.rel.find((r) => r.id === foe.id)!.v).toBeLessThan(-15); expect(pa.rel.find((r) => r.id === ma.id)!.v).toBeGreaterThan(8);
  const m = pa.mem.find((q) => q.a === foe.id)!, before = charge(m); appease(pa, foe.id); expect(charge(m)).toBeGreaterThan(before / 2); m.e = -70; pa.pers[P.PIE] = 100; pa.pers[P.AGR] = 5; for (let y = 0; y < 60 && !pa.bio.some((b) => /Perdonó/.test(b.s)); y++) { sim.st.tick += TPY; fadeYear(sim, pa); } expect(pa.bio.some((b) => /Perdonó/.test(b.s))).toBe(true); expect(pa.rel.find((r) => r.id === foe.id)!.v).toBeGreaterThanOrEqual(-15);
});
test('la venganza nace de un recuerdo, busca su camino y la crónica sabe por qué', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim), son = child(sim, ma, pa, 24), s = sim.sett(son.set)!, k = sim.king(s.kingdom)!; son.pers[P.AGR] = son.pers[P.COU] = 95; son.pers[P.PIE] = 5; son.skills[S.COMBAT] = 90; kill(sim, pa, 'asesinato', foe.id); if (!son.goal) for (let n = 0; n < 9 && son.goal === null; n++) choose(sim, son);
  expect(son.goal).toMatchObject({ k: 'venganza', a: foe.id }); expect(son.goal!.why).toContain(pa.name); let fought = false; for (let n = 0; n < 900 && !fought; n++) { goalMonth(sim, son, s, k); fought = !!son.fight; } expect(fought).toBe(true); expect(son.fight!.to).toBe('muerte'); sim.st.tick += TPY * 5; son.goal ??= makeGoal('venganza', sim.tick, foe.id, foe.name); kill(sim, foe, 'heridas de una pelea', son.id);
  expect(son.goal).toBeNull(); expect(son.aims.at(-1)).toMatchObject({ k: 'venganza', ok: true }); expect(son.mem.some((m) => m.k === 'venganza')).toBe(true); const e = sim.st.events.filter((q) => /venga la muerte de/.test(q.s)).at(-1)!; expect(e.s).toContain('años después'); expect(e.who).toEqual([son.id, foe.id]);
});
test('quien prefiere la ley denuncia, y la condena salda la cuenta', () => {
  const sim = legalCase('judicial', 2); run(sim, 1); const { pa, foe } = family(sim), s = sim.sett(pa.set)!, k = sim.king(s.kingdom)!; foe.set = pa.set; pa.pers[P.LOY] = pa.pers[P.PIE] = 95; pa.pers[P.AGR] = 5; const c = openCase(sim, s, k, { crime: 'secuestro', author: foe.id, victim: pa.id, x: pa.x, y: pa.y }); expect(pa.mem.find((m) => m.k === 'agravio')).toMatchObject({ a: foe.id, s: 'secuestro' });
  pa.goal = makeGoal('venganza', sim.tick, foe.id, foe.name); sim.reindex(); for (let n = 0; n < 60 && c.stage === 'oculto'; n++) goalMonth(sim, pa, s, k); expect(c).toMatchObject({ stage: 'denunciado', accuser: pa.id, suspect: foe.id }); const e = pa.mem.find((m) => m.k === 'agravio')!.e; foe.jail = sim.tick + 100; goalMonth(sim, pa, s, k); expect(pa.goal).toBeNull(); expect(pa.aims.at(-1)).toMatchObject({ ok: true, how: 'la justicia se encargó' }); expect(pa.mem.find((m) => m.k === 'agravio')!.e).toBeGreaterThan(e);
});
test('las metas salen del carácter y de los recuerdos, orientan el oficio y terminan', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa } = family(sim), s = sim.sett(pa.set)!, k = sim.king(s.kingdom)!; pa.goal = makeGoal('familia', sim.tick); expect(progress(sim, pa)).toBe(0); marry(sim, pa, ma); expect(progress(sim, pa)).toBe(0.5); child(sim, ma, pa, 1); goalMonth(sim, pa, s, k); expect(pa.goal).toBeNull(); expect(pa.aims.at(-1)).toMatchObject({ k: 'familia', ok: true });
  const count = (p: Person) => { const n: Record<string, number> = {}; for (let i = 0; i < 60; i++) { choose(sim, p); const g = p.goal?.k ?? 'nada'; n[g] = (n[g] ?? 0) + 1; } p.goal = null; return n; }; for (const p of [pa, ma]) { p.pers.fill(50); p.bent = undefined; } const calm = count(pa).proteger ?? 0; remember(sim, pa, 'hambre', { f: 1.8 }); expect(count(pa).proteger ?? 0).toBeGreaterThan(calm);
  ma.pers[P.CUR] = 100; expect(count(ma).saber).toBeGreaterThan(30); ma.goal = makeGoal('saber', sim.tick); expect(calling(ma, 'investigador')).toBeGreaterThan(0); expect(calling(ma, 'leñador')).toBe(0); sim.st.tick += TPY * 60; ma.born += TPY * 60; goalMonth(sim, ma, s, k); expect(ma.goal).toBeNull(); expect(ma.aims.at(-1)).toMatchObject({ ok: false }); expect(ma.mem.some((m) => m.k === 'fracaso')).toBe(true);
});
test('un pueblo entero recuerda: la conquista pasa a la tradición, enfría el trato entre reinos y se enseña a los jóvenes', () => {
  const sim = legalCase('antiguo', 1); run(sim, 1); const [k, o] = sim.livingKings(), s = sim.livingSetts(k.id)[0], m = sim.mem(s.id).filter((p) => !p.dead); relOf(k, o.id).grudge = 0; const total = () => m.reduce((n, p) => n + mood(p), 0), was = total(); ordeal(sim, m, 'conquista', { k: o, set: s }); expect(total()).toBeLessThan(was - m.length / 3); loreYear(sim, s, m);
  expect(s.lore.some((q) => q.k === 'conquista' && q.kg === o.id && q.o === 0)).toBe(true); expect(relOf(k, o.id).grudge).toBeGreaterThan(3); const n = s.lore.length; loreYear(sim, s, m); expect(s.lore).toHaveLength(n); expect(told(s.lore[0], false)).toBe(`La gente de ${s.name} vio caer ${s.name} ante ${o.name}.`);
  const l = m.filter((p) => sim.adult(p)), p = l[0], q = l[1]; p.mem = []; q.mem = []; const orphan = child(sim, q, p, 15); orphan.mem = []; for (let i = 0; i < 20 && !orphan.mem.length; i++) heirloom(sim, orphan); expect(orphan.mem[0]).toMatchObject({ k: 'conquista', kg: o.id, g: 1 });
  remember(sim, p, 'victoria', { k: o, s: 'Batalla de prueba' }); remember(sim, q, 'derrota', { k: o, s: 'Batalla de prueba' }); q.pers[P.AGR] = 20; q.goal = p.goal = null; expect(spirit(p)).toBeGreaterThan(spirit(q));
});
test('quien sabe escribir deja memorias que leen los que no son de su sangre', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { pa, foe } = family(sim), s = sim.sett(pa.set)!; s.lore = []; pa.skills[S.LORE] = 80; pa.born = sim.tick - TPY * 50; remember(sim, pa, 'cautiverio', { a: foe }); for (let i = 0; i < 80 && !s.lore.length; i++) memoirs(sim, pa, s); expect(s.lore[0]).toMatchObject({ k: 'cautiverio', o: pa.id }); expect(s.lore[0].via).toContain('memorias escritas'); memoirs(sim, pa, s); expect(s.lore).toHaveLength(1);
  const far = grown(sim).find((p) => p !== pa && p !== foe)!; far.mem = []; far.mother = far.father = 0; for (let i = 0; i < 20 && !far.mem.length; i++) heirloom(sim, far); expect(far.mem[0].via).toContain('memorias'); enshrine(s, { ...s.lore[0] }); expect(s.lore).toHaveLength(1);
});
test('la adultez trae los rencores sólo de padres que alcanzaron a contarlos', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim); sim.st.tick += TPY * 20; pa.rel = [{ id: foe.id, v: -90 }]; const near = child(sim, ma, pa, 16), late = child(sim, ma, pa, 16); pa.dead = Math.max(1, late.born); near.rel = []; late.rel = []; comeOfAge(sim, late); expect(late.rel.find((r) => r.id === foe.id)).toBeUndefined(); pa.dead = 0; comeOfAge(sim, near); expect(near.rel.find((r) => r.id === foe.id)!.v).toBeLessThan(-30);
});
test('los desastres del cielo y las ayudas de quien juega también se recuerdan', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { pa } = family(sim); pa.traits.push('inmortal'); castPower(sim, 'rayo', pa.x, pa.y, 1); expect(pa.mem.some((m) => m.k === 'desastre' && /rayo/.test(m.s))).toBe(true); pa.hp = 10; castPower(sim, 'curacion', pa.x, pa.y, 2); expect(pa.mem.some((m) => m.k === 'milagro')).toBe(true);
});
test('las órdenes sobre la memoria se validan y se ven en la ficha', () => {
  const sim = legalCase('aldea', 3); run(sim, 1); const { ma, pa, foe } = family(sim), go = (c: object) => { sim.send({ k: 'mente', id: pa.id, ...c } as never); sim.flush(); }; go({ op: 'recordar', v: 'agravio', n: foe.id }); expect(pa.mem[0]).toMatchObject({ k: 'agravio', a: foe.id }); expect(mindLock(sim, { k: 'mente', op: 'recordar', id: pa.id, v: 'sangre', n: foe.id })).not.toBe(''); expect(mindLock(sim, { k: 'mente', op: 'olvidar', id: pa.id, n: 9 })).not.toBe('');
  go({ op: 'meta', v: 'venganza', n: foe.id }); expect(pa.goal).toMatchObject({ k: 'venganza', a: foe.id }); const html = (['resumen', 'historia'] as const).map((t) => inspect(sim, { kind: 'persona', id: pa.id } as never, 'resumen', undefined as never, t)).join(''); expect(html).toContain('Vengarse de'); expect(html).toContain('Fue víctima de un robo'); go({ op: 'perdonar', n: 0 }); expect(pa.goal).toBeNull(); expect(pa.mem[0].e).toBeGreaterThan(-25);
  go({ op: 'meta', v: 'familia' }); expect(pa.goal!.k).toBe('familia'); go({ op: 'soltar' }); expect(pa.goal).toBeNull(); go({ op: 'contar', n: ma.id }); expect(ma.mem[0]).toMatchObject({ k: 'agravio', o: pa.id, g: 1 }); go({ op: 'olvidar', n: 0 }); expect(pa.mem).toHaveLength(0); expect(mindLock(sim, { k: 'mente', op: 'meta', id: pa.id, v: 'libertad' })).not.toBe('');
});
test('una vida entera de recuerdos se guarda igual, y las partidas viejas abren', () => {
  const sim = legalCase('aldea', 5); run(sim, TPY * 14); sound(sim); const l = sim.st.people.filter((p) => sim.adult(p)); expect(l.filter((p) => p.mem.length).length).toBeGreaterThan(l.length * 0.6); expect(l.some((p) => p.goal)).toBe(true); for (const p of sim.st.people) { expect(p.mem.length).toBeLessThanOrEqual(CAP); for (const m of p.mem) { expect(m.w).toBeGreaterThanOrEqual(0); expect(m.w).toBeLessThanOrEqual(100); expect(told(m, m.o === p.id)).not.toMatch(/undefined|NaN| {2}/); } }
  for (const g of sim.st.graves) expect(g.mem.length).toBeLessThanOrEqual(5); const b = fromText(toText(sim)); run(sim, 200); run(b, 200); expect(toText(b)).toBe(toText(sim));
  const o = JSON.parse(JSON.stringify(sim.st)); o.version = 18; for (const s of o.settlements) delete s.lore; for (const p of [...o.people, ...o.graves]) { delete p.mem; delete p.goal; delete p.aims; } const n = migrate(o as never); expect(n.version).toBe(VERSION); expect(n.people.every((p) => Array.isArray(p.mem) && p.goal === null)).toBe(true); expect(n.settlements.every((s) => Array.isArray(s.lore))).toBe(true);
});
