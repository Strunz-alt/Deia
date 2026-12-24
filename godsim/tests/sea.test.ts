import { describe, expect, test } from 'vitest';
import { startWar } from '../src/politics/war';
import { fingerprint, restore, snapshot } from '../src/persistence/serialize';
import { fleetsDay, sortie } from '../src/sea/fleets';
import { SHIPS, blockaded, freeShips, pier, shipsOf, sink } from '../src/sea/ships';
import { goTo } from '../src/ai/move';
import { legalCase } from '../src/sim/cases';
import { R, type Kingdom, type Settlement } from '../src/sim/state';
import type { Sim } from '../src/sim/sim';
import { isDeepWater } from '../src/world/biomes';
import { run, sound } from './helpers';

const open = (seed?: number): [Sim, Settlement, Settlement, Kingdom, Kingdom] => { const sim = legalCase('estrecho', seed), [a, b] = sim.livingSetts(); return [sim, a, b, sim.king(a.kingdom)!, sim.king(b.kingdom)!]; };
/** Nadie flota: todo el que está en el agua tiene un barco a su nombre o en el de su grupo. */
const afloat = (sim: Sim) => { for (const p of sim.st.people) if (!p.dead && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) expect(sim.st.ships.some((q) => q.use === (p.army || p.exp || (p.party > 0 ? p.party : p.id))), `${p.name} ${p.job} ${p.task?.k}`).toBe(true); };

describe('el mar', () => {
  test('se pesca mar adentro y se comercia entre orillas con barcos de verdad', () => {
    let deep = 0, across = 0; for (const seed of [2, 3]) { const [sim, a, b] = open(seed), reg = sim.regions(), home = reg[sim.idx(a.x, a.y)]; expect(reg[sim.idx(b.x, b.y)]).not.toBe(home);
    for (let i = 0; i < 360; i++) { sim.step(); if (i % 5) continue; afloat(sim); for (const p of sim.st.people) if (!p.dead && p.set === a.id) { if (p.job === 'pescador' && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) deep++; if (p.task?.k === 'comerciar' && reg[sim.idx(p.x, p.y)] === reg[sim.idx(b.x, b.y)]) across++; } }
    sound(sim); } expect(deep).toBeGreaterThan(5); expect(across).toBeGreaterThan(0);
  }, 60000);
  test('sin barco no se cruza; al hundirse el barco, se ahogan o llegan a la costa', () => {
    const [sim, a, b] = open(), p = sim.mem(a.id).find((q) => sim.adult(q) && !q.army && q.job === 'comerciante') ?? sim.mem(a.id).find((q) => sim.adult(q))!; const mine = shipsOf(sim, a).map((q) => q.id);
    sim.st.ships = sim.st.ships.filter((q) => !mine.includes(q.id)); expect(goTo(sim, p, b.x, b.y, true)).toBe(false);
    const [s2, a2, b2] = open(); run(s2, 3); const v = s2.mem(a2.id).find((q) => s2.adult(q) && !q.army && !q.exp && !q.party && !s2.sailing.has(q.id))!; v.task = null; expect(goTo(s2, v, b2.x, b2.y, true)).toBe(true); const q = s2.sailing.get(v.id)![0], at = pier(s2, a2)!; v.x = q.x = at.x; v.y = q.y = at.y; q.out = true; const n = s2.st.ships.length; sink(s2, q, 'de prueba'); expect(s2.st.ships.length).toBe(n - 1); expect(v.dead > 0 || s2.regions()[s2.idx(v.x, v.y)] > 0).toBe(true);
  });
  test('el astillero arma un barco gastando materiales', () => {
    const [sim, a] = open(); a.sea.want = 'mercante'; a.stock[R.WOOD] = 200; a.stock[R.PLANKS] = 90; a.stock[R.CLOTH] = 20; const n = a.sea.built; run(sim, 300); expect(a.sea.built).toBeGreaterThan(n); expect(a.sea.want).toBe('');
  });
  test('una flota zarpa con tripulación, bloquea el puerto enemigo, pelea y vuelve', () => {
    const [sim, a, b, k, o] = open(); startWar(sim, k, o, 'venganza'); const at = pier(sim, b)!, f = sortie(sim, a, 'bloqueo', b.id, at.x, at.y)!; expect(f).toBeTruthy(); expect(f.men.length).toBeGreaterThan(4); let shut = false;
    for (let i = 0; i < 200 && !shut; i++) { sim.step(); afloat(sim); shut = blockaded(sim, b); } expect(shut).toBe(true);
    const g = sortie(sim, b, 'caza', f.id, f.x, f.y); if (g) { let fought = false; for (let i = 0; i < 200 && !fought; i++) { sim.step(); fought = f.fight > 0 || g.fight > 0; } expect(fought).toBe(true); }
    run(sim, 400); sound(sim); for (const p of sim.st.people) if (p.exp) expect(sim.st.fleets.some((q) => q.id === p.exp) || sim.st.expeditions.some((q) => q.id === p.exp)).toBe(true);
  });
  test('un ejército cruza en barcos y el guardado conserva flotas y pasajes', () => {
    const [sim, , , k, o] = open(); startWar(sim, k, o, 'venganza'); let seen = false; for (let i = 0; i < 700; i++) { sim.step(); if (sim.st.armies.some((x) => sim.sailing.get(x.id)?.some((q) => q.out))) seen = true; if (i === 60) { const c = restore(snapshot(sim)), d = restore(snapshot(sim)); run(c, 60); run(d, 60); expect(fingerprint(c)).toBe(fingerprint(d)); } } expect(seen).toBe(true); afloat(sim);
  });
  test('una barca libre queda en su puerto y con vida', () => { const [sim, a] = open(); run(sim, 60); fleetsDay(sim); for (const q of freeShips(sim, a)) { expect(q.hp).toBeGreaterThan(0); expect(q.hp).toBeLessThanOrEqual(SHIPS[q.kind].hp); } });
});
