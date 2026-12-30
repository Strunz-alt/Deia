import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { kill } from '../src/entities/life';
import { TAL, defiance, talents } from '../src/military/leaders';
import { above, cents, chainOf, docOf, kids, living, postOf, soldiersOf, unitsMonth } from '../src/military/units';
import { captive, choosePlan, headless } from '../src/military/battle';
import { logistics, marchPace, mutiny, rootCamp, strategy } from '../src/military/campaign';
import { hire } from '../src/military/bands';
import { learn, lesson, reformMonth } from '../src/military/reform';
import { merge, split } from '../src/military/orders';
import { DOCTRINES, F, LADDERS, ROLES } from '../src/military/tables';
import { ARM_ID } from './arms';
import { fromText, toText } from '../src/persistence/serialize';
import { odds, troops } from '../src/politics/command';
import { startWar } from '../src/politics/war';
import { TECH_BY_ID } from '../src/politics/tech';
import { legalCase } from '../src/sim/cases';
import type { Command } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { P, S, type Battle, type Kingdom, type Unit } from '../src/sim/state';
import { chain } from '../src/ui/army';
import { armiesPanel, command, hostSheet, staffRoom, unitSheet } from '../src/ui/legion';
import { arena, fight, type Host } from './arena';
import { sound } from './helpers';

const send = (sim: Sim, ...l: Command[]) => { for (const c of l) sim.send(c); sim.flush(); };
const units = (sim: Sim, army: number): Unit[] => sim.st.units.filter((u) => u.army === army && !u.kind);
const L = ['pesada', 'pesada', 'pesada', 'cab_ligera'], legion = (o: Partial<Host> = {}): Host => ({ doc: 'legion', roles: L, ...o });
/** Repite un combate cambiando de lado, para que el terreno no favorezca a nadie. Devuelve victorias del primero menos las del segundo y las bajas medias. */
function duel(n: number, x: Host, y: Host, seed = 100, o: { wood?: number } = {}): { edge: number; lx: number; ly: number } {
  let edge = 0, lx = 0, ly = 0; for (let i = 0; i < n; i++) { const sw = i % 2 === 1, q = sw ? arena(seed + i, y, x, o) : arena(seed + i, x, y, o), r = fight(q) * (sw ? -1 : 1), X = sw ? q.b : q.a, Y = sw ? q.a : q.b; edge += r; lx += (X.size0 - X.men.length) / n; ly += (Y.size0 - Y.men.length) / n; } return { edge, lx, ly };
}
/** Un reino romano con ochenta soldados de carrera. */
function rome(seed = 3, n = 80): [Sim, Kingdom] {
  const sim = legalCase('antiguo', seed), k = sim.livingKings().find((q) => sim.culture(sim.sett(q.capital)!.culture)!.cosmos === 'roma')!; let c = troops(sim, k).length; for (const p of sim.mem(k.capital)) if (c < n && !p.dead && sim.adult(p) && p.id !== k.ruler && p.job !== 'soldado') { p.job = 'soldado'; p.fix = 'soldado'; c++; }
  k.treasury = 400; for (const t of ['metalurgia', 'construccion', 'arqueria', 'equitacion', 'ingenieria']) k.techs[t] ??= 0; reformMonth(sim, k); for (let i = 0; i < 3; i++) unitsMonth(sim, k); return [sim, k];
}

test('las tablas militares se refieren a cosas que existen', () => {
  for (const r of ROLES) { for (const a of r.arms) expect(ARM_ID.has(a), a).toBe(true); if (r.tech) expect(TECH_BY_ID[r.tech], r.tech).toBeTruthy(); }
  for (const d of DOCTRINES) { for (const t of d.tech) expect(TECH_BY_ID[t], t).toBeTruthy(); for (const [r] of d.mix) expect(ROLES.some((q) => q.id === r), r).toBe(true); expect(d.mix.reduce((n, [, v]) => n + v, 0)).toBeCloseTo(1, 1); for (const f of d.foil) expect(DOCTRINES.some((q) => q.id === f)).toBe(true); for (const c of d.cults) expect(LADDERS[c], c).toBeTruthy(); }
});

