import { ANIMALS } from '../entities/species';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Person, Settlement } from '../sim/state';
import { carryCap } from './storage';

/**
 * Lo que ayuda a rendir a quien trabaja al aire libre, además de su pericia (`pace`): la tierra y los animales de tiro.
 * Nada de esto crea materia en el monte ni en la mina: ahí sólo cambia cuánto se trae por viaje.
 */
/** Cuánta labor alivian los animales de la ciudad, de 0 a 1. Un animal alcanza para tres personas. */
export function draught(sim: Sim, s: Settlement): number {
  if (!hasTech(sim.king(s.kingdom), 'domesticacion')) return 0; let n = 0; for (const a of sim.herd(s.id)) if (a.hp > 0 && a.hunger < 80 && ANIMALS[a.sp].tame) n++;
  return n ? Math.min(1, (n * 3) / Math.max(3, (s.jobs.agricultor ?? 0) + (s.jobs['leñador'] ?? 0) + (s.jobs.minero ?? 0))) : 0;
}
/** Cuánto más se carga por viaje: bolsas y tinajas de quien sabe guardar, carretillas de quien sabe construir y animales que llevan el resto. */
export const gearing = (sim: Sim, s: Settlement): number => { const k = sim.king(s.kingdom); return 1 + (hasTech(k, 'almacenaje') ? 0.2 : 0) + (hasTech(k, 'construccion') ? 0.25 : 0) + 0.6 * draught(sim, s); };
/** Lo que alguien trae por viaje. */
export const haulCap = (sim: Sim, s: Settlement, p: Person, r: number): number => carryCap(p, r) * gearing(sim, s);
/** Cuántos campos atiende cada persona: con menos viajes alcanza para más. */
export const tends = (sim: Sim, s: Settlement): number => 5 * (1 + (gearing(sim, s) - 1) * 0.45);
/** Grano que da un campo según su suelo, antes de contar a quien lo cosecha: la tierra pobre casi no mejora y la buena sí. */
export const soil = (fert: number): number => 1 + fert / 27;
/** Techo de lo que la pericia y la herramienta agregan a una cosecha. */
export const SKILLED = 2.3;
