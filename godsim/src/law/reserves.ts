import { chestOf } from '../military/chest';
import type { Sim } from '../sim/sim';
import { P, type Kingdom, type Person } from '../sim/state';
import { GOLD, under } from './legal';
import { hasTaxes, payrollOf, total, treasuryOf } from './taxes';
import type { Fiscal } from './types';

/**
 * Las reservas del Estado y cómo se ajusta antes de quedarse sin nada. La reserva es una sola cuenta: el oro del tesoro y de las
 * ciudades más el grano de los depósitos públicos, medida en meses de sueldos.
 */
export type Squeeze = 0 | 1 | 2;
/** Quien gobierna para lucirse gasta hasta que ya no queda. */
export const lavish = (r: Person | undefined): boolean => !!r && r.pers[P.AMB] > 66 && r.pers[P.LOY] < 46;
/** Cuánto aprieta el Estado: 0 gasta normal, 1 recorta, 2 paga sólo lo indispensable. Quien gobierna decide cuándo se asusta. */
export const squeeze = (sim: Sim, k: Kingdom): Squeeze => tighten(chestOf(sim, k).cover, sim.person(k.ruler));
export function tighten(m: number, ruler: Person | undefined): Squeeze { const l = lavish(ruler); return m >= (l ? 1 : 5) ? 0 : m >= (l ? 0.25 : 2) ? 1 : 2; }
/** Parte del sueldo que se paga con el ajuste. La corte cede primero; la guardia y la justicia cobran completo. */
const CUT: Record<string, [number, number, number]> = { corte: [1, 0.5, 0.2], administración: [1, 0.9, 0.75] };
export const trimmed = (what: string, q: Squeeze): number => CUT[what]?.[q] ?? 1;
/** En qué orden se paga cuando no alcanza para todos: primero quien cuida la calle. */
export const LEAN_ORDER = ['guardia', 'ejército', 'justicia', 'administración', 'corte'];
export const SQUEEZE: Record<Squeeze, string> = { 0: 'Gasta normalmente', 1: 'Recorta la corte y frena las obras', 2: 'Paga sólo lo indispensable' };

export interface Reserve { grain: number; gold: number; /** Todo junto, en medidas de grano. */ all: number; /** Sueldos por mes. */ pay: number; /** -1 si no paga sueldos. */ months: number }
/** La misma cuenta para mostrar, sin tocar ninguna memoria de la simulación. */
export function reserveOf(sim: Sim, k: Kingdom): Reserve {
  const t = treasuryOf(sim, k), all = t.grain + t.gold * GOLD; let pay = 0; for (const s of sim.livingSetts(k.id)) if (hasTaxes(under(sim, s))) pay += payrollOf(sim, s); return { grain: t.grain, gold: t.gold, all, pay, months: pay > 0.05 ? all / pay : -1 };
}
export const lasting = (r: Reserve): string => (r.months < 0 ? 'no paga sueldos' : r.months >= 24 ? 'más de dos años de sueldos' : r.months < 1 ? 'menos de un mes de sueldos' : `${Math.floor(r.months)} ${r.months < 2 ? 'mes' : 'meses'} de sueldos`);

/** Por qué quebró, según lo que pasó ese año. */
export function brokeBy(sim: Sim, k: Kingdom, y: Fiscal): string {
  const all = total(y.spent) || 1, in_ = total(y.paid), hungry = sim.livingSetts(k.id).reduce((a, s) => a + s.hungry * s.pop, 0) / Math.max(1, k.pop), arms = (y.spent.ejército ?? 0) + (y.spent.mercenarios ?? 0) + (y.spent.soldada ?? 0);
  if (sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))) || k.exhaustion > 20) return 'la guerra se llevó lo que había'; if (hungry > 12) return 'el hambre dejó sin nada que cobrar'; if (y.stolen > in_ * 0.15 || k.legal.corr > 30) return 'buena parte de lo cobrado quedó en manos ajenas';
  if (lavish(sim.person(k.ruler)) && (y.spent.corte ?? 0) > all * 0.2) return 'la corte gastó hasta la última medida'; if (arms > all * 0.45) return 'la tropa cuesta más de lo que el reino produce'; return in_ < all * 0.5 ? 'casi no entran impuestos' : 'gastó más de lo que cobró';
}
