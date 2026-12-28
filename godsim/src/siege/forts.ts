import { R } from '../sim/state';

/**
 * De qué puede estar hecho un tramo del recinto. Cada tramo se levanta por separado: pide sus materiales,
 * sus jornadas y, si nadie lo cuida, se gasta a su ritmo. `lvl` es cuánto resiste frente a las máquinas (0-3).
 */
export interface FortKind {
  id: string; name: string; one: string; lvl: number; /** Solidez de un lienzo y de una puerta. */ part: number; gate: number;
  /** Materiales y trabajo por tramo. */ mat: [number, number][]; need: number; tech: string;
  /** Parte de la solidez que pierde por año aunque se lo cuide. */ rot: number; /** Piedra que se recupera de un tramo caído. */ stone: number; /** Con qué se repara. */ fix: number;
  ruin: string; desc: string;
}
export const EMPALIZADA = 1, TERRAPLEN = 2, PIEDRA = 3, TORREADA = 4, RISCO = 5;
export const KINDS: FortKind[] = [
  { id: 'nada', name: 'Sin levantar', one: 'un tramo sin levantar', lvl: 0, part: 0, gate: 0, mat: [], need: 0, tech: '', rot: 0, stone: 0, fix: -1, ruin: '', desc: 'Todavía no hay nada: por ahí se pasa.' },
  { id: 'empalizada', name: 'Empalizada', one: 'una empalizada', lvl: 1, part: 170, gate: 130, mat: [[R.WOOD, 2]], need: 14, tech: '', rot: 0.07, stone: 0, fix: R.WOOD, ruin: 'troncos podridos', desc: 'Troncos hincados. Se levanta rápido y barato, y se pudre.' },
  { id: 'terraplen', name: 'Terraplén con foso', one: 'un terraplén con foso', lvl: 1, part: 260, gate: 130, mat: [[R.WOOD, 0.6]], need: 36, tech: '', rot: 0.03, stone: 0, fix: R.WOOD, ruin: 'un lomo de tierra', desc: 'Tierra apisonada y la zanja de donde salió. Casi no pide materiales, pero sí muchas jornadas.' },
  { id: 'piedra', name: 'Muralla de piedra', one: 'una muralla de piedra', lvl: 2, part: 430, gate: 290, mat: [[R.STONE, 3], [R.MATS, 0.5]], need: 36, tech: 'fortificacion', rot: 0.009, stone: 1.6, fix: R.STONE, ruin: 'piedras caídas', desc: 'Resiste a la tropa y a los arietes. Cara, lenta y duradera.' },
  { id: 'torreada', name: 'Muralla con torres', one: 'una muralla con torres', lvl: 3, part: 760, gate: 480, mat: [[R.STONE, 5], [R.MATS, 1], [R.INGOTS, 0.15]], need: 62, tech: 'arquitectura', rot: 0.008, stone: 2.6, fix: R.STONE, ruin: 'torreones derrumbados', desc: 'Muro alto con torres y puertas fortificadas: lo mejor que se sabe hacer.' },
  { id: 'risco', name: 'Defensa natural', one: 'un risco', lvl: 2, part: 1600, gate: 1600, mat: [], need: 0, tech: '', rot: 0, stone: 0, fix: -1, ruin: '', desc: 'La montaña misma cierra el paso. No cuesta nada ni hay que cuidarla.' },
];
/** Obra hecha por gente, no monte. */
export const made = (k: number): boolean => k > 0 && k !== RISCO;
export const kindOfLevel = (lvl: number): number => [0, EMPALIZADA, PIEDRA, TORREADA][Math.max(0, Math.min(3, lvl))];
export const unitsOf = (k: number): number => KINDS[k].mat.reduce((a, [, n]) => a + n, 0);
/** Lo que pide un tramo. Sobre lo que ya hay (`from`) o sobre los cimientos de uno caído se gasta menos. */
export function segCost(k: number, from = 0, ruin = false): { mat: [number, number][]; need: number } {
  const d = KINDS[k], b = KINDS[from], same = made(from) && b.fix === d.fix, keep = !same ? 0 : ruin ? 0.35 : 1, base = !made(from) ? 0 : ruin ? 0.25 : 0.4;
  return { mat: d.mat.map(([r, n]): [number, number] => [r, Math.max(k === from ? n * 0.65 : 0.1, n - (b.mat.find((q) => q[0] === r)?.[1] ?? 0) * keep)]), need: Math.max(6, d.need * (1 - (same || k === from ? base : 0))) };
}
