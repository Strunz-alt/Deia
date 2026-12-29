import { describe, expect, it } from 'vitest';
import { finish } from '../src/military/battle';
import { guards, grip, open, post } from '../src/politics/line';
import { gap, inside, ringOf, rim } from '../src/politics/ring';
import { muster, retreat, startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import type { Army, Person, Settlement } from '../src/sim/state';

const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Una hueste ya plantada a las puertas de una ciudad enemiga. */
function gates(seed: number, d0: number, out = false): { sim: Sim; a: Army; t: Settlement; men: Person[] } {
  const sim = legalCase('republica', seed), [x, y] = sim.livingKings(); sim.send({ k: 'norma', id: 'pactos', on: false }); sim.flush(); const w = startWar(sim, x, y, 'divina')!, a = muster(sim, x, w, w.d)!, t = sim.sett(a.target)!;
  a.state = 'marcha'; a.goal = 'asalto'; a.post = undefined; a.since = sim.tick; a.food = 900; const dist = out ? rim(sim, t, 1, 0) + 2 : d0; const men = a.men.map((id) => sim.person(id)!); men.forEach((p, i) => { p.x = Math.min(sim.w.w - 1, t.x + dist + (i % 3)); p.y = t.y - 6 + (i % 12); p.path = null; p.hp = 100; }); sim.pgrid.rebuild(sim.st.people); return { sim, a, t, men };
}
const taken = (sim: Sim, a: Army, t: Settlement) => t.dead > 0 || t.kingdom === a.kingdom;

describe('repeler un ataque', () => {
  it('para ocupar hay que estar adentro y dominar: ni la muralla ni una línea pareja lo permiten', () => {
    const s = { walls: 0 } as Settlement; expect(grip(s, 0, 30, 5)).toBe('dentro'); expect(grip(s, 10, 30, 5)).toBe('dentro'); expect(grip(s, 20, 30, 5)).toBe('disputa'); expect(grip(s, 40, 30, 5)).toBe('afuera'); expect(grip(s, 0, 3, 5)).toBe('afuera'); expect(grip({ walls: 10 } as Settlement, 0, 30, 5)).toBe('afuera');
  });

  it('los defensores forman entre el enemigo y las casas, y no abandonan el puesto', () => {
    const { sim, t, a } = gates(3, 9); t.walls = t.wallsMax = 0; t.alarm = sim.tick; const l = sim.mem(t.id).filter((p) => !p.dead && sim.adult(p) && !p.army).slice(0, 16); for (const p of l) { p.job = 'soldado'; p.x = t.x; p.y = t.y; p.hp = 100; p.hunger = p.thirst = 0; p.path = null; p.task = { k: 'defender', x: t.x, y: t.y, ph: 0, t: 0, id: 0, a: 0, b: 0 } as NonNullable<Person['task']>; }
    const q = l.map((p) => post(sim, p, t)!); expect(q.every(Boolean)).toBe(true); const g = sim.person(a.general)!; expect(q.filter(([x, y]) => (x - t.x) * (g.x - t.x) + (y - t.y) * (g.y - t.y) > 0).length).toBeGreaterThan(l.length * 0.8); expect(new Set(q.map(String)).size).toBeGreaterThan(l.length * 0.6);
    for (let i = 0; i < 5; i++) sim.step(); const up = guards(sim, t, 16); expect(up.length).toBeGreaterThan(5); expect(up.filter((p) => cheb(p, t) <= 8).length).toBeGreaterThan(up.length * 0.8); expect(taken(sim, a, t)).toBe(false);
  });

  it('con la ciudad abierta y nadie enfrente, la hueste no se va: la toma', () => {
    const { sim, a, t, men } = gates(4, 3); t.walls = t.wallsMax = 0; for (const p of sim.mem(t.id)) p.hp = Math.min(p.hp, 30); sim.step(); // Nadie en condiciones de pelear.
    a.morale = 10; expect(open(sim, a)?.id).toBe(t.id); expect(retreat(sim, a, 'huye')).toBe(false); expect(a.state).toBe('asedio'); expect(men.length).toBeGreaterThan(5);
    for (let i = 0; i < 160 && !taken(sim, a, t) && sim.st.armies.includes(a); i++) { for (const p of sim.mem(t.id)) if (!p.army) p.hp = Math.min(p.hp, 30); sim.step(); } expect(taken(sim, a, t)).toBe(true);
  }, 60000);

  it('una muralla en pie los deja afuera, y si se van la crónica dice por qué', () => {
    const { sim, a, t } = gates(5, 0, true); t.walls = t.wallsMax = 1700; a.engine = 0; for (let i = 0; i < 25; i++) { t.walls = 1700; t.holes = []; sim.st.machines.length = 0; /* entera: qué pasa cuando un ariete rompe la puerta se prueba en siege.test.ts */ sim.step(); } expect(taken(sim, a, t)).toBe(false); expect(t.capProg).toBe(0); expect(open(sim, a)).toBeUndefined();
    if (a.state === 'retirada') return; a.state = 'asedio'; finish(a, []); const g = sim.person(a.general)!; g.x = t.x + rim(sim, t, 1, 0) + 1; g.y = t.y; expect(retreat(sim, a, 'huye')).toBe(true); expect(a.state).toBe('retirada'); expect(sim.st.events.some((e) => e.s.startsWith(`${t.name} resiste: la muralla le cierra el paso`))).toBe(true);
  });

  it('la muralla corre por la frontera y ningún soldado enemigo la cruza mientras esté en pie', () => {
    const { sim, a, t } = gates(5, 0, true); t.walls = t.wallsMax = 1700; const ring = ringOf(sim, t); expect(ring.tiles.length).toBeGreaterThan(20); expect(ring.gates.size).toBeGreaterThan(0); for (const i of ring.tiles) { expect(sim.w.owner[i]).toBe(t.id); const x = i % sim.w.w, y = (i / sim.w.w) | 0; expect([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([u, v]) => sim.w.owner[sim.idx(x + u, y + v)] !== t.id)).toBe(true); }
    for (let i = 0; i < 40; i++) { t.walls = 1700; t.holes = []; sim.st.machines.length = 0; /* entera: qué pasa cuando un ariete rompe la puerta se prueba en siege.test.ts */ sim.step(); for (const id of a.men) { const p = sim.person(id); if (p && !p.dead && p.army === a.id) expect(inside(sim, t, p)).toBe(false); } } const men = a.men.map((id) => sim.person(id)!).filter((p) => p && !p.dead && p.army === a.id); if (a.state === 'asedio') expect(men.filter((p) => gap(sim, t, p) <= 4).length).toBeGreaterThan(men.length * 0.5);
  });

  it('quien juega puede ordenar la retirada aunque la ciudad esté abierta', () => { const { sim, a, t } = gates(4, 3); t.walls = 0; expect(retreat(sim, a, '')).toBe(true); expect(a.state).toBe('retirada'); });
});
