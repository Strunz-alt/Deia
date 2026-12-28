import { describe, expect, it } from 'vitest';
import { enlist, hands, surplus } from '../src/military/chest';
import { ban, fit, SOLDADA } from '../src/military/service';
import { muster, startWar } from '../src/politics/war';
import { genesis } from '../src/sim/genesis';
import { FOUNDERS, bandSize } from '../src/sim/peopling';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Kingdom } from '../src/sim/state';
import { TONES, paint, till, track, type Land } from '../src/render/soil';
import { B } from '../src/world/biomes';
import { sound } from './helpers';

function realm(food = 8): { sim: Sim; k: Kingdom; o: Kingdom; l: Kingdom[] } {
  const sim = legalCase('antiguo', 3); sim.st.off = ['rebeliones', 'plagas']; const l = sim.livingKings(), [k, o] = l; k.treasury = 0; sim.st.tick = 10;
  for (const s of sim.livingSetts()) { s.stock[R.FOOD] = s.pop * food; s.fisc[R.FOOD] = 0; s.hungry = 0; } return { sim, k, o, l };
}
const grain = (sim: Sim, id: number) => { const s = sim.sett(id)!; return s.stock[R.FOOD] + sim.mem(id).reduce((n, p) => n + p.grain, 0); };

describe('huestes más grandes', () => {
  it('la soldada suma gente pobre y apta, y nadie se paga dos veces', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, a = ban(sim, k, s), b = ban(sim, k, s, false, 999); expect(a.paid).toHaveLength(0); expect(b.paid.length).toBeGreaterThan(5); expect(b.n).toBe(a.n + b.paid.length); expect(new Set(b.list).size).toBe(b.n);
    for (const p of b.paid) { expect(fit(sim, p)).toBe(true); expect(p.grain + p.gold * 20).toBeLessThan(SOLDADA.poor); } expect(ban(sim, k, s, false, 3).paid).toHaveLength(3);
  });
  it('sale de un granero que existe: ni aparece grano ni se toca el que hace falta', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, p = ban(sim, k, s, false, 1).paid[0], was = grain(sim, s.id), own = p.grain; expect(hands(sim, k, s, 0)).toBeGreaterThan(0); expect(enlist(sim, k, p)).toBe(true); expect(p.grain).toBeGreaterThan(own); expect(grain(sim, s.id)).toBeCloseTo(was);
    s.stock[R.FOOD] = s.pop * 0.5; expect(surplus(s, 2)).toBe(0); expect(hands(sim, k, s, 0)).toBe(0); expect(enlist(sim, k, p)).toBe(false); expect(ban(sim, k, s, false, 999).paid).toHaveLength(0);
  });
  it('quien encabeza la guerra marcha con el contingente de su vasallo, y cada uno vuelve a su pueblo', () => {
    const size = (bound: boolean) => { const { sim, k, o, l } = realm(), v = l[2], cap = sim.sett(k.capital)!, vs = sim.sett(v.capital)!; vs.x = cap.x + 10; vs.y = cap.y; v.overlord = k.id; startWar(sim, k, o, 'divina'); const w = sim.st.wars[sim.st.wars.length - 1]; w.a = bound ? [k.id, v.id] : [k.id]; const a = muster(sim, k, w, [o.id]); expect(a).toBeTruthy(); return { a: a!, sim, vs, v }; };
    const solo = size(false), both = size(true), from = both.a.men.filter((id) => both.sim.person(id)!.set === both.vs.id); expect(from.length).toBeGreaterThan(3); expect(both.a.men.length).toBeGreaterThan(solo.a.men.length); expect(solo.a.men.some((id) => solo.sim.person(id)!.set === solo.vs.id)).toBe(false);
    expect(both.sim.st.events.some((e) => JSON.stringify(e).includes('Se suman'))).toBe(true); sound(both.sim);
  });
  it('un mundo puede nacer con más gente por civilización, sin pasar de media capacidad', () => {
    const o = { seed: 7, w: 96, h: 72, shape: 'continentes' as const, land: 0.5, warmth: 0, name: 'x', popCap: 1000 }; expect(genesis(o, [0, 1]).st.people).toHaveLength(FOUNDERS * 2); expect(genesis(o, [0, 1], { band: 40 }).st.people).toHaveLength(80); expect(bandSize({ band: 80 }, 10, 1000)).toBe(50); expect(bandSize({ band: 80 }, 100, 1000)).toBe(FOUNDERS);
  });
});

describe('el suelo pintado', () => {
  const W = 24, land = (f: (x: number, y: number) => number): Land => ({ w: W, h: W, biome: Uint8Array.from({ length: W * W }, (_, i) => f(i % W, (i / W) | 0)), cold: () => 0, ash: () => 0, rad: () => 0, cor: () => 0, bare: () => false, road: () => false, crop: () => false, free: () => true });
  it('llena cada píxel y dos cuadros vecinos coinciden en su borde', () => {
    const l = land((x, y) => (x + y < 20 ? B.SEA : x > 16 ? B.MOUNTAIN : B.PLAINS)), S = 192, a = new Uint32Array(S * S), b = new Uint32Array(S * S); paint(l, 8, 8, 8, a); expect(a.every((c) => c >>> 24 === 255)).toBe(true);
    paint(l, 4, 8, 8, b); let same = 0; for (let y = 0; y < S; y++) for (let x = 0; x < 96; x++) if (a[y * S + x] === b[y * S + x + 96]) same++; expect(same / (96 * S)).toBeGreaterThan(0.99);
  });
  it('todos los biomas tienen sus tonos, y caminos y campos no salen de su tile', () => {
    for (let b = 0; b <= B.WASTE; b++) expect(TONES[b]).toHaveLength(4); const o = new Uint32Array(72 * 72); track(o, 72, 24, 24, 24, 24, 2); till(o, 72, 0, 48, 0, 48, 0, false); const at = (x: number, y: number) => o[y * 72 + x]; expect(at(36, 36)).toBeGreaterThan(0); expect(at(47, 36)).toBeGreaterThan(0); expect(at(24, 36)).toBe(0); expect(at(50, 36)).toBe(0); expect(at(12, 60)).toBeGreaterThan(0); expect(at(0, 48)).toBe(0);
  });
});
