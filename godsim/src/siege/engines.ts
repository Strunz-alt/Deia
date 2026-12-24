import type { Sim } from '../sim/sim';
import type { Kingdom, Machine } from '../sim/state';
import { hasTech } from '../politics/tech';

/**
 * Máquinas de guerra. `crew`: gente que la sirve; `every`: días entre golpe y golpe; `gate` y `wall`: daño a la puerta y al muro;
 * `far`: alcance en casillas; `slow`: días que tarda en avanzar una casilla; `work`: jornadas para armarla en el campo.
 */
export interface Engine { id: string; name: string; fem?: boolean; planks: number; work: number; hp: number; crew: number; every: number; gate: number; wall: number; far: number; slow: number; tech: string; city?: boolean; desc: string }
export const ENGINES: Engine[] = [
  { id: '', name: '', planks: 0, work: 0, hp: 1, crew: 0, every: 1, gate: 0, wall: 0, far: 0, slow: 1, tech: '', desc: '' },
  { id: 'ariete', name: 'Ariete', planks: 12, work: 60, hp: 130, crew: 6, every: 2, gate: 26, wall: 7, far: 1, slow: 2, tech: 'ingenieria', desc: 'Un tronco con cabeza de hierro bajo un techo de cueros. Hay que llevarlo hasta la puerta, y el techo cubre a quienes lo mueven.' },
  { id: 'catapulta', name: 'Catapulta', fem: true, planks: 20, work: 90, hp: 70, crew: 4, every: 5, gate: 24, wall: 38, far: 9, slow: 2, tech: 'matematicas', desc: 'Artillería de torsión: tira piedras contra la muralla y la puerta desde lejos. Alguna cae sobre las casas.' },
  { id: 'trabuquete', name: 'Trabuquete', planks: 34, work: 150, hp: 95, crew: 6, every: 8, gate: 50, wall: 84, far: 12, slow: 3, tech: 'acero', desc: 'Artillería de contrapeso: rocas enormes desde donde casi ningún arquero llega. Pesa mucho y avanza despacio.' },
  { id: 'torre', name: 'Torre de asedio', fem: true, planks: 40, work: 160, hp: 190, crew: 8, every: 1, gate: 0, wall: 0, far: 1, slow: 3, tech: 'fortificacion', desc: 'Una torre con ruedas. No rompe nada: al tocar el muro deja caer un puente y la tropa entra por arriba.' },
  { id: 'balista', name: 'Balista', fem: true, planks: 16, work: 40, hp: 60, crew: 2, every: 4, gate: 0, wall: 0, far: 10, slow: 2, tech: 'ingenieria', city: true, desc: 'La artillería de los sitiados: dardos pesados desde el adarve, siempre primero contra las máquinas enemigas.' },
];
export const ARIETE = 1, CATAPULTA = 2, TRABUQUETE = 3, TORRE = 4, BALISTA = 5;
export const def = (m: Machine): Engine => ENGINES[m.e];
/** «el ariete», «la catapulta». */
export const the = (m: Machine): string => `${def(m).fem ? 'la' : 'el'} ${def(m).name.toLowerCase()}`;
export const canMake = (k: Kingdom | undefined, e: number): boolean => hasTech(k, 'ingenieria') && hasTech(k, ENGINES[e].tech);
/** Tira desde lejos. */
export const lobs = (m: Machine): boolean => m.e === CATAPULTA || m.e === TRABUQUETE;
/** Cuánto llega a cada etapa de la muralla: la puerta fortificada se burla del ariete, la piedra se burla de casi todo. */
export const BITE = { gate: [1, 1, 0.9, 0.7], wall: [1, 1, 0.85, 0.65] };
export const trainOf = (sim: Sim, a: { id: number }): Machine[] => sim.st.machines.filter((m) => m.army === a.id);
/** Peso de las máquinas en la decisión de asaltar, 0 a 3. */
export const strength = (l: Machine[]): number => l.reduce((n, m) => Math.max(n, m.e === TORRE ? 2 : m.e === BALISTA ? 0 : m.e), 0);
export function make(sim: Sim, e: number, k: number, x: number, y: number, o: { army?: number; set?: number; work?: number } = {}): Machine {
  const m: Machine = { id: sim.id(), e, k, army: o.army ?? 0, set: o.set ?? 0, x, y, hp: ENGINES[e].hp, work: o.work ?? 0, crew: [], cd: 0, aim: -1, dock: -1, born: sim.tick, left: 0, hits: 0 }; sim.st.machines.push(m); return m;
}