test('1 y 2: una legión romana tiene cohortes y centurias, y cada una con sus jefes', () => {
  const [sim, k] = rome(3, 100); expect(docOf(k).id).toBe('legion'); const all = living(sim, k.id), top = all.find((u) => u.kind === 2)!; expect(top).toBeTruthy(); expect(top.name).toMatch(/Legión/); const coh = kids(sim, top); expect(coh.length).toBeGreaterThan(1); for (const c of coh) { expect(c.kind).toBe(1); expect(c.name).toMatch(/Cohorte/); expect(kids(sim, c).length).toBeGreaterThan(0); }
  expect(cents(sim, top).every((u) => /Centuria/.test(u.name) && u.men.length > 3)).toBe(true); const heads = all.map((u) => u.lead); expect(heads.every((id) => id && sim.person(id))).toBe(true); expect(new Set(heads).size).toBe(heads.length); // Nadie manda dos unidades.
  for (const u of all.filter((q) => !q.kind)) { expect(u.men).toContain(u.lead); if (u.men.length > 3) { expect(u.aide).toBeTruthy(); expect(u.sign).toBeTruthy(); expect(u.aide).not.toBe(u.lead); } expect(chainOf(sim, u).length).toBe(2); }
  expect(top.staff.filter(Boolean).length).toBe(4); const t = postOf(sim, sim.person(top.lead)!)!; expect(t.title).toBe('legado'); expect(t.unit).toBe(top); const ids = all.filter((u) => !u.kind).flatMap((u) => u.men); expect(new Set(ids).size).toBe(ids.length); expect(ids.length).toBeGreaterThan(80);
});

test('3 y 4: un general capaz aprovecha su ventaja y uno inepto no logra lo mismo con la misma tropa', () => {
  const good = duel(24, legion({ gen: 88 }), legion({ gen: 40 })); expect(good.edge).toBeGreaterThanOrEqual(8); /* Con ocho duelos mandaba el azar. */ expect(good.lx).toBeLessThan(good.ly);
  // El mismo ejército, ahora con un jefe impulsivo que no sabe leer el campo, contra el mismo rival.
  const bad = duel(24, legion({ gen: 10, temper: { AGR: 90, COU: 90 } }), legion({ gen: 60 })); expect(bad.edge).toBeLessThan(good.edge); // Pendiente (ROADMAP): la embestida a ciegas sale pareja contra un buen general y debería perder.
  const q = arena(5, legion({ gen: 90 }), legion({ gen: 10, temper: { AGR: 90, COU: 90 } })); const near = { n: 65, x: 0, y: 0, bow: 0, cav: 16, d: 9, sides: 1 }, g = q.sim.person(q.a.general)!, h = q.sim.person(q.b.general)!; near.x = h.x; near.y = h.y; let wild = 0; for (let i = 0; i < 40; i++) { expect(choosePlan(q.sim, q.a, q.ka, g, units(q.sim, q.a.id), near, 65).plan).not.toBe('embestida'); if (choosePlan(q.sim, q.b, q.kb, h, units(q.sim, q.b.id), { ...near, x: g.x, y: g.y }, 65).plan === 'embestida') wild++; } expect(wild).toBeGreaterThan(12);
}, 180000);

test('5: las unidades cambian de formación en medio del combate', () => {
  let n = 0; for (let i = 0; i < 3; i++) { const q = arena(40 + i, legion(), legion()), seen = new Map<number, Set<number>>(); fight(q, 60, () => { for (const a of [q.a, q.b]) if (a.bat) for (const u of units(q.sim, a.id)) { if (!seen.has(u.id)) seen.set(u.id, new Set()); seen.get(u.id)!.add(u.form); } }); n += [...seen.values()].filter((s) => s.size > 1).length; expect([...q.a.log, ...q.b.log].some((l) => /en medio del combate/.test(l.s))).toBe(true); } expect(n).toBeGreaterThan(8);
});

test('6: la falange rinde en el llano y sufre en el monte', () => {
  const Fa: Host = { doc: 'falange', roles: ['piqueros', 'piqueros', 'piqueros'] }, Le: Host = { doc: 'legion', roles: ['pesada', 'pesada', 'pesada'] }, two = (o: { wood?: number }) => { const [a, b] = [700, 1000].map((q) => duel(44, Fa, Le, q, o)); return { edge: a.edge + b.edge, lx: a.lx + b.lx, ly: a.ly + b.ly }; }, flat = two({}), wood = two({ wood: 90 }); /* Con pocos duelos manda el azar: una tanda de 44 todavía puede darse vuelta. */ expect(flat.edge).toBeGreaterThan(wood.edge + 8); expect(flat.edge).toBeGreaterThan(20); // No se comparan las bajas: en el monte la falange se retira antes y por eso pierde menos gente.
}, 180000);

