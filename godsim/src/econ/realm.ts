import { TPY, monthOf } from '../core/calendar';
import { has } from '../law/legal';
import { total } from '../law/taxes';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Settlement } from '../sim/state';
import { measure } from './capacity';
import { debtMonth, debtOf, note } from './debt';
import { priceLevel } from './market';
import { moneyLevel, velocity } from './models';
import { tariffMonth } from './tariff';
import { REALM_SERIES, type RealmKey } from './types';

/** Economía de un reino, mes a mes: capacidad del Estado, dinero, deuda, comercio y la foto que queda en la historia. */
/** Parte de los tratos que se hace en moneda. El resto es trueque y grano. */
export const coinShare = (k: Kingdom): number => (hasTech(k, 'moneda') ? 0.5 : 0.1) + (has(k, 'moneda_oficial') ? 0.25 : 0) + (has(k, 'banca') ? 0.05 : 0);
/** Moneda que una economía absorbe sin que suban los precios, como parte del producto anual: por debajo, el oro nuevo reemplaza trueque. */
const ABSORB = 0.4;
/** Ley de la moneda: qué parte es metal fino. */
export const fineness = (k: Kingdom): number => { const all = k.eco.coin + k.treasury; return all > 0 ? Math.max(0.15, 1 - k.eco.base / all) : 1; };
/** Metal que se puede mezclar en la ceca, en orden de preferencia. */
const ALLOY = [R.COPPER, R.TIN, R.IRON, R.INGOTS];
/** Reacuña lo que circula con menos oro: el Estado se queda con las monedas de más (señoreaje). Gasta metal del depósito de la capital. */
export function debase(sim: Sim, k: Kingdom): number {
  const s = sim.sett(k.capital); if (!s) return 0; const want = Math.min(0.0022 * k.pop + 0.2, k.eco.coin * 0.03); let n = 0;
  for (const r of ALLOY) { const m = Math.min(want - n, s.fisc[r]); if (m > 0) { s.fisc[r] -= m; n += m; } const q = Math.min(want - n, Math.max(0, s.stock[r] - 1)); if (q > 0) { s.stock[r] -= q; s.cons[r] += q; n += q; } }
  k.treasury += n; k.eco.base += n; return n;
}
/** Retira moneda mala: el tesoro la funde y entrega menos piezas, pero buenas. Cuesta tesoro. */
export function recoin(sim: Sim, k: Kingdom): number { const s = sim.sett(k.capital), n = Math.min(k.eco.base, k.treasury * 0.12, 0.003 * k.pop + 0.2); if (!s || n <= 0.001) return 0; k.treasury -= n; k.eco.base -= n; s.stock[R.COPPER] = Math.min(s.cap[R.COPPER], s.stock[R.COPPER] + n); return n; }

function money(sim: Sim, k: Kingdom, setts: Settlement[]): void {
  const e = k.eco, lg = k.legal; let coin = 0; for (const s of setts) { coin += s.stock[R.GOLD] + s.fisc[R.GOLD] + s.city.coin; for (const p of sim.mem(s.id)) if (!p.dead) coin += p.gold; }
  if (has(k, 'ec_moneda')) debase(sim, k); if (has(k, 'ec_metal')) { recoin(sim, k); e.exp *= 0.9; }
  e.base = Math.min(e.base, (coin + k.treasury) * 0.85); e.coin = coin; if (e.y <= 0) return;
  // Liquidez en metal fino por unidad de producto. Hasta ABSORB el oro nuevo sólo reemplaza trueque. Más allá, la costumbre se acomoda de a poco a que haya más o menos oro (años); a la moneda aguada no se acomoda.
  const fine = fineness(k), metal = (coin * fine * 20) / e.y; if (!e.k0) e.k0 = ABSORB; e.k0 = Math.max(ABSORB, e.k0 + (metal - e.k0) * 0.02); e.vel += (velocity(e.exp) - e.vel) * 0.2;
  e.goal = moneyLevel(Math.max(metal, e.k0 < ABSORB * 1.01 ? ABSORB : 0) / fine, e.vel, 1, e.k0, coinShare(k)); if (e.hist.length < 4) e.goal = (1 / fine) ** coinShare(k); /* Sin un año de cuentas no hay producto con el que comparar. */ if (!Number.isFinite(e.goal) || !hasTech(k, 'moneda')) e.goal = 1;
  // Los precios van hacia allá con demora, y más despacio si sobra gente y capacidad: parte del dinero nuevo primero mueve la producción (Keynes).
  const was = lg.infl, slack = Math.max(0, Math.min(0.6, (e.un - 0.1) * 2)); lg.infl += (e.goal - lg.infl) * 0.07 * (e.goal > lg.infl ? 1 - slack : 0.6); e.pi += ((lg.infl / was - 1) * 12 - e.pi) * 0.25; e.exp += (e.pi - e.exp) * 0.12;
  if (e.pi > 0.12 && !e.log.some((l) => sim.tick - l.t < TPY * 4 && l.s.startsWith('Los precios suben'))) note(sim, k, `Los precios suben un ${Math.round(e.pi * 100)} % anual${e.base > 0.3 ? `: la moneda ya tiene sólo ${Math.round(fine * 100)} % de oro` : ': entró más oro que bienes'}.`, true, 3);
}

