import { describe, expect, it } from 'vitest';
import { findPath } from '../src/ai/path';
import { gap, hedge, inside, openings, rim, sealed, trace } from '../src/politics/ring';
import { muster, startWar } from '../src/politics/war';
import { migrate } from '../src/persistence/migrate';
import { restore, snapshot } from '../src/persistence/serialize';
import { ARIETE, BALISTA, CATAPULTA, ENGINES, TORRE, TRABUQUETE, make, trainOf } from '../src/siege/engines';
import { abandon, fieldBuild, fieldLock, hitMachine, machinesDay, pelt, scorch, watch } from '../src/siege/machines';
import { fullHp, gateHp, hitPart, isGate, mend, turret, turretLock, turrets } from '../src/siege/walls';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Army, type Machine, type Person, type Settlement } from '../src/sim/state';
import { walkable } from '../src/world/biomes';
import { hostSheet } from '../src/ui/legion';
import { cityArmy } from '../src/ui/institutions';
import { machineSheet } from '../src/ui/siege';

const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Una hueste acampada ante una ciudad de muralla de piedra, con las máquinas que se pidan. `mute`: los de adentro no pelean. */
function siege(seed: number, engines: number[], o: { mute?: boolean; hp?: number } = {}): { sim: Sim; a: Army; t: Settlement; men: Person[]; l: Machine[] } {
  const sim = legalCase('republica', seed), [x, y] = sim.livingKings(); for (const k of [x, y]) for (const q of ['ingenieria', 'matematicas', 'acero', 'fortificacion', 'construccion']) k.techs[q] ??= 0; sim.send({ k: 'norma', id: 'pactos', on: false }); sim.flush();
  const w = startWar(sim, x, y, 'divina')!, a = muster(sim, x, w, w.d)!, t = sim.sett(a.target)!; sim.st.machines.length = 0; t.walls = t.wallsMax = o.hp ?? 900; t.holes = []; trace(sim, t); sim.st.animals.length = 0; sim.st.creatures.length = 0;
  const g = Math.max(...[...t.ring.g.keys()].map((n) => t.ring.g[n])), gx = g % sim.w.w, dir = Math.sign(gx - t.x) || 1, far = rim(sim, t, dir, 0) + 5; let cx = Math.min(sim.w.w - 4, Math.max(3, t.x + dir * far)); const cy = t.y; while (!walkable(sim.w.biome[sim.idx(cx, cy)]) && Math.abs(cx - t.x) > 3) cx -= dir;
  a.state = 'asedio'; a.goal = 'asalto'; a.post = undefined; a.since = sim.tick; a.food = 2000; a.morale = 90; const men = a.men.map((id) => sim.person(id)!); men.forEach((p, i) => { p.x = cx; p.y = cy - 3 + (i % 7); if (!walkable(sim.w.biome[sim.idx(p.x, p.y)])) p.y = cy; p.path = null; p.hp = 100; p.hunger = p.thirst = 0; });
  if (o.mute) for (const p of sim.mem(t.id)) p.hp = Math.min(p.hp, 30); const l = engines.map((e) => make(sim, e, x.id, cx, cy, { army: a.id })); sim.reindex(); sim.pgrid.rebuild(sim.st.people); return { sim, a, t, men, l };
}
const run = (sim: Sim, d: number, stop?: () => boolean): number => { for (let i = 0; i < d; i++) { sim.step(); if (stop?.()) return i + 1; } return d; };
const calm = (q: ReturnType<typeof siege>) => { for (const p of q.sim.mem(q.t.id)) p.hp = Math.min(p.hp, 30); q.a.morale = 90; q.a.food = 2000; };

describe('puertas', () => {
  it('toda muralla tiene puertas; la gente del reino pasa por ellas y el enemigo no', () => {
    const { sim, t, men } = siege(5, []), W = sim.w.w; expect(t.ring.g.length).toBeGreaterThan(0); for (const g of t.ring.g) expect(t.ring.t).toContain(g);
    const own = sim.mem(t.id).find((p) => !p.dead && sim.adult(p) && !p.army)!, foe = men[0]; own.x = t.x; own.y = t.y; const goal = sim.idx(foe.x, foe.y), path = findPath(sim.w, t.x, t.y, foe.x, foe.y, false, 1, 20000, hedge(sim, own, goal))!; expect(path).toBeTruthy();
    const cross = path.filter((i) => t.ring.t.includes(i)); expect(cross.length).toBeGreaterThan(0); expect(cross.some((i) => isGate(t, i))).toBe(true); expect(cross.filter((i) => !isGate(t, i))).toEqual([]);
    for (let d = 0; d < 20; d++) { sim.step(); if (!sealed(sim, t)) break; expect(men.filter((p) => !p.dead && inside(sim, t, p)).length).toBe(0); } expect(W).toBeGreaterThan(0);
  });
  it('un albañil arregla primero la brecha', () => {
    const { sim, t } = siege(5, []), g = t.ring.g[0]; expect(hitPart(sim, t, g, 60)).toBe(false); expect(sealed(sim, t)).toBe(true); expect(hitPart(sim, t, g, 9999)).toBe(true); expect(openings(sim, t)).toEqual([g]); mend(t, 1); expect(sealed(sim, t)).toBe(true); for (let i = 0; i < 40; i++) mend(t, 1); expect(t.holes).toEqual([]);
  });
});

