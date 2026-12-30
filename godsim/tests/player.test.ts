import { prebuilt } from '../src/economy/buildings';
import { describe, expect, it } from 'vitest';
import { ASSIGNABLE, setJob } from '../src/economy/labor';
import { convert } from '../src/entities/life';
import { TPY } from '../src/core/calendar';
import { LAW } from '../src/law/catalog';
import { openCase } from '../src/law/crime';
import { inst } from '../src/law/institutions';
import { allowed } from '../src/law/legal';
import { propose } from '../src/law/reform';
import { M } from '../src/myth/bestiary';
import { spawnCreature } from '../src/myth/creatures';
import { fromText, toText } from '../src/persistence/serialize';
import { actionsFor, lockOf, shelf } from '../src/player/actions';
import { choices, explain } from '../src/player/ballots';
import type { PlayerCommand } from '../src/player/types';
import { startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, S, type Job, type Person } from '../src/sim/state';
import { furnish, run, sound } from './helpers';

const go = (sim: Sim, c: PlayerCommand) => { sim.send(c); sim.flush(); };
const last = (sim: Sim) => sim.st.player!.log.at(-1)!;
const said = (sim: Sim, re: RegExp) => sim.st.player!.log.some((l) => re.test(l.s));
const free = (sim: Sim, job?: Job): Person => sim.st.people.find((p) => !p.dead && sim.adult(p) && !p.army && !p.party && !p.exp && !p.office && !p.master && !p.preg && p.jail <= sim.tick && p.set === sim.livingSetts()[0].id && sim.kingOf(p)!.ruler !== p.id && !p.title && (!job || p.job === job))!;
const heal = (p: Person) => { p.hp = Math.max(p.hp, 90); p.hunger = p.thirst = 0; p.energy = 100; p.sick = 0; };
const as = (sim: Sim, job: Job): Person => { go(sim, { k: 'jugar', id: 0 }); const p = free(sim, job) ?? free(sim); if (p.job !== job) setJob(sim, p, job); heal(p); if (job === 'hechicero') { p.magic = 'fuego'; p.gift = p.mana = 90; } if (job === 'sacerdote' && !p.religion) convert(sim, p, sim.st.religions[0].id); go(sim, { k: 'jugar', id: p.id }); return p; };

