import { describe, expect, it } from 'vitest';
import { crew, found, refuse, seek, sign, SIGN } from '../src/military/bands';
import { AID, aidOf, chestMonth, chestOf, disburse, grainSale, means, purse, share, surplus } from '../src/military/chest';
import { fit } from '../src/military/service';
import { fiscMonth, payrollOf } from '../src/law/taxes';
import { startWar } from '../src/politics/war';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, S, type Kingdom } from '../src/sim/state';
import { chest } from '../src/ui/forces';
import { run, sound } from './helpers';

/** Un reino con mucho grano y nada de oro, como casi todos. */
function realm(seed = 3, war = true): { sim: Sim; k: Kingdom; o: Kingdom } {
  const sim = legalCase('antiguo', seed); sim.st.off = ['rebeliones', 'plagas']; const [k, o] = sim.livingKings(); k.treasury = 0; k.legal.laws = k.legal.laws.filter((l) => l.id !== 'contrib_guerra' && l.id !== 'f_militar'); k.legal.corr = 0;
  for (const s of sim.livingSetts()) { s.stock[R.FOOD] = s.pop * 8; s.fisc[R.FOOD] = 0; s.fisc[R.GOLD] = 0; s.hungry = 0; s.riot = null as never; } if (war) startWar(sim, k, o, 'venganza'); sim.st.tick++; return { sim, k, o };
}
const enact = (k: Kingdom, id: string) => { k.legal.laws = [...k.legal.laws, { ...k.legal.laws[0], id, p: 0, ex: [] }]; };
const grain = (sim: Sim, id: number) => { const s = sim.sett(id)!; return s.stock[R.FOOD] + s.fisc[R.FOOD] + sim.mem(id).reduce((n, p) => n + p.grain, 0); };

