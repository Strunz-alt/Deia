import { describe, expect, it } from 'vitest';
import { legalCase } from '../src/sim/cases';
import { muster, startWar } from '../src/politics/war';
import { PORTS, capOf, countOf, portLevel, portOf, room } from '../src/sea/ports';
import { growLock, needs } from '../src/sea/demand';
import { convoy, planCrossing } from '../src/sea/crossing';
import { KINDS, SHIPS, launch, shipsOf, sink, waters } from '../src/sea/ships';
import { working } from '../src/economy/buildings';
import { fingerprint, fromText, restore, snapshot, toText } from '../src/persistence/serialize';
import { shipSheet, harbour } from '../src/ui/port';
import { isDeepWater } from '../src/world/biomes';
import { R, type Army } from '../src/sim/state';
import type { Sim } from '../src/sim/sim';

const two = (seed: number) => { const sim = legalCase('estrecho', seed), [a, b] = sim.livingSetts(); return { sim, a, b, ka: sim.king(a.kingdom)!, kb: sim.king(b.kingdom)! }; };
const days = (sim: Sim, n: number, stop: () => boolean = () => false) => { for (let i = 0; i < n && !stop(); i++) sim.step(); };
/** Corre hasta que un ejército está cruzando el mar y se cumple algo. */
function crossing(ok: (sim: Sim, a: Army) => boolean): { sim: Sim; a: Army } {
  for (const seed of [3, 8, 5, 11]) { const { sim, ka, kb } = two(seed); startWar(sim, ka, kb, 'venganza'); let hit: Army | undefined; days(sim, 620, () => !!(hit = sim.st.armies.find((q) => q.sea && ok(sim, q)))); if (hit) return { sim, a: hit }; } throw new Error('ningún ejército cruzó el mar');
}

describe('puertos y barcos', () => {
  it('cada nivel admite exactamente los barcos pedidos', () => {
    expect(PORTS.slice(1).map((p) => [p.cap.galera, p.cap.mercante, p.cap.barca])).toEqual([[0, 1, 2], [1, 2, 5], [3, 5, 10]]);
    for (let l = 2; l <= 3; l++) { expect(PORTS[l].need).toBeGreaterThan(PORTS[l - 1].need); for (const r of [R.STONE, R.IRON, R.GOLD]) expect(PORTS[l].cost.find((c) => c[0] === r)?.[1] ?? 0).toBeGreaterThan(PORTS[l - 1].cost.find((c) => c[0] === r)?.[1] ?? 0); }
  });
  it('no se puede pasar del máximo y un barco perdido libera su amarra', () => {
    const { sim, a } = two(3); while (launch(sim, a, 'barca', true)); expect(countOf(sim, a, 'barca')).toBe(5); expect(launch(sim, a, 'galera', true)).toBeNull(); expect(countOf(sim, a, 'galera')).toBe(1);
    sink(sim, shipsOf(sim, a).find((q) => q.kind === 'galera')!, 'en la prueba'); expect(room(sim, a, 'galera')).toBe(1); expect(launch(sim, a, 'galera', true)).not.toBeNull();
    portOf(sim, a)!.lvl = 1; expect(launch(sim, a, 'mercante', true)).toBeNull(); expect(capOf(sim, a, 'galera')).toBe(0);
  });
  it('los topes se respetan durante años y los barcos no son regalados', () => {
    const { sim } = two(5); for (let y = 0; y < 4; y++) { days(sim, 120); for (const s of sim.livingSetts()) for (const k of KINDS) expect(countOf(sim, s, k)).toBeLessThanOrEqual(capOf(sim, s, k)); }
    const { sim: q, a } = two(5), n = q.st.ships.length; portOf(q, a)!.lvl = 3; days(q, 1); expect(q.st.ships.length).toBeLessThanOrEqual(n);
  });
  it('ampliar el puerto pide materiales, trabajo y oro de verdad', () => {
    const { sim, a, ka } = two(3); a.stock[R.PLANKS] = 0; expect(growLock(sim, a, ka)).toMatch(/Falta/); sim.send({ k: 'puerto', s: a.id }); sim.flush(); expect(working(portOf(sim, a)!)).toBe(false);
    for (const [r, n] of PORTS[3].cost) a.stock[r] = Math.max(a.stock[r], n + 80); const gold = a.stock[R.GOLD]; expect(growLock(sim, a, ka)).toBe(''); sim.send({ k: 'puerto', s: a.id }); sim.flush(); const b = portOf(sim, a)!;
    expect(working(b)).toBe(true); expect(portLevel(sim, a)).toBe(2); days(sim, 400, () => portLevel(sim, a) === 3); expect(portLevel(sim, a)).toBe(3); expect(gold).toBeGreaterThan(0); expect(capOf(sim, a, 'galera')).toBe(3);
  });
  it('decide qué armar según guerra, hambre y comercio', () => {
    const { sim, a, ka, kb } = two(3), of = (k: string) => needs(sim, a, ka).find((n) => n.kind === k)!; const g = of('galera'), f = of('barca'); expect(of('mercante').why).toMatch(/puerto/); startWar(sim, ka, kb, 'venganza'); expect(of('galera').score).toBeGreaterThan(g.score); expect(of('galera').wish).toBeGreaterThan(g.wish); a.hungry = 40; expect(of('barca').score).toBeGreaterThan(f.score);
  });
  it('sin mantenimiento el casco se arruina; pagándolo, no', () => {
    const run = (pay: boolean) => { const { sim, a } = two(3), q = shipsOf(sim, a).find((o) => o.kind === 'mercante')!; for (let i = 0; i < 240; i++) { a.stock[R.WOOD] = a.stock[R.PLANKS] = pay ? 60 : 0; a.stock[R.CLOTH] = 20; if (!pay) for (const p of sim.mem(a.id)) if (p.carry === R.WOOD) p.carryN = 0; sim.step(); } return q; }; const bad = run(false), good = run(true); expect(bad.idle).toBeGreaterThan(3); expect(bad.hp).toBeLessThan(SHIPS.mercante.hp * 0.95); expect(good.idle).toBe(0);
  });
});

