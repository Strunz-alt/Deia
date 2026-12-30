import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { squeeze } from '../law/reserves';
import { onBorder } from '../law/empire';
import { has, rate } from '../law/legal';
import { threat } from '../politics/defense';
import { wary } from '../politics/diplomacy';
import { cultFort } from '../siege/fortify';
import type { Sim } from '../sim/sim';
import { P, type Kingdom, type Person, type Settlement } from '../sim/state';
import { means } from './chest';
import { society, standingFor, type Society } from './service';

/**
 * El cupo de la guarnición: cuánta gente quiere tener en armas una ciudad y cuánta puede mantener.
 * Sale de la costumbre del pueblo, del peligro, de la despensa, del arca y de las manos que sobran. Ningún soldado es gratis:
 * todos comen y cobran como antes, así que lo que sube el cupo es tener con qué.
 */
/** Parte de los adultos que esa sociedad tiene en armas en paz, y lo que agrega al entrar en guerra. */
export const KEEP: Record<Society, [number, number]> = { clan: [0.085, 0.045], ciudadana: [0.07, 0.05], senorial: [0.085, 0.05], estatal: [0.08, 0.055] };
/** Lo que pide el gobierno de la ciudad: poca tropa, lo normal o mucha. Cambia lo que se quiere, no lo que se puede pagar. */
export const LEVEL: Record<number, [string, number]> = { [-1]: ['Poca tropa', 0.55], 0: ['Normal', 1], 1: ['Mucha tropa', 1.4] };
/** Topes: en paz, en paz para un pueblo guerrero y en guerra. */
export const TOP = { peace: 0.12, martial: 0.155, war: 0.2 };
export type Limit = '' | 'comida' | 'plata' | 'gente';
export interface Muster { /** Soldados que pide hoy. */ n: number; /** Parte de los adultos que querría por costumbre y peligro. */ want: number; /** Los que se suman porque sobran manos. */ lift: number; /** Lo que dejan mantener la despensa y el arca, de 0 a 1 o algo más. */ food: number; pay: number; lim: Limit; parts: [string, number][] }

/** Cuánto lleva de guerra, en años. */
const warYears = (sim: Sim, k: Kingdom): number => { let y = -1; for (const w of sim.st.wars) if (!w.end && (w.a.includes(k.id) || w.d.includes(k.id))) y = Math.max(y, (sim.tick - w.start) / TPY); return y; };
/** Si la tropa cobra: con varios meses de atraso no se toma a nadie más, y la que hay se achica. */
export function arrears(l: Person[]): number { let n = 0, u = 0; for (const p of l) if (!p.dead && p.job === 'soldado') { n++; u += p.unpaid; } return n ? u / n : 0; }

/** `A`: gente que entra en el reparto. `busy`: manos que piden los demás oficios; lo que queda es gente libre. */
export function musterOf(sim: Sim, s: Settlement, k: Kingdom, A: number, busy: number, level = s.troop): Muster {
  const soc = society(sim, k), val = sim.culture(s.culture)?.values ?? [], martial = val.includes('guerrera') || val.includes('belicosa'), trade = val.includes('mercantil'), r = sim.person(k.ruler), y = warYears(sim, k), war = y >= 0, fy = foodYears(s), parts: [string, number][] = [];
  if (A <= 5) return { n: 0, want: 0, lift: 0, food: 1, pay: 1, lim: 'gente', parts };
  let want = 0; const add = (t: string, v: number) => { if (Math.abs(v) > 0.001) { parts.push([t, v]); want += v; } };
  add('Costumbre de su sociedad', KEEP[soc][0]); if (martial) add('Pueblo guerrero', 0.045); if (trade) add('Pueblo mercantil: prefiere pagar mercenarios', -KEEP[soc][0] * 0.45);
  if (r) add('Carácter de quien gobierna', (r.pers[P.AGR] - 50) / 1500);
  if (war) { add('Guerra', KEEP[soc][1] * (trade ? 0.6 : 1)); add('Guerra larga', Math.min(0.045, y * 0.015)); } else { add('Vecinos peligrosos', threat(sim, s, k) * 0.03); if (wary(sim, k)) add('Se espera una guerra', 0.02); }
  if (level) add(LEVEL[level][0] + ', por orden del gobierno', want * (LEVEL[level][1] - 1)); const common = want; if (s.fort) add('Plaza fuerte', 0.04); if (cultFort(sim, s).way === 'abierta') add('Ciudad sin murallas', 0.02); if (s.escort) add('Escolta de caravanas', 0.015); if (has(k, 'fronteras') && onBorder(sim, s)) add('Frontera', 0.012);
  const top = (war ? TOP.war : martial ? TOP.martial : TOP.peace) * (level > 0 ? 1.2 : 1) + (s.fort ? 0.04 : 0); // Reforzar una plaza pasa el tope común.
  if (want > top) { parts.push(['Tope', top - want]); want = top; }
  // Con qué: la despensa, el arca del reino y si la tropa que hay cobra.
  const food = Math.max(0.25, Math.min(1, fy / 0.45)), late = arrears(sim.mem(s.id)), pay = means(sim, k) * (late > 5 ? 0.6 : late > 2 ? 0.8 : 1) * (squeeze(sim, k) === 2 ? 0.8 : 1), up = Math.min(top, want * food * pay);
  // Las manos que sobran se alistan si hay pan y paga: la mitad, como mucho, y nunca más de seis de cada cien.
  const spare = Math.max(0, A - busy - A * up), lift = level >= 0 && fy > 0.35 && pay >= 0.8 && s.hungry < 8 ? Math.min(spare * 0.5, A * 0.06, Math.max(0, A * ((war ? TOP.war : TOP.martial) - up))) : 0;
  let n = Math.max(0, standingFor(sim, k, s, A, up, Math.min(top, common) * pay)) + Math.round(lift); const draft = rate(k, 'serv_militar'); if (draft && A > 8) n = Math.max(n, Math.round(A * draft * Math.max(0.5, food)));
  return { n, want, lift, food, pay, lim: food < 0.95 && food <= pay ? 'comida' : pay < 0.95 ? 'plata' : '', parts };
}
/** Por qué alguien sin oficio se alista. '' si no le interesa. */
export function lure(p: Person): string { return p.grain + p.gold * 20 < 3 ? 'por la paga' : !p.home ? 'por un techo' : p.pers[P.AMB] > 62 ? 'para hacer carrera' : p.pers[P.COU] > 60 ? 'por gusto' : ''; }
