import { describe, expect, it } from 'vitest';
import { FOOD_PER_HEAD } from '../src/economy/labor';
import { TPY } from '../src/core/calendar';
import { FIRST, reserveGoal, reserveMonth, reserveOfTown, wave } from '../src/military/reserve';
import { ban, fit, musterDays, roll } from '../src/military/service';
import { unitsMonth } from '../src/military/units';
import { fromText, toText } from '../src/persistence/serialize';
import { disbandArmy, muster, startWar } from '../src/politics/war';
import { setJob } from '../src/economy/labor';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Kingdom, type Settlement } from '../src/sim/state';
import { sound } from './helpers';

function town(seed = 3): { sim: Sim; k: Kingdom; o: Kingdom; s: Settlement } { const sim = legalCase('antiguo', seed), [k, o] = sim.livingKings(), s = sim.sett(k.capital)!; sim.st.off = ['rebeliones', 'plagas']; for (const q of sim.livingSetts()) q.stock[R.FOOD] = q.pop * FOOD_PER_HEAD * 4; for (const p of sim.st.people) p.res = 0; for (let i = 0; i < 40; i++) for (const q of sim.livingSetts(k.id)) reserveMonth(sim, k, q); return { sim, k, o, s }; }

describe('reservistas', () => {
  it('se anotan vecinos sanos con otro oficio, hasta la parte que pide su sociedad, y tienen unidad', () => {
    const { sim, k, s } = town(), l = reserveOfTown(sim, s); expect(l.length).toBeGreaterThan(3); expect(l.length).toBeLessThanOrEqual(reserveGoal(sim, k, s, sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)).length)); for (const p of l) { expect(p.job).not.toBe('soldado'); const u = sim.squad.get(p.id)!; expect(u.corps).toBe('reserva'); expect(u.men.filter((id) => id === p.id)).toHaveLength(1); }
  });
  it('nadie se cuenta dos veces: quien pasa a la tropa sale de la lista y de la unidad', () => {
    const { sim, k, s } = town(), p = reserveOfTown(sim, s)[0], u = sim.squad.get(p.id)!, before = roll(sim, s); setJob(sim, p, 'soldado'); reserveMonth(sim, k, s); expect(p.res).toBe(0); expect(u.men).not.toContain(p.id); const r = roll(sim, s); expect(r.soldiers).toBe(before.soldiers + 1); expect(r.soldiers + r.guards + r.listed).toBeLessThanOrEqual(r.adults); expect(reserveOfTown(sim, s)).not.toContain(p);
  });
  it('el arma sale del arsenal y no de la nada', () => {
    const { sim, k, s } = town(); for (const p of reserveOfTown(sim, s)) p.weapon = 0; s.goal[R.WEAPONS] = 2; s.stock[R.WEAPONS] = 6; s.stock[R.WOOD] = 60; const armed = () => reserveOfTown(sim, s).filter((p) => p.weapon).length; reserveMonth(sim, k, s); expect(armed()).toBe(1); expect(s.stock[R.WEAPONS] + s.stock[R.WOOD]).toBeLessThan(66); s.stock[R.WEAPONS] = 0; reserveMonth(sim, k, s); expect(armed()).toBe(1);
  });
  it('practican primero ellos', () => { const { sim, k, s } = town(); s.alarm = -9999; sim.st.tick = sim.st.tick - (sim.st.tick % TPY) + 20; for (const p of sim.mem(s.id)) p.task = null; musterDays(sim, k, s); const l = sim.mem(s.id).filter((p) => p.task?.k === 'trabajar'); expect(l.length).toBeGreaterThan(0); expect(l.some((p) => p.res)).toBe(true); });
  it('la guerra los llama, dejan su oficio mientras dura, y al volver siguen en la reserva con el mismo oficio', () => {
    const { sim, k, o, s } = town(), jobs = new Map(reserveOfTown(sim, s).map((p) => [p.id, p.job])), b = ban(sim, k, s).list; expect(b.slice(0, 3).every((p) => p.res)).toBe(true);
    const w = startWar(sim, k, o, 'venganza')!, a = muster(sim, k, w, [o.id])!; expect(a).toBeTruthy(); const out = a.men.map((id) => sim.person(id)!).filter((p) => jobs.has(p.id)); expect(out.length).toBeGreaterThan(0); expect(new Set(a.men).size).toBe(a.men.length); for (const p of out) expect(sim.squad.get(p.id)!.army).toBe(a.id);
    const r = roll(sim, s); expect(r.away).toBeGreaterThan(0); expect(sim.mem(s.id).filter((p) => p.army && !p.dead && fit(sim, p)).length).toBeGreaterThan(0);
    disbandArmy(sim, a); unitsMonth(sim, k); for (const p of out) if (!p.dead) { expect(p.army).toBe(0); expect(p.res).toBeTruthy(); expect(p.job).toBe(jobs.get(p.id)); }
  });
  it('salen en tandas: la segunda, si la guerra se alarga, llega a casa o va mal', () => { expect(wave(false, 0.2, false)).toBe(FIRST); expect(wave(true, 0, false)).toBe(1); expect(wave(false, 1.5, false)).toBe(1); expect(wave(false, 0, true)).toBe(1); });
  it('con hambre se anotan y responden menos', () => { const { sim, k, s } = town(), full = ban(sim, k, s).share; for (const p of sim.st.people) p.res = 0; s.stock[R.FOOD] = s.stock[R.BREAD] = 0; s.hoard = 0; reserveMonth(sim, k, s); expect(reserveOfTown(sim, s)).toHaveLength(0); expect(ban(sim, k, s).share).toBeLessThan(full); });
  it('se guarda y se abre igual', () => { const { sim, s } = town(), ids = reserveOfTown(sim, s).map((p) => p.id), x = fromText(toText(sim)); expect(reserveOfTown(x, x.sett(s.id)!).map((p) => p.id)).toEqual(ids); for (const id of ids) expect(x.squad.get(id)!.corps).toBe('reserva'); sound(x); });
});