describe('pesca y comercio', () => {
  it('los pesqueros salen a los bancos, trabajan allá y descargan en su pueblo; los mercantes venden en el otro puerto', () => {
    const { sim, a } = two(3); let far = 0; for (let i = 0; i < 360; i++) { sim.step(); for (const q of sim.st.ships) if (q.kind === 'barca' && q.out && q.set === a.id) far = Math.max(far, Math.hypot(q.x - a.x, q.y - a.y)); }
    const f = sim.st.ships.filter((q) => q.kind === 'barca'), m = sim.st.ships.filter((q) => q.kind === 'mercante'); expect(f.reduce((n, q) => n + q.fish, 0)).toBeGreaterThan(100); expect(f.some((q) => q.trips > 1)).toBe(true); expect(far).toBeGreaterThan(5); expect(m.reduce((n, q) => n + q.gain, 0)).toBeGreaterThan(20); expect(m.some((q) => q.trips > 0)).toBe(true);
  }, 60000);
});

describe('transporte de tropa', () => {
  it('la hueste camina al puerto, embarca de verdad y respeta la capacidad', () => {
    const { sim, a } = crossing((s, q) => convoy(s, q).some((o) => o.leg === 'ida' && !!o.men?.length)), l = convoy(sim, a); expect(portLevel(sim, sim.sett(a.sea!.port))).toBeGreaterThanOrEqual(2);
    for (const q of l) { expect(q.kind).toBe('galera'); expect(q.men?.length ?? 0).toBeLessThanOrEqual(SHIPS.galera.cap); for (const id of q.men ?? []) { const p = sim.person(id)!; expect([p.x, p.y]).toEqual([q.x, q.y]); } }
    // Nadie de la hueste está en el agua sin barco.
    const on = new Set(l.flatMap((q) => q.men ?? [])); for (const id of a.men) { const p = sim.person(id); if (p && !p.dead && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) expect(on.has(id)).toBe(true); }
    const n = a.men.length; days(sim, 60, () => !a.sea); if (!a.sea) { const r = sim.regions(); expect(a.men.filter((id) => { const p = sim.person(id); return p && !p.dead && !r[sim.idx(p.x, p.y)]; }).length).toBe(0); } expect(n).toBeGreaterThan(0);
  }, 90000);
  it('un puerto de nivel 1 o sin galeras no puede mandar un ejército por mar', () => {
    const { sim, a, b, ka } = two(3), men = sim.mem(a.id).filter((p) => sim.adult(p)).slice(0, 8), army = { id: 99999, kingdom: ka.id, general: men[0].id, men: men.map((p) => p.id), target: b.id, from: a.id, state: 'marcha', since: 0, morale: 80, food: 50, log: [] } as unknown as Army;
    portOf(sim, a)!.lvl = 1; expect(planCrossing(sim, army, b.x, b.y)).toMatch(/puerto/); portOf(sim, a)!.lvl = 2; for (const q of shipsOf(sim, a).filter((o) => o.kind === 'galera')) sink(sim, q, 'en la prueba'); expect(planCrossing(sim, army, b.x, b.y)).toMatch(/galeras/);
    expect(launch(sim, a, 'galera', true)).not.toBeNull(); expect(planCrossing(sim, army, b.x, b.y)).toBe(''); expect(army.sea).toBeTruthy(); const w = waters(sim); expect(army.sea!.way.every((i) => w[i] > 0)).toBe(true);
  });
  it('si hunden el transporte, la tropa comparte su suerte y la amarra queda libre', () => {
    const { sim, a } = crossing((s, q) => convoy(s, q).some((o) => o.leg === 'ida' && (o.men?.length ?? 0) > 5)), q = convoy(sim, a).find((o) => o.leg === 'ida')!, men = [...q.men!], home = sim.setts.get(q.set)!, free = room(sim, home, 'galera'); sink(sim, q, 'en la prueba');
    expect(sim.st.ships.includes(q)).toBe(false); expect(room(sim, home, 'galera')).toBe(free + 1); expect(men.some((id) => sim.person(id)?.dead ?? true)).toBe(true); expect(a.sea!.lost).toBeGreaterThan(0); days(sim, 30); expect(a.sea ? convoy(sim, a).length : 1).toBeGreaterThan(0);
  }, 90000);
  it('quien juega y manda una hueste también necesita puerto y galeras', () => {
    const { sim, a, b, ka, kb } = two(3); startWar(sim, ka, kb, 'venganza'); const men = sim.mem(a.id).filter((p) => sim.adult(p) && !p.exp).slice(0, 10), g = men[0]; sim.send({ k: 'jugar', id: g.id }); sim.flush(); expect(sim.st.player?.id).toBe(g.id);
    const army = muster(sim, ka, sim.st.wars[0], [kb.id])!; expect(army).toBeTruthy(); if (!army.men.includes(g.id)) army.men.push(g.id); g.army = army.id; g.task = null; g.path = null; army.general = g.id; army.state = 'marcha'; army.target = b.id; sim.st.player!.goal = { x: b.x, y: b.y }; days(sim, 200, () => sim.regions()[sim.idx(g.x, g.y)] === sim.regions()[sim.idx(b.x, b.y)] || !!g.dead); expect(g.dead || sim.regions()[sim.idx(g.x, g.y)] === sim.regions()[sim.idx(b.x, b.y)]).toBeTruthy();
  }, 90000);
  it('el cruce se guarda y se retoma igual', () => {
    const { sim } = crossing((s, q) => convoy(s, q).some((o) => o.leg === 'ida')), two = fromText(toText(sim)); expect(fingerprint(two)).toBe(fingerprint(sim)); days(sim, 25); days(two, 25); expect(fingerprint(two)).toBe(fingerprint(sim));
  }, 90000);
});

