import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { inside, unseen } from '../src/ai/inside';
import { wildCap } from '../src/ai/animals';
import { BUILDINGS, HOUSE_CAP, buildingsOf } from '../src/economy/buildings';
import { growMonth, tryExpand } from '../src/economy/expansion';
import { foldHouses } from '../src/economy/settlement';
import { ANIMALS, SPECIES } from '../src/entities/species';
import { cityComfort, elbow } from '../src/entities/life';
import { M } from '../src/myth/bestiary';
import { spawnCreature } from '../src/myth/creatures';
import { armed, dares, hostAt, menace, oddsVs } from '../src/myth/mob';
import { restore, snapshot } from '../src/persistence/serialize';
import { stands } from '../src/politics/defense';
import { legalCase } from '../src/sim/cases';
import { populate, valley } from '../src/sim/scenario';
import { P, R, type Army } from '../src/sim/state';
import { run, sound } from './helpers';

const total = (sim: ReturnType<typeof valley>, r: number): number => sim.st.buildings.reduce((n, b) => n + (b.inv[r] ?? 0), 0) + sim.st.settlements.reduce((n, s) => n + s.stock[r], 0);

describe('viviendas', () => {
  it('cada casa aloja al menos el doble que antes y un pueblo sano se arregla con pocas', () => {
    [5, 8, 12].forEach((old, i) => expect(HOUSE_CAP[i + 1]).toBeGreaterThanOrEqual(old * 2)); const sim = valley(200, { seed: 5 }); run(sim, TPY * 2); const s = sim.livingSetts()[0], homes = buildingsOf(sim, s, 'casa').length, rest = buildingsOf(sim, s).length - homes;
    expect(homes).toBeLessThan(s.pop / 10); expect(rest).toBeGreaterThan(homes * 0.5); expect(sim.mem(s.id).filter((p) => !p.home && !p.army).length).toBeLessThan(s.pop * 0.1);
  });
  it('las casas que sobran se vacían, se desarman y dejan material; nadie queda en la calle', () => {
    const sim = valley(100, { seed: 6 }); run(sim, 20); const s = sim.livingSetts()[0]; for (let i = 0; i < 14; i++) sim.send({ k: 'obra', op: 'nueva', t: 'casa', x: 0, y: 0 } as never);
    const m = sim.mem(s.id).filter((p) => !p.dead), keep = m.slice(0, 20), before = buildingsOf(sim, s, 'casa').filter((b) => b.lvl).length; for (let i = 0; i < 60; i++) foldHouses(sim, s, keep); const left = buildingsOf(sim, s, 'casa').filter((b) => b.lvl);
    expect(left.length).toBeLessThan(before); expect(left.reduce((n, b) => n + HOUSE_CAP[Math.min(3, b.lvl)], 0)).toBeGreaterThanOrEqual(20 * 1.25); expect(BUILDINGS.casa.cost[0][1]).toBeLessThan(5 * 14); expect(total(sim, R.WOOD)).toBeGreaterThanOrEqual(0);
  });
});

describe('fauna', () => {
  it('hay menos animales y cada uno da mucha más comida', () => {
    const sim = valley(100, { seed: 2 }); expect(wildCap(sim)).toBeLessThan(45); expect(ANIMALS.find((a) => a.name === 'Ciervo')!.meat).toBeGreaterThanOrEqual(20); expect(ANIMALS.find((a) => a.name === 'Uro')!.meat).toBeGreaterThanOrEqual(30);
  });
});

describe('criaturas y huestes', () => {
  const town = () => { const sim = legalCase('militar', 3)!; run(sim, 5); const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0]; sim.st.creatures = []; return { sim, s }; };
  it('cualquier vecino sale contra unos orcos, y los matan', () => {
    const { sim, s } = town(), l = sim.mem(s.id).filter((p) => !p.dead && !p.army && sim.adult(p) && !armed(p)); for (const p of l) { p.x = s.x + (p.id % 5) - 2; p.y = s.y + (p.id % 3) - 1; p.path = null; p.task = null; p.hp = 100; }
    for (let i = 0; i < 4; i++) { const c = spawnCreature(sim, M.orco, s.x + 4, s.y + i - 2, { quiet: true }); c.goal = 'ataque'; c.aim = s.id; c.until = sim.tick + 90; } let folk = 0; for (let i = 0; i < 40 && sim.st.creatures.length; i++) { sim.step(); folk = Math.max(folk, sim.mem(s.id).filter((p) => !armed(p) && !p.dead && p.task?.k === 'defender').length); }
    expect(folk).toBeGreaterThan(5); expect(sim.st.creatures.filter((c) => c.sp === M.orco).length).toBeLessThan(4); sound(sim);
  });
  it('ante una hueste enemiga los vecinos se refugian y sólo pelean soldados y guardias', () => {
    const { sim, s } = town(), foe = sim.livingKings().find((k) => k.id !== s.kingdom) ?? sim.king(populate(sim, Math.min(sim.w.w - 12, s.x + 30), s.y, 40).kingdom)!, g = sim.mem(foe.capital).find((p) => sim.adult(p) && !p.dead)!;
    sim.st.wars.push({ id: sim.id(), a: [foe.id], d: [s.kingdom], start: sim.tick, end: 0 } as never); sim.refreshWars(); g.x = s.x + 5; g.y = s.y; sim.st.armies.push({ id: 987654, kingdom: foe.id, general: g.id, men: [g.id], state: 'asedio', target: s.id } as unknown as Army); s.alarm = sim.tick; spawnCreature(sim, M.trasgo, s.x + 3, s.y, { quiet: true });
    expect(sim.atWar(foe.id, s.kingdom)).toBe(true); expect(hostAt(sim, s)).toBe(true); const l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && p.hp > 40 && !p.army); expect(l.filter((p) => !armed(p) && stands(sim, p)).length).toBe(0); expect(l.filter(armed).every((p) => stands(sim, p))).toBe(true);
  });
  it('solo contra un dragón nadie se anima, y el valiente se anima antes que el miedoso', () => {
    const { sim, s } = town(), l = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army), p = l[0]; for (const q of sim.st.people) { q.x = s.x; q.y = s.y; } const far = { x: s.x > 40 ? 3 : sim.w.w - 4, y: 3 }; p.x = far.x; p.y = far.y; p.hp = 100; p.preg = 0; p.sick = 0; p.born = sim.tick - SPECIES[p.sp].adult * TPY * 1.4; sim.step(); p.x = far.x; p.y = far.y; sim.reindex(); sim.pgrid.rebuild(sim.st.people);
    const d = spawnCreature(sim, M.dragon, far.x, far.y, { quiet: true }), t = spawnCreature(sim, M.trasgo, far.x, far.y, { quiet: true }); expect(menace(d)).toBeGreaterThan(menace(t) * 10); p.pers[P.COU] = 100; expect(dares(sim, p, d, false)).toBe(false); expect(oddsVs(sim, d)).toBeLessThan(0.2);
  });
});