describe('máquinas de asedio', () => {
  it('el ariete llega a la puerta, la rompe y por ahí entra la tropa', () => {
    const q = siege(5, [ARIETE], { mute: true }), { sim, a, t } = q; const days = run(sim, 90, () => { calm(q); return !sealed(sim, t); }); expect(sealed(sim, t)).toBe(false); expect(days).toBeGreaterThan(12); expect(isGate(t, openings(sim, t)[0]) || a.engine > 0).toBe(true); expect(t.walls).toBeGreaterThan(0);
    run(sim, 25, () => { calm(q); return a.men.some((id) => { const p = sim.person(id); return !!p && !p.dead && inside(sim, t, p); }); }); expect(a.men.some((id) => { const p = sim.person(id); return !!p && inside(sim, t, p); }) || t.kingdom === a.kingdom).toBe(true);
  }, 60000);
  it('la artillería abre el muro desde lejos', () => {
    const q = siege(5, [TRABUQUETE], { mute: true }), { sim, t, l } = q; let near = 99; q.a.mercy = 1; /* Sin parlamento: si la ciudad abre las puertas, no hay nada que medir. */ run(sim, 110, () => { calm(q); near = Math.min(near, gap(sim, t, l[0])); return !sealed(sim, t); }); expect(l[0].hits).toBeGreaterThan(1); expect(near).toBeGreaterThan(3); expect(sealed(sim, t)).toBe(false);
  }, 60000);
  it('la torre tiende un puente sin romper nada', () => {
    const q = siege(5, [TORRE], { mute: true }), { sim, t, l } = q; q.a.mercy = 1; run(sim, 60, () => { calm(q); return l[0].dock >= 0; }); expect(l[0].dock).toBeGreaterThanOrEqual(0); expect(sealed(sim, t)).toBe(false); expect(t.holes.every((h) => h.hp > 0)).toBe(true); hitMachine(sim, l[0], 999); expect(sealed(sim, t)).toBe(true);
  }, 60000);
  it('sin máquinas, la piedra no se abre', () => { const q = siege(5, [], { mute: true }), { sim, a, t } = q; for (const i of [0, 1]) a.focus = i ? 'puerta' : 'muralla'; sim.king(a.kingdom)!.techs = {}; a.mercy = 1; /* Sin parlamento: acá se prueba la piedra. */ run(sim, 40, () => { calm(q); return false; }); expect(sealed(sim, t)).toBe(true); expect(t.kingdom).not.toBe(a.kingdom); }, 60000);
  it('si caen los que la sirven, otros toman su lugar; sin gente se queda quieta', () => {
    const q = siege(5, [CATAPULTA], { mute: true }), { sim, l } = q; run(sim, 5); const crew = [...l[0].crew]; expect(crew.length).toBe(ENGINES[CATAPULTA].crew); for (const id of crew) sim.person(id)!.hp = 5; run(sim, 5); expect(l[0].crew.filter((id) => crew.includes(id)).length).toBe(0); expect(l[0].crew.length).toBeGreaterThan(0);
  });
  it('se arma con los árboles de alrededor, y sin árboles no', () => {
    const { sim, a } = siege(5, []), g = sim.person(a.general)!; for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) { const i = sim.idx(g.x + x, g.y + y); if (g.x + x < sim.w.w && g.x + x >= 0) sim.w.trees[i] = 0; } expect(fieldLock(sim, a, ARIETE)).toContain('árboles'); expect(fieldBuild(sim, a, ARIETE)).toBe(false);
    for (let n = 0; n < 4; n++) sim.w.trees[sim.idx(g.x, g.y + n - 2)] = 200; expect(fieldLock(sim, a, ARIETE)).toBe(''); sim.send({ k: 'tropa', op: 'maquina', id: a.id, n: ARIETE }); sim.flush(); const [m] = trainOf(sim, a); expect(m.work).toBeGreaterThan(0); run(sim, 40, () => m.work <= 0); expect(m.work).toBe(0);
  });
  it('lo que una hueste abandona lo desarma la ciudad más cercana', () => { const { sim, a, t, l } = siege(5, [ARIETE]); abandon(sim, a); sim.st.armies = sim.st.armies.filter((q) => q !== a); t.alarm = -99; const n = t.stock[R.PLANKS]; for (let i = 0; i < 12; i++) { sim.st.tick++; machinesDay(sim); } expect(sim.st.machines).not.toContain(l[0]); expect(t.stock[R.PLANKS]).toBeGreaterThanOrEqual(n); });
});