it('la interfaz del puerto muestra nivel, topes, costos y cada barco', () => {
  const { sim, a } = two(3); days(sim, 40); const h = harbour(sim, a); expect(h).toContain('Puerto desarrollado'); expect(h).toContain('Pasar a nivel 3'); for (const q of shipsOf(sim, a)) { expect(h).toContain(q.name); const f = shipSheet(sim, q.id); for (const t of ['Civilización', 'Puerto base', 'Carga', 'Capacidad', 'Casco', 'Estado', 'Tripulación']) expect(f).toContain(t); expect(f).not.toMatch(/undefined|NaN/); }
});

it('una partida anterior sube el puerto a lo que pide su flota, desguaza lo que sobra y devuelve a tierra a la tropa embarcada', () => {
  const { sim, a, b, ka } = two(3), st = snapshot(sim), old = st as unknown as { version: number }, proto = st.ships.find((q) => q.set === a.id && q.kind === 'galera')!; old.version = 20;
  for (let i = 0; i < 4; i++) st.ships.push({ ...proto, id: 900000 + i, name: `Vieja ${i}` }); const men = st.people.filter((p) => p.set === a.id && !p.dead).slice(0, 5), army = { id: 900100, kingdom: ka.id, general: men[0].id, men: men.map((p) => p.id), target: b.id, from: a.id, state: 'marcha', since: st.tick, morale: 80, food: 50, log: [], units: [], mark: -1 } as unknown as Army;
  const sea = waters(sim).findIndex((v) => v > 0); st.armies.push(army); for (const p of men) { p.army = army.id; p.x = sea % sim.w.w; p.y = (sea / sim.w.w) | 0; } const used = st.ships.find((q) => q.id === 900000)!; used.use = army.id; used.out = true; used.x = men[0].x; used.y = men[0].y;
  for (const q of st.ships) { delete (q as Partial<typeof q>).trips; delete (q as Partial<typeof q>).idle; }
  const now = restore(st), s = now.sett(a.id)!; expect(now.st.version).toBe(33); expect(portLevel(now, s)).toBe(3); expect(countOf(now, s, 'galera')).toBe(3); expect(now.st.ships.every((q) => q.trips === 0 && q.idle === 0)).toBe(true);
  for (const p of men) expect(isDeepWater(now.w.biome[now.idx(now.person(p.id)!.x, now.person(p.id)!.y)])).toBe(false); days(now, 20); expect(now.st.ships.some((q) => q.use === 900100 && !q.leg)).toBe(false);
}, 60000);