describe('jugar con un personaje', () => {
  const sim = legalCase('ciudad', 5); furnish(sim); for (const t of ['taller', 'horno', 'herreria', 'aserradero', 'molino'] as const) prebuilt(sim, sim.livingSetts()[0], t, 1);
  it('comerciar: elige destino y mercadería, y viaja', () => {
    const w = legalCase('republica', 5), p = as(w, 'comerciante'), a = actionsFor(w, p).find((q) => q.id === 'comerciar')!, o = a.pick!(w, p); expect(o.length).toBeGreaterThan(0); go(w, { k: 'actuar', a: a.id, v: o[0].v }); expect(last(w).ok, last(w).s).toBe(true); const x = p.x, y = p.y; run(w, 30); expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(5);
  });
  it.each(ASSIGNABLE.filter((j) => j !== 'aventurero' && j !== 'comerciante'))('el oficio de %s tiene acciones propias que funcionan', (job) => {
    if (job === 'agricultor') sim.livingSetts()[0].fields.forEach((i) => { sim.w.crop[i] = 220; });
    if (job === 'cocinero') { const s = sim.livingSetts()[0]; for (const [r, n] of [[R.FOOD, 900], [R.WOOD, 60]]) s.stock[r] = Math.max(s.stock[r], n); s.stock[R.BREAD] = Math.min(s.stock[R.BREAD], 1); } // Las pruebas anteriores corren meses y el pueblo come.
    if (job === 'artesano') { const s = sim.livingSetts()[0]; for (const r of [R.WOOL, R.LEATHER]) s.stock[r] = Math.max(s.stock[r], 8); } // Los insumos dependen del rebaño que haya tocado.
    const p = as(sim, job); expect(sim.st.player!.id).toBe(p.id); const list = actionsFor(sim, p).filter((a) => shelf(a) === 'oficio' && !a.aim); expect(list.length).toBeGreaterThan(0);
    let ok = 0; const why: string[] = []; for (const a of list) {
      if (!a.show(sim, p)) { why.push(`${a.id}: ya no corresponde`); continue; } const lock = lockOf(sim, p, a); if (lock) { why.push(`${a.id}: ${lock}`); continue; } const o = a.pick?.(sim, p); if (o && !o.some((q) => !q.off)) { why.push(`${a.id}: sin opciones (${o.map((q) => q.off).join(", ")})`); continue; }
      const n = sim.st.player!.n; go(sim, { k: 'actuar', a: a.id, v: o?.find((q) => !q.off)?.v }); expect(sim.st.player!.n, `${a.id}: ${p.dead ? 'murió' : ''} ${p.army} ${p.party} ${p.job} ${p.jail > sim.tick} ${p.held > sim.tick}`).toBeGreaterThan(n); if (last(sim).ok) { ok++; run(sim, 25); heal(p); } else why.push(`${a.id}: ${last(sim).s}`);
    } expect(ok, why.join('\n')).toBeGreaterThan(0); sound(sim);
  }, 60000);
  it('trabajar rinde de verdad: talar deja madera en el depósito', () => {
    const p = as(sim, 'leñador'), s = sim.sett(p.set)!; s.stock[R.WOOD] = 0; const xp = p.xp['leñador'] ?? 0; go(sim, { k: 'actuar', a: 'talar' }); expect(last(sim).ok, last(sim).s).toBe(true); run(sim, 90); expect(p.dead).toBeFalsy(); expect((p.xp['leñador'] ?? 0) > xp || p.carryN > 0).toBe(true);
  });
  it('el teclado mueve, y al soltar se queda quieto', () => {
    const p = as(sim, 'investigador'); let moved = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x, y = p.y; go(sim, { k: 'andar', dx, dy }); run(sim, 6); if (p.x !== x || p.y !== y) moved = true; } expect(moved).toBe(true);
    go(sim, { k: 'andar', dx: 0, dy: 0 }); heal(p); const x = p.x, y = p.y; run(sim, 12); expect([p.x, p.y]).toEqual([x, y]); go(sim, { k: 'piloto', on: true }); /* se mira cada día: al cabo de sesenta puede estar justo de vuelta */ let went = false; for (let i = 0; i < 60; i++) { run(sim, 1); went ||= p.x !== x || p.y !== y || !!p.task; } expect(went).toBe(true); go(sim, { k: 'jugar', id: 0 }); expect(sim.st.player).toBeNull();
  });
  it('predicar junta gente y convierte; rezar da fervor', () => {
    const p = as(sim, 'sacerdote'), s = sim.sett(p.set)!; const r = p.religion; for (const q of sim.mem(s.id)) if (q !== p && q.id % 2) { q.religion = 0; q.hunger = q.thirst = 0; } p.x = s.x; p.y = s.y; p.skills[S.LEAD] = 80; const n = () => sim.mem(s.id).filter((q) => q.religion === r).length;
    const calm = (n: number) => { for (let i = 0; i < n; i++) { s.alarm = -99; run(sim, 1); } }; go(sim, { k: 'actuar', a: 'orar' }); calm(9); expect(sim.st.player!.fervor).toBeGreaterThan(8); const b = n(); for (const c of Object.keys(sim.st.player!.cds)) delete sim.st.player!.cds[c]; go(sim, { k: 'actuar', a: 'predicar' }); calm(13); expect(said(sim, /Te escucharon/), last(sim).s).toBe(true); expect(n()).toBeGreaterThan(b);
  });
  it('atacar a un vecino es delito', () => {
    const p = as(sim, 'herrero'), q = sim.mem(p.set).find((o) => o !== p && sim.adult(o) && !o.army && o.jail <= sim.tick)!; q.x = p.x; q.y = p.y; q.task = null; q.path = null; const n = sim.st.cases.length; go(sim, { k: 'actuar', a: 'atacar', id: q.id, on: 'persona', x: q.x, y: q.y }); for (let i = 0; i < 80 && !sim.st.cases.slice(n).some((c) => c.author === p.id); i++) { heal(p); run(sim, 1); } expect(sim.st.cases.length).toBeGreaterThan(n); expect(sim.st.cases.some((c) => c.author === p.id), JSON.stringify([sim.st.player!.log.slice(-4), sim.st.player!.foe, p.dead, p.jail > sim.tick, q.dead])).toBe(true);
  });
  it('el juez dicta su propia sentencia', () => {
    const sim = legalCase('ciudad', 5); furnish(sim); /* Mundo propio: en el compartido puede venir peleando de la prueba anterior. */ const p = as(sim, 'juez'); p.fix = 'juez'; sim.sett(p.set)!.judges = [p.id]; /* Nombrado: si no, el reparto de oficios lo manda a otra tarea. */ const s = sim.sett(p.set)!, k = sim.king(s.kingdom)!, q = sim.mem(s.id).find((o) => o !== p && !o.dead && sim.adult(o) && !o.army && !o.exp && o.id !== k.ruler)!; const c = openCase(sim, s, k, { crime: 'hurto', author: q.id, suspect: q.id, x: s.x, y: s.y, ev: 95 });
    expect(actionsFor(sim, p).some((a) => a.id === 'juzgar')).toBe(true); go(sim, { k: 'actuar', a: 'juzgar', v: String(c.id) }); expect(last(sim).ok, last(sim).s).toBe(true); for (let i = 0; i < 150 && !sim.st.player!.ballots.some((q) => q.kind === 'juicio'); i++) { heal(p); for (const q of [...sim.st.player!.ballots]) if (q.kind !== 'juicio') go(sim, { k: 'votar', b: q.id, v: 0 }); if (!p.task && !p.fight) go(sim, { k: 'actuar', a: 'juzgar', v: String(c.id) }); /* Una pelea en la calle puede cortar la audiencia. */ sim.step(); } const b = sim.st.player!.ballots.find((q) => q.kind === 'juicio')!; expect(b).toBeTruthy(); expect(explain(sim, b).title).toContain('Hurto');
    go(sim, { k: 'votar', b: b.id, v: -1 }); expect(sim.st.player!.ballots).not.toContain(b); expect(c.stage).not.toBe('juicio'); expect(said(sim, /Absolviste/)).toBe(true);
  });
  it('la partida se guarda y sigue igual con el personaje', () => {
    const p = as(sim, 'pescador'); go(sim, { k: 'actuar', a: 'pescar' }); const b = fromText(toText(sim)); expect(b.st.player!.id).toBe(p.id); run(sim, 40); run(b, 40); /* El orden de los campos opcionales puede variar; lo que dicen, no. */ expect(JSON.parse(toText(b))).toEqual(JSON.parse(toText(sim)));
  });
});