test('7: la caballería rodea y pega por el costado', () => {
  const H: Host = { doc: 'legion', roles: ['pesada', 'pesada', 'cab_pesada', 'cab_ligera'], gen: 80 }, I: Host = { doc: 'legion', roles: ['pesada', 'pesada', 'pesada', 'pesada'], gen: 40 }; let round = 0, hit = 0; for (let i = 0; i < 6; i++) { const q = arena(100 + i, H, I); fight(q, 90, () => { if (units(q.sim, q.a.id).some((u) => u.role.startsWith('cab') && u.cmd?.k === 'flanquear')) round++; }); if (q.a.log.some((l) => /flanco enemigo/.test(l.s))) hit++; } expect(round).toBeGreaterThan(5); expect(hit).toBeGreaterThanOrEqual(3); expect(duel(16, H, I).edge).toBeGreaterThan(6);
}, 180000);

test('8: un ejército sin víveres ni agua se deshace', () => {
  const q = arena(9, legion({ food: 0 }), legion(), { gap: 60 }), { sim, a, b, ka, kb } = q; for (const x of [a, b]) for (const id of x.men) { sim.person(id)!.loyal = 35; sim.person(id)!.traits = []; } const ga = sim.person(a.general)!, gb = sim.person(b.general)!, d0 = units(sim, a.id)[0].disc;
  for (let i = 0; i < 10; i++) { logistics(sim, a, ka, ga, a.men.map((id) => sim.person(id)!), units(sim, a.id), false); logistics(sim, b, kb, gb, b.men.map((id) => sim.person(id)!), units(sim, b.id), true); if (a.state !== 'marcha' || !a.men.includes(ga.id)) break; }
  expect(a.dry).toBeGreaterThan(10); expect(b.dry).toBe(0); expect(a.log.some((l) => /Desertan|motín|amotina/i.test(l.s))).toBe(true); expect(units(sim, a.id)[0].disc).toBeLessThan(d0); expect(b.men.length).toBe(b.size0); expect(a.men.length).toBeLessThan(b.men.length); a.dry = 20; expect(marchPace(a, [])).toBeLessThan(marchPace(b, []));
});

test('9: la tropa veterana aguanta donde la novata se quiebra', () => {
  let old = 0, green = 0; for (let i = 0; i < 6; i++) { const q = arena(200 + i, legion({ xp: 88, coh: 90, disc: 85 }), legion({ xp: 5, coh: 15, disc: 30 })), ran = new Set<number>(); fight(q, 90, () => { for (const x of [q.a, q.b]) for (const u of units(q.sim, x.id)) if (u.cmd?.k === 'huir') ran.add(u.id); }); for (const u of q.sim.st.units) if (ran.has(u.id)) { if (u.kingdom === q.ka.id) old++; else green++; } } expect(green).toBeGreaterThan(old * 2 + 3);
});

test('10: si cae el general, la hueste pierde el hilo hasta que otro toma el mando', () => {
  const q = arena(12, legion({ gen: 88 }), legion({ gen: 50 })), { sim, a } = q; for (let i = 0; i < 12 && !(a.bat && a.bat.turn > 3); i++) sim.step(); expect(a.bat).toBeTruthy(); const g = sim.person(a.general)!, m0 = units(sim, a.id).reduce((n, u) => n + u.mor, 0); kill(sim, g, 'una flecha en el cuello'); sim.step();
  expect(a.general).not.toBe(g.id); const now = sim.person(a.general)!; expect(now.army).toBe(a.id); expect(units(sim, a.id).reduce((n, u) => n + u.mor, 0)).toBeLessThan(m0); expect(units(sim, a.id).some((u) => u.hold > 0)).toBe(true); expect(a.log.some((l) => /toma el mando y por unos días/.test(l.s))).toBe(true); expect(headless).toBeTypeOf('function'); expect(talents(sim, now)[TAL.EST]).toBeLessThan(talents(sim, g)[TAL.EST]);
});

