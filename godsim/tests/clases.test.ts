import { expect, test } from 'vitest';
import { spawnAnimal } from '../src/ai/animals';
import { ARMS, ranged } from '../src/entities/gear';
import { ANIMALS } from '../src/entities/species';
import { classIn, classOf, headcount, ranks, wants } from '../src/military/classes';
import { ROLE } from '../src/military/tables';
import { living, startShift, unitsMonth } from '../src/military/units';
import { fromText, toText } from '../src/persistence/serialize';
import { migrate } from '../src/persistence/migrate';
import { troops } from '../src/politics/command';
import { muster, startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Kingdom, type Settlement } from '../src/sim/state';
import { B } from '../src/world/biomes';
import { arena, fight } from './arena';

const HORSE = ANIMALS.findIndex((d) => d.tame === 'montura');
/** Un reino con tantos soldados, sin unidades y con la tierra que se le pida alrededor. */
function realm(seed: number, n: number, land?: number, techs: string[] = []): { sim: Sim; k: Kingdom; s: Settlement } {
  const sim = legalCase('antiguo', seed), k = sim.livingKings()[0], s = sim.sett(k.capital)!; for (const u of sim.st.units) { for (const id of u.men) sim.squad.delete(id); u.men = []; u.subs = []; u.dead = 1; } let c = 0; for (const p of troops(sim, k)) { p.job = 'ninguno'; p.fix = ''; p.oath = undefined; } for (const p of sim.mem(k.capital)) if (c < n && !p.dead && sim.adult(p) && p.id !== k.ruler) { p.job = 'soldado'; p.fix = 'soldado'; p.oath = undefined; c++; }
  k.techs = {}; for (const t of ['domesticacion', ...techs]) k.techs[t] = 0; k.mil.doc = 'tribal'; k.mil.mix = ''; k.mil.arts = []; k.treasury = 300; if (land !== undefined) for (let dy = -11; dy <= 11; dy++) for (let dx = -11; dx <= 11; dx++) { const x = s.x + dx, y = s.y + dy; if (x >= 0 && y >= 0 && x < sim.w.w && y < sim.w.h) { sim.w.biome[sim.idx(x, y)] = land; sim.w.trees[sim.idx(x, y)] = land === B.FOREST ? 120 : 0; } } return { sim, k, s };
}
const horses = (sim: Sim, s: Settlement, n: number): void => { for (let i = 0; i < n; i++) spawnAnimal(sim, HORSE, s.x, s.y, s.id, true); sim.reindex(); };
const pros = (sim: Sim, k: Kingdom) => living(sim, k.id).filter((u) => !u.kind && !u.levy && !u.corps);

test('la tropa sale de lo que el pueblo tiene: monte, llano con caballos, hierro y puerto', () => {
  const a = realm(3, 0, B.FOREST), b = realm(3, 0, B.PLAINS), W = wants(a.sim, a.k, a.s, ''), P = wants(b.sim, b.k, b.s, ''); expect(W.get('cazadores')!).toBeGreaterThan(P.get('cazadores')! * 1.5); expect(W.has('arqueros')).toBe(false); expect(P.has('carros')).toBe(false);
  // Sin saber de arcos de guerra hay cazadores; con el saber, arqueros. Lo avanzado no se regala.
  a.k.techs.arqueria = 0; expect(wants(a.sim, a.k, a.s, '').has('arqueros')).toBe(true); expect(wants(a.sim, a.k, a.s, 'china').has('ballesteros')).toBe(false);
  horses(b.sim, b.s, 8); expect(wants(b.sim, b.k, b.s, '').has('carros')).toBe(true); expect(wants(b.sim, b.k, b.s, '').has('cab_ligera')).toBe(false); b.k.techs.equitacion = 0; expect(wants(b.sim, b.k, b.s, '').get('cab_ligera')!).toBeGreaterThan(0.1);
  const was = P.get('pesada') ?? 0; b.k.techs.metalurgia = 0; b.s.stock[R.INGOTS] = 40; expect(wants(b.sim, b.k, b.s, '').get('pesada')!).toBeGreaterThan(was + 0.05);
  // Dos culturas con la misma tierra y el mismo saber arman ejércitos distintos.
  const E = wants(a.sim, a.k, a.s, 'egipto'), G = wants(a.sim, a.k, a.s, 'germania'); let gap = 0; for (const id of new Set([...E.keys(), ...G.keys()])) gap += Math.abs((E.get(id) ?? 0) - (G.get(id) ?? 0)); expect(gap).toBeGreaterThan(0.35);
});