describe('magia apuntada', () => {
  const sim = legalCase('aldea', 9);
  it('cada escuela lanza lo suyo y gasta maná', () => {
    const p = as(sim, 'hechicero'); for (const m of ['fuego', 'hielo', 'vida', 'cielo', 'encanto', 'sombra']) {
      p.magic = m; const l = actionsFor(sim, p).filter((a) => a.mana); expect(l.length).toBeGreaterThan(1); for (const a of l) {
        heal(p); p.hp = 60; p.mana = p.gift = 90; const c = spawnCreature(sim, M.esqueleto, p.x + 2, p.y, { quiet: true })!; c.hp = 9999; const self = a.aim === 'persona'; if (self) { p.weapon = 0; } sim.st.player!.cds = {}; if (a.id === 'rehacer') continue;
        go(sim, { k: 'actuar', a: a.id, x: c.x, y: c.y, id: self ? p.id : c.id, on: self ? 'persona' : 'criatura' }); expect(last(sim).ok, `${a.id}: ${last(sim).s}`).toBe(true); expect(p.mana).toBeCloseTo(90 - a.mana!); if (a.aim === 'blanco' || a.id === 'bola') expect(c.hp).toBeLessThan(9999); sim.st.creatures = [];
      }
    } go(sim, { k: 'actuar', a: 'levantar', x: p.x + 40 > sim.w.w ? 0 : p.x + 40, y: p.y }); expect(last(sim).ok).toBe(false);
  });
});