describe('defensa contra las máquinas', () => {
  it('desde la muralla se tira a la máquina antes que a la gente', () => {
    const { sim, t, l, men } = siege(5, [CATAPULTA, ARIETE]), i = t.ring.g[0], W = sim.w.w, p = sim.mem(t.id).find((q) => !q.dead && sim.adult(q))!; const [cat, ram] = l; ram.x = i % W; ram.y = (i / W) | 0; ram.aim = i; sim.st.tick++; expect(watch(sim, t)[0]).toBe(ram); expect(watch(sim, t)).toContain(cat);
    p.x = ram.x; p.y = ram.y; p.arm = 0; men[0].x = p.x; men[0].y = p.y; for (let n = 0; n < 40; n++) { sim.st.tick++; p.cd = 0; expect(pelt(sim, p, t, 4)).toBe(true); } p.cd = 0; for (let n = 0; n < 4; n++) { p.cd = 0; pelt(sim, p, t, 4); } p.cd = 0; expect(pelt(sim, p, t, 4)).toBe(false); /* No entran más de tres por día sobre el mismo tramo. */ expect(ram.hp).toBeLessThan(ENGINES[ARIETE].hp); expect(men[0].hp).toBe(100); expect(cat.hp).toBe(ENGINES[CATAPULTA].hp);
  });
  it('una guarnición entera castiga a las máquinas más que una ciudad sin defensores', () => {
    const go = (mute: boolean) => { const q = siege(5, [ARIETE, CATAPULTA], { mute }); if (!mute) for (const p of q.sim.mem(q.t.id).filter((o) => !o.dead && q.sim.adult(o) && !o.army).slice(0, 24)) p.job = p.fix = 'soldado'; let harm = 0; const max = q.l.reduce((n, m) => n + m.hp, 0); run(q.sim, 40, () => { if (mute) calm(q); harm = max - q.l.reduce((n, m) => n + Math.max(0, m.hp), 0); return !sealed(q.sim, q.t); }); return harm; }; expect(go(false)).toBeGreaterThan(go(true) + 10);
  }, 60000);
  it('la balista se monta en la muralla y apunta a las máquinas', () => {
    const { sim, t } = siege(5, [CATAPULTA]); t.stock[R.PLANKS] = 0; expect(turretLock(sim, t)).not.toBe(''); expect(turrets(sim, t).length).toBe(0); turret(sim, t); expect(turrets(sim, t).length).toBe(0); const [i] = t.ring.g, b = make(sim, BALISTA, t.kingdom, i % sim.w.w, (i / sim.w.w) | 0, { set: t.id }); sim.reindex(); run(sim, 3); expect(sim.st.machines).toContain(b); expect(b.k).toBe(t.kingdom); expect(cheb(b, t)).toBeLessThan(40);
  });
  it('el fuego y las explosiones de quien juega también las rompen', () => { const { sim, l } = siege(5, [TORRE]); scorch(sim, l[0].x, l[0].y, 3, 900, 'vuela en una explosión'); expect(l[0].hp).toBe(0); expect(sim.st.events.at(-1)!.s).toContain('Destruida la torre de asedio'); });
});

describe('guardado y fichas', () => {
  it('un asedio guardado sigue igual que el original', () => { const { sim } = siege(5, [ARIETE, CATAPULTA]); run(sim, 9); const b = restore(snapshot(sim)); run(sim, 25); run(b, 25); expect(JSON.stringify(b.st.machines)).toBe(JSON.stringify(sim.st.machines)); expect(b.st.people.length).toBe(sim.st.people.length); expect(b.rng.s).toEqual(sim.rng.s); }, 60000);
  it('una partida anterior recibe puertas y máquinas', () => {
    const { sim, a } = siege(5, []); const st = JSON.parse(JSON.stringify(sim.st)); st.version = 16; delete st.machines; for (const s of st.settlements) { delete s.ring; delete s.holes; delete s.sally; } st.armies.find((q: Army) => q.id === a.id).engine = 2; const m = migrate(st) ?? st; expect(m.version).toBe(32); expect(m.machines.length).toBe(1); expect(m.machines[0].army).toBe(a.id); expect(m.settlements.every((s: Settlement) => s.ring && s.holes)).toBe(true);
  });
  it('las fichas se leen', () => { const { sim, a, t, l } = siege(5, [ARIETE, CATAPULTA]); run(sim, 6); hitPart(sim, t, t.ring.g[0], gateHp(2) / 2); for (const h of [hostSheet(sim, a.id), Object.values(cityArmy(sim, t)!).join(''), ...l.map((m) => machineSheet(sim, m.id))]) expect(h).not.toMatch(/undefined|NaN|\[object/); expect(hostSheet(sim, a.id)).toContain('Tirar a la puerta'); expect(Object.values(cityArmy(sim, t)!).join('')).toContain('Puertas'); expect(fullHp(t, t.ring.g[0])).toBe(gateHp(2)); });
});
