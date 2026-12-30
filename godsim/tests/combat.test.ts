import { describe, expect, it } from 'vitest';
import { actionsFor, all } from '../src/player/actions';
import { MOVES, act, fightDay, hitPerson, resolve, startFight } from '../src/combat/duel';
import { AT, Z, attr, attrBase, bodyDay, disarm, edge, gait, grip, injure, maxLife, mobility, out, psy, treat } from '../src/entities/body';
import { hurt } from '../src/entities/life';
import { pieces, putOn, takeOff } from '../src/entities/kit';
import { cap, practice, sk } from '../src/entities/practice';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import type { Person } from '../src/sim/state';
import { run, sound } from './helpers';

const people = (sim: Sim, n: number): Person[] => { const s = sim.livingSetts()[0], k = sim.king(s.kingdom)!; return sim.mem(s.id).filter((p) => sim.adult(p) && !p.army && !p.party && !p.exp && !p.preg && !p.magic && k.ruler !== p.id && sim.age(p) < 40).slice(0, n); };
/** Deja a alguien en condiciones iguales a las de otro: sólo cambia lo que la prueba mira. */
const plain = (p: Person, c = 40): Person => { p.gen = Array(9).fill(50); p.traits = []; p.pers = Array(7).fill(50); p.sk = undefined; p.body = undefined; p.skills[2] = c; p.weapon = 2; p.arm = 2; p.armor = 1; p.shield = 0; p.helm = p.limb = undefined; p.items = undefined; p.hp = maxLife(p); p.cd = 0; p.wear = undefined; p.bleed = 0; return p; };
const wins = (sim: Sim, a: Person, b: Person, set: () => void, n = 60): number => { let w = 0; for (let i = 0; i < n; i++) { set(); if (resolve(sim, a, b, false) === a) w++; } return w / n; };
const go = (sim: Sim, c: Parameters<Sim['send']>[0]) => { sim.send(c); sim.flush(); };

describe('cuerpo', () => {
  it('una herida en la pierna frena, en el brazo quita fuerza, y ambas cicatrizan', () => {
    const sim = legalCase('ciudad', 3), [p] = people(sim, 1); plain(p); const walk = gait(sim, p), str = attr(sim, p, AT.FUE); injure(sim, p, 45, 'golpe', 'una prueba', Z.LEG_R); injure(sim, p, 45, 'golpe', 'una prueba', Z.ARM_R);
    expect(mobility(p)).toBeLessThan(0.85); expect(gait(sim, p)).toBeLessThan(walk * 0.9); expect(grip(p)).toBeLessThan(0.85); expect(attr(sim, p, AT.FUE)).toBeLessThan(str * 0.9);
    p.hunger = 0; for (let i = 0; i < 700; i++) { sim.st.tick++; if (p.body) bodyDay(sim, p); } expect(p.body?.w.every((w) => w.sev === 0) ?? true).toBe(true); expect(p.body!.w.some((w) => w.perm > 0), 'una herida seria deja secuela').toBe(true); expect(mobility(p)).toBeGreaterThan(0.85);
  });
  it('la herida vendada sana antes y deja menos secuela', () => {
    const sim = legalCase('ciudad', 3), [a, b, doc] = people(sim, 3); plain(a); plain(b); plain(doc); for (const p of [a, b]) injure(sim, p, 50, 'golpe', 'una prueba', Z.LEG_L); treat(sim, doc, a, 60); const days = (p: Person) => { let n = 0; while (p.body?.w.some((w) => w.sev > 0) && n < 2000) { sim.st.tick++; n++; bodyDay(sim, p); } return n; }; const x = days(a), y = days(b); expect(x).toBeLessThan(y * 0.75); expect(a.body?.w[0]?.perm ?? 0).toBeLessThan(b.body!.w[0].perm);
  });
  it('sin sentido no actúa, y despierta', () => {
    const sim = legalCase('ciudad', 5), [p] = people(sim, 1); plain(p); p.body = { w: [], ko: sim.tick + 10 }; const [x, y] = [p.x, p.y]; p.task = null; p.path = null; run(sim, 8); expect([p.x, p.y]).toEqual([x, y]); expect(out(sim, p)).toBe(true); run(sim, 4); expect(out(sim, p)).toBe(false);
  });
  it('la constitución da salud y los atributos se heredan', () => {
    const sim = legalCase('ciudad', 2), [p] = people(sim, 1); plain(p); const m = maxLife(p); p.gen![AT.CON] = 90; expect(maxLife(p)).toBeGreaterThan(m * 1.1); run(sim, 400); const kid = sim.st.people.find((q) => q.gen && q !== p); expect(kid, 'nace alguien con herencia guardada').toBeTruthy(); expect(kid!.gen).toHaveLength(9);
  });
  it('practicar rinde cada vez menos y tiene techo', () => {
    const sim = legalCase('ciudad', 2), [p] = people(sim, 1); plain(p, 0); const gain = () => { const v = sk(p, 'espadas'); for (let i = 0; i < 20; i++) practice(sim, p, 'espadas', 1); return sk(p, 'espadas') - v; }; const a = gain(), b = gain(), c = gain(); expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c); for (let i = 0; i < 4000; i++) practice(sim, p, 'espadas', 1); expect(sk(p, 'espadas')).toBeLessThanOrEqual(cap(p, 'espadas') + 1); expect(cap(p, 'espadas')).toBeLessThan(100);
  });
  it('carácter y atributos quedan entre 0 y 100, y casi nadie es igual a otro', () => { const sim = legalCase('ciudad', 2), l = sim.st.people; const f = l.map((p) => attrBase(p, AT.FUE)), mid = f.reduce((a, b) => a + b, 0) / f.length; expect(Math.sqrt(f.reduce((a, b) => a + (b - mid) ** 2, 0) / f.length)).toBeGreaterThan(6); for (const p of l) for (const id of ['crueldad', 'orgullo', 'compasion', 'honestidad']) { const v = psy(p, id); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); } const m = l.reduce((n, p) => n + edge(p, AT.DES), 0) / l.length; expect(Math.abs(m)).toBeLessThan(0.06); });
});

