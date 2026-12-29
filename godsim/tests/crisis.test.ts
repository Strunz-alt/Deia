import { describe, expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { burnBuilding } from '../src/economy/buildings';
import { census } from '../src/economy/labor';
import { stateOf } from '../src/economy/status';
import { kill } from '../src/entities/life';
import { fingerprint, restore, snapshot } from '../src/persistence/serialize';
import { startWar, orderArmy } from '../src/politics/war';
import { valley } from '../src/sim/scenario';
import { R } from '../src/sim/state';
import { B } from '../src/world/biomes';
import { make, run, settle } from './helpers';

describe('cuando algo sale mal', () => {
  test('perder un depósito quita capacidad y mercadería, y deja restos', () => {
    const sim = valley(100); run(sim, 200); const s = sim.livingSetts()[0], b = s.bld.map((i) => sim.buildings.get(i)!).find((q) => q.type === 'granero' && q.lvl)!, cap = s.cap[R.FOOD], food = s.stock[R.FOOD];
    burnBuilding(sim, b.id, 9999); expect(s.cap[R.FOOD]).toBeLessThan(cap); expect(s.stock[R.FOOD]).toBeLessThan(food * 0.85); expect(sim.st.drops.some((d) => d.r === R.FOOD && d.x === b.x && d.y === b.y)).toBe(true); run(sim, 60);
  });
  test('sin yacimientos hay crisis, se dejan de pedir mineros y la vida sigue', () => {
    const sim = valley(100); run(sim, 60); sim.w.oreN.fill(0); run(sim, TPY * 2); const s = sim.livingSetts()[0];
    expect(s.crises.some((c) => c.k === 'minas')).toBe(true); expect(s.jobs.minero).toBe(0); expect(s.pop).toBeGreaterThan(80);
  });
  test('un camino cortado no deja a nadie esperando para siempre', () => {
    const sim = valley(100); run(sim, 150); const s = sim.livingSetts()[0], x = s.x + s.radius - 1; for (let y = 0; y < sim.w.h; y++) sim.setBiome(sim.idx(x, y), B.DEEP); sim.invalidateRegions(); sim.reindex(); run(sim, TPY * 3);
    for (const p of sim.st.people) if (p.task && !['comerciar', 'migrar'].includes(p.task.k)) expect(sim.tick - (p.task.s ?? sim.tick)).toBeLessThan(263); expect(s.pop).toBeGreaterThan(60);
  });
  test('un pueblo vacío se vuelve ruina', () => {
    const sim = valley(100); run(sim, 30); const s = sim.livingSetts()[0]; for (const p of [...sim.st.people]) kill(sim, p, 'peste'); run(sim, 40); expect(s.dead).toBeGreaterThan(0); expect(sim.st.ruins.length).toBe(1); run(sim, 200);
  });
});

test('el jugador fija cupos de oficio y puede devolver el mando', () => {
  const sim = valley(100); run(sim, 100); const s = sim.livingSetts()[0], miners = () => sim.mem(s.id).filter((p) => !p.dead && p.job === 'minero').length;
  sim.send({ k: 'oficio', s: s.id, job: 'minero', n: 20 }); run(sim, 25); expect(miners()).toBeGreaterThanOrEqual(18); expect(miners()).toBeLessThanOrEqual(20);
  sim.send({ k: 'oficio', s: s.id, job: 'minero', n: 0 }); run(sim, 25); expect(miners()).toBe(0); sim.send({ k: 'oficio', s: s.id, job: 'minero', n: -1 }); run(sim, 30); expect(s.quota.minero).toBeUndefined(); expect(miners()).toBeGreaterThan(0);
  const c = census(sim, s); expect(c.adults + c.children).toBe(c.total); for (const p of sim.st.people) expect(stateOf(sim, p)).toBeTruthy();
});

test('un ejército come de lo que lleva y obedece la orden de retirarse', () => {
  /* semilla con dos reinos vivos a los 45 años */ const sim = make('e', 144, 108); settle(sim); run(sim, TPY * 45); const [a, b] = sim.livingKings().sort((x, y) => y.pop - x.pop); for (const p of sim.mem(a.capital).filter((q) => sim.adult(q) && q.id !== a.ruler)) { p.job = 'soldado'; p.hp = 100; } startWar(sim, a, b, 'territorio');
  const old = new Set(sim.st.armies.map((q) => q.id)), mine = () => sim.st.armies.find((q) => !old.has(q.id) && q.kingdom === a.id)!; let army = mine(); for (let i = 0; i < 500 && !army; i++) { sim.step(); army = mine(); } expect(army).toBeTruthy(); const food = army.food; expect(food).toBeGreaterThan(0);
  for (let i = 0; i < 90 && sim.st.armies.includes(army) && army.food >= food; i++) sim.step(); if (sim.st.armies.includes(army)) { expect(army.food).toBeLessThan(food); orderArmy(sim, army, 'retirar'); expect(army.state).toBe('retirada'); }
});

test('la economía también es determinista al guardar y cargar', () => { const a = valley(100); run(a, 333); const b = restore(snapshot(a)); run(a, 250); run(b, 250); expect(fingerprint(b)).toBe(fingerprint(a)); });
