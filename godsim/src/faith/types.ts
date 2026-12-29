/** Lo que quien juega hace como dios y lo que la gente cree de eso. */
/** A quién se lo atribuyen: a quien juega, a otro dios, a otra gente o a nadie. */
export type Blame = 'dios' | 'otro' | 'gente' | 'nadie';
/** Cómo lo toman. */
export type Tone = 'favor' | 'castigo' | 'prueba' | 'aviso' | '';
/** Cómo entiende un credo a quien juega. */
export type View = 'protector' | 'juez' | 'azote' | 'oculto';
export interface Reading { /** Ciudad que lo piensa. */ s: number; sn: string; /** Credo de la ciudad en ese momento. */ r: number; who: Blame; to: string; k: Tone; why: string; /** Cuántos lo creen. */ n: number }
export interface Act {
  id: number; t: number; /** Poder o clase de hecho. */ k: string; name: string; /** Lo hizo quien juega; si no, pasó solo. */ mine: boolean; /** Bien, mal o ninguna de las dos. */ mood: number; /** Qué tan imposible de explicar parece, 0 a 1. */ clear: number;
  x: number; y: number; r: number; /** Hecho del registro al que pertenece. */ ev: number;
  /** Algunos de los alcanzados, cuántos fueron, cuántos murieron y cuántos lo vieron. */ hit: number[]; n: number; dead: number; saw: number;
  /** Testigos que todavía lo están hablando; se vacía al interpretar. */ eyes: number[]; done: boolean; reads: Reading[];
}
export interface God { name: string; acts: Act[]; /** Último hecho del registro que ya se interpretó. */ upto: number }
/** Lo que una persona siente por quien juega. `s`: 0 lo vio, 1 se lo contaron, 2 se lo enseñó su credo. */
export interface Awe { f: number; l: number; m: number; /** Acto que se lo despertó. */ a: number; s: 0 | 1 | 2; t: number }
