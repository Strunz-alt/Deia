import { describe, expect, it } from 'vitest';
import { makePeace } from '../src/politics/diplomacy';
import { startWar, muster } from '../src/politics/war';
import { planCrossing } from '../src/sea/crossing';
import { FLEET_GOALS, lurk, navyMonth, sortie } from '../src/sea/fleets';
import { launch, shipsOf } from '../src/sea/ships';
import { portOf } from '../src/sea/ports';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R } from '../src/sim/state';
import { isDeepWater } from '../src/world/biomes';
import { sound } from './helpers';

const two = (seed: number, hulls = 3) => { const sim = legalCase('estrecho', seed), [a, b] = sim.livingSetts(), ka = sim.king(a.kingdom)!, kb = sim.king(b.kingdom)!; sim.st.off = ['rebeliones', 'plagas']; for (const s of [a, b]) { s.stock[R.FOOD] = 60000; portOf(sim, s)!.lvl = 3; } while (shipsOf(sim, a).filter((q) => q.kind === 'galera').length < hulls && launch(sim, a, 'galera', true)); for (const s of [a, b]) for (const p of sim.mem(s.id).filter((q) => !q.dead && sim.adult(q) && !q.office && q.job === 'ninguno').slice(0, 14)) p.job = 'soldado'; startWar(sim, ka, kb, 'venganza'); return { sim, a, b, ka, kb }; };
const days = (sim: Sim, n: number, stop: () => boolean) => { for (let i = 0; i < n && !stop(); i++) sim.step(); };

describe('la guerra en el mar', () => {
  it('una flota puede acechar una ruta: espera en agua honda, lejos del muelle, y no frente a él', () => {
    const { sim, a, b } = two(3), q = lurk(sim, a, b)!; expect(q).toBeTruthy(); expect(isDeepWater(sim.w.biome[sim.idx(q.x, q.y)])).toBe(true); expect(Math.max(Math.abs(q.x - b.x), Math.abs(q.y - b.y))).toBeGreaterThan(4);
    sim.send({ k: 'flota', s: a.id, op: 'emboscada', aim: b.id }); sim.flush(); const f = sim.st.fleets[0]; expect(f?.then).toBe('emboscada'); expect(FLEET_GOALS.emboscada).toMatch(/acecha/); days(sim, 60, () => f.goal === 'emboscada'); expect(f.goal).toBe('emboscada'); expect(b.sea.block).toBeLessThan(1);
  }, 60000);
  it('con enemigos en el agua, el transporte sale con escolta', () => {
    const { sim, a, b, ka, kb } = two(5, 3); ka.techs.armada ??= 0; kb.techs.armada ??= 0; const army = muster(sim, ka, sim.st.wars[0], [kb.id])!; expect(army).toBeTruthy(); days(sim, 120, () => !!army.sea); if (!army.sea) expect(planCrossing(sim, army, b.x, b.y)).toBe(''); expect(army.sea).toBeTruthy(); const busy = sim.st.ships.filter((q) => q.kind === 'galera' && q.set === a.id); if (busy.length > 1 && busy.every((q) => q.use)) { const q = busy.find((o) => !o.men?.length)!; q.use = 0; q.leg = undefined; q.way = undefined; sim.sailing.set(army.id, (sim.sailing.get(army.id) ?? []).filter((o) => o !== q)); } sim.st.fleets.length = 0; for (let i = 0; i < 6 && !sim.st.fleets.length; i++) navyMonth(sim, ka); const f = sim.st.fleets.find((q) => q.then === 'escolta'); expect(f).toBeTruthy(); expect(f!.aim).toBe(army.id);
  }, 60000);
  it('una invasión llega a término: embarca, desembarca, pelea y termina con la plaza tomada, rechazada o de vuelta', () => {
    const ends: string[] = []; for (const seed of [3, 5, 8]) { const { sim, b, ka, kb } = two(seed); const a = muster(sim, ka, sim.st.wars[0], [kb.id]); if (!a) continue; let sailed = false, ashore = false, fought = false; const R0 = sim.regions()[sim.idx(b.x, b.y)]; days(sim, 420, () => { if (a.sea?.trips) sailed = true; const g = sim.person(a.general); if (sailed && g && sim.regions()[sim.idx(g.x, g.y)] === R0) ashore = true; if (ashore && (a.battle || sim.st.battles.length > 0 || a.state === 'asedio' || b.kingdom === ka.id)) fought = true; return !sim.st.armies.includes(a); }); sound(sim); expect(sim.st.people.filter((p) => !p.dead && p.army === a.id && !sim.st.armies.includes(a)).length).toBe(0); if (sailed && ashore) ends.push(b.kingdom === ka.id ? 'tomada' : fought ? 'rechazada' : 'vuelta'); }
    expect(ends.length).toBeGreaterThan(0); expect(ends.some((e) => e !== 'vuelta')).toBe(true);
  }, 90000);
  it('mandar una flota sin enemigo ni ruta no hace nada', () => { const { sim, a, b } = two(4); sim.step(); makePeace(sim, sim.st.wars[0]); sim.step(); sim.st.fleets.length = 0; sim.send({ k: 'flota', s: a.id, op: 'emboscada', aim: b.id }); sim.flush(); expect(sim.st.fleets.length).toBe(0); expect(typeof sortie).toBe('function'); });
});