describe('gobierno y armas', () => {
  it('quien es senador vota las leyes y su voto cuenta', () => {
    const sim = legalCase('republica', 4), k = sim.livingKings()[0]; run(sim, 40); const p = inst(k, 'senado')!.members.map((id) => sim.person(id)!).find((q) => q && !q.dead && q.id !== k.ruler)!; go(sim, { k: 'jugar', id: p.id });
    const id = Object.keys(LAW).find((l) => !k.legal.laws.some((q) => q.id === l) && !k.legal.bills.some((q) => q.law === l) && allowed(sim, k, LAW[l]))!; const bill = propose(sim, k, { law: id, op: 'sancion', by: k.ruler, fac: 'gobernantes', why: 'una prueba' })!; expect(bill.path).toContain('senado');
    for (let i = 0; i < 90 && !sim.st.player!.ballots.some((b) => b.ref === bill.id && b.body === 'senado'); i++) { heal(p); sim.step(); } const b = sim.st.player!.ballots.find((q) => q.ref === bill.id && q.body === 'senado')!; expect(b).toBeTruthy(); expect(choices(sim, b).map((c) => c.v)).toEqual([1, -1, 0]); const x = explain(sim, b); expect(x.text.join(' ')).toContain(LAW[id].desc);
    const twin = fromText(toText(sim)); go(sim, { k: 'votar', b: b.id, v: 1 }); go(twin, { k: 'votar', b: b.id, v: -1 }); const tally = (s: Sim) => { for (let i = 0; i < 40; i++) s.step(); const kk = s.livingKings()[0], q = [...kk.legal.bills, ...kk.legal.done].find((o) => o.id === bill.id)!; return q.votes.find((v) => v.i === 'senado')!; }; const a = tally(sim), c = tally(twin); expect(a.yes - c.yes).toBe(1); expect(c.no - a.no).toBe(1);
    expect(sim.st.player!.log.some((l) => /Senado/.test(l.s) && /Votaste a favor/.test(l.s))).toBe(true);
  }, 60000);
  it('proponer leyes, presentar mociones y mandar el reino', () => {
    const sim = legalCase('republica', 4), k = sim.livingKings()[0]; run(sim, 40); const p = sim.person(k.ruler)!; heal(p); go(sim, { k: 'jugar', id: p.id }); const act = (id: string) => actionsFor(sim, p).find((a) => a.id === id)!; const n = k.legal.bills.length;
    go(sim, { k: 'actuar', a: 'proponer', v: act('proponer').pick!(sim, p).find((o) => !o.off && o.v.startsWith('sancion'))!.v }); expect(last(sim).ok, last(sim).s).toBe(true); expect(k.legal.bills.length).toBe(n + 1);
    const o = act('embajada').pick!(sim, p); if (o.length) { const w = o.find((q) => q.v.startsWith('guerra') && !q.off)!; go(sim, { k: 'actuar', a: 'embajada', v: w.v }); expect(sim.st.wars.some((q) => !q.end)).toBe(true); }
    const s = sim.sett(k.capital)!, c = sim.person(s.city.council.find((id) => id !== k.ruler)!)!; heal(c); go(sim, { k: 'jugar', id: c.id }); const m = act2(sim, c, 'mocion').pick!(sim, c).find((q) => !q.off && q.v.startsWith('alta'))!; go(sim, { k: 'actuar', a: 'mocion', v: m.v }); expect(last(sim).ok, last(sim).s).toBe(true); run(sim, 12); expect(sim.st.player!.log.some((l) => /El concejo de/.test(l.s)), sim.st.player!.log.map((l) => l.s).join('\n')).toBe(true);
  }, 60000);
  it('quien manda la hueste elige adónde va, y el jefe mueve a las demás', () => {
    const sim = legalCase('militar', 8), k = sim.livingKings()[0]; let e = sim.livingKings().find((q) => q !== k); if (!e) { const s = sim.livingSetts(k.id).find((q) => q.id !== k.capital)!; sim.send({ k: 'villa', op: 'independencia', s: s.id }); sim.flush(); e = sim.king(s.kingdom)!; } if (!sim.atWar(k.id, e.id)) startWar(sim, k, e, 'divina'); const p = sim.person(k.ruler)!; heal(p); go(sim, { k: 'jugar', id: p.id }); for (const s of sim.livingSetts(k.id)) s.stock[R.FOOD] = Math.max(s.stock[R.FOOD], 800);
    const lift = actionsFor(sim, p).find((a) => a.id === 'hueste')!; expect(lockOf(sim, p, lift)).toBe(''); go(sim, { k: 'actuar', a: 'hueste', v: lift.pick!(sim, p)[0].v }); expect(last(sim).ok, last(sim).s).toBe(true); const h = sim.st.armies.find((a) => a.general === p.id)!; expect(h).toBeTruthy(); expect(actionsFor(sim, p).map((a) => a.id)).toEqual(expect.arrayContaining(['orden-marchar', 'orden-formacion', 'orden-arengar', 'orden-retirada']));
    run(sim, 30); const x0 = p.x, dir = p.x > sim.w.w / 2 ? -12 : 12; let to = { x: p.x + dir, y: p.y }; for (let r = 0; r < 8; r++) { go(sim, { k: 'actuar', a: 'orden-marchar', x: p.x + dir, y: p.y + r }); to = { x: p.x + dir, y: p.y + r }; if (last(sim).ok) break; } for (let i = 0; i < 45; i++) { p.hp = 100; sim.step(); } expect(Math.abs(p.x - x0)).toBeGreaterThan(6); expect(h.men.length).toBeGreaterThan(3); expect(to).toBeTruthy(); expect(h.men.map((id) => sim.person(id)).filter((q) => q && Math.abs(q.x - p.x) < 12).length).toBeGreaterThan(h.men.length / 2);
    go(sim, { k: 'actuar', a: 'orden-formacion', v: '2' }); expect(p.dead, p.cause).toBeFalsy(); expect(h.form).toBe(2); run(sim, 6); expect(h.general, `${p.dead} ${h.state} ${said(sim, /cay/)}`).toBe(p.id); expect([h.form, h.formFix, sim.st.player!.auto]).toEqual([2, 2, false]); go(sim, { k: 'actuar', a: 'orden-retirada' }); expect(h.state).toBe('retirada');
  }, 60000);
  it('una partida vieja se abre sin personaje y el mundo sigue sin él', () => {
    const sim = legalCase('aldea', 2), o = JSON.parse(toText(sim)); o.version = 7; delete o.player; const b = fromText(JSON.stringify(o)); expect(b.st.player).toBeNull(); const p = free(b); go(b, { k: 'jugar', id: p.id }); p.hp = 0; run(b, TPY / 4); expect(b.st.people.length).toBeGreaterThan(20); sound(b);
  });
});
const act2 = (sim: Sim, p: Person, id: string) => actionsFor(sim, p).find((a) => a.id === id)!;
