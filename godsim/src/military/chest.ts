import { FOOD_PER_HEAD } from '../economy/labor';
import { leakage, shareOf } from '../econ/capacity';
import { pocket } from '../econ/town';
import { GOLD, has, under } from '../law/legal';
import { holds } from '../law/principles';
import { hasTaxes, payrollOf, wageOf } from '../law/taxes';
import { onBorder } from '../law/empire';
import { threat } from '../politics/defense';
import { atWarAny } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { TPY } from '../core/calendar';
import { R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { alive, crew } from './bands';
import { SOLDADA } from './service';
import { extraCost } from './campaign';
import { KEEP_PAY } from './corps';

/**
 * El arca de guerra: de dónde sale lo que cuesta un ejército y en qué se paga.
 * La riqueza de un reino antiguo está en los graneros, no en monedas. Acá el Estado junta grano de los pueblos a los que
 * les sobra y paga con él cuando no tiene oro. No se crea nada: lo que cobra un soldado salió de una despensa, y falta en ella.
 */
export interface Upkeep { /** Todo en medidas de grano por mes. */ wages: number; guard: number; bands: number; extra: number; total: number }
export function upkeep(sim: Sim, k: Kingdom): Upkeep {
  const u: Upkeep = { wages: 0, guard: 0, bands: 0, extra: 0, total: 0 }; for (const s of sim.livingSetts(k.id)) { const paid = hasTaxes(under(sim, s)); for (const p of sim.mem(s.id)) if (!p.dead && (p.job === 'soldado' || p.job === 'guardia')) { if (paid && p.oath?.k !== 'mesnada' && p.oath?.k !== 'orden') u.wages += wageOf(p); if (p.oath?.k === 'real') u.guard += KEEP_PAY * GOLD; } }
  for (const b of alive(sim)) if (b.boss === k.id) u.bands += crew(sim, b).length * b.fee * GOLD; u.extra = extraCost(sim, sim.st.units.filter((q) => q.kingdom === k.id && q.army && !q.kind)) * GOLD; u.total = u.wages + u.guard + u.bands + u.extra; return u;
}
/** Qué tan cerca siente la guerra: 0 en calma, 1 con peligro en la frontera o un ataque reciente, 2 en guerra. */
export const alert = (sim: Sim, k: Kingdom): 0 | 1 | 2 => (atWarAny(sim, k.id) ? 2 : sim.livingSetts(k.id).some((s) => sim.tick - s.alarm < TPY || (onBorder(sim, s) && threat(sim, s, k) > 0.45)) ? 1 : 0);

/** Granero de la capital que se puede gastar sin dejar de pagar dos meses de sueldos. */
const spare = (sim: Sim, k: Kingdom): number => { const c = sim.sett(k.capital); return c && c.kingdom === k.id ? Math.max(0, c.fisc[R.FOOD] - payrollOf(sim, c) * 2) : 0; };
/** Con cuánto puede contratar hoy, en oro: el del tesoro más lo que vale el grano libre de la capital. */
export const purse = (sim: Sim, k: Kingdom): number => k.treasury + spare(sim, k) / GOLD;
/** Paga `each` de oro a cada uno: primero con moneda y después con grano al cambio oficial. O cobran todos o no cobra nadie. */
export function disburse(sim: Sim, k: Kingdom, men: Person[], each: number, what: string): boolean {
  const n = men.length * each; if (n <= 0) return true; if (purse(sim, k) < n) return false; const gold = Math.min(n, Math.max(0, k.treasury)), grain = (n - gold) * GOLD, cap = sim.sett(k.capital); k.treasury -= gold; if (grain > 0 && cap) cap.fisc[R.FOOD] -= grain;
  for (const p of men) { p.gold += gold / men.length; p.grain += grain / men.length; p.inc += each * GOLD; } k.legal.fy.spent[what] = (k.legal.fy.spent[what] ?? 0) + n * GOLD; return true;
}

export interface Chest { alert: 0 | 1 | 2; up: Upkeep; /** Lo que querría tener guardado y lo que tiene, en grano. */ goal: number; have: number; months: number; /** Sueldos de todo el Estado por mes, y cuántos meses cubre todo lo guardado. */ pay: number; cover: number; /** Lo que falta juntar, contando tres meses de sueldos civiles. */ gap: number }
const memo = new WeakMap<Kingdom, { t: number; c: Chest }>();
/** Cuentas del arca. En guerra quiere más de un año de gastos y con qué contratar; en paz le alcanza con pocos meses, salvo que haya fondo militar o peligro. */
export function chestOf(sim: Sim, k: Kingdom, fresh = false): Chest {
  const m = memo.get(k); if (!fresh && m && m.t === sim.tick) return m.c; const up = upkeep(sim, k), a = alert(sim, k); let have = k.treasury * GOLD, civil = 0; for (const s of sim.livingSetts(k.id)) { have += s.fisc[R.FOOD] + s.fisc[R.GOLD] * GOLD; if (hasTaxes(under(sim, s))) civil += payrollOf(sim, s); } civil = Math.max(0, civil - up.wages); const pay = civil + up.wages + up.guard, cover = pay > 0.05 ? have / pay : 99, all = have;
  have = Math.max(0, have - civil * 2); const goal = up.total * (a === 2 ? 14 : a ? 12 : has(k, 'f_militar') ? 9 : 4) + (a === 2 ? Math.min(400, k.pop * 0.6) : 0), c = { alert: a, up, goal, have, months: up.total > 0.05 ? have / up.total : 0, pay, cover, gap: goal + civil * 3 - all }; memo.set(k, { t: sim.tick, c }); return c;
}

export type Aid = 'contribucion' | 'donativo' | 'fondo' | 'comun';
export const AID: Record<Aid, { key: string; name: string; desc: string }> = {
  contribucion: { key: 'contrib_guerra', name: 'Contribución de guerra', desc: 'La ley obliga: cada pueblo entrega parte del grano que le sobra. Cuesta lealtad, y menos si el enemigo está en casa.' },
  donativo: { key: 'donativo', name: 'Donativo de los pueblos', desc: 'Sin ley que obligue, cada pueblo da según su lealtad.' },
  fondo: { key: 'f_militar', name: 'Fondo militar', desc: 'La ley aparta grano todos los años, también en paz, hasta juntar nueve meses de gastos.' },
  comun: { key: 'sosten', name: 'Sostén de la guarnición y el gobierno', desc: 'En paz y sin ley que lo ordene, los pueblos con el granero lleno mantienen a su tropa y a su guardia hasta juntar cuatro meses de sueldos, y tres para el resto del gobierno.' },
};
/** Por qué vía junta hoy. */
export const aidOf = (sim: Sim, k: Kingdom): Aid => { const a = chestOf(sim, k).alert; return a === 2 && has(k, 'contrib_guerra') ? 'contribucion' : a === 2 ? 'donativo' : has(k, 'f_militar') ? 'fondo' : a ? 'donativo' : 'comun'; };
/** Comida que el pueblo no necesita para llegar a la próxima cosecha. Lo demás no se toca. */
export const surplus = (s: Settlement, a: 0 | 1 | 2): number => Math.max(0, s.stock[R.FOOD] - s.pop * Math.max(0.05, s.mouths) * FOOD_PER_HEAD * (a === 2 ? 0.7 : 1.2));
/** Lo que un pueblo entregaría este mes. */
export function share(sim: Sim, s: Settlement, k: Kingdom): number {
  const how = aidOf(sim, k), c = chestOf(sim, k), gap = c.gap; if (gap <= 0 || s.hungry > 8 || s.riot) return 0; const home = sim.tick - s.alarm < TPY / 2, will = Math.max(0, (s.loyalty - 25) / 75);
  const rate = how === 'contribucion' ? 0.05 : how === 'fondo' ? 0.015 * (c.alert ? 1.4 : 1) : 0.035 * will * (home ? 1.8 : 1) * (0.5 + k.legit / 100); return Math.min(surplus(s, c.alert) * rate * Math.min(1, 0.4 + shareOf(k)), gap * 0.5, s.pop * 0.15);
}
/** Lo que los pueblos dieron para la tropa es de la tropa: mientras haya aportes, cobra antes que la corte. */
export const earmarked = (k: Kingdom): boolean => Object.values(AID).some((a) => (k.legal.fy.paid[a.key] ?? 0) + (k.legal.last.paid[a.key] ?? 0) > 0.5);
/** Mensual, en cada pueblo: del granero común al depósito público. */
export function chestMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const n = share(sim, s, k), how = aidOf(sim, k); if (n < 0.05) return; const fy = k.legal.fy, lost = n * leakage(k), key = AID[how].key; s.stock[R.FOOD] -= n; s.fisc[R.FOOD] += n; fy.due += n; fy.paid[key] = (fy.paid[key] ?? 0) + n; pocketFrom(sim, s, k, lost);
  // Lo que se da de buena gana no enoja a nadie. Lo que manda la ley, sí: menos si lo aprobó quien lo paga o si se ve al enemigo.
  if (how === 'contribucion' || how === 'fondo') { const sore = Math.min(0.8, (n / Math.max(1, s.pop)) * 7) * (sim.tick - s.alarm < TPY / 2 ? 0.3 : 1) * (holds(k, 'consentimiento') ? 0.6 : 1); for (const p of sim.mem(s.id)) if (!p.dead) p.loyal = Math.max(0, p.loyal - sore); }
}
const pocketFrom = (sim: Sim, s: Settlement, k: Kingdom, n: number): void => { if (n > 0.01) { s.fisc[R.FOOD] -= n; pocket(sim, s, k, n); } };
/** El Estado vende grano público a quien tiene oro y poca comida en casa. Es un cambio al precio del día: así el oro llega al tesoro. */
export function grainSale(sim: Sim, s: Settlement, k: Kingdom): void {
  const c = chestOf(sim, k); if (c.goal <= 0 || k.treasury * GOLD > c.up.total * 6 + 40) return; let free = s.fisc[R.FOOD] - payrollOf(sim, s) * 3; if (free < 1) return;
  for (const p of sim.mem(s.id)) { if (free < 0.5) break; if (p.dead || p.master || p.army || p.gold < 0.2 || p.grain > 3 || !sim.adult(p)) continue; const unit = s.eco.nom / GOLD, n = Math.min(4 - p.grain, free, (p.gold * 0.5) / unit); if (n < 0.2) continue; p.grain += n; s.fisc[R.FOOD] -= n; free -= n; p.gold -= n * unit; if (s.id === k.capital) k.treasury += n * unit; else s.fisc[R.GOLD] += n * unit; }
}
/** Cuántas soldadas puede pagar hoy un pueblo: con `gold` del arca o con un adelanto de grano de su propio granero, sin tocar lo que hace falta hasta la cosecha. */
export const hands = (sim: Sim, k: Kingdom, s: Settlement, gold = Math.max(0, purse(sim, k) - 2) * 0.5): number => Math.floor(gold / SOLDADA.gold) + Math.floor((surplus(s, 2) * 0.15) / (SOLDADA.gold * GOLD));
/** Paga la soldada al salir: el arca si puede; si no, el granero del pueblo se la adelanta a la familia. Falso si no hay con qué. */
export function enlist(sim: Sim, k: Kingdom, p: Person): boolean {
  if (purse(sim, k) > 2 && disburse(sim, k, [p], SOLDADA.gold, 'soldada')) return true; const s = sim.sett(p.set), n = SOLDADA.gold * GOLD; if (!s || surplus(s, 2) < n) return false;
  s.stock[R.FOOD] -= n; p.grain += n; p.inc += n; return true;
}
/** Cuántos soldados de oficio puede sostener respecto de lo común: con el arca vacía se achica, con el arca llena y peligro crece. */
export function means(sim: Sim, k: Kingdom): number { const c = chestOf(sim, k); if (c.up.total < 0.2) return 1; if (c.months < 2) return 0.85; return c.alert ? Math.min(1.35, 1 + Math.max(0, c.months - 5) * 0.04) : Math.min(1.1, 1 + Math.max(0, c.months - 9) * 0.02); }
