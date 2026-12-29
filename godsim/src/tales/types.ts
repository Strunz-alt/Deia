import type { Sim } from '../sim/sim';
import type { HistEvent } from '../sim/state';

/** Historias que el narrador sigue. Vive en `st.tales`; nada de la simulación lo lee. */
export type TaleKind = 'dinastia' | 'venganza' | 'vida' | 'amor' | 'profeta' | 'ciudad' | 'guerra' | 'criatura';
export type CastKind = 'persona' | 'reino' | 'asentamiento' | 'criatura' | 'religion' | 'casa';
/** Alguien de la historia: qué es, quién, cómo se llamaba y qué papel tiene. */
export interface Cast { k: CastKind; id: number; n: string; r: string }
/** Un capítulo. `p`: 0 comienzo, 1 giro, 2 desenlace, 3 epílogo. `g`: firma, para no contar dos veces lo mismo. `sure`: si no es un hecho comprobado, qué es. `mine`: lo hizo quien juega. */
export interface Chapter { t: number; s: string; p: 0 | 1 | 2 | 3; g: string; x: number; y: number; ev: number; sure?: 'rumor' | 'version'; mine?: 1 }
/** `q`: lo último que se vio de cada cosa, para notar qué cambió. `n`: por cuántas manos pasó. `read`: capítulos ya leídos. */
export interface Tale { id: number; k: TaleKind; key: string; title: string; cast: Cast[]; stake: string; ask: string; ch: Chapter[]; from: number; last: number; end: number; pin: boolean; read: number; n: number; q: Record<string, number> }
export interface Tales { n: number; /** Hasta qué día y qué acto se leyó. */ at: number; act: number; open: Tale[]; done: Tale[]; skip: { key: string; t: number }[]; /** No abrir otra antes de este día. */ rest: number }
/** Una historia posible. `w`: cuánto conflicto tiene abierto. */
export interface Seed { key: string; w: number; who: [CastKind, number][] }
export interface Genre {
  name: string; icon: string; /** Años sin novedades después de los que se cierra. */ hush: number;
  seek(sim: Sim): Seed[];
  /** Título, elenco, qué está en juego y primer capítulo. Falso si ya no da para una historia. */
  start(sim: Sim, t: Tale): boolean;
  step(sim: Sim, t: Tale, fresh: HistEvent[]): void;
  ask(sim: Sim, t: Tale): string;
  /** Qué quedó, cuando termina. */
  after(sim: Sim, t: Tale): string;
}
export const blankTales = (): Tales => ({ n: 0, at: 0, act: 0, open: [], done: [], skip: [], rest: 0 });
export const OPEN = 4, DONE = 40, CHAPTERS = 24;