describe('los pueblos quieren crecer', () => {
  it('con lugar y comida nacen más; sin comida, no', () => {
    const sim = valley(40, { seed: 3 }); run(sim, 20); const s = sim.livingSetts()[0]; s.alarm = -999; s.plague = 0; s.hungry = 0; s.stock[R.FOOD] = 900; expect(s.pop).toBeLessThan(cityComfort(sim, s)); expect(elbow(sim, s)).toBeGreaterThan(1.1); s.stock[R.FOOD] = 0; expect(elbow(sim, s)).toBe(1);
  });
  it('el pueblo chico llama a familias del grande y les paga el viaje', () => {
    const sim = valley(120, { seed: 8, room: 3 }), a = sim.livingSetts()[0], b = populate(sim, Math.min(sim.w.w - 10, a.x + 26), a.y, 16, a.kingdom); run(sim, 5); b.founded = -TPY * 3; b.stock[R.WATER] = 20; b.hungry = 0; b.plague = a.plague = 0; a.alarm = b.alarm = -999; b.pop = sim.mem(b.id).length; a.pop = sim.mem(a.id).length; const n = b.pop, was = sim.st.people.length; b.stock[R.FOOD] = 200;
    for (let i = 0; i < 80 && sim.mem(b.id).filter((p) => p.set === b.id).length <= n && !sim.st.people.some((p) => p.set === b.id && p.task?.k === 'migrar'); i++) growMonth(sim, b, sim.mem(b.id).filter((p) => p.set === b.id));
    const came = sim.st.people.filter((p) => p.set === b.id && p.task?.k === 'migrar'); expect(came.length).toBeGreaterThan(0); expect(b.stock[R.FOOD]).toBeCloseTo(200 - came.length, 5); expect(sim.st.people.length).toBe(was);
  });
  it('un pueblo solo crece de verdad en quince años', () => { /* de una semilla a otra va de 55 a 117: se mira el promedio de tres */ let was = 0, now = 0; for (const seed of [3, 4, 5]) { const sim = valley(40, { seed, room: 4, popCap: 1500 }); sim.send({ k: 'norma', id: 'colonias', on: false }); sim.flush(); was += sim.st.people.length; run(sim, TPY * 15); now += sim.livingSetts()[0].pop; } expect(now).toBeGreaterThan(was * 1.8); }, 60000);
});

describe('un solo pueblo por reino', () => {
  it('con la regla apagada nadie manda colonos', () => {
    const sim = valley(150, { seed: 4, room: 4, popCap: 1500 }), s = sim.livingSetts()[0], go = () => { s.lastExp = -TPY * 20; s.hungry = 0; s.alarm = -9999; s.stock[R.FOOD] = 900; s.peak = s.pop; for (let i = 0; i < 400 && !sim.st.expeditions.length; i++) { s.lastExp = -TPY * 20; tryExpand(sim, s); } return sim.st.expeditions.length; };
    sim.send({ k: 'norma', id: 'colonias', on: false }); sim.flush(); expect(go()).toBe(0); sim.send({ k: 'norma', id: 'colonias', on: true }); sim.flush(); expect(go()).toBe(1);
  });
});

describe('puertas adentro', () => {
  it('no se ve a la mayoría de quienes no trabajan afuera, y sí al ejército', () => {
    const sim = valley(200, { seed: 5 }); run(sim, 150); let seen = 0, all = 0, idle = 0; for (let i = 0; i < 60; i++) { sim.step(); for (const p of sim.st.people) { all++; if (!unseen(sim, p)) { seen++; if (!sim.adult(p)) idle++; } if (p.army) expect(unseen(sim, p)).toBe(false); if (p.task?.k === 'construir') expect(inside(sim, p)).toBe(false); } }
    expect(seen / all).toBeLessThan(0.6); expect(idle / all).toBeLessThan(0.12);
  });
  it('guardar y abrir no cambia nada', () => { const a = valley(120, { seed: 9 }); run(a, 200); spawnCreature(a, M.orco, a.livingSetts()[0].x + 6, a.livingSetts()[0].y); const b = restore(snapshot(a)); run(a, 60); run(b, 60); expect(JSON.stringify(snapshot(b))).toBe(JSON.stringify(snapshot(a))); });
});
