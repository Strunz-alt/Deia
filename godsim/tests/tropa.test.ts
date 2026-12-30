import { describe, expect, it } from 'vitest';
import { assignJobs, demand, FOOD_PER_HEAD } from '../src/economy/labor';
import { arrears, musterOf, TOP } from '../src/military/muster';
import { chestOf } from '../src/military/chest';
import { fit } from '../src/military/service';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, type Kingdom, type Settlement } from '../src/sim/state';

/** Una capital grande, en paz, con la despensa y el arca llenas. */
function town(seed = 3): { sim: Sim; k: Kingdom; s: Settlement } {
  const sim = legalCase('antiguo', seed), k = sim.livingKings()[0], s = sim.sett(k.capital)!; sim.st.off = ['rebeliones', 'plagas', 'guerras']; s.quota = {}; s.stock[R.FOOD] = s.pop * FOOD_PER_HEAD * 3; k.treasury = 400; k.legal.laws = k.legal.laws.filter((l) => l.id !== 'serv_militar'); for (const p of sim.mem(s.id)) { p.unpaid = 0; p.fix = ''; } chestOf(sim, k, true); return { sim, k, s };
}
const adults = (sim: Sim, s: Settlement) => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), soldiers = (sim: Sim, s: Settlement) => adults(sim, s).filter((p) => p.job === 'soldado').length;

describe('cupo de la guarnición', () => {
  it('la gente libre sube el cupo, y quien no tenía oficio se alista', () => {
    const { sim, k, s } = town(), l = adults(sim, s), A = l.length, full = musterOf(sim, s, k, A, A).n, spare = musterOf(sim, s, k, A, Math.floor(A * 0.6)).n; expect(spare).toBeGreaterThan(full); expect(spare).toBeLessThan(A * 0.25);
    for (const p of l) if (p.job !== 'gobernante') p.job = 'ninguno'; assignJobs(sim, s, l); expect(soldiers(sim, s)).toBeGreaterThan(0);
    for (const p of l) if (p.job === 'soldado' && !p.oath) expect(fit(sim, p)).toBe(true); expect(l.some((p) => p.bio.some((b) => b.s.startsWith('Se alistó en la guarnición')))).toBe(true);
  });
  it('sin comida se achica y dice que falta comida', () => {
    const { sim, k, s } = town(), A = adults(sim, s).length, ok = musterOf(sim, s, k, A, A * 0.7); expect(ok.lim).toBe(''); s.stock[R.FOOD] = s.stock[R.BREAD] = 0; s.hoard = 0; const no = musterOf(sim, s, k, A, A * 0.7); expect(no.n).toBeLessThan(ok.n); expect(no.lift).toBe(0); expect(no.lim).toBe('comida');
  });
  it('si la tropa no cobra, se achica y dice que falta plata', () => {
    const { sim, k, s } = town(), l = adults(sim, s), A = l.length; s.quota.soldado = 8; assignJobs(sim, s, l); s.quota = {}; expect(soldiers(sim, s)).toBeGreaterThanOrEqual(8); const ok = musterOf(sim, s, k, A, A * 0.7); for (const p of l) if (p.job === 'soldado') p.unpaid = 8; expect(arrears(l)).toBe(8); const no = musterOf(sim, s, k, A, A * 0.7); expect(no.n).toBeLessThan(ok.n); expect(no.lim).toBe('plata');
  });
  it('un pueblo guerrero tiene más que uno mercantil, y ninguno pasa su tope', () => {
    const { sim, k, s } = town(), A = adults(sim, s).length, c = sim.culture(s.culture)!, w = (v: string[]) => { c.values = v; return musterOf(sim, s, k, A, A).want; }; const war = w(['guerrera']), trade = w(['mercantil']), plain = w([]); expect(war).toBeGreaterThan(plain); expect(trade).toBeLessThan(plain * 0.75); expect(war).toBeLessThanOrEqual(TOP.martial); expect(plain).toBeLessThanOrEqual(TOP.peace);
  });
  it('el cupo fijado a mano manda', () => {
    const { sim, k, s } = town(), l = adults(sim, s); s.quota.soldado = 3; assignJobs(sim, s, l); expect(l.filter((p) => p.job === 'soldado' && !p.oath && !p.fix).length).toBeLessThanOrEqual(3); expect(demand(sim, s, l.length).soldado).toBe(musterOf(sim, s, k, l.length, Object.entries(demand(sim, s, l.length)).reduce((n, [q, v]) => n + (q === 'soldado' ? 0 : v!), 0)).n);
  });
});
