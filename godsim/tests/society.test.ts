import { beforeAll, describe, expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { POWERS } from '../src/divine/powers';
import { kill } from '../src/entities/life';
import { hasTech } from '../src/politics/tech';
import { startWar } from '../src/politics/war';
import { makePeace } from '../src/politics/diplomacy';
import { fingerprint } from '../src/persistence/serialize';
import { Sim } from '../src/sim/sim';
import { make, run, settle } from './helpers';

/** Reglas que deben valer en cualquier momento de cualquier partida. */
function check(sim: Sim): void {
  const { st, w } = sim, ids = new Set<number>();
  for (const p of st.people) {
    expect(p.dead).toBe(0); expect(ids.has(p.id)).toBe(false); ids.add(p.id);
    expect(p.x >= 0 && p.y >= 0 && p.x < w.w && p.y < w.h && Number.isInteger(p.x)).toBe(true);
    for (const v of [p.hp, p.hunger, p.thirst, p.gold, p.happy, p.loyal]) expect(Number.isFinite(v)).toBe(true);
    if (p.spouse) { const q = sim.person(p.spouse); expect(q?.spouse === p.id || !!q?.wives.includes(p.id), 'pareja recíproca, o una de las esposas de una casa polígama').toBe(true); }
    for (const c of p.children) { const q = sim.anyone(c); if (q && !q.traits.includes('adoptado')) expect([q.mother, q.father]).toContain(p.id); }
    if (p.army) expect(st.armies.some((a) => a.id === p.army && a.men.includes(p.id))).toBe(true);
    if (p.exp) expect(st.expeditions.some((e) => e.id === p.exp)).toBe(true);
    if (p.religion) expect(sim.religion(p.religion)).toBeTruthy();
  }
  for (const s of st.settlements) if (!s.dead) {
    expect(sim.king(s.kingdom)?.dead).toBe(0);
    for (const n of s.stock) { expect(n).toBeGreaterThan(-0.001); expect(Number.isFinite(n)).toBe(true); }
    for (const b of s.bld) { const q = sim.buildings.get(b)!; expect(q).toBeTruthy(); expect(w.bld[sim.idx(q.x, q.y)]).toBe(q.id); }
  }
  for (const k of st.kingdoms) if (!k.dead) { if (k.ruler) expect(sim.anyone(k.ruler)).toBeTruthy(); }
  for (const e of st.events) { expect(e.s).not.toMatch(/undefined|NaN|\[object|null/); expect(e.t).toBeLessThanOrEqual(st.tick); }
}

describe('una partida de 60 años', () => {
  let sim: Sim;
  beforeAll(() => { sim = make('sociedad', 144, 108); settle(sim); run(sim, TPY * 60); });
  test('conserva las invariantes', () => check(sim));
  test('la población crece por nacimientos y sus familias son trazables', () => {
    expect(sim.st.people.length).toBeGreaterThan(80); const born = sim.st.people.filter((p) => p.mother); expect(born.length).toBeGreaterThan(sim.st.people.length * 0.7);
    for (const p of born) expect(p.bio.length).toBeGreaterThan(0);
  });
  test('hay economía, técnica e historia', () => {
    expect(sim.livingSetts().length).toBeGreaterThanOrEqual(3); expect(sim.st.buildings.some((b) => b.type === 'casa' && b.lvl > 0)).toBe(true);
    expect(sim.livingKings().some((k) => hasTech(k, 'agricultura'))).toBe(true);
    const types = new Set(sim.st.events.map((e) => e.type)); for (const t of ['fundacion', 'reino', 'coronacion', 'tecnologia', 'muerte']) expect(types.has(t as never)).toBe(true);
  });
  test('la muerte de un gobernante abre la sucesión', () => {
    const k = sim.livingKings().sort((a, b) => b.pop - a.pop)[0], old = sim.person(k.ruler)!; kill(sim, old, 'vejez');
    expect(k.ruler).not.toBe(old.id); expect(k.ruler).toBeGreaterThan(0); run(sim, 1); expect(sim.graves.has(old.id)).toBe(true);
  });
  test('la guerra moviliza personas reales y la paz las devuelve', () => {
    const [a, b] = sim.livingKings().sort((x, y) => y.pop - x.pop); for (const q of sim.st.wars) if (!q.end) makePeace(sim, q); const w = startWar(sim, a, b, 'territorio')!; expect(w).toBeTruthy(); expect(sim.atWar(a.id, b.id)).toBe(true);
    let peak = 0; for (let i = 0; i < 400 && !w.end; i++) { sim.step(); peak = Math.max(peak, sim.st.people.filter((p) => p.army).length); } expect(peak).toBeGreaterThan(4);
    makePeace(sim, w); expect(sim.atWar(a.id, b.id)).toBe(false); run(sim, TPY * 3); check(sim);
  });
});

test('cada poder divino altera el mundo y deja el estado sano', () => {
  const base = make('poderes', 112, 84); settle(base, [0, 3]); run(base, TPY * 12);
  for (const pw of POWERS) {
    const sim = new Sim(structuredClone(base.st)), s = sim.livingSetts()[0]; let { x, y } = s;
    if (pw.id === 'tsunami') { const i = sim.w.biome.findIndex((b, j) => b === 1 && j % 112 > 8 && j % 112 < 100); x = i % 112; y = (i / 112) | 0; }
    if (pw.id === 'purificar') { sim.send({ k: 'poder', p: 'radiacion', x, y, r: 5 }); }
    if (pw.id === 'resurreccion') { const p = sim.mem(s.id)[0]; kill(sim, p, 'vejez'); run(sim, 1); }
    if (pw.id === 'inmortalidad' || pw.id === 'maldicion') { const p = sim.st.people[0]; x = p.x; y = p.y; }
    if (pw.id === 'cordura') { const p = sim.st.people[0]; x = p.x; y = p.y; sim.send({ k: 'poder', p: 'locura', x, y, r: 0, id: p.id }); }
    sim.flush(); const before = fingerprint(sim); sim.send({ k: 'poder', p: pw.id, x, y, r: pw.radius }); sim.flush();
    expect(fingerprint(sim), pw.id).not.toBe(before); run(sim, 150); check(sim);
  }
}, 60000);

test('editar terreno bajo una ciudad no corrompe el estado', () => {
  const sim = make('editor', 112, 84); settle(sim, [0]); run(sim, TPY * 8); const s = sim.livingSetts()[0];
  sim.send({ k: 'terreno', x: s.x + 2, y: s.y, r: 5, op: 'bioma', b: 1 }); run(sim, 60); check(sim);
  sim.send({ k: 'terreno', x: s.x, y: s.y, r: 9, op: 'bioma', b: 16 }); run(sim, 400); check(sim);
});