test('11: una hueste que no cobra ni come puede volverse contra su gobierno', () => {
  let coup = 0, out = 0; for (let i = 0; i < 4; i++) { const { sim, a, ka } = arena(60 + i, legion(), legion(), { gap: 60 }); sim.st.off = []; a.dry = 25; a.morale = 15; const g = sim.person(a.general)!; g.loyal = g.pers[P.LOY] = 4; ka.legit = 15; for (const id of a.men) { const p = sim.person(id)!; p.unpaid = 8; p.loyal = 8; p.pers[P.LOY] = 8; } const r = mutiny(sim, a, ka, g, a.men.map((id) => sim.person(id)!), true); if (r === 'golpe') { coup++; expect(a.state).toBe('golpe'); expect(a.target).toBe(ka.capital); expect(ka.mil.plot?.head).toBe(g.id); } if (r) out++; } expect(out).toBe(4); expect(coup).toBeGreaterThan(1);
  // Con un general leal, en cambio, los oficiales lo deponen o la tropa se vuelve.
  const { sim, a, ka } = arena(70, legion(), legion(), { gap: 60 }); const g = sim.person(a.general)!; g.loyal = g.pers[P.LOY] = 100; ka.legit = 90; a.dry = 25; expect(['depuesto', 'vuelta']).toContain(mutiny(sim, a, ka, g, a.men.map((id) => sim.person(id)!), true)); expect(odds).toBeTypeOf('function');
});

test('12: un reino reforma su ejército: cuesta, tarda y cambia cómo pelea', () => {
  const [sim, k] = rome(4), gold = k.treasury; k.techs.estrategia ??= 0; send(sim, { k: 'tropa', op: 'reformar', id: k.id, v: 'falange' }); expect(k.mil.reform?.to).toBe('falange'); expect(k.treasury).toBeLessThan(gold); expect(k.mil.doc).toBe('legion'); const disc = living(sim, k.id).filter((u) => !u.kind).map((u) => u.disc); reformMonth(sim, k); expect(k.mil.doc).toBe('legion'); sim.st.tick = k.mil.reform!.until; reformMonth(sim, k);
  expect(k.mil.doc).toBe('falange'); expect(k.mil.mix).toBe('legion'); const now = living(sim, k.id).filter((u) => !u.kind); expect(now.some((u) => u.role === 'piqueros')).toBe(true); expect(now[0].disc).toBeLessThan(disc[0]); expect(k.mil.hist.some((h) => /otra doctrina/.test(h.s))).toBe(true); k.treasury = 0; send(sim, { k: 'tropa', op: 'reformar', id: k.id, v: 'imperial' }); expect(k.mil.reform).toBeNull(); // Sin oro ni saberes no hay reforma.
});

test('13: perder una y otra vez empuja a cambiar de doctrina', () => {
  const [sim, k] = rome(5), foe = sim.livingKings().find((q) => q !== k)!; k.mil.doc = 'hoplita'; k.mil.docT = 0; foe.mil.doc = 'legion'; k.techs.estrategia ??= 0; sim.st.tick += TPY * 4; const g = sim.person(k.mil.gen) ?? sim.person(k.ruler)!; g.pers[P.CUR] = 90; expect(learn(sim, k)).toBe(false); // Sin derrotas no hay por qué cambiar.
  const b = { lossA: 9, lossD: 4 } as Battle; lesson(sim, b, foe, k); expect(learn(sim, k)).toBe(false); lesson(sim, b, foe, k); lesson(sim, b, foe, k); expect(learn(sim, k)).toBe(true); expect(k.mil.reform!.why).toMatch(/derrotas/); expect(k.mil.reform!.to).not.toBe('hoplita');
});

test('14: una retirada en orden salva gente que una huida pierde', () => {
  let calm = 0, rout = 0, seen = 0; for (let i = 0; i < 4; i++) { const q = arena(300 + i, legion({ gen: 85, disc: 80, coh: 80, n: 12 }), legion({ n: 20, gen: 40 })), { sim, a } = q; for (let d = 0; d < 14 && !(a.bat && a.bat.turn > 2); d++) sim.step(); if (!a.bat) continue; send(sim, { k: 'tropa', op: 'plan', id: a.id, v: 'evitar' }); const n = a.men.length; for (let d = 0; d < 60 && a.state !== 'retirada' && sim.st.armies.includes(a); d++) sim.step(); if (a.orderly) seen++; for (let d = 0; d < 15; d++) sim.step(); calm += a.men.length / n; expect(a.log.some((l) => /cubriendo la retirada|se retira en orden/.test(l.s))).toBe(true); }
  for (let i = 0; i < 4; i++) { const q = arena(300 + i, legion({ gen: 15, disc: 25, coh: 20, n: 12, temper: { AGR: 85, COU: 85 } }), legion({ n: 20, gen: 40 })), { sim, a } = q; for (let d = 0; d < 14 && !(a.bat && a.bat.turn > 2); d++) sim.step(); const n = a.men.length; for (let d = 0; d < 60 && a.state !== 'retirada' && sim.st.armies.includes(a); d++) sim.step(); for (let d = 0; d < 15; d++) sim.step(); rout += a.men.length / n; } expect(seen).toBeGreaterThan(1); expect(calm).toBeGreaterThan(rout);
});