describe('duelo', () => {
  it('entre iguales es parejo; la destreza, la armadura y el arma lo inclinan', () => {
    const sim = legalCase('ciudad', 7), [a, b] = people(sim, 2); b.sp = a.sp; const even = wins(sim, a, b, () => { plain(a); plain(b); }); expect(even).toBeGreaterThan(0.3); expect(even).toBeLessThan(0.7);
    expect(wins(sim, a, b, () => { plain(a, 85); plain(b, 15); })).toBeGreaterThan(0.75); expect(wins(sim, a, b, () => { plain(a).armor = 3; a.helm = a.limb = 1; plain(b).armor = 0; })).toBeGreaterThan(0.7); expect(wins(sim, a, b, () => { plain(a); plain(b); b.weapon = 0; b.arm = 0; })).toBeGreaterThan(0.7); expect(a.dead || b.dead).toBe(0);
  });
  it('bloquear frena, esquivar evita y el golpe cargado pega más', () => {
    const sim = legalCase('ciudad', 7), [a, b] = people(sim, 2); b.sp = a.sp; a.x = b.x + 1; a.y = b.y; const mean = (m: keyof typeof MOVES, guard?: 'bloqueo' | 'esquiva') => { let n = 0; for (let i = 0; i < 260; i++) { plain(a); plain(b).shield = guard === 'bloqueo' ? 1 : 0; a.x = b.x + 1; a.y = b.y; startFight(sim, a, b, 'sangre', 'x'); if (guard) act(sim, b, a, guard); b.x = a.x - 1; b.y = a.y; const hp = b.hp; hitPerson(sim, a, b, MOVES[m]); n += hp - b.hp; b.dead = 0; } return n / 260; };
    const base = mean('golpe'); expect(mean('fuerte')).toBeGreaterThan(base * 1.4); expect(mean('golpe', 'bloqueo')).toBeLessThan(base * 0.65); expect(mean('golpe', 'esquiva')).toBeLessThan(base * 0.6);
  });
  it('una pelea entre vecinos se resuelve sola y la mayoría sobrevive', () => {
    let dead = 0, over = 0; for (let s = 1; s <= 8; s++) { const sim = legalCase('ciudad', s), [a, b] = people(sim, 2); plain(a); plain(b); b.x = a.x; b.y = a.y; startFight(sim, a, b, 'sangre', 'una prueba'); for (let i = 0; i < 90; i++) { sim.st.tick++; for (const p of [a, b]) { if (p.cd > 0) p.cd--; if (!p.dead && p.fight && (!p.body || bodyDay(sim, p))) fightDay(sim, p); } } if (a.dead || b.dead) dead++; if (!a.fight && !b.fight) over++; } expect(over).toBeGreaterThanOrEqual(7); expect(dead).toBeLessThanOrEqual(3);
  });
  it('el cobarde huye antes que el valiente', () => {
    const f = (t: string) => { let n = 0; for (let s = 1; s <= 10; s++) { const sim = legalCase('ciudad', s), [a, b] = people(sim, 2); plain(a, 70); plain(b, 20); b.traits = [t]; b.pers[6] = t === 'cobarde' ? 15 : 90; b.x = a.x; b.y = a.y; startFight(sim, a, b, 'muerte', 'x'); for (let i = 0; i < 60 && !b.dead && b.fight; i++) { sim.st.tick++; for (const p of [a, b]) { if (p.cd > 0) p.cd--; if (!p.dead && p.fight && (!p.body || bodyDay(sim, p))) fightDay(sim, p); } if (b.fight?.flee) { n++; break; } } } return n; }; expect(f('cobarde')).toBeGreaterThan(f('valiente') + 2);
  });
});

