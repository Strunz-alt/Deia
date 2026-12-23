import type { Sim } from '../sim/sim';
import type { Army, Person } from '../sim/state';
import type { Avatar } from './types';

/** El personaje en juego, si está vivo y lo maneja quien juega (y no el piloto automático). */
export const avatar = (sim: Sim): Avatar | null => { const a = sim.st.player; return a && !a.auto ? a : null; };
export const manual = (sim: Sim, id: number): boolean => { const a = sim.st.player; return !!a && a.id === id && !a.auto; };
export const actor = (sim: Sim): Person | undefined => { const a = sim.st.player; return a ? sim.person(a.id) : undefined; };
/** ¿La hueste está al mando del personaje? */
export const led = (sim: Sim, a: Army): boolean => manual(sim, a.general);
/** Aviso para quien juega: lo muestra la interfaz y queda anotado. */
export function say(sim: Sim, s: string, ok = true): void { const a = sim.st.player; if (!a || !s) return; a.log.push({ n: ++a.n, t: sim.tick, s, ok }); if (a.log.length > 40) a.log.shift(); }
export const dist = (a: { x: number; y: number }, x: number, y: number): number => Math.max(Math.abs(a.x - x), Math.abs(a.y - y));
/** Marca de una acción que no se pudo hacer. */
export const NO = '✗';
export const no = (s: string): string => NO + s;
/** Días que faltan para repetir una acción. */
export const wait = (sim: Sim, id: string, days: number): number => Math.max(0, (sim.st.player?.cds[id] ?? -1e9) + days - sim.tick);