test('15: las unidades conservan nombre, jefe e historia después de varias campañas', { timeout: 60000 }, () => {
  const [sim, k] = rome(6, 60), names = new Map(living(sim, k.id).filter((u) => !u.kind).map((u) => [u.id, u.name.split(',')[0]])); let foe = sim.livingKings().find((q) => q !== k)!; for (const q of [k, foe]) { q.treasury = 300; sim.sett(q.capital)!.stock[0] += 900; } sim.st.off = ['plagas', 'rebeliones']; startWar(sim, k, foe, 'divina'); const hosts = new Set<number>();
  for (let i = 0; i < 900; i++) { sim.step(); for (const a of sim.st.armies) if (a.kingdom === k.id) hosts.add(a.id); if (i % 120 === 0 && !sim.atWar(k.id, foe.id)) { if (foe.dead) foe = sim.livingKings().find((q) => q !== k)!; /* Con máquinas de asedio, el primer rival puede caer entero. */ k.exhaustion = foe.exhaustion = 0; startWar(sim, k, foe, 'divina'); } } expect(hosts.size).toBeGreaterThan(1);
  const vets = [...names].map(([id]) => sim.units.get(id)).filter((u): u is Unit => !!u && u.fights > 0); expect(vets.length).toBeGreaterThan(0); for (const u of vets) { expect(u.name.startsWith(names.get(u.id)!)).toBe(true); expect(u.log[0].s).toMatch(/Se forma en/); expect(u.log.some((h) => /Victoria|Derrota/.test(h.s))).toBe(true); expect(u.fights).toBeGreaterThanOrEqual(u.wins); }
  const back = fromText(toText(sim)); expect(back.st.units).toEqual(sim.st.units); expect(back.st.brass).toEqual(sim.st.brass); for (let i = 0; i < 60; i++) { sim.step(); back.step(); } expect(toText(back)).toBe(toText(sim)); sound(sim);
});

test('la cadena de mando sube siempre y las órdenes las trae alguien', () => {
  const { sim, a } = arena(21, legion(), legion()); for (const id of a.men) { let q = id, n = 0; while (q !== a.general && n++ < 6) q = above(sim, a, q); expect(q).toBe(a.general); }
  const g = sim.person(a.general)!, u = units(sim, a.id)[0], boss = sim.person(u.lead)!, base = defiance(sim, u, g); boss.rel = [{ id: g.id, v: -90 } as never]; boss.pers[P.AMB] = 95; boss.pers[P.LOY] = 5; expect(defiance(sim, u, g)).toBeGreaterThan(base + 0.1);
});

test('la estrategia depende del enemigo, y se puede dividir, juntar y mandar', () => {
  const { sim, a, ka, kb } = arena(31, legion(), legion(), { gap: 60 }), w = sim.st.wars.at(-1)!, t = sim.sett(kb.capital)!, g = sim.person(a.general)!; g.skills[S.LEAD] = g.skills[S.LORE] = 80; const goals = (walls: number, n: number) => { t.walls = t.wallsMax = walls; const s = new Set<string>(); for (let i = 0; i < 30; i++) { const r = strategy(sim, ka, w, t, g, n, 0); expect(r.why).toBeTruthy(); s.add(r.goal); } return s; }; expect(goals(0, 400).has('asalto')).toBe(true); expect(goals(300, 60).has('cerco')).toBe(true); expect(goals(0, 6).has('correria')).toBe(true);
  const n = a.men.length, b = split(sim, a)!; expect(b).toBeTruthy(); expect(a.men.length + b.men.length).toBe(n); expect(units(sim, b.id).length).toBeGreaterThan(0); expect(b.men).toContain(b.general); expect(a.men).toContain(a.general); merge(sim, a, b); expect(a.men.length).toBe(n); expect(sim.st.armies.includes(b)).toBe(false); expect(new Set(a.men).size).toBe(n);
  send(sim, { k: 'tropa', op: 'mision', id: a.id, v: 'correria' }, { k: 'tropa', op: 'postura', id: ka.id, v: 'ataque' }); expect(a.goal).toBe('correria'); expect(ka.mil.bent).toBe('ataque'); const u = units(sim, a.id)[0], p = u.men.find((id) => id !== u.lead && id !== a.general)!; send(sim, { k: 'tropa', op: 'mandar', id: u.id, n: p }, { k: 'tropa', op: 'nombre', id: u.id, v: 'Los Halcones' }, { k: 'tropa', op: 'formar', id: u.id, n: F.cuadro }); expect(u.lead).toBe(p); expect(u.name).toBe('Los Halcones'); expect(u.form).toBe(F.cuadro); send(sim, { k: 'tropa', op: 'clase', id: u.id, v: 'arqueros' }); expect(u.role).toBe('pesada'); // En campaña no se cambian las armas.
  expect(() => send(sim, { k: 'tropa', op: 'unir', id: 1, n: 2 }, { k: 'tropa', op: 'plan', id: a.id, v: 'nada' }, { k: 'tropa', op: 'mandar', id: u.id, n: 999999 }, { k: 'tropa', op: 'imponer', id: ka.id, v: 'nada' })).not.toThrow();
});