describe('equipo y juego', () => {
  it('lo que se saca va al bolso y vuelve entero', () => {
    const sim = legalCase('ciudad', 4), [p] = people(sim, 1); plain(p); p.armor = 2; p.helm = 1; p.ench = 'fuego'; p.wear = 20; const n = pieces(p).length, i = takeOff(sim, p, 'arma')!; expect(p.weapon).toBe(0); expect(i.g).toMatchObject({ arm: 2, lvl: 2, ench: 'fuego' }); takeOff(sim, p, 'armadura'); expect(p.armor).toBe(0); expect(putOn(sim, p, i.id)).toBe(''); expect([p.arm, p.weapon, p.ench, p.wear]).toEqual([2, 2, 'fuego', 20]); putOn(sim, p, p.items![0].id); expect(pieces(p)).toHaveLength(n); p.arm = 6; p.shield = 0; p.items = [{ id: 9e6, n: 'Escudo', mat: 'madera', val: 2, w: 4, q: 1, dur: 100, slot: 'escudo', g: { arm: 0, lvl: 1 }, from: '', t: 0, hist: [] }]; expect(putOn(sim, p, 9e6)).toMatch(/dos manos/); disarm(sim, p); expect(p.weapon).toBe(0);
  });
  it('quien juega ataca, se cubre, carga, y la pelea queda en la historia', () => {
    const sim = legalCase('ciudad', 9), [a, b] = people(sim, 2); plain(a, 80); plain(b, 10); b.x = a.x; b.y = a.y; go(sim, { k: 'jugar', id: a.id }); go(sim, { k: 'actuar', a: 'atacar', id: b.id, on: 'persona' }); run(sim, 2); const ids = () => actionsFor(sim, a).map((q) => q.id); expect(ids()).toEqual(expect.arrayContaining(['pegar', 'fuerte', 'bloqueo', 'esquiva', 'apuntar', 'huir'])); go(sim, { k: 'actuar', a: 'apuntar', v: '5' }); expect(sim.st.player!.z).toBe(5); go(sim, { k: 'actuar', a: 'fuerte' }); go(sim, { k: 'actuar', a: 'bloqueo' }); expect(a.fight?.guard).toBe('bloqueo'); for (let i = 0; i < 60 && sim.st.player?.foe; i++) { if (i % 6 === 0) go(sim, { k: 'actuar', a: 'fuerte' }); run(sim, 1); }
    expect(sim.st.player?.foe).toBeNull(); expect(b.dead > 0 || (b.body?.w.length ?? 0) > 0 || (b.body?.lost ?? 0) > 0).toBe(true); expect(sim.st.cases.some((c) => c.author === a.id && c.victim === b.id)).toBe(true);
  });
  it('defenderse de una agresión no es delito', () => {
    const sim = legalCase('ciudad', 9), [a, b] = people(sim, 2); plain(a, 70); plain(b, 20); b.x = a.x; b.y = a.y; go(sim, { k: 'jugar', id: a.id }); startFight(sim, b, a, 'sangre', 'una prueba'); run(sim, 25); expect(sim.st.player!.log.some((e) => e.s.includes('te ataca'))).toBe(true); expect(sim.st.cases.some((c) => c.author === a.id)).toBe(false);
  });
  it('ninguna acción comparte identificador con otra', () => { const l = all().map((a) => a.id); expect(l.filter((x, i) => l.indexOf(x) !== i)).toEqual([]); });
  it('correr gasta el aliento y avanza más', () => { const sim = legalCase('ciudad', 2), [p] = people(sim, 1); plain(p); go(sim, { k: 'jugar', id: p.id }); go(sim, { k: 'actuar', a: 'correr' }); go(sim, { k: 'andar', dx: 1, dy: 0 }); run(sim, 6); expect(p.body?.sta ?? 100).toBeLessThan(97); });
  it('años de vida con peleas: el mundo sigue sano y se guarda igual', () => { const sim = legalCase('ciudad', 11); run(sim, 900); sound(sim); for (const p of sim.st.people) { expect(p.hp).toBeGreaterThan(-1); expect(p.hp).not.toBeNaN(); } const b = fromText(toText(sim)); run(sim, 40); run(b, 40); expect(toText(b)).toBe(toText(sim)); hurt(sim, sim.st.people[0], 1, 'x'); }, 240_000);
});
