import { expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { demand } from '../src/economy/labor';
import { postFor, turnOf, yardSpot } from '../src/military/watch';
import { fromText, toText } from '../src/persistence/serialize';
import { valley } from '../src/sim/scenario';
import { R } from '../src/sim/state';
import { outlook, upkeepBox } from '../src/ui/troops';
import { run, sound } from './helpers';

it('la tropa se reparte en turnos, se releva y no se amontona', () => {
  const sim = valley(160, { seed: 5 }); run(sim, TPY * 3); const s = sim.livingSetts()[0], l = sim.mem(s.id).filter((p) => p.job === 'soldado' && !p.dead); expect(l.length).toBeGreaterThan(3); const was = l.map((p) => turnOf(sim, p)); expect(new Set(was).size).toBeGreaterThan(1);
  const seen = new Set<number>(), yard = new Set(l.map((p) => yardSpot(sim, p, s.x, s.y))); expect(yard.size).toBeGreaterThan(Math.min(l.length, 12) / 3); for (let i = 0; i < 60; i++) { run(sim, 1); for (const p of l) if (!p.dead) seen.add(sim.idx(p.x, p.y)); } expect(seen.size).toBeGreaterThan(l.length * 2);
  const st = sim.tick; sim.st.tick = st + 24; expect(l.map((p) => turnOf(sim, p))).not.toEqual(was); sim.st.tick = st; for (const p of l) { const i = postFor(sim, s, p, turnOf(sim, p)); if (i >= 0) expect(sim.w.bld[i]).toBeFalsy(); }
});
it('pedir poca o mucha tropa cambia el cupo, se ve el costo antes y se guarda', () => {
  const sim = valley(200, { seed: 7 }); run(sim, TPY * 2); const s = sim.livingSetts()[0]; s.stock[R.FOOD] = 3000; const [a, b, c] = [-1, 0, 1].map((n) => outlook(sim, s, n)!); expect(a.n).toBeLessThan(b.n); expect(b.n).toBeLessThan(c.n); expect(a.food).toBeLessThan(c.food); expect(a.gold).toBeLessThan(c.gold); expect(s.troop).toBe(0);
  const before = demand(sim, s, s.adults).soldado!; sim.send({ k: 'tropa', op: 'cuanta', id: s.id, n: 1 }); sim.flush(); expect(s.troop).toBe(1); expect(demand(sim, s, s.adults).soldado!).toBeGreaterThan(before); const h = upkeepBox(sim, s); expect(h).toContain('Puede sostener'); expect(h).toContain('Vigente'); expect(h).toContain('Reservistas');
  const x = fromText(toText(sim)); expect(x.sett(s.id)!.troop).toBe(1); s.stock[R.FOOD] = s.stock[R.BREAD] = 0; s.hoard = 0; expect(outlook(sim, s)!.lim).toBe('comida'); sound(x);
});
it('una partida anterior se abre sin reservistas anotados y con la tropa en normal', () => {
  const sim = valley(80, { seed: 3 }); run(sim, 60); const o = JSON.parse(toText(sim)), st = o.st ?? o; st.version = 32; for (const p of st.people) delete p.res; for (const s of st.settlements) delete s.troop; const x = fromText(JSON.stringify(o)); expect(x.st.people.every((p) => p.res === 0)).toBe(true); expect(x.st.settlements.every((s) => s.troop === 0)).toBe(true); run(x, 60); sound(x);
});