/** Valores de hoy de cada serie. Con esto se dibujan los indicadores y se explican los cambios. */
export function snapshot(sim: Sim, k: Kingdom): Record<RealmKey, number> {
  const setts = sim.livingSetts(k.id), e = k.eco, n = Math.max(1, setts.reduce((a, s) => a + s.pop, 0)), mean = (f: (s: Settlement) => number) => setts.reduce((a, s) => a + f(s) * s.pop, 0) / n, y = setts.reduce((a, s) => a + s.eco.y, 0), part = Math.min(1, ((sim.tick + k.id * 7) % TPY) / TPY), year = (f: Record<string, number>, l: Record<string, number>) => total(f) + total(l) * (1 - part);
  return { y, pc: y / n, un: mean((s) => s.eco.un), price: mean(priceLevel), pi: e.pi, wage: mean((s) => s.work.wage), debt: debtOf(k), rev: year(k.legal.fy.paid, k.legal.last.paid), out: year(k.legal.fy.spent, k.legal.last.spent), x: setts.reduce((a, s) => a + s.eco.x, 0), m: setts.reduce((a, s) => a + s.eco.m, 0), gini: k.legal.gini, able: e.able, coin: e.coin, vel: e.vel, cap: setts.reduce((a, s) => a + Math.max(0, s.eco.kf) + Math.max(0, s.eco.kt), 0) / n, will: mean((s) => s.eco.will), fine: fineness(k), pop: n };
}
const round = (v: number) => Math.round(v * 1000) / 1000;
export const seriesOf = (k: Kingdom, key: RealmKey): [number, number][] => { const i = REALM_SERIES.indexOf(key) + 1; return k.eco.hist.map((h) => [h[0], h[i]]); };

/** Crisis: el producto por persona cae más de una décima parte en un año. Se busca qué se movió más. */
function cycle(sim: Sim, k: Kingdom, now: Record<RealmKey, number>): void {
  const e = k.eco, old = e.hist.at(-4); if (!old) return; const at = (key: RealmKey) => old[REALM_SERIES.indexOf(key) + 1], fall = (key: RealmKey) => 1 - now[key] / Math.max(0.001, at(key)); e.grow = now.pc / Math.max(0.01, at('pc')) - 1;
  if (e.slump && e.grow > 0.02) { e.slump = 0; note(sim, k, `Sale de la recesión: el producto por persona creció un ${Math.round(e.grow * 100)} % en un año.`); }
  if (e.slump || e.grow > -0.1 || e.hist.length < 12 || k.pop < 80) return; const setts = sim.livingSetts(k.id), hungry = setts.reduce((a, s) => a + s.hungry * s.pop, 0) / Math.max(1, k.pop), spend = setts.reduce((a, s) => a + s.work.spend * s.pop, 0) / Math.max(1, k.pop);
  const why = [['falló la comida', hungry / 12], ['la gente compra menos', (0.92 - spend) * 6], ['se gastó el capital sin reponerlo', (fall('cap') * 0.27) / Math.max(0.05, -e.grow)], ['se cortó el comercio', (fall('x') * at('x')) / Math.max(1, at('y')) * 10], ['faltan manos', Math.max(0, fall('pop')) * 5], ['los precios subieron de golpe', now.pi * 3], ['la guerra se llevó gente y materiales', sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))) ? 0.8 : 0]].sort((a, b) => (b[1] as number) - (a[1] as number))[0];
  e.slump = sim.tick; note(sim, k, `Recesión: cada persona produce un ${Math.round(-e.grow * 100)} % menos que hace un año${(why[1] as number) > 0.2 ? `, sobre todo porque ${why[0]}` : ''}.`, true, 3);
}
export function realmMonth(sim: Sim, k: Kingdom): void {
  const e = k.eco, setts = sim.livingSetts(k.id); if (!setts.length) return; measure(sim, k); e.y = setts.reduce((a, s) => a + s.eco.y, 0); e.un = setts.reduce((a, s) => a + s.eco.un * s.pop, 0) / Math.max(1, k.pop);
  money(sim, k, setts); debtMonth(sim, k); tariffMonth(sim, k);
  if (monthOf(sim.tick) % 3 === 2) { const now = snapshot(sim, k); if (setts.every((s) => s.eco.kf >= 0)) { cycle(sim, k, now); e.hist.push([sim.tick, ...REALM_SERIES.map((q) => round(now[q]))]); if (e.hist.length > 240) e.hist.splice(0, 40); } }
}
