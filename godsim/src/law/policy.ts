import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { foodYears } from '../economy/labor';
import { SPECIES } from '../entities/species';
import { charge, has } from './legal';

/** El rumbo económico del reino es una ley más (rama «Política económica», una sola a la vez). Acá se mide y se ejecuta lo que no cabe en otro sistema. */
export const POLICY_FACTS: [string, string][] = [['stock', 'Comida por habitante'], ['trade', 'Bienes comerciados por año'], ['gold', 'Oro en los depósitos'], ['wage', 'Salario real'], ['owe', 'Adultos endeudados'], ['treasury', 'Reservas del Estado'], ['price', 'Nivel de precios']];
/** Foto de la economía del reino. Con ella se compara antes y después. */
export function gauge(sim: Sim, k: Kingdom): Record<string, number> {
  const l = sim.livingSetts(k.id); let pop = 0, food = 0, trade = 0, gold = 0, wage = 0, owe = 0, tre = k.treasury * 20; for (const s of l) { pop += s.pop; food += s.stock[R.FOOD]; trade += s.sold + s.bought; gold += s.stock[R.GOLD]; wage += s.work.wage * s.pop; owe += s.work.owe * s.pop; tre += s.fisc[R.FOOD] + s.fisc[R.GOLD] * 20; }
  const n = Math.max(1, pop); return { stock: food / n, trade, gold, wage: wage / n, owe: (owe / n) * 100, treasury: tre, price: k.legal.infl };
}
export function openPlan(sim: Sim, k: Kingdom, id: string): void { k.legal.plan = { id, t: sim.tick, base: gauge(sim, k) }; }
const spend = (k: Kingdom, what: string, n: number) => { k.legal.fy.spent[what] = (k.legal.fy.spent[what] ?? 0) + n; };
/** Lo que la política hace mes a mes en un pueblo, con recursos que ya existen. */
export function policyMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const poor = () => adults.filter((p) => !p.master && !p.exp && !p.army && p.grain < 1.2), F = R.FOOD, spare = () => Math.max(0, s.fisc[F] - s.pop * 0.05);
  if (has(k, 'ec_obras') && spare() > 1) {
    // Jornales de obra: cobra quien está peor y a cambio repara edificios.
    const l = poor().filter((p) => sim.age(p) < SPECIES[p.sp].life * 0.8).slice(0, 2 + Math.floor(s.pop / 25)); let n = 0; for (const p of l) { const w = Math.min(0.22, spare()); if (w < 0.05) break; s.fisc[F] -= w; p.grain += w; p.inc += w; p.happy = Math.min(100, p.happy + 1); n += w; }
    if (n) { spend(k, 'obras públicas', n); for (const id of s.bld) { const b = sim.buildings.get(id); if (b && b.lvl && b.hp < 60) b.hp += 3; } }
  }
  if (has(k, 'ec_bienestar') && spare() > 1) { let n = 0; for (const p of poor()) { const w = Math.min(0.12, spare()); if (w < 0.03) break; s.fisc[F] -= w; if (p.tab > 0) { const t = Math.min(p.tab, w); p.tab -= t; s.stock[F] += t; p.grain += w - t; } else p.grain += w; p.loyal = Math.min(100, p.loyal + 0.3); n += w; } if (n) spend(k, 'reparto social', n); }
  if (has(k, 'ec_moneda')) { const c = Math.min(0.0016 * s.pop, 2); k.treasury += c; k.legal.infl = Math.min(2.4, k.legal.infl + 0.012 * (s.pop / Math.max(1, k.pop))); }
  if (has(k, 'ec_mercant') && s.stock[R.GOLD] > 2) { const n = s.stock[R.GOLD] * 0.012; s.stock[R.GOLD] -= n; k.treasury += n; }
  if (has(k, 'ec_plan') && foodYears(s) > 0.3) for (const p of adults) if (p.grain > 14 && !p.master && p.id !== k.ruler) { const c = charge(p, (p.grain - 14) * 0.06); s.stock[F] += c.grain; s.stock[R.GOLD] += c.gold; if (p.pers[P.AMB] > 60) p.loyal = Math.max(0, p.loyal - 0.2); }
}
/** Sin envilecer la moneda, los precios vuelven solos a su lugar. */
export function inflation(k: Kingdom): void { if (!has(k, 'ec_moneda')) k.legal.infl += (1 - k.legal.infl) * 0.02; }
