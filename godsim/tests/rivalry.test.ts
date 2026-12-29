import { describe, expect, it } from 'vitest';
import { demand } from '../src/economy/labor';
import { TPY } from '../src/core/calendar';
import { R } from '../src/sim/state';
import { relOf, wary } from '../src/politics/diplomacy';
import { contested, rebel } from '../src/politics/kingdom';
import { FIELD, levy, weigh } from '../src/politics/secession';
import { legalCase } from '../src/sim/cases';

const two = () => { const sim = legalCase('republica', 7); for (let i = 0; i < 3; i++) sim.step(); const k = sim.livingKings()[0], s = sim.livingSetts(k.id).filter((q) => q.id !== k.capital)[0]; rebel(sim, s, k, undefined, true); for (const w of sim.st.wars) w.end ||= sim.tick; const n = sim.king(s.kingdom)!, r = relOf(k, n.id); r.met = 1; r.ally = false; r.truce = 0; for (const q of sim.livingSetts(k.id)) q.fisc[R.FOOD] = 900; sim.st.tick++; return { sim, k, n, r }; };

describe('un reino enemistado', () => {
  it('se arma antes de pelear, salvo que haya tregua, alianza o paz por mano del jugador', () => {
    const { sim, k, r } = two(); r.op = 20; expect(wary(sim, k)).toBe(false); r.op = -40; expect(wary(sim, k)).toBe(true);
    r.truce = sim.tick + TPY * 10; expect(wary(sim, k)).toBe(false); r.truce = 0; r.ally = true; expect(wary(sim, k)).toBe(false); r.ally = false; sim.st.off.push('pactos'); expect(wary(sim, k)).toBe(false);
  });
  it('pide más soldados en sus ciudades', () => {
    const { sim, k, r } = two(), ask = () => sim.livingSetts(k.id).reduce((a, s) => a + (demand(sim, s, s.adults).soldado ?? 0), 0); r.op = 20; const calm = ask(); r.op = -40; expect(ask()).toBeGreaterThan(calm);
  });
});
it('cuantas más ciudades, más legitimidad hace falta para heredar sin disputa, con un tope', () => { expect(contested(3)).toBe(62); expect(contested(10)).toBeGreaterThan(contested(5)); expect(contested(80)).toBe(86); });
it('la corona pelea más por una ciudad que puede formar un ejército', () => {
  const { sim, k } = two(), s = sim.livingSetts(k.id).filter((q) => q.id !== k.capital)[0] ?? sim.livingSetts(k.id)[0]; for (const p of sim.mem(s.id)) if (p.job === 'soldado') p.job = 'agricultor'; s.adults = 30; const was = weigh(sim, s, k).fuerza; for (const p of sim.mem(s.id).filter((q) => sim.adult(q) && !q.army).slice(0, 30)) p.job = 'soldado'; expect(levy(sim, s)).toBeGreaterThan(FIELD); expect(weigh(sim, s, k).fuerza).toBeGreaterThan(was);
});
