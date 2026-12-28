/** Historia del pensamiento jurídico. Todo se guarda con la partida. */
export const SOURCES = ['costumbre', 'familia', 'comunidad', 'sagrado', 'decreto', 'ley', 'fallo', 'doctrina', 'tratado', 'principio', 'militar', 'pacto'] as const;
export type Source = (typeof SOURCES)[number];
export const FORUMS = ['municipal', 'religioso', 'feudal', 'mercantil', 'militar', 'pueblos'] as const;
export type Forum = (typeof FORUMS)[number];
/** Cómo llegó un concepto: nació de casos propios, de un libro, de una conquista, del trato entre pueblos, del reino del que se separó o por mano del jugador. */
export type Origin = 'propio' | 'libro' | 'conquista' | 'comercio' | 'herencia' | 'exilio' | 'divina';
/** Concepto que el derecho de un reino maneja. `v`: madurez, 0-100; `by`: quien lo formuló; `from`: reino de origen. */
export interface Concept { id: string; v: number; t: number; by: number; how: Origin; from: number }
export type MindKind = 'concepto' | 'obra' | 'escuela' | 'debate' | 'sentencia' | 'codigo' | 'influencia' | 'fuero' | 'fuente' | 'tradicion' | 'institucion' | 'perdida' | 'revolucion';
export interface MindFact { t: number; k: MindKind; s: string }
export interface Clash { t: number; set: number; a: string; b: string; what: string; win: string }
export interface Debate { t: number; set: number; a: number; b: number; p: number; q: number; win: number; what: string; how: string }
export interface Influence { t: number; from: number; id: string; how: Origin; res: 'adoptada' | 'adaptada' | 'rechazada' }
/** Sentencia que hizo escuela. */
export interface Ruling { t: number; set: number; judge: number; crime: string; con: string; s: string }
export interface House { k: 'universidad' | 'colegio' | 'escribas' | 'superior'; set: number; t: number }
export interface Mind {
  /** Autoridad de cada fuente, 0-100, y cuál manda. */ src: Record<string, number>; top: string;
  /** Problemas que se repiten, acumulados por concepto, y el último que se vio. */ need: Record<string, number>; seen: Record<string, string>;
  con: Concept[]; gone: string[]; /** Tradición histórica a la que más se parece. */ trad: string; tradT: number;
  forums: Forum[]; clash: Clash[]; debates: Debate[]; inf: Influence[]; rulings: Ruling[]; inst: House[]; hist: MindFact[];
}
export const blankMind = (): Mind => ({ src: {}, top: '', need: {}, seen: {}, con: [], gone: [], trad: '', tradT: 0, forums: [], clash: [], debates: [], inf: [], rulings: [], inst: [], hist: [] });
export type WorkKind = 'tratado' | 'comentario' | 'glosa' | 'dictamen' | 'traduccion' | 'edicto' | 'digesto' | 'instituta' | 'codigo' | 'tecnica';
/** Obra jurídica. Vive en las copias que guardan las ciudades: sin copias, lo que decía se pierde. */
export interface Work { /** Saber práctico que enseña (lore/tomes.ts); sin dato, es una obra de derecho. */ art?: string; id: number; k: WorkKind; t: string; by: number; name: string; org: number; cur: string; con: string[]; y: number; king: number; set: number; /** Obra que comenta o traduce. */ base: number; /** Ciudades con copia. */ at: number[]; ban: number[]; /** Cuándo se perdió la última copia; ciudad en ruinas donde quedó una escondida. */ lost: number; hid: number; found: number; says: string }
/** Vida intelectual de una persona dedicada al derecho. */
export interface Jurist { cur: string; org: number; master: number; won: number; lost: number; last: number }
