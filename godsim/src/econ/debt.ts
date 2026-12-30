import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { cash, charge, fact, has, rate } from '../law/legal';
import { chestOf } from '../military/chest';
import { payrollOf, total } from '../law/taxes';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person } from '../sim/state';
import { lendRate } from './models';

/**
 * Deuda pública. El Estado sólo puede gastar lo que cobra, lo que guardó, lo que acuña o lo que alguien le presta: acá está lo último.
 * Prestan personas con ahorros y, con pacto comercial, reinos vecinos. La tasa sube con la deuda y con la memoria de los impagos.
 */
export const TERM = 60;
export const debtOf = (k: Kingdom): number => k.eco.bonds.reduce((a, b) => a + real(k, b), 0);
/** La deuda está pactada en moneda: si los precios suben, lo que falta devolver vale menos. */
const real = (k: Kingdom, b: { sum: number; p0: number }): number => (b.sum * b.p0) / Math.max(0.2, k.legal.infl);
export const revenueOf = (k: Kingdom): number => Math.max(total(k.legal.last.paid), total(k.legal.fy.paid));
export const rateFor = (k: Kingdom): number => lendRate(debtOf(k), revenueOf(k), k.eco.stain, k.eco.able, k.eco.exp);
export const reserves = (sim: Sim, k: Kingdom): number => k.treasury * 20 + sim.livingSetts(k.id).reduce((a, s) => a + s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20, 0);
/** Por qué el Estado no puede endeudarse hoy, o '' si puede. */
export function barred(k: Kingdom): string {
  if (!has(k, 'deuda_pub')) return 'Ninguna ley autoriza al Estado a pedir prestado.'; const r = rateFor(k), cap = has(k, 'int_prohib') ? 0 : has(k, 'int_limite') ? rate(k, 'int_limite') || 0.1 : 0.3;
  return r <= cap ? '' : has(k, 'int_prohib') ? 'La ley prohíbe los intereses y nadie presta gratis al Estado.' : `Los prestamistas piden un ${Math.round(r * 100)} % anual y ${has(k, 'int_limite') ? `la ley no deja pagar más del ${Math.round(cap * 100)} %` : 'a esa tasa ya no se confía en cobrar'}.`;
}
/** Pide prestado hasta `n`. Devuelve lo conseguido: puede ser menos, porque presta quien quiere y tiene. */
export function borrow(sim: Sim, k: Kingdom, n: number, why: string): number {
  if (n < 2 || barred(k)) return 0; const r = rateFor(k), cap = sim.sett(k.capital); if (!cap) return 0; let got = 0; const e = k.eco, lend: Person[] = [];
  for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead && !p.master && !p.exp && p.id !== k.ruler && cash(p) > 14 && p.loyal > 30) lend.push(p);
  const add = (from: number, sum: number) => { got += sum; const b = e.bonds.find((q) => q.from === from && Math.abs(q.rate - r) < 0.01 && q.left > TERM - 12); if (b) { b.sum += (sum * k.legal.infl) / b.p0; b.left = TERM; } else e.bonds.push({ from, sum, rate: Math.round(r * 1000) / 1000, t: sim.tick, left: TERM, p0: k.legal.infl }); };
  for (const p of lend.sort((a, b) => cash(b) - cash(a) || a.id - b.id).slice(0, 14)) { if (n - got < 0.5) break; const c = charge(p, Math.min(n - got, (cash(p) - 10) * 0.4 * (0.5 + p.loyal / 100)), 6); if (c.sum < 0.5) { p.grain += c.grain; p.gold += c.gold; continue; } cap.fisc[R.FOOD] += c.grain; k.treasury += c.gold; add(p.id, c.sum); if (p.bio.length < 45) sim.bio(p, `Le prestó dinero a la corona de ${k.name}.`); }
  if (n - got > 6) for (const o of sim.livingKings()) { if (o === k || !k.rel[o.id]?.trade || (o.rel[k.id]?.op ?? 0) < 15 || o.treasury < 8 || sim.atWar(o.id, k.id)) continue; const g = Math.min((n - got) / 20, o.treasury * 0.3); if (g < 0.3) continue; o.treasury -= g; k.treasury += g; add(-o.id, g * 20); if (n - got < 2) break; }
  if (got > 1) note(sim, k, `Pide prestados ${Math.round(got)} de grano al ${Math.round(r * 100)} % ${why}. Debe ${Math.round(debtOf(k))}.`, got > k.pop * 0.1); return got;
}
/** El Estado paga `n`: con el grano de la capital, con el de los otros pueblos y con oro. Devuelve lo pagado. */
function pay(sim: Sim, k: Kingdom, to: number, n: number): number {
  let left = n; const p = to > 0 ? sim.person(to) : undefined, o = to < 0 ? sim.king(-to) : undefined, oc = o && !o.dead ? sim.sett(o.capital) : undefined; if (!p && !oc) return n; // Sin acreedor vivo la cuota se da por saldada.
  const setts = sim.livingSetts(k.id).sort((a, b) => (a.id === k.capital ? -1 : b.id === k.capital ? 1 : a.id - b.id)); const give = (grain: number, gold: number) => { left -= grain + gold * 20; if (p) { p.grain += grain; p.gold += gold; p.inc += (grain + gold * 20) * 0.2; } else if (oc && o) { oc.fisc[R.FOOD] += grain; o.treasury += gold; } };
  for (const s of setts) { const g = Math.min(left, Math.max(0, s.fisc[R.FOOD] - s.pop * 0.03)); if (g > 0) { s.fisc[R.FOOD] -= g; give(g, 0); } if (left < 0.01) return n; } const t = Math.min(left / 20, k.treasury); if (t > 0) { k.treasury -= t; give(0, t); } return n - Math.max(0, left);
}
export function debtMonth(sim: Sim, k: Kingdom): void {
  const e = k.eco; e.stain *= 0.988; e.cost *= 0.917; let owed = 0, paid = 0;
  for (const b of e.bonds) {
    const f = b.p0 / Math.max(0.2, k.legal.infl), i = (b.sum * b.rate) / 12, c = b.sum / Math.max(1, b.left), n = pay(sim, k, b.from, (i + c) * f), share = (i + c) * f > 0 ? n / ((i + c) * f) : 1; owed += (i + c) * f; paid += n; e.cost += Math.min(n, i * f); b.sum = Math.max(0, b.sum - c * share + i * (1 - share)); if (share > 0.95) b.left--; }
  if (paid > 0.01) k.legal.fy.spent.deuda = (k.legal.fy.spent.deuda ?? 0) + paid; e.bonds = e.bonds.filter((b) => b.sum > 0.05 && b.left > 0);
  if (owed > 0.5 && paid < owed * 0.6) { e.missed++; e.stain = Math.min(1, e.stain + 0.03); if (e.missed >= 6) fail(sim, k); } else if (e.missed) e.missed--;
  // Falta para los sueldos de los próximos tres meses: si la ley lo permite, se pide prestado antes de dejar de pagar.
  if (!has(k, 'deuda_pub') || e.missed > 1) return; const wages = sim.livingSetts(k.id).reduce((a, s) => a + payrollOf(sim, s), 0), have = reserves(sim, k), gap = wages * 3 - have; if (gap > 2 && debtOf(k) < Math.max(20, e.y * 0.6)) borrow(sim, k, Math.min(gap, wages * 4), 'para llegar a pagar los sueldos');
  // En guerra también se pide para llenar el arca, si todavía hay quien preste.
  else if (chestOf(sim, k).alert === 2 && chestOf(sim, k).goal - chestOf(sim, k).have > 10 && debtOf(k) < Math.max(20, e.y * 0.35)) borrow(sim, k, Math.min((chestOf(sim, k).goal - chestOf(sim, k).have) * 0.4, wages * 6 + 20), 'para la guerra');
  // Con las arcas llenas se cancela lo más caro.
  else if (e.bonds.length && have > wages * 18 + owed * 12) repay(sim, k, (have - wages * 18) * 0.2);
}
/** Devuelve por adelantado, empezando por la deuda más cara. */
export function repay(sim: Sim, k: Kingdom, n: number): number { let done = 0; for (const b of [...k.eco.bonds].sort((x, y) => y.rate - x.rate)) { const f = b.p0 / Math.max(0.2, k.legal.infl), want = Math.min(n - done, b.sum * f); if (want < 0.1) break; const got = pay(sim, k, b.from, want); b.sum -= got / f; done += got; if (got < want) break; } k.eco.bonds = k.eco.bonds.filter((b) => b.sum > 0.05); if (done > 0) k.legal.fy.spent.deuda = (k.legal.fy.spent.deuda ?? 0) + done; return done; }
/** Cesación de pagos: se pierde más de la mitad y el Estado queda marcado por años. */
function fail(sim: Sim, k: Kingdom): void {
  const e = k.eco, was = debtOf(k); e.missed = 0; e.fails++; e.stain = Math.min(1, e.stain + 0.5); for (const b of e.bonds) { const p = b.from > 0 ? sim.person(b.from) : undefined, o = b.from < 0 ? k.rel[-b.from] : undefined, back = b.from < 0 ? sim.king(-b.from)?.rel[k.id] : undefined; if (p) { p.loyal = Math.max(0, p.loyal - 18); p.happy = Math.max(0, p.happy - 10); sim.bio(p, `Perdió parte de lo que le había prestado a ${k.name}.`); } if (o && back) { back.op -= 15; back.grudge += 10; } b.sum *= 0.4; b.left = TERM; }
  k.legal.trust = Math.max(0, k.legal.trust - 8); k.legit = Math.max(0, k.legit - 6); const ev = sim.log('economia', `${k.name} deja de pagar su deuda: de ${Math.round(was)} de grano reconoce ${Math.round(debtOf(k))}. Pasarán años hasta que alguien vuelva a prestarle barato.`, 4, { k: [k.id], set: k.capital }); fact(sim, k, 'crisis', ev.s); note(sim, k, 'Cesación de pagos.', false);
}
/** Anota una causa económica. Las grandes salen también en la crónica. */
export function note(sim: Sim, k: Kingdom, s: string, loud = false, imp = 2): void { k.eco.log.push({ t: sim.tick, s: prose(s) }); if (k.eco.log.length > 80) k.eco.log.splice(0, 20); if (loud && !k.legal.hist.some((h) => h.k === 'crisis' && sim.tick - h.t < TPY && h.s.includes(s.slice(0, 18)))) sim.log('economia', `${k.name}: ${s.charAt(0).toLowerCase()}${s.slice(1)}`, imp, { k: [k.id], set: k.capital }); }
