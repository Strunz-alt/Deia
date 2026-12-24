import type { BillOp, InstKind } from '../law/types';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';

/** Moción de un concejo municipal, todavía sin votar. */
export interface Motion { set: number; by: number; id: string; op: 'alta' | 'baja' | 'tasa' | 'adoptar' | 'excluir'; np: number }
/** Algo que espera el voto del personaje: una ley, una ordenanza o una sentencia. */
export interface Ballot {
  id: number; kind: 'ley' | 'concejo' | 'juicio'; t: number; /** Hasta cuándo se puede votar. */ due: number; /** Proyecto o causa. */ ref: number;
  body: InstKind | ''; law: string; op: BillOp | Motion['op'] | ''; p: number; by: number; why: string; motion: Motion | null;
  /** 1 a favor (o culpable), -1 en contra (o inocente), 0 abstención, 2 veto, 3 absuelve por un soborno. */ vote: number | null; /** Tomó la palabra antes de votar. */ speech: boolean;
}
/** Tarea sostenida en el lugar: predicar, orar, meditar, enseñar, hacer campaña. */
export interface Still { a: string; x: number; y: number; t: number; days: number; crowd: number[] }
/** Argumentos de una acción, siempre serializables. */
export interface Args { v: string; x: number; y: number; id: number; on: Hit }
export type Hit = '' | 'persona' | 'criatura' | 'animal';
/** Personaje que maneja quien juega. Vive en el estado: se guarda con la partida. */
export interface Avatar {
  id: number; since: number; /** Rumbo que marca el teclado. */ dx: number; dy: number; goal: { x: number; y: number } | null; foe: { on: Hit; id: number } | null;
  /** En piloto automático decide la IA. */ auto: boolean; /** Tarea que se repite hasta nueva orden. */ loop: { a: string; args: Args; again: boolean } | null;
  still: Still | null; cds: Record<string, number>; /** Fervor acumulado al rezar, 0-100. */ fervor: number; /** Gente que lo sigue a pie. */ band: number[];
  ballots: Ballot[]; /** Oficio fijado antes de tomarlo, para devolverlo. */ fix: string; /** Pueblo donde vive y último trato, para avisar cambios. */ heard: number;
  /** Movimiento de combate pedido, zona a la que apunta, si corre y con quién ya abrió pelea. */ mv?: string; z?: number; run?: boolean; duel?: number;
  /** Salud del último día, para avisar cuando lo hieren. */ hp: number;
  /** Lo que la partida le contó al personaje. `n` crece con cada aviso. */ n: number; log: { n: number; t: number; s: string; ok: boolean }[];
}
export type PlayerCommand =
  | { k: 'jugar'; id: number }
  | { k: 'andar'; dx: number; dy: number }
  | { k: 'tocar'; x: number; y: number; on: Hit; id: number }
  | { k: 'actuar'; a: string; v?: string; x?: number; y?: number; id?: number; on?: Hit }
  | { k: 'votar'; b: number; v: number; habla?: boolean }
  | { k: 'piloto'; on: boolean };

/** Una opción entre las que elegir antes de actuar. `off` explica por qué no se puede. */
export interface Opt { v: string; name: string; note?: string; off?: string; group?: string }
export type Reach = 'lugar' | 'persona' | 'blanco' | 'animal';
export interface Action {
  id: string; name: string; icon: string; desc: string; /** Días de espera entre usos. */ cd?: number;
  /** Qué hay que señalar en el mapa, con alcance en casillas (0 sin límite) y radio del efecto. */ aim?: Reach; range?: number; radius?: number; color?: string; ask?: string;
  /** No interrumpe lo que está haciendo. */ keep?: boolean;
  /** Se repite sola hasta nueva orden. */ loop?: boolean; /** Costo en maná. */ mana?: number;
  /** ¿Corresponde a este personaje? */ show(sim: Sim, p: Person): boolean; /** Por qué ahora no se puede, o ''. */ lock?(sim: Sim, p: Person): string;
  pick?(sim: Sim, p: Person): Opt[]; /** Devuelve qué pasó; si empieza con ✗, no se pudo. */ run(sim: Sim, p: Person, a: Args): string;
}