describe('el arca de guerra', () => {
  it('se llena con grano que sale de los pueblos: ni una medida aparece ni se pierde', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, a = grain(sim, s.id), st = s.stock[R.FOOD], due = share(sim, s, k); expect(due).toBeGreaterThan(1); chestMonth(sim, s, k);
    expect(s.stock[R.FOOD]).toBeCloseTo(st - due); expect(s.fisc[R.FOOD]).toBeGreaterThan(0); expect(grain(sim, s.id)).toBeCloseTo(a); expect(k.legal.fy.paid[AID.donativo.key]).toBeCloseTo(due);
  });
  it('no toca la comida que hace falta ni le pide a un pueblo con hambre, y deja de juntar al llegar a lo que busca', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!; s.stock[R.FOOD] = s.pop; expect(surplus(s, 2)).toBe(0); expect(share(sim, s, k)).toBe(0); s.stock[R.FOOD] = s.pop * 8; s.hungry = 20; expect(share(sim, s, k)).toBe(0); s.hungry = 0; expect(share(sim, s, k)).toBeGreaterThan(0);
    s.fisc[R.FOOD] = 5000; sim.st.tick++; expect(chestOf(sim, k).have).toBeGreaterThan(chestOf(sim, k).goal); expect(share(sim, s, k)).toBe(0);
  });
  it('la contribución por ley junta más que el donativo y cuesta lealtad', () => {
    const a = realm(), b = realm(), sa = a.sim.sett(a.k.capital)!, sb = b.sim.sett(b.k.capital)!; enact(b.k, 'contrib_guerra'); sb.alarm = sa.alarm = -9999; a.sim.st.tick++; b.sim.st.tick++; expect(aidOf(a.sim, a.k)).toBe('donativo'); expect(aidOf(b.sim, b.k)).toBe('contribucion');
    expect(share(b.sim, sb, b.k)).toBeGreaterThanOrEqual(share(a.sim, sa, a.k)); const loy = (s: Sim, id: number) => s.mem(id).reduce((n, p) => n + p.loyal, 0), la = loy(a.sim, sa.id), lb = loy(b.sim, sb.id); chestMonth(a.sim, sa, a.k); chestMonth(b.sim, sb, b.k); expect(loy(a.sim, sa.id)).toBe(la); expect(loy(b.sim, sb.id)).toBeLessThan(lb);
  });
  it('paga primero con oro y después con grano, y si no alcanza no cobra nadie', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, l = sim.mem(s.id).filter((p) => sim.adult(p)).slice(0, 5); s.fisc[R.FOOD] = payrollOf(sim, s) * 2 + 40; k.treasury = 1; expect(purse(sim, k)).toBeCloseTo(3); const g = l.reduce((n, p) => n + p.gold, 0), f = l.reduce((n, p) => n + p.grain, 0), was = s.fisc[R.FOOD];
    expect(disburse(sim, k, l, 1, 'x')).toBe(false); expect(k.treasury).toBe(1); expect(s.fisc[R.FOOD]).toBe(was); expect(disburse(sim, k, l, 0.4, 'x')).toBe(true); expect(k.treasury).toBeCloseTo(0); expect(s.fisc[R.FOOD]).toBeCloseTo(was - 20); expect(l.reduce((n, p) => n + p.gold, 0)).toBeCloseTo(g + 1); expect(l.reduce((n, p) => n + p.grain, 0)).toBeCloseTo(f + 20);
  });
  it('lo que se dio para la tropa lo cobra la tropa antes que la corte', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, adults = sim.mem(s.id).filter((p) => sim.adult(p)), pay = (job: string) => adults.filter((p) => p.job === job); for (const p of adults.filter((q) => fit(sim, q)).slice(0, 8)) p.job = 'soldado'; for (const p of adults) p.unpaid = 0; run(sim, 0); fiscMonth(sim, s, k, adults); expect(k.legal.fy.paid.donativo).toBeGreaterThan(0.5); expect(pay('soldado').every((p) => p.unpaid === 0)).toBe(true);
  });
  it('vende grano público a quien tiene oro: cambia de mano, no de valor', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!, l = sim.mem(s.id).filter((p) => sim.adult(p) && !p.master && !p.army); for (const p of l) { p.gold = 1; p.grain = 0.5; } s.fisc[R.FOOD] = 400; s.eco.nom = 1; const sum = () => (sim.mem(s.id).reduce((n, p) => n + p.gold, 0) + k.treasury) * 20 + sim.mem(s.id).reduce((n, p) => n + p.grain, 0) + s.fisc[R.FOOD], a = sum(); sim.st.tick++;
    grainSale(sim, s, k); expect(k.treasury).toBeGreaterThan(0.5); expect(sum()).toBeCloseTo(a, 5);
  });
  it('con el granero lleno contrata mercenarios sin una moneda; con el granero vacío, no', () => {
    const { sim, k, o } = realm(4), s = sim.sett(k.capital)!; for (const p of sim.mem(s.id).filter((q) => fit(sim, q) && !q.army && !q.rank && !q.office).slice(0, 10)) { p.job = 'cazador'; p.skills[S.COMBAT] = 40; p.hp = 100; p.x = s.x; p.y = s.y; } const b = found(sim, s.x, s.y, 20, 10)!; expect(b).toBeTruthy(); expect(refuse(sim, b, k)).toMatch(/grano/);
    s.fisc[R.FOOD] = payrollOf(sim, s) * 2 + 300; const n = crew(sim, b).length; expect(sign(sim, b, k)).toHaveLength(n); expect(s.fisc[R.FOOD]).toBeCloseTo(payrollOf(sim, s) * 2 + 300 - n * SIGN * 20); expect(k.treasury).toBe(0);
    b.boss = 0; for (const p of sim.mem(o.capital).filter((q) => fit(sim, q)).slice(0, 30)) p.job = 'soldado'; s.alarm = -9999; for (let i = 0; i < 60 && !b.boss; i++) { s.fisc[R.FOOD] = 600; seek(sim, k); } expect(b.boss).toBe(k.id);
  });
  it('el arca llena sostiene más tropa y la vacía, menos', () => {
    const { sim, k } = realm(), s = sim.sett(k.capital)!; for (const p of sim.mem(s.id).filter((q) => fit(sim, q)).slice(0, 10)) p.job = 'soldado'; for (const q of sim.livingSetts(k.id)) q.fisc[R.FOOD] = 0; sim.st.tick++; const low = means(sim, k); s.fisc[R.FOOD] = 3000; sim.st.tick++; expect(low).toBeLessThan(1); expect(means(sim, k)).toBeGreaterThan(1); expect(means(sim, k)).toBeLessThanOrEqual(1.35);
  });
  it('la ficha muestra gastos y aportes reales, y el mundo sigue sano', () => {
    const { sim, k } = realm(); const h = chest(sim, k); expect(h).toContain('Arca de guerra'); expect(h).toContain('Donativo de los pueblos'); expect(h).toContain('Entrega al mes'); expect(h).not.toMatch(/NaN|undefined|Infinity/); run(sim, 240); sound(sim); expect(chest(sim, k)).toContain('Entró al arca');
  });
});
