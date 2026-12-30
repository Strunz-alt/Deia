import { count } from '../history/prose';
import { TPY, monthOf } from '../core/calendar';
import { fullName, relate } from '../entities/life';
import type { Sim } from '../sim/sim';
import type { Kingdom, Person, Settlement } from '../sim/state';
import { openCase } from './crime';
import { holds } from './principles';
import { cash, has, hasIn, isSlave, rateIn, transfer } from './legal';
import { levy, wealth } from './property';
import type { Debt } from './types';

const CREDIT = ['contratos_lib', 'contr_escritos', 'contr_testigos', 'resp_contr', 'deudas_reg'];
export const debtOf = (sim: Sim, id: number): number => sim.st.debts.reduce((a, d) => a + (d.to === id ? d.sum : 0), 0);
/** Préstamos nuevos: piden quienes deben al fisco, pasan hambre o quieren capital; prestan quienes tienen de sobra. */
export function creditMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const st = sim.st, law = (id: string) => hasIn(sim, s, id), mine = st.debts.filter((d) => d.set === s.id && d.sum > 0);
  if (law('jubileo') && mine.length && monthOf(sim.tick) === 0 && Math.floor(sim.tick / TPY) % 7 === 0) { for (const d of mine) if (!d.suit) { const b = sim.person(d.to); if (b) b.loyal = Math.min(100, b.loyal + 6); d.sum = 0; } sim.log('economia', `Jubileo en ${s.name}: se borran ${mine.length} deudas.`, 2, { set: s.id, k: [k.id] }); }
  for (const d of mine) if (d.sum > 0) collect(sim, s, k, d);
  if (!CREDIT.some(law)) return; const bank = law('banca'), busy = new Set(mine.map((d) => d.to)), lenders = adults.filter((p) => !isSlave(p) && cash(p) > (bank ? 10 : hasIn(sim, s, 'jubileo') ? 22 : 16) && !busy.has(p.id)).sort((a, b) => cash(b) - cash(a) || a.id - b.id).slice(0, 12); if (!lenders.length) return;
  let n = (1 + Math.floor(s.pop / 120) + (has(k, 'ec_laissez') ? 1 : 0) + (holds(k, 'pacta') ? 1 : 0)) * (bank ? 2 : 1);
  for (let t = 0; t < 14 + s.pop / 20 && n; t++) {
    const p = sim.rng.pick(adults); if (busy.has(p.id) || isSlave(p) || p.jail > sim.tick || cash(p) > 6) continue;
    const trade = (p.job === 'comerciante' || p.job === 'artesano') && p.pers[0] > 50, need = p.due > 1.5 ? p.due + 1 : s.hungry > 12 && p.grain < 0.5 ? 3 : trade ? 8 : 0; if (!need) continue;
    const sum = law('deudas_reg') ? Math.min(need, Math.max(2, wealth(sim, p) * 0.5)) : need;
    const b = lenders.find((q) => q !== p && cash(q) > sum + 8 && (!law('int_prohib') || q.fam === p.fam || (q.rel.find((r) => r.id === p.id)?.v ?? 0) > 10)); if (!b) continue;
    const r = law('int_prohib') ? 0 : law('int_limite') ? rateIn(sim, s, 'int_limite') || 0.1 : law('int_permit') ? 0.2 + b.pers[0] / 400 : 0.12, got = transfer(b, p, sum); if (got < 0.5) continue; levy(sim, s, k, p, got);
    st.debts.push({ id: sim.id(), set: s.id, from: b.id, to: p.id, sum: got, rate: bank ? r * 0.75 : r, t: sim.tick, due: sim.tick + TPY, missed: 0, proof: Math.min(98, (law('contr_escritos') ? 92 : law('contr_testigos') ? 74 : 45) + (has(k, 'archivo') ? 8 : 0) + (holds(k, 'buena_fe') ? 8 : 0)), why: p.due > 1.5 ? 'para pagar impuestos' : trade ? 'como capital de trabajo' : 'para comer', suit: 0 }); busy.add(p.id); n--;
    if (p.bio.length < 45) sim.bio(p, `Pidió prestado a ${fullName(b)} ${p.due > 1.5 ? 'para pagar impuestos' : trade ? 'para su negocio' : 'para comer'}.`);
  }
  if (st.debts.some((d) => d.sum <= 0.05)) st.debts = st.debts.filter((d) => d.sum > 0.05);
}
/** Vencimiento anual: se cobra lo que se puede; tras dos faltas, si la ley lo permite, hay juicio. */
function collect(sim: Sim, s: Settlement, k: Kingdom, d: Debt): void {
  if (sim.tick < d.due || d.suit) return; const b = sim.person(d.to), a = sim.person(d.from); if (!a || !b || b.set !== s.id) { d.sum = 0; return; }
  if (s.hungry > 20 && (hasIn(sim, s, 'deudas_reg') || holds(k, 'equidad'))) { d.due += TPY / 2; return; }
  d.sum *= 1 + d.rate; d.due = sim.tick + TPY; const paid = transfer(b, a, d.sum, hasIn(sim, s, 'inembargable') ? 3 : 1); d.sum -= paid; if (d.sum < 0.1) { d.sum = 0; relate(a, b.id, 6); return; }
  if (paid < d.sum * 0.4) { d.missed++; const soft = holds(k, 'buena_fe') ? 0.5 : 1; relate(a, b.id, -14 * soft); relate(b, a.id, -10 * soft); }
  if (d.missed >= (holds(k, 'pacta') ? 1 : 2) && (hasIn(sim, s, 'resp_contr') || hasIn(sim, s, 'deudas_reg'))) { const c = openCase(sim, s, k, { crime: 'deuda', author: b.id, victim: a.id, suspect: b.id, accuser: a.id, ev: d.proof, x: b.x, y: b.y, ref: d.id, loss: d.sum, note: `por ${count(Math.round(d.sum), 'medidas')} de grano` }); d.suit = c.id; }
  else if (d.missed >= 4) d.sum = 0; // Sin ley que lo ampare, el acreedor termina por perder lo prestado.
}
