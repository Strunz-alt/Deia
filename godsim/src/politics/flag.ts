import type { Kingdom } from '../sim/state';

/** Lo que define una bandera: diseño, segundo color y figura. El dibujo está en render/art/flag.ts. */
export const PATTERNS = ['Lisa', 'Partida', 'Faja', 'Cruz', 'Cruz corrida', 'Tres franjas', 'Tres bandas', 'Diagonal', 'Cuartelada', 'Orla', 'Aspa', 'Triángulo'];
export const INKS = ['#f7f1e3', '#ffd447', '#241a30', '#c9ced8', '#d8433b', '#3b6fd8', '#36893a', '#8e4fd0', '#ee7b30', '#59c3e8'];
export const INK_NAMES = ['Blanco', 'Oro', 'Negro', 'Plata', 'Rojo', 'Azul', 'Verde', 'Violeta', 'Naranja', 'Celeste'];
export const FIGURES = ['Sin figura', 'Sol', 'Luna', 'Estrella', 'Corona', 'Espada', 'Torre', 'Árbol', 'Águila', 'Lobo', 'Llama', 'Ancla'];
export const FLAG_MAX = { p: PATTERNS.length, c: INKS.length, e: FIGURES.length };
export interface Flag { p: number; c: number; e: number }
/** Bandera de un reino: la elegida o, si nadie la cambió, la que sale de su número. */
export const flagOf = (k: Pick<Kingdom, 'id' | 'flag'>): Flag => k.flag ?? { p: 1 + ((k.id * 5) % (PATTERNS.length - 1)), c: (k.id * 7) % 4, e: k.id % 3 === 0 ? 0 : 1 + ((k.id * 3) % (FIGURES.length - 1)) };
