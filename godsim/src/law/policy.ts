import { squeeze } from './reserves';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { leakage } from '../econ/capacity';
import { snapshot } from '../econ/realm';
import { pocket, publicInvest } from '../econ/town';
import { foodYears } from '../economy/labor';
import { SPECIES } from '../entities/species';
import { charge, has } from './legal';

/** El rumbo económico del reino es una ley más (rama «Política económica», una sola a la vez). Acá se ejecuta lo que hace mes a mes; las cuentas están en econ/. */
export const POLICY_FACTS: [string, string][] = [['pc', 'Producto por persona'], ['un', 'Desocupación'], ['price', 'Nivel de precios'], ['wage', 'Salario real'], ['owe', 'Adultos endeudados'], ['cap', 'Capital por persona'], ['stock', 'Comida por habitante'], ['trade', 'Bienes comerciados por año'], ['nx', 'Balanza comercial'], ['gold', 'Oro en los depósitos'], ['treasury', 'Reservas del Estado'], ['debt', 'Deuda pública'], ['gini', 'Desigualdad']];
/** Foto de la economía del reino. Con ella se compara antes y después. */
export function gauge(sim: Sim, k: Kingdom): Record<string, number> {
  const l = sim.livingSetts(k.id); let pop = 0, food = 0, trade = 0, gold = 0, owe = 0, tre = k.treasury * 20; for (const s of l) { pop += s.pop; food += s.stock[R.FOOD]; trade += s.sold + s.bought; gold += s.stock[R.GOLD]; owe += s.work.owe * s.pop; tre += s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20; }
  const n = Math.max(1, pop), q = snapshot(sim, k); return { ...q, price: k.legal.infl, stock: food / n, trade, gold, owe: (owe / n) * 100, treasury: tre, nx: q.x - q.m };
}
export function openPlan(sim: Sim, k: Kingdom, id: string): void { k.legal.plan = { id, t: sim.tick, base: gauge(sim, k) }; }
const spend = (k: Kingdom, what: string, n: number) => { k.legal.fy.spent[what] = (k.legal.fy.spent[what] ?? 0) + n; };
/** ¿Está floja la economía? Desocupación bien por encima de la normal, o producto en caída. */
export const slack = (k: Kingdom): boolean => k.eco.un > 0.17 || k.eco.grow < -0.05;
/** Jornales públicos para quien está peor. El trabajo queda en obra pública y edificios reparados; parte del gasto se pierde según la corrupción. */
function hire(sim: Sim, s: Settlement, k: Kingdom, adults: Person[], cap: number, purse: number): void {
  const lose = leakage(k), l = adults.filter((p) => !p.master && !p.exp && !p.army && p.grain < 1.6 && sim.age(p) < SPECIES[p.sp].life * 0.8).sort((a, b) => (a.job === 'ninguno' ? 0 : 1) - (b.job === 'ninguno' ? 0 : 1) || a.grain - b.grain || a.id - b.id).slice(0, cap); let n = 0;
  for (const p of l) { const w = Math.min(0.22, purse - n); if (w < 0.05) break; p.grain += w; p.inc += w; p.happy = Math.min(100, p.happy + 1); n += w; } if (!n) return; const lost = Math.min(Math.max(0, s.fisc[R.FOOD] - n), n * lose);
  s.fisc[R.FOOD] -= n + lost; pocket(sim, s, k, lost); s.eco.pay += n; s.eco.pub += n * 1.2; spend(k, 'obras públicas', n + lost); for (const id of s.bld) { const b = sim.buildings.get(id); if (b && b.lvl && b.hp < 60) b.hp += 3; }
}
/** Lo que la política hace mes a mes en un pueblo, con recursos que ya existen. */
export function policyMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const poor = () => adults.filter((p) => !p.master && !p.exp && !p.army && p.grain < 1.2), F = R.FOOD, spare = () => Math.max(0, s.fisc[F] - s.pop * 0.05);
  if (has(k, 'ec_obras') && spare() > 1 && !squeeze(sim, k)) { hire(sim, s, k, adults, 2 + Math.floor(s.pop / 25), spare()); }
  // Anticíclica: gasta cuando sobra gente y guarda cuando no. Lo que gasta es lo que guardó o lo que le prestaron.
  if (has(k, 'ec_ciclica') && slack(k) && spare() > 1) hire(sim, s, k, adults, 3 + Math.floor(s.pop / 14), spare() * 0.6);
  if (has(k, 'ec_agro')) { const n = publicInvest(sim, s, k, 'kf', spare() * 0.08); if (n > 0) spend(k, 'fomento agrario', n); }
  if (has(k, 'ec_taller')) { const n = publicInvest(sim, s, k, 'kt', spare() * 0.08); if (n > 0) spend(k, 'fomento de talleres', n); }
  if (has(k, 'ec_bienestar') && spare() > 1) { const lose = leakage(k); let n = 0; for (const p of poor()) { const w = Math.min(0.12, spare()); if (w < 0.03) break; s.fisc[F] -= w; if (p.tab > 0) { const t = Math.min(p.tab, w); p.tab -= t; s.stock[F] += t; p.grain += w - t; } else p.grain += w; p.loyal = Math.min(100, p.loyal + 0.3); n += w; } if (n) { const lost = Math.min(spare(), n * lose); s.fisc[F] -= lost; pocket(sim, s, k, lost); spend(k, 'reparto social', n + lost); } }
  if (has(k, 'ec_mercant') && s.stock[R.GOLD] > 2) { const n = s.stock[R.GOLD] * 0.012; s.stock[R.GOLD] -= n; k.treasury += n; }
  if (has(k, 'ec_plan') && foodYears(s) > 0.3) for (const p of adults) if (p.grain > 14 && !p.master && p.id !== k.ruler) { const c = charge(p, (p.grain - 14) * 0.06); s.stock[F] += c.grain; s.stock[R.GOLD] += c.gold; if (p.pers[P.AMB] > 60) p.loyal = Math.max(0, p.loyal - 0.2); }
}
