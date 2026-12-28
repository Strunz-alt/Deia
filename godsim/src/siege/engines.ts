import type { Sim } from '../sim/sim';
import type { Kingdom, Machine } from '../sim/state';
import { hasTech } from '../politics/tech';

/**
 * Máquinas de guerra. `crew`: gente que la sirve; `every`: días entre golpe y golpe; `gate` y `wall`: daño a la puerta y al muro;
 * `far`: alcance en casillas; `slow`: días que tarda en avanzar una casilla; `work`: jornadas para armarla en el campo.
 */
/** Con qué se la puede romper. */
export type Harm = 'fuego' | 'piedra' | 'dardo' | 'filo';
export interface Engine { /** Cuánto le duele cada cosa: 1 es lo normal. */ soft: Record<Harm, number>;  id: string; name: string; fem?: boolean; planks: number; work: number; hp: number; crew: number; every: number; gate: number; wall: number; far: number; slow: number; tech: string; city?: boolean; desc: string }
const H = (fuego: number, piedra: number, dardo: number, filo: number): Record<Harm, number> => ({ fuego, piedra, dardo, filo });
export const HARMS: Record<Harm, string> = { fuego: 'el fuego', piedra: 'las piedras', dardo: 'los dardos', filo: 'las hachas' };
export const ENGINES: Engine[] = [
  { soft: H(1, 1, 1, 1), id: '', name: '', planks: 0, work: 0, hp: 1, crew: 0, every: 1, gate: 0, wall: 0, far: 0, slow: 1, tech: '', desc: '' },
  { soft: H(0.7, 1.3, 0.8, 1), id: 'ariete', name: 'Ariete', planks: 8, work: 40, hp: 130, crew: 5, every: 2, gate: 26, wall: 17, far: 1, slow: 2, tech: 'construccion', desc: 'Un tronco con cabeza de metal bajo un techo de cueros mojados. Barato y fácil de armar: hay que llevarlo hasta el muro y golpear siempre en el mismo lugar. El techo frena flechas y fuego; las piedras que caen de arriba lo hunden.' },
  { soft: H(1.3, 1.1, 1.1, 1.2), id: 'catapulta', name: 'Catapulta', fem: true, planks: 20, work: 90, hp: 70, crew: 4, every: 5, gate: 24, wall: 38, far: 9, slow: 2, tech: 'matematicas', desc: 'Artillería de torsión: tira piedras contra la muralla y la puerta desde lejos. Alguna cae sobre las casas.' },
  { soft: H(1.2, 0.8, 1, 1.1), id: 'trabuquete', name: 'Trabuquete', planks: 34, work: 150, hp: 95, crew: 6, every: 8, gate: 50, wall: 84, far: 12, slow: 3, tech: 'acero', desc: 'Artillería de contrapeso: rocas enormes desde donde casi ningún arquero llega. Pesa mucho y avanza despacio.' },
  { soft: H(1.6, 0.7, 0.5, 0.8), id: 'torre', name: 'Torre de asedio', fem: true, planks: 40, work: 160, hp: 190, crew: 8, every: 1, gate: 0, wall: 0, far: 1, slow: 3, tech: 'fortificacion', desc: 'Una torre con ruedas. No rompe nada: al tocar el muro deja caer un puente y la tropa entra por arriba.' },
  { soft: H(1.3, 1.2, 1, 1.2), id: 'balista', name: 'Balista', fem: true, planks: 16, work: 40, hp: 60, crew: 2, every: 4, gate: 0, wall: 0, far: 10, slow: 2, tech: 'ingenieria', city: true, desc: 'La artillería de los sitiados: dardos pesados desde el adarve, siempre primero contra las máquinas enemigas.' },
];
export const ARIETE = 1, CATAPULTA = 2, TRABUQUETE = 3, TORRE = 4, BALISTA = 5;
export const def = (m: Machine): Engine => ENGINES[m.e];
/** «el ariete», «la catapulta». */
export const the = (m: Machine): string => `${def(m).fem ? 'la' : 'el'} ${def(m).name.toLowerCase()}`;
export const canMake = (k: Kingdom | undefined, e: number): boolean => hasTech(k, ENGINES[e].tech) && (e === ARIETE || hasTech(k, 'ingenieria'));
/** Tira desde lejos. */
export const lobs = (m: Machine): boolean => m.e === CATAPULTA || m.e === TRABUQUETE;
/** Cuánto llega a cada etapa de la muralla: la puerta fortificada se burla del ariete, la piedra se burla de casi todo. */
export const BITE = { gate: [1, 1, 0.9, 0.7], wall: [1, 1, 0.85, 0.65] };
/** Lo que hace un hombre a mano en un día y cuánto llega a cada etapa: a la piedra casi no se le nota. Los zapadores saben dónde cavar. */
export const HAND = 0.15, BARE = [1, 1, 0.25, 0.12], SAP = 1.4;
/** Las flechas encendidas hacen algo contra los palos y nada que se note contra la piedra. */
export const DART = [0, 0.04, 0.004, 0.002];
/** Contra un mismo tramo pegan de lleno catorce; los de atrás empujan y estorban. */
export const crowd = (n: number): number => Math.min(n, 14 + Math.max(0, n - 14) * 0.25);
export const trainOf = (sim: Sim, a: { id: number }): Machine[] => sim.st.machines.filter((m) => m.army === a.id);
/** Peso de las máquinas en la decisión de asaltar, 0 a 3. */
export const strength = (l: Machine[]): number => l.reduce((n, m) => Math.max(n, m.e === TORRE ? 2 : m.e === BALISTA ? 0 : m.e), 0);
export function make(sim: Sim, e: number, k: number, x: number, y: number, o: { army?: number; set?: number; work?: number } = {}): Machine {
  const m: Machine = { id: sim.id(), e, k, army: o.army ?? 0, set: o.set ?? 0, x, y, hp: ENGINES[e].hp, work: o.work ?? 0, crew: [], cd: 0, aim: -1, dock: -1, born: sim.tick, left: 0, hits: 0 }; sim.st.machines.push(m); return m;
}
