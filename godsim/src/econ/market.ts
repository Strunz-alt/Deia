import { BASE_PRICE } from '../economy/planning';
import { shareOf } from './capacity';
import { has, under } from '../law/legal';
import type { Sim } from '../sim/sim';
import { NRES, R, type Settlement } from '../sim/state';
import { ELAST, clearing, shortfall } from './models';

/** Peso de cada bien en lo que compra una familia. Con esto se mide el nivel de precios de un pueblo (índice de Laspeyres: canasta fija). */
export const BASKET: [number, number][] = [[R.FOOD, 0.5], [R.BREAD, 0.12], [R.WOOD, 0.12], [R.CLOTH, 0.14], [R.TOOLS, 0.12]];
export const priceLevel = (s: Settlement): number => BASKET.reduce((a, [r, w]) => a + (w * s.price[r]) / BASE_PRICE[r], 0);

/** Techo legal sobre el costo de producir, o 0 si no hay. */
export function legalCap(sim: Sim, s: Settlement): number { const law = under(sim, s); return has(law, 'precios_reg') || has(law, 'ec_plan') ? 1.5 : has(law, 'libre_comp') ? 3 : 0; }
/**
 * Precios del mes. Primero el de equilibrio, que sale de lo que hay y lo que se quiere tener, por el nivel general de precios.
 * Después la ley: el tope vale en la parte del mercado que el Estado alcanza a controlar; en el resto se vende al precio libre.
 * Un tope por debajo del equilibrio deja demanda sin atender (`gap`), y eso frena la producción y vacía el depósito.
 */
export function updatePrices(sim: Sim, s: Settlement): void {
  const law = under(sim, s), k = sim.king(s.kingdom), infl = k?.legal.infl ?? 1, e = s.eco, cap = legalCap(sim, s), loose = has(law, 'precios_lib') || has(law, 'ec_laissez'), top = loose || cap ? 6 : 4, quick = loose ? 0.6 : 0.4, hold = cap ? shareOf(k) : 0;
  for (let r = 0; r < NRES; r++) {
    const free = clearing(BASE_PRICE[r], s.goal[r], s.stock[r], ELAST[r], top) * (r === R.GOLD ? 1 : infl), max = BASE_PRICE[r] * cap * infl, bound = cap > 0 && free > max && r !== R.GOLD; e.eq[r] = free;
    const goal = bound ? max * hold + free * (1 - hold) : free; s.price[r] += (goal - s.price[r]) * quick; e.gap[r] = bound ? shortfall(max, free, ELAST[r]) * hold : 0;
  }
}
/** Cuánto baja lo que se ofrece de un bien con tope: Qo/Qo* = (P/P*)^εo. Lo usan los talleres y quienes sacan materias primas. */
export const offered = (s: Settlement, r: number): number => (s.eco.gap[r] > 0 ? Math.max(0.35, (s.price[r] / Math.max(0.01, s.eco.eq[r])) ** ELAST[r][1]) : 1);
/** Cuánto sube lo que se pide con un tope: Qd/Qd* = (P/P*)^−εd, con el límite de lo que cada casa puede guardar. */
export const pressed = (s: Settlement, r: number): number => (s.eco.gap[r] > 0 ? Math.min(1.35, (s.price[r] / Math.max(0.01, s.eco.eq[r])) ** -ELAST[r][0]) : 1);