test('una compañía chica sale mixta, y cuando crece se parte en dos', () => {
  const { sim, k, s } = realm(4, 8, B.PLAINS, ['arqueria']); unitsMonth(sim, k); let l = pros(sim, k); expect(l.length).toBe(1); const u = l[0]; expect(ROLE[u.role].unit).toBe(0); expect(u.subs.length).toBeGreaterThanOrEqual(2); expect(ROLE[u.sub].unit).toBe(1); expect(u.subs.length).toBeLessThan(u.men.length / 2); expect(u.subs).not.toContain(u.lead);
  const men = ranks(u, u.men.map((id) => sim.person(id)!)); expect(ROLE[classOf(sim, men[0])!.id].unit).toBe(0); expect(ROLE[classOf(sim, men.at(-1)!)!.id].unit).toBe(1);
  let n = 0; for (const p of sim.mem(s.id)) if (n < 14 && p.job !== 'soldado' && !p.dead && sim.adult(p) && p.id !== k.ruler) { p.job = 'soldado'; p.fix = 'soldado'; n++; } for (let i = 0; i < 4; i++) unitsMonth(sim, k); l = pros(sim, k); expect(l.length).toBeGreaterThan(1); expect(l.some((q) => ROLE[q.role].unit === 1)).toBe(true); expect(l.some((q) => /se parte en dos/.test(q.log.map((e) => e.s).join()))).toBe(true); expect([...headcount(l).keys()].length).toBeGreaterThan(1);
  const ids = l.flatMap((q) => q.men); expect(new Set(ids).size).toBe(ids.length);
});

test('en campaña la clase, el arma, la montura y el lugar coinciden', () => {
  const seen = new Set<number>(); for (const seed of [6, 7, 8]) {
    const { sim, k, s } = realm(seed, 26, B.PLAINS, ['arqueria', 'equitacion', 'metalurgia']); horses(sim, s, 10); for (let i = 0; i < 4; i++) unitsMonth(sim, k); s.stock[R.FOOD] = 900; for (const q of sim.livingSetts()) q.alarm = -1e6; const foe = sim.livingKings().find((q) => q !== k)!, w = startWar(sim, k, foe, 'divina')!, a = muster(sim, k, w, [foe.id]); if (!a) continue;
    for (const id of a.men) { const p = sim.person(id)!, u = sim.squad.get(id); if (!u || p.band) continue; const r = ROLE[classIn(u, id)]; seen.add(p.unit); if (r.unit === 1) { expect(p.unit, r.id).toBe(1); expect(ranged(p), `${r.id} con ${ARMS[p.arm].id}`).toBe(true); } else expect(p.unit === 1, r.id).toBe(false); if (p.unit === 2) { expect(r.unit).toBe(2); expect(sim.st.animals.some((x) => x.rider === id)).toBe(true); } if (p.unit === 0 && r.unit === 0) expect(ARMS[p.arm].reach, `${r.id} con ${ARMS[p.arm].id}`).toBeLessThan(3); }
  } expect(seen.has(0)).toBe(true); expect(seen.has(1)).toBe(true); expect(seen.has(2)).toBe(true);
});

test('una unidad con historia se reconvierte pagando y con tiempo', () => {
  const { sim, k } = realm(5, 12, B.PLAINS, ['arqueria']); unitsMonth(sim, k); const u = pros(sim, k)[0], was = u.role, to = 'escuderos'; u.xp = 80; const gold = k.treasury; expect(startShift(sim, k, u, to, 'prueba')).toBe(true); expect(u.role).toBe(was); expect(k.treasury).toBeLessThan(gold); const days = u.shift!.until - sim.tick; expect(days).toBeGreaterThan(100); expect(startShift(sim, k, u, 'hacheros', 'otra')).toBe(false);
  unitsMonth(sim, k); expect(u.role).toBe(was); sim.st.tick += days; unitsMonth(sim, k); expect(u.role).toBe(to); expect(u.shift).toBe(null); expect(u.log.at(-1)!.s).toMatch(/Cambia de armas/); k.treasury = 0; expect(startShift(sim, k, u, 'hacheros', 'sin oro')).toBe(false);
});

test('una compañía mixta se guarda, se abre y sigue peleando igual; una partida vieja también', () => {
  const mk = () => arena(62, { doc: 'legion', roles: ['lanceros', 'pesada'] }, { doc: 'legion', roles: ['pesada', 'arqueros'] }); const q = mk(); fight(q, 6); const u = q.sim.st.units.find((o) => o.army === q.a.id && !o.kind)!; u.sub = 'arqueros'; u.subs = u.men.filter((id) => id !== u.lead).slice(-4); const two = fromText(toText(q.sim)); for (let i = 0; i < 60; i++) { q.sim.step(); two.step(); } expect(toText(two)).toBe(toText(q.sim));
  const old = JSON.parse(JSON.stringify(mk().sim.st)); old.version = 33; for (const o of old.units) { delete o.sub; delete o.subs; delete o.shift; } const st = migrate(old); expect(st.units.every((o: { sub: string; subs: number[]; shift: unknown }) => o.sub === '' && Array.isArray(o.subs) && o.shift === null)).toBe(true);
});