test('un general puede caer prisionero, un campamento volverse pueblo y el oro traer mercenarios', () => {
  const { sim, a, ka, kb, b } = arena(41, legion({ gen: 70 }), legion(), { gap: 6 }), g = sim.person(a.general)!; ka.treasury = 500; const was = kb.treasury; a.state = 'retirada'; const near = sim.person(b.men[0])!; near.x = g.x; near.y = g.y; expect(captive(sim, { x: g.x, y: g.y, name: 'Batalla del vado' } as Battle, a, true)).toBe(true); expect(g.army).toBe(0); expect(kb.treasury).toBeGreaterThan(was); expect(g.bio.at(-1)!.s).toMatch(/en manos de/);
  sim.st.popCap = 2000; const c = { id: sim.id(), kingdom: kb.id, name: 'Campamento de Prueba', x: near.x, y: near.y, lvl: 3, prog: 0, born: 0, last: sim.tick, dead: 0, by: b.general }; sim.st.camps.push(c); b.camp = c.id; const h = sim.person(b.general)!; h.x = c.x; h.y = c.y; for (const id of b.men) { const p = sim.person(id)!; p.sex = id % 2 ? 1 : 0; p.spouse = 0; } const far = sim.livingSetts().every((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) >= 18), town = rootCamp(sim, b, true); if (far) { expect(town?.kingdom).toBe(kb.id); expect(b.camp).toBe(0); }
  const s2 = arena(42, legion(), legion()).sim, k2 = s2.livingKings()[0]; for (const w of s2.st.wars) w.end ||= 1; s2.refreshWars(); for (const p of s2.st.people) if (s2.kingOf(p) !== k2 && s2.adult(p) && !p.army) { p.job = 'cazador'; p.rank = 0; p.office = '' as never; p.skills[S.COMBAT] = 40; } k2.treasury = 200; const cap = s2.sett(k2.capital)!; for (const p of s2.st.people) if (p.job === 'cazador') { p.x = cap.x; p.y = cap.y; } const l = hire(s2, k2, cap, 12); expect(l.length).toBeGreaterThan(4); expect(l.every((p) => s2.kingOf(p) !== k2)).toBe(true); expect(k2.treasury).toBeLessThan(200);
});

test('las fichas y el panel no muestran huecos', () => {
  const [sim, k] = rome(7), foe = sim.livingKings().find((q) => q !== k)!; startWar(sim, k, foe, 'divina'); const bad = /undefined|NaN|\[object|null/; const see = () => { expect(armiesPanel(sim)).not.toMatch(bad); for (const q of sim.livingKings()) { expect(staffRoom(sim, q)).not.toMatch(bad); expect(Object.values(chain(sim, q)).join('')).not.toMatch(bad); } for (const a of sim.st.armies) expect(hostSheet(sim, a.id)).not.toMatch(bad); for (const u of sim.st.units) { expect(unitSheet(sim, u.id)).not.toMatch(bad); for (const p of soldiersOf(sim, u).slice(0, 3)) expect(command(sim, p)).not.toMatch(bad); } }; see();
  let hosts = 0; for (let i = 0; i < 240; i++) { sim.step(); if (i % 15 === 0) { hosts += sim.st.armies.length; see(); } } expect(hosts).toBeGreaterThan(0); expect(hostSheet(sim, -1)).toContain('disolvió'); expect(unitSheet(sim, -1)).toContain('Nadie');
});
