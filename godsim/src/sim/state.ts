import type { Bent, Goal, OrderKind, Plan, Way } from '../military/tables';
import type { Harm } from '../myth/bestiary';
import type { WorldData } from '../world/world';
import type { Mood, RegionKind } from '../regions/data';
import type { Vent } from '../world/volcano';
import type { Case, City, Debt, Legal, Parcel, Usage, Work } from '../law/types';
import type { GenOptions } from '../world/worldgen';
import type { Avatar } from '../player/types';

/** Recursos almacenables. El orden es el índice usado en stock, precios y carga. */
export const RES = ['Alimento', 'Madera', 'Piedra', 'Mineral de hierro', 'Carbón', 'Oro', 'Herramientas', 'Armas', 'Ladrillos', 'Cobre', 'Estaño', 'Arcilla', 'Tablas', 'Lingotes', 'Armaduras', 'Cuero', 'Lana', 'Ropa', 'Agua', 'Pan'] as const;
export const R = { FOOD: 0, WOOD: 1, STONE: 2, IRON: 3, COAL: 4, GOLD: 5, TOOLS: 6, WEAPONS: 7, MATS: 8, COPPER: 9, TIN: 10, CLAY: 11, PLANKS: 12, INGOTS: 13, ARMOR: 14, LEATHER: 15, WOOL: 16, CLOTH: 17, WATER: 18, BREAD: 19 } as const;
export const NRES = RES.length;

export const JOBS = ['ninguno', 'agricultor', 'pastor', 'cazador', 'pescador', 'leñador', 'minero', 'herrero', 'carpintero', 'albañil', 'artesano', 'comerciante', 'médico', 'cocinero', 'gobernante', 'guardia', 'soldado', 'sacerdote', 'investigador', 'juez', 'funcionario', 'jurista', 'filósofo', 'hechicero', 'aventurero', 'maestro', 'escriba'] as const;
export type Job = (typeof JOBS)[number];

/** Ejes de personalidad, 0-100. */
export const PERS = ['Ambición', 'Agresividad', 'Sociabilidad', 'Piedad', 'Curiosidad', 'Lealtad', 'Coraje'] as const;
export const P = { AMB: 0, AGR: 1, SOC: 2, PIE: 3, CUR: 4, LOY: 5, COU: 6 } as const;
export const SKILLS = ['Campo', 'Oficio', 'Combate', 'Erudición', 'Comercio', 'Mando'] as const;
export const S = { FIELD: 0, CRAFT: 1, COMBAT: 2, LORE: 3, TRADE: 4, LEAD: 5 } as const;

export type TaskKind = 'comer' | 'beber' | 'descansar' | 'trabajar' | 'socializar' | 'pasear' | 'forrajear' | 'rezar' | 'huir' | 'comerciar' | 'explorar' | 'colonizar' | 'migrar' | 'defender' | 'cazar' | 'construir' | 'preso' | 'retenido';
export interface Task { k: TaskKind; x: number; y: number; /** fase */ ph: number; /** temporizador */ t: number; /** id asociado */ id: number; a: number; b: number; /** día en que empezó */ s?: number; /** Comercio de puerto a puerto. */ sea?: boolean }

export interface Rel { id: number; v: number }
export interface BioEntry { t: number; s: string }
/** Un recuerdo (mind/memory.ts): qué pasó, cuándo, cuánto pesa y qué hace sentir; quién lo hizo, a quién, qué reino y dónde; cuántas veces; quién lo vivió, y quién se lo contó si no fue esta persona. `g` cuenta las bocas por las que pasó. Guarda los nombres para sobrevivir a los registros. */
export interface Memory { k: import('../mind/memory').MemKind; t: number; w: number; e: number; a: number; an: string; b: number; bn: string; kg: number; set: number; pl: string; n: number; s: string; o: number; on: string; by: number; via: string; g: number }
/** Lo que alguien persigue (mind/goals.ts) y lo que persiguió antes. */
export interface Drive { k: import('../mind/goals').GoalKind; t: number; a: number; an: string; n: number; why: string }
export interface Aim { k: import('../mind/goals').GoalKind; t: number; e: number; ok: boolean; s: string; how: string }

export interface Person {
  /** Volvió por un rito: quién es ahora (entities/brood.ts). */ up?: number; /** Marcha en una hueste que cruza el agua a nado o volando. */ ford?: 1; /** A quién juró servir con las armas quien no es soldado del montón (military/corps.ts). */ oath?: Oath; /** Compañía mercenaria a la que pertenece. */ band?: number; /** Reino que lo tiene prisionero de guerra. */ pow?: number; /** Saberes que lleva consigo, de 0 a 100 (lore/arts.ts), y con quién aprende su oficio. */ know?: Record<string, number>; guide?: number;
  id: number; name: string; fam: string; sp: number; /** 0 mujer, 1 varón */ sex: 0 | 1; born: number;
  x: number; y: number;
  mother: number; father: number; spouse: number; children: number[];
  set: number; culture: number; religion: number;
  job: Job; hp: number; hunger: number; thirst: number; energy: number; happy: number;
  pers: number[]; traits: string[]; skills: number[];
  rel: Rel[]; loyal: number;
  /** Carga principal (recurso y cantidad) y lo que lleva además en el morral. */
  carry: number; carryN: number; bag: [number, number][]; /** Objetos con historia (entities/items.ts), veneno o sangrado en días y carrera de aventurero. */ items?: Item[]; bleed?: number; /** Escuela filosófica que sigue. */ creed?: number; /** Vida intelectual en el derecho (juris/schools.ts). */ jur?: import('../juris/types').Jurist; adv?: { xp: number; slain: number; done: number; failed: number; org: number }; weapon: number; armor: number; tool: number; /** Meses de abrigo que le quedan a su ropa. */ cloth: number; gold: number;
  /** Días de experiencia por oficio, oficios pasados y paga del último año. */
  xp: Partial<Record<Job, number>>; past: { j: Job; t: number }[]; pay: number;
  /** Atributos heredados, práctica, matices de carácter puestos a mano y estado del cuerpo (entities/body.ts, entities/practice.ts). */ gen?: number[]; sk?: Record<string, number>; bent?: Record<string, number>; body?: Body; /** Pelea cuerpo a cuerpo en curso (combat/duel.ts). */ fight?: Fight;
  /** Casco, protección de brazos y piernas, desgaste del arma, hechizo que lleva y segunda arma. */ helm?: number; limb?: number; wear?: number; ench?: Ench; alt?: SideArm; /** Apodo, aspecto elegido y tatuajes. */ nick?: string; look?: number; ink?: string[];
  task: Task | null; path: number[] | null; pi: number; mp: number;
  army: number; /** 0 infantería 1 arquero 2 caballería 3 élite */ unit: number; cd: number;
  sick: number; sickT: number; immune: number[];
  home: number; preg: number; pregBy: number; exp: number;
  bio: BioEntry[]; title: string; fame: number; kills: number; /** Lo que siente por quien juega (faith/awe.ts). */ awe?: import('../faith/types').Awe;
  /** Tipo de arma (entities/gear.ts), escudo, carga ya hecha, don arcano, escuela de magia, maná y partida de aventureros. */ arm: number; /** Hechura de la armadura (SUITS en entities/arsenal.ts), 0 la común. */ suit: number; shield: number; charge: number; gift: number; magic: string; mana: number; party: number;
  dead: number; cause: string;
  // ---- Situación jurídica (law/types.ts, blankCivic) ----
  /** 0 forastero, 1 ciudadano, 2 noble, 3 liberto. */ civ: number; /** Dueño, si es esclavo. */ master: number;
  /** Grano propio guardado en casa e ingresos del año fiscal. */ grain: number; inc: number; /** Impuestos que debe, en medidas de grano. */ due: number;
  /** Parte pública de lo que produjo y todavía no entregó: [recurso, cantidad]. */ owe: [number, number][]; /** Cosecha que lleva encima, por dueño de la parcela. */ lots: [number, number][];
  /** Hasta cuándo está preso, con trabajos forzados o retenido. */ jail: number; forced: number; held: number; /** Reino que lo desterró. */ exiled: number;
  /** Otras esposas, si la ley lo admite. */ wives: number[]; tutor: number; /** Días de prestación que debe. */ corvee: number; /** Meses sin cobrar del Estado. */ unpaid: number; /** Día en que se anotó como reservista (military/reserve.ts). */ res: number;
  /** Grano equivalente que robó al Estado y condenas que tuvo. */ loot: number; record: number; /** Cargo público. */ office: string; /** Oficio que fijó el jugador; '' si lo reparte el pueblo. */ fix: Job | '';
  // ---- Escalafón militar (politics/command.ts) ----
  /** 0 tropa, 1 sargento, 2 capitán, 3 comandante de plaza, 4 general. */ rank: number; /** Superior inmediato. */ boss: number; /** 1: el jugador fijó su grado; -1: no vuelve a ascender. */ rankFix: number;
  // ---- Trabajo (law/labour.ts) ----
  // ---- Familia y estrato (society/) ----
  /** Casa a la que pertenece por sangre. */ house: number; /** Estrato social de hoy y estrato de sus padres cuando llegó a la adultez; -1 si no se sabe. */ cls: number; orig: number;
  /** Lo que recuerda, lo que busca y lo que buscó. */ mem: Memory[]; goal: Drive | null; aims: Aim[];
  /** Cansancio, 0-100. */ tire: number; /** Grano que debe a la despensa por lo que comió fiado; negativo si la despensa le debe jornales. */ tab: number;
}

export interface Animal {
  id: number; sp: number; x: number; y: number; hp: number; hunger: number; born: number; sex: 0 | 1;
  /** Asentamiento dueño, si es doméstico. */
  owner: number; cd: number;
  /** Próximo día en que rinde leche, huevos o lana. */ ripe: number; /** Jinete que lo monta en campaña. */ rider: number; /** Casilla a la que migra. */ way?: number;
}

/** Edificios que sólo levanta la cultura que los inventó (economy/heritage.ts). */
export type Heritage = 'zigurat' | 'tablillas' | 'piramide' | 'casa_vida' | 'acropolis' | 'agora' | 'memorial' | 'comedor' | 'anfiteatro' | 'acueducto' | 'estupa' | 'pozo_esc' | 'pagoda' | 'examenes' | 'santuario' | 'casa_estudio' | 'apadana' | 'caravasar' | 'gran_salon' | 'arboleda' | 'templo_mayor' | 'calmecac' | 'templo_sol' | 'qollqa' | 'castillo' | 'torii' | 'gran_cupula' | 'gran_bazar';
export type BuildingType = Heritage | 'casa' | 'almacen' | 'pozo' | 'herreria' | 'templo' | 'mercado' | 'biblioteca' | 'cuartel' | 'puerto' | 'muralla' | 'corral' | 'palacio'
  | 'granero' | 'deposito' | 'armeria' | 'establo' | 'granja' | 'aserradero' | 'horno' | 'taller' | 'molino' | 'taberna' | 'hospital' | 'ayuntamiento' | 'torre' | 'campamento' | 'tribunal' | 'carcel' | 'tesoreria' | 'esc_derecho' | 'academia' | 'torre_arcana'
  | 'concejo' | 'juzgado' | 'senado' | 'esc_magia' | 'esc_militar' | 'gremio' | 'astillero' | 'casa_avent' | 'banos' | 'teatro' | 'aduana' | 'escuela' | 'universidad';
export interface Building { id: number; type: BuildingType; x: number; y: number; set: number; /** 0..need */ prog: number; need: number; hp: number; lvl: number; born: number;
  /** Materiales que todavía faltan llevar a la obra. */ mat: [number, number][];
  /** Recurso que explota un campamento (-1 si no lo es) y lo que tiene acopiado en el lugar. */ res: number; inv: number[]; /** Arquitectura con que se levantó: la cosmovisión del pueblo en ese momento, vacío si es anterior a ella. */ arq: string; /** Dueño, si la vivienda es de alguien. */ own?: number }
/** Montón de bienes tirado en el suelo, a la espera de que alguien lo recoja. */
export interface Drop { x: number; y: number; r: number; n: number; t: number }
/** Restos de un pueblo abandonado. */
export interface Ruin { set: number; name: string; x: number; y: number; t: number; at: number[]; /** Cuándo la exploró una partida. */ dug?: number }
/** Criatura mítica (myth/bestiary.ts). `hx,hy` es su guarida; `aim` el pueblo que ataca o la persona de la que huye; `set` la ciudad de un gólem; `boss` el nigromante que la levantó. */
export interface Creature { id: number; sp: number; x: number; y: number; hx: number; hy: number; hp: number; name: string; born: number; goal: 'ronda' | 'ataque' | 'huida' | 'visita'; aim: number; until: number; cd: number; gold: number; kills: number; set: number; boss: number; vx?: number; vy?: number;
  /** Guarida (myth/lairs.ts), hambre 0-100, presas comidas y, si manda en su zona, su título y rasgos. */ lair?: number; hunger?: number; lord?: { title: string; since: number; trait: string; flaw: Harm; trophies: number }; /** Sólo las legendarias de una región única. */ saga?: Saga }
/** Historia de una criatura legendaria: `rep` va de -100 (terror) a 100 (venerada); `ties`, lo que siente por cada reino y qué trato tienen. */
export interface Saga { region: number; /** Años que ya tenía al empezar el mundo. */ age: number; past: string; mood: Mood; rep: number; awake: boolean; ties: Record<number, Tie>; log: { t: number; s: string }[] }
export interface Tie { v: number; deal: '' | 'pacto' | 'comercio' | 'tributo'; since: number }
/** Región única (regions/). `t`: sus casillas; `vit`: cuánto conserva de su naturaleza; `stock`: su recurso exclusivo; `harm`: daño por reino. */
export interface Region { id: number; kind: RegionKind; name: string; x: number; y: number; r: number; t: number[]; legend: string; born: number; vit: number; state: 'viva' | 'herida' | 'huerfana' | 'perdida'; lord: number; stock: number; known: number[]; claim: number; harm: Record<number, number>; visits: number; taken: number; dead: number; spot: number; log: { t: number; s: string }[]; /** Hasta cuándo corre la voz de que no queda nada para llevarse. */ dry?: number; /** Vueltas con las manos vacías que cuenta un mismo hecho de la crónica: cuál, desde cuándo y cuántas. */ idle?: { ev: number; t: number; n: number }; /** Último hallazgo. */ found?: number }
/** Guarida: un lugar del mapa con historia, habitantes y tesoro. */
export interface Lair { id: number; kind: 'cueva' | 'nido' | 'cripta' | 'ruina' | 'torre' | 'laberinto' | 'fosa' | 'campamento'; name: string; x: number; y: number; born: number; sp: number; lord: number; state: 'habitada' | 'limpia' | 'sola'; gold: number; items: Item[]; victims: number; known: number[]; /** Pueblos que le pagan para que no ataque. */ tribute: number[]; log: { t: number; s: string }[]; cleared: number }
/** Objeto con historia: vive en una persona, una partida, un gremio o una guarida. */
export interface Item { id: number; n: string; mat: string; fem?: boolean; val: number; w: number; /** Calidad 1-5. */ q: number; dur: number; slot?: Slot; /** Pieza de combate: qué es, material o nivel, desgaste y hechizo. */ g?: { arm: number; lvl: number; /** Hechura de la armadura. */ suit?: number; wear?: number; ench?: Ench }; eff?: Partial<Record<'atk' | 'def' | 'arc' | 'vida' | 'saber', number>>; from: string; t: number; hist: string[] }
export type Slot = 'amuleto' | 'anillo' | 'poción' | 'libro' | 'arma' | 'armadura' | 'casco' | 'brazales' | 'escudo';
export type Ench = 'fuego' | 'hielo' | 'rayo' | 'veneno' | 'sangre';
export interface SideArm { arm: number; weapon: number; wear?: number; ench?: Ench }
export type WoundKind = 'corte' | 'golpe' | 'punzada' | 'quemadura' | 'mordida';
/** Herida o cicatriz. `sev` 0-100 baja al sanar; `top` recuerda lo peor que fue y `perm` la secuela. */
export interface Wound { z: number; k: WoundKind; sev: number; top: number; perm: number; t: number; /** Vendada: 1, o 2 si fue un sanador. */ tr: number; by: string; lost?: 1 }
/** Lo que el cuerpo arrastra. `sta` aliento (sin dato, entero); `ko` y `down` hasta cuándo está sin sentido o en el suelo. */
export interface Body { w: Wound[]; sta?: number; ko?: number; down?: number; fx?: { k: 'amparo' | 'vigor' | 'debil' | 'confuso' | 'veneno' | 'lento'; until: number; n: number }[]; won?: number; lost?: number; fled?: number }
/** Pelea en curso. `to`: hasta dónde llega. `wind`: día en que descarga el golpe cargado. `guard` y `until`: postura y su fin. `open`: hasta cuándo puede contragolpear. */
export interface Fight { foe: number; to: 'sangre' | 'muerte'; t: number; last: number; why: string; wind?: number; guard?: 'bloqueo' | 'esquiva'; gt?: number; until?: number; open?: number; feint?: number; flee?: 1; /** Quien la empezó. */ first?: 1 }
/** Organización con vida propia: gremio de aventureros o escuela filosófica. */
export interface Org { id: number; kind: 'aventureros' | 'escuela' | 'derecho'; name: string; born: number; dead: number; set: number; founder: number; head: number; men: number[]; gold: number; rep: number; items: Item[]; log: { t: number; s: string }[]; rel: Record<number, number>; /** Regla interna de un gremio o corriente de una escuela. */ idea: string; branches: number[]; done: number; failed: number; lost: number; inc: number; out: number; broke: number; /** Reino que la protege o la persigue. */ patron: number; foe: number; works: { t: string; s: string; by: number; y: number }[] }
/** Encargo pagado por adelantado: el oro queda apartado hasta que se cumple o vence. */
export interface Contract { id: number; t: number; until: number; kind: 'bestia' | 'guarida' | 'ruina' | 'brujo' | 'explorar' | 'region'; set: number; by: number; who: string; aim: number; x: number; y: number; pay: number; risk: number; org: number; party: number; state: 'abierto' | 'tomado' | 'cumplido' | 'fallido' | 'vencido'; why: string; end: number }
/** Partida de aventureros. */
export interface Party { id: number; name: string; leader: number; men: number[]; from: number; goal: 'cazar' | 'ruina' | 'brujo' | 'guarida' | 'explorar' | 'region' | 'volver' | 'descanso'; aim: number; x: number; y: number; since: number; food: number; gold: number; fame: number; slain: number; dug: number;
  /** Gremio, encargo en curso, botín, plan de viaje y daño hecho por cada integrante. */ org?: number; job?: number; stash?: Item[]; plan?: { food: number; prep: number; risk: number; potions: number }; dmg?: Record<number, number>; /** Regiones a las que ya fue: última vez y cuántas. */ been?: Record<number, [number, number]> }

/** Barco (sea/ships.ts). `use`: quién lo ocupa (persona, hueste, expedición, partida o flota); `lx,ly`: dónde desembarcó. */
export type ShipKind = 'barca' | 'mercante' | 'galera';
export interface Ship { id: number; kind: ShipKind; name: string; set: number; x: number; y: number; lx: number; ly: number; hp: number; born: number; use: number; out: boolean; since?: number;
  /** Viaje con marineros propios (sea/crossing.ts): va a buscar tropa, carga, la lleva, vuelve por más o regresa a su puerto. `way`: ruta; `wi`: por dónde va; `mp`: avance; `men`: a bordo; `gear`: máquinas en la bodega. */
  leg?: 'acude' | 'carga' | 'ida' | 'vuelta' | 'regreso'; way?: number[]; wi?: number; mp?: number; men?: number[]; gear?: number[];
  /** Lo que lleva hecho: viajes cerrados, valor vendido, pescado traído y enemigos hundidos. */ trips: number; gain: number; fish: number; wins: number; /** Meses sin mantenimiento. */ idle: number }
/** Cruce de una hueste (sea/crossing.ts): puerto y casilla donde embarca, agua donde espera el barco, playa donde baja y ruta entre las dos. */
export interface Crossing { port: number; x: number; y: number; wx: number; wy: number; dx: number; dy: number; way: number[]; since: number; load: number; trips: number; lost: number; beached?: boolean }
/** Flota de guerra (sea/fleets.ts). Su gente lleva `exp` = id de la flota. */
export interface Fleet { id: number; kingdom: number; from: number; lead: number; men: number[]; goal: 'embarque' | 'bloqueo' | 'caza' | 'monstruo' | 'escolta' | 'emboscada' | 'volver'; then: 'bloqueo' | 'caza' | 'monstruo' | 'escolta' | 'emboscada'; aim: number; x: number; y: number; since: number; food: number; size0: number; sunk: number; prizes: number; fight: number }

/** Recinto: tramos, cuáles son puerta, de qué es cada uno (siege/forts.ts, 0 sin levantar), en qué día se levantó y la superficie que encierra, en pares [desde, cuántos]. */
export interface Ring { t: number[]; g: number[]; k: number[]; y: number[]; a: number[] }
/** Tramo en obra: qué será, qué materiales faltan llevar y cuánto trabajo lleva. */
export interface Seg { i: number; k: number; mat: [number, number][]; prog: number; need: number }
export type DefPhase = 'ninguna' | 'obra' | 'pausada' | 'sostenida' | 'abandonada';
export interface DefState {
  st: DefPhase; /** De qué se construye. */ k: number; since: number; /** Por qué está así. */ why: string; works: Seg[]; /** Recinto mayor en obra, mientras el viejo sigue sirviendo. */ plan: Ring | null;
  /** Restos de recintos anteriores que siguen a la vista. */ old: { i: number; k: number }[]; /** Foso alrededor del muro, 0-1, y si se está cavando. */ moat: number; dig: boolean;
  /** Ataques sufridos, el último contado, meses seguidos con motivos para abandonar y meses de obra sin avanzar. */ hits: number; hit: number; low: number; idle: number;
  /** Quién gobernaba al decidir, mejor año de comercio y día en que se cerró el recinto. */ ruler: number; trade: number; done: number;
  /** Miedo de la gente, 0-100; guardias que pagan los vecinos con dinero; último reclamo. */ fear: number; priv: number; plea: number;
  /** Tributo extraordinario para la obra: hasta qué día, y lo juntado sin gastar. */ tax: number; fund: number; /** Trabajo y material que le quedaban el mes pasado a lo empezado. */ left: number; /** Último aviso de que la obra paró o siguió. */ said: number;
  /** Quien manda ordenó la obra; las ruinas se conservan; ya se sacan piedras; ya se contó que sólo quedan ruinas. */ order: boolean; keep: boolean; quarry: boolean; told: boolean;
}
/** Lo que una ciudad recuerda de su último intento de separarse (politics/secession.ts). `n`: cuántas veces contra el mismo reino; `end`: cuándo se cerró, 0 si sigue abierto; `calm`: hasta cuándo no vuelve a alzarse sin un motivo nuevo. */
export interface Secession { t: number; n: number; foe: number; name: string; how: 'abierta' | 'reconocida' | 'autonomia' | 'represion' | 'negada'; end: number; calm: number }
export interface Settlement {
  quit: Secession | null;
  /** Enseñanza y saberes que se ejercen (lore/). */ edu: import('../lore/types').Edu;
  /** Cuentas económicas (econ/). */ eco: import('../econ/types').TownEcon;
  /** Vida marítima: barco en la grada, encargo de quien juega, último día de bloqueo, botados y perdidos. */ sea: { slip: ShipKind | ''; want: ShipKind | ''; block: number; built: number; lost: number };
  /** Escuela filosófica que sigue la academia (law/schools.ts), vacío si no hay. */ thought: string; /** Escuela (Org) que la enseña. */ school?: number; /** Corriente jurídica de su escuela de derecho (law/thought.ts). */ juris: string; /** Escuela de juristas (Org) que tiene la cátedra. */ bench?: number; /** Condiciones de trabajo. */ work: Work; /** Usos que la gente repite (law/usage.ts). */ usage: Usage[];
  id: number; name: string; x: number; y: number; kingdom: number; sp: number; culture: number; religion: number;
  founded: number; founder: number; stock: number[]; price: number[]; bld: number[]; fields: number[]; radius: number;
  walls: number; wallsMax: number; loyalty: number; pop: number; adults: number; housing: number; peak: number;
  /** Qué tan apto es el lugar para cada raza que vive en él, 0-1, y cuánto come en promedio cada habitante (entities/adapt.ts). */ fit: Record<number, number>; mouths: number;
  jobs: Record<string, number>; water: number; dead: number; conquered: number; hungry: number;
  /** Último tick con enemigos cerca. */ alarm: number;
  /** Adornos de calles y plazas (culture/ornaments.ts): dónde, cuál y desde cuándo. */ deco: { i: number; o: string; t: number }[];
  /** Tradición: lo que el pueblo entero vivió o alguien dejó escrito, y se sigue contando. */ /** Máquinas de sitio listas en los talleres, por clase (siege/engines.ts). */ yard: number[]; lore: Memory[];
  capProg: number; capBy: number; lastExp: number; origin: number; prod: number[]; cons: number[]; plague: number; left: number; /** Hasta dónde llega el territorio si se amplió a mano más allá de su radio. */ reach?: number;
  /** Alcalde, etapa de desarrollo y cupos de oficio fijados por el jugador. */
  mayor: number; stage: number; /** Cuánta tropa se quiere: -1 poca, 0 normal, 1 mucha. */ troop: number; quota: Partial<Record<Job, number>>;
  /** Reserva deseada y capacidad por recurso; edificios que almacenan. Se recalculan cada mes. */
  goal: number[]; cap: number[]; stores: number[];
  /** Conocimiento geográfico: yacimientos descubiertos y fuentes cercanas relevadas. */
  ores: number[]; near: { trees: number[]; berries: number[]; fish: number[] }; scouted: number;
  /** Necesidades en orden de urgencia, próximos proyectos con lo que les falta y crisis en curso. */
  needs: [string, number][]; next: { t: string; lack: [number, number][] }[]; crises: { k: string; t: number }[]; lastCrisis: Record<string, number>;
  /** Campamento que pide escolta. */ escort: number; sold: number; bought: number;
  /** Bienes del Estado guardados acá, grano del templo y grano guardado en las casas. */ fisc: number[]; tithe: number; hoard: number;
  /** La muralla ya cedió en este sitio; quien juega pidió reforzar la plaza. */ breached: boolean; fort: boolean;
  /** Revuelta en curso, las que ya pasaron y malestar, 0-100 (politics/revolt.ts). */ riot: import("../law/types").Riot | null; riots: import("../law/types").PastRiot[]; unrest: number;
  /** Traza de la muralla (tramos y puertas), partes dañadas (`hp` 0: brecha) y salida en curso contra una máquina enemiga (siege/). */ ring: Ring; /** Obra, conservación y abandono de las defensas (siege/fortify.ts). */ def: DefState; holes: { i: number; hp: number }[]; sally: { m: number; men: number[]; t: number } | null;
  parcels: Parcel[]; /** Derecho civil que una provincia conserva; null si rige el del reino. */ statute: string[] | null; status: 'propia' | 'provincia' | 'municipio'; judges: number[]; /** Gobierno municipal propio. */ city: City;
}

export type Government = 'tribu' | 'monarquia' | 'republica' | 'oligarquia' | 'imperio' | 'ciudad-estado' | 'confederacion' | 'democracia' | 'teocracia' | 'dictadura';
export interface Relation { op: number; war: number; truce: number; ally: boolean; trade: boolean; grudge: number; met: number }
/** Mando de las armas de un reino. `plot`: conjura en marcha, con quienes juraron y qué la mueve; `sure`: no se echa atrás. */
/** Orden en camino o en curso de una unidad: llega el día `due`, si llega. */
export interface Order { k: OrderKind; x: number; y: number; due: number; /** Se perdió el mensaje. */ lost: boolean }
/** `to`: la casa, la fe, el reino o la plaza a la que se debe. */
export interface Oath { k: 'mesnada' | 'orden' | 'real' | 'plaza'; to: number; /** De qué ciudad salió quien está destacado: ahí vuelve. */ from?: number }
/** Compañía mercenaria (military/bands.ts): gente de carne y hueso que pelea por contrato y se acuerda de quién pagó. */
export interface Band { id: number; name: string; born: number; dead: number; lead: number; men: number[]; seat: number; /** Fama, y lo que saben hacer juntos, 0 a 100. */ rep: number; xp: number; disc: number; coh: number;
  /** Contrato: reino, guerra, monedas por persona y por mes, desde y hasta cuándo, meses que le deben. */ boss: number; war: number; fee: number; from: number; until: number; owed: number; /** Reinos con los que no vuelve a tratar. */ shun: number[]; fights: number; wins: number; idle: number; log: { t: number; s: string }[] }
/** Unidad militar con vida propia (military/units.ts): 0 centuria, 1 cohorte, 2 legión. Sólo la centuria tiene gente; las demás la suman por `up`. */
export interface Unit {
  id: number; kingdom: number; kind: 0 | 1 | 2; up: number; num: number; name: string; role: string; set: number; born: number; dead: number; /** Cuerpo aparte ('' si es tropa común; 'banda' si es una compañía contratada) y de quién es. */ corps: '' | Oath['k'] | 'banda' | 'reserva'; own: number;
  lead: number; aide: number; sign: number; /** Quien juega eligió a quien manda. */ leadFix: boolean; /** Formación que fijó quien juega; -1 si decide su jefe. */ formFix: number; /** Plana mayor de la legión: explorador, intendente, ingeniero y médico. */ staff: number[]; men: number[]; /** Milicia que se convoca y se disuelve. */ levy: boolean;
  /** Experiencia, disciplina, cohesión, ánimo, cansancio y orden de la formación, 0 a 100. */ xp: number; disc: number; coh: number; mor: number; fat: number; ord: number; rep: number;
  trad: string[]; log: { t: number; s: string }[]; fights: number; wins: number; lost: number; fresh: number;
  /** En campaña: ejército, formación, puesto, hacia dónde mira y órdenes. */ army: number; form: number; x: number; y: number; fx: number; fy: number; cmd: Order | null; next: Order | null; /** Efectivos al empezar el combate. */ n0: number; /** Días sin que llegue otra orden. */ hold: number; /** Segunda clase de una compañía mixta ('' si no la tiene) y quiénes la forman. */ sub: string; subs: number[]; /** Oficio de armas que está aprendiendo y cuándo termina. */ shift: { to: string; until: number } | null;
}
/** Campamento o puesto militar en el mapa. */
export interface Camp { id: number; kingdom: number; name: string; x: number; y: number; lvl: number; prog: number; born: number; last: number; dead: number; by: number }
/** Batalla en curso vista desde un ejército. */
export interface Bat { t: number; plan: Plan; fix: boolean; /** Lo que cree que tiene enfrente y hacia dónde está. */ foe: number; est: number; x: number; y: number; fx: number; fy: number; last: number; turn: number; n0: number;
  /** Plan enemigo que creen haber reconocido, veces que cambiaron de plan, si la maniobra salió mal y dónde quieren plantarse. */ read?: Plan; swap?: number; botch?: boolean; at?: { x: number; y: number }; /** La trampa ya se cerró. */ sprung?: boolean }
export interface Mil { /** Doctrina, la anterior que todavía pesa, reforma en marcha, prioridad y tipo de ejército. */ doc: string; mix: string; docT: number; reform: { to: string; t: number; until: number; why: string } | null; bent: Bent; sys: string; /** Victorias y derrotas en la memoria del Estado Mayor. */ lore: { t: number; win: boolean; doc: string; foe: number }[]; gen: number; /** Formaciones (`f12`) y clases de tropa (`r:tramperos`) aprendidas de otros; planes probados: veces y victorias. */ arts: string[]; book: Record<string, [number, number]>; /** Estrategia de la guerra en curso. */ war: { way: Way; t: number; why: string; fix?: boolean; score: number } | null; plot: { head: number; in: number[]; t: number; heat: number; why: string; sure?: boolean; /** Hecho secreto que la abrió. */ ev?: number } | null; /** Último golpe o conjura descubierta; última paga extraordinaria. */ last: number; relief: number; hist: { t: number; s: string }[] }
export interface Kingdom {
  /** Qué sabe hacer su gente, qué olvidó y qué guarda en secreto (lore/). */ wis: import('../lore/types').Wisdom;
  /** Economía del reino (econ/). */ eco: import('../econ/types').RealmEcon;
  id: number; name: string; /** Índice de la paleta o, desde 0x1000000, un color propio (kcol). */ color: number; /** Bandera elegida a mano: diseño, segundo color y figura (render/art/flag.ts). */ flag?: { p: number; c: number; e: number }; sp: number; founded: number; dead: number;
  ruler: number; base: string; rulers: { id: number; from: number; to: number; /** Casa que reinaba. */ h?: number }[]; dynasty: string; /** Casa reinante; 0 si el mando no se hereda. */ house: number; /** Quiénes reclaman el trono. */ claims: Claim[]; soc: Social;
  capital: number; gov: Government; legit: number; /** Último cambio de régimen por ideas. */ reform?: number; treasury: number; legal: Legal; culture: number; religion: number;
  techs: Record<string, number>; research: string; know: number; knowTotal: number;
  rel: Record<number, Relation>; overlord: number; tributeTo: number; tributeUntil: number;
  exhaustion: number; pop: number; peak: number; army: number; stats: number[][]; mil: Mil;
}

export interface Culture { id: number; name: string; sp: number; parent: number; born: number; values: string[]; customs: string[]; myth: string; lang: number; /** Cosmovisión (culture/cosmos.ts) y madurez, 0-100. */ cosmos: string; ripe: number; /** Armas aprendidas de otras culturas (índices de ARMS). */ know: number[]; /** Cómo se defiende (culture/defense.ts): cuánto aprecia los muros, 0-100, y qué prefiere levantar. */ fort: { v: number; way: import('../culture/defense').Way } }
export interface Religion { id: number; name: string; parent: number; born: number; dead: number; founder: number; gods: { name: string; domain: string; /** Es quien juega. */ me?: boolean }[]; /** Cómo entiende a quien juega, si lo tiene entre sus dioses, y si sus ritos salen del amor o del temor. */ view?: import('../faith/types').View; tone?: 'amor' | 'temor'; virtue: string; taboo: string; rite: string; festival: number; myth: string; color: number; followers: number; peak: number }

/** `golpe`: desobedece y marcha sobre su propia capital. */
export type ArmyState = 'reunion' | 'marcha' | 'asedio' | 'retirada' | 'golpe';
export interface Army { id: number; kingdom: number; /** Cruce en marcha, o nada. */ sea?: Crossing | null; war: number; general: number; from: number; target: number; state: ArmyState; men: number[]; start: number; since: number; morale: number; food: number; battle: number; lastFight: number; size0: number; ambushed: boolean; /** Peso de las máquinas que lleva (siege/engines.ts), 0 si no tiene. */ engine: number; /** Tramo de la muralla que la hueste entera decidió romper; -1 si todavía no eligió. */ mark: number; /** Contra qué pega, si quien manda lo fijó. */ focus?: 'puerta' | 'muralla'; /** Formación (FORMS). */ form: number; /** Ya hubo duelo de capitanes en este combate. */ duel: number; /** Campaña (military/campaign.ts): objetivo y por qué, último informe del enemigo, flechas, vendas, días sin comer, campamento y parte de guerra. */ goal: Goal; why: string; eyes: { id: number; n: number; t: number; x: number; y: number; /** Lo que creen que es: parte de tiradores y de jinetes. */ bow?: number; cav?: number } | null; /** Último plan de batalla. */ last?: Plan; /** Prometió no saquear la plaza que se le rindió. */ mercy?: 1; ammo: number; med: number; dry: number; camp: number; bat: Bat | null; orderly: boolean; log: { t: number; s: string }[]; /** Por dónde viene el general, para marchar en columna (military/ranks.ts). */ trail?: number[]; /** Punto del mapa que le ordenaron ocupar. */ post?: { x: number; y: number }; /** Formación impuesta por quien juega. */ formFix?: number; /** Ciudad propia sitiada que va a socorrer. */ aid?: number }
/** Máquina de guerra (siege/engines.ts, `e` es su clase). `work`: jornadas que faltan para armarla; `aim`: tramo de muralla que ataca; `dock`: tramo donde una torre tendió el puente; `left`: día en que quedó abandonada. */
export interface Machine { id: number; e: number; k: number; army: number; set: number; x: number; y: number; hp: number; work: number; crew: number[]; cd: number; aim: number; dock: number; born: number; left: number; hits: number }
export interface Battle { id: number; war: number; x: number; y: number; name: string; start: number; last: number; lossA: number; lossD: number; winner: number; closed: boolean; /** Unidades que pelearon. */ units: number[]; /** Quiénes mandaron las huestes: persona y reino, uno tras otro. */ gens?: number[]; /** Lo que decidió el día. */ acts: { t: number; s: string }[] }
/** Por oficio y persona: nombre, reino, intentos, logros, último logro, última vez y cuándo se lo reconoció. */
export type Stars = Record<'general' | 'abogado' | 'legislador', Record<number, { name: string; k: number; n: number; w: number; last: string; t: number; top: number }>>;
export interface War { id: number; name: string; a: number[]; d: number[]; start: number; end: number; cause: string; causeKey: string; score: number; lossA: number; lossD: number; battles: number[]; result: string }

export interface Expedition { id: number; from: number; kingdom: number; x: number; y: number; leader: number; men: number[]; food: number; start: number }
export interface Disease { id: number; name: string; lethal: number; contagion: number; start: number; end: number; deaths: number; cases: number }
export interface Storm { id: number; kind: 'lluvia' | 'tormenta' | 'tornado' | 'nieve'; x: number; y: number; vx: number; vy: number; r: number; until: number }
export interface Drought { x: number; y: number; r: number; until: number }

/** Casa: familia con nombre, jefatura, arcas e historia (society/houses.ts). `rel`: trato con otras casas, de -100 a 100. `reigns`: veces que llegó a un trono. */
export interface House { id: number; name: string; fam: string; sp: number; born: number; dead: number; founder: number; head: number; seat: number; parent: number; prest: number; peak: number; n: number; wealth: number; land: number; gold: number; reigns: number; low: boolean; rel: Record<number, number>; log: { t: number; s: string }[] }
/** Derecho a un trono: de quién, por qué y con cuánta fuerza. */
export interface Claim { p: number; h: number; v: number; why: string; t: number }
/** Censo social de un reino (society/classes.ts): gente por estrato, movilidad entre generaciones, tensión y cierre del comercio. */
export interface Social { cls: number[]; up: number; down: number; n: number; rose: number; fell: number; heat: number; shut: number; hist: number[][]; moves: { t: number; p: number; a: number; b: number; why: string }[] }
export const blankSocial = (): Social => ({ cls: [], up: 0, down: 0, n: 0, rose: 0, fell: 0, heat: 0, shut: 0, hist: [], moves: [] });
export type EventType = 'linaje' | 'fundacion' | 'reino' | 'coronacion' | 'guerra' | 'batalla' | 'tratado' | 'asesinato' | 'rebelion' | 'tecnologia' | 'epidemia' | 'catastrofe' | 'migracion' | 'caida' | 'extincion' | 'religion' | 'cultura' | 'muerte' | 'economia' | 'milagro' | 'ley' | 'justicia' | 'magia' | 'criatura';
export interface HistEvent {
  id: number; t: number; type: EventType; s: string; imp: number; x: number; y: number; who: number[]; k: number[]; set: number;
  /** Lo que sigue lo completa news/events.ts. `th`: proceso; `why`: causas comprobadas; `pub`: -1 secreto, o el día en que se supo; `nm`: nombres de entonces; `rd`, `fav`: leída y guardada por quien juega. */
  num?: number[]; th?: string; why?: number[]; pub?: number; truth?: string; nm?: Record<string, string>; lvl?: number; say?: { who: number; n: string; s: string }; rd?: number; fav?: number;
}
export type MediumKind = 'pregon' | 'boletin' | 'cronica' | 'parte' | 'hoja' | 'gaceta' | 'cronista' | 'periodico' | 'informantes';
/** Medio de información. `lean`: de qué lado está, -100 (contra quien gobierna) a 100 (su voz); `far`: reinos adonde llega; `gag`: hasta cuándo lo censuran. */
export interface Medium { id: number; name: string; kind: MediumKind; set: number; k: number; own: number; ownT: 'corona' | 'concejo' | 'credo' | 'persona'; ownN: string; cash: number; cred: number; lean: number; aud: number; far: number[]; gag: number; born: number; dead: number; last: number; issues: number; wrong: number; /** Con las noticias apagadas, lo mínimo para que la opinión pública siga su curso: hecho, día y si lo contó mal. */ told: [number, number, number][] }
/** Una publicación: qué hecho cuenta, quién y cómo. `ver`: versión distinta de los hechos; `f`: cuánto deforma las cifras de su bando. */
export interface News { id: number; ev: number; med: number; t: number; sty: string; f: number; ver?: { k: 'oficial' | 'rumor' | 'propaganda'; s: string; ok: boolean } }
export interface Press { /** Noticias apagadas: el mundo sigue igual, pero no se escribe ni se avisa nada. */ hush: boolean; media: Medium[]; news: News[]; /** Desde cuándo quien juega no abre la crónica. */ read: number; note: { on: boolean; min: number; off: string[]; gap: number; /** Pausar el juego ante lo extraordinario. */ stop: boolean }; /** Qué se deja ver: -1 según el modo de juego, 0 todo, o el reino por cuyos ojos se mira. */ eye: number }

export interface Route { a: number; b: number; n: number; last: number }

/** Estado completo y serializable de la partida. Nada fuera de acá influye en la simulación. */
export interface State {
  version: number; opts: GenOptions; name: string; tick: number; rng: number; nextId: number; popCap: number;
  w: WorldData;
  people: Person[]; graves: Person[]; animals: Animal[]; buildings: Building[];
  settlements: Settlement[]; kingdoms: Kingdom[]; cultures: Culture[]; religions: Religion[];
  units: Unit[]; bands: Band[]; camps: Camp[]; /** Batallas mandadas, ganadas y perdidas, y sorpresas sufridas por cada jefe. */ brass: Record<number, number[]>; /** Los más sobresalientes de cada oficio (society/renown.ts). */ stars: Stars;
  machines: Machine[]; armies: Army[]; battles: Battle[]; wars: War[]; expeditions: Expedition[]; diseases: Disease[];
  storms: Storm[]; droughts: Drought[]; fires: number[]; lava: { i: number; t: number }[];
  press: Press; events: HistEvent[]; routes: Route[]; drops: Drop[]; creatures: Creature[]; parties: Party[]; ships: Ship[]; fleets: Fleet[]; orgs: Org[]; /** Obras jurídicas (juris/works.ts). */ texts: import('../juris/types').Work[]; /** Mejoras ideadas en el mundo (lore/finds.ts). */ finds: import('../lore/types').Find[]; contracts: Contract[]; houses: House[]; lairs: Lair[]; ruins: Ruin[]; cases: Case[]; debts: Debt[];
  /** Anomalía climática global (°C) y su objetivo de largo plazo. */
  climate: number; climateGoal: number; /** Reglas del mundo que el jugador apagó (divine/realm.ts, NORMS). */ off: string[];
  wildlife: number[]; extinct: number[];
  /** Vida del paisaje: lo que cambió este año cerca de cada pueblo, volcanes, y qué se contó de cada especie y dónde. */
  regions: Region[];
  eco: { near: Record<number, { down: number; up: number; to: number; why: string }>; vents: Vent[]; told: Record<string, number>; game: Record<number, number[]> };
  /** Muestra anual: [año, población, animales, asentamientos, reinos vivos, guerras activas]. */
  stats: number[][];
  counters: { births: number; deaths: number; byCause: Record<string, number> };
  /** Personaje que maneja quien juega. */ player: Avatar | null;
  /** A quiénes sigue de cerca quien juega (news/favs.ts). */ favs: Fav[];
  /** El nombre divino de quien juega y sus actos (faith/). */ god: import('../faith/types').God; /** Historias que sigue el narrador (tales/). Ningún sistema las lee. */ tales: import('../tales/types').Tales;
}
export type FavKind = 'persona' | 'criatura' | 'animal' | 'asentamiento' | 'reino';
export interface Fav { k: FavKind; id: number; /** Desde cuándo. */ t: number; name: string; /** Última posición conocida. */ x: number; y: number; end: number; how: string }

/** Los campos opcionales de una persona, siempre en el mismo orden. Darles lugar al nacer mantiene igual la forma interna de todos los objetos: sin esto el motor de JavaScript lee cada persona mucho más despacio. */
export function roomy(p: Person): Person {
  p.items = p.items; p.bleed = p.bleed; p.creed = p.creed; p.jur = p.jur; p.adv = p.adv; p.gen = p.gen; p.sk = p.sk; p.bent = p.bent; p.body = p.body; p.fight = p.fight; p.helm = p.helm; p.limb = p.limb; p.wear = p.wear; p.ench = p.ench; p.alt = p.alt; p.nick = p.nick; p.look = p.look; p.ink = p.ink; p.up = p.up; p.ford = p.ford; p.oath = p.oath; p.band = p.band; p.pow = p.pow; p.know = p.know; p.guide = p.guide; p.awe = p.awe; return p;
}
/** Al cargar: los opcionales vuelven al final, en su orden, así guardar y seguir da lo mismo que seguir sin guardar. */
/** Una pelea siempre lleva sus campos en el mismo orden: guardar y abrir no altera nada. */
export const fightOf = (f: Fight): Fight => ({ foe: f.foe, to: f.to, t: f.t, last: f.last, why: f.why, wind: f.wind, guard: f.guard, gt: f.gt, until: f.until, open: f.open, feint: f.feint, flee: f.flee, first: f.first });
/** Lo mismo para el estado del cuerpo. */
export const bodyShape = (b: Body): Body => ({ w: b.w, sta: b.sta, ko: b.ko, down: b.down, fx: b.fx, won: b.won, lost: b.lost, fled: b.fled });
export function reshape(p: Person): Person { const { items, bleed, creed, jur, adv, gen, sk, bent, body, fight, helm, limb, wear, ench, alt, nick, look, ink, up, ford, oath, band, pow, know, guide, awe, ...core } = p; return { ...core, items, bleed, creed, jur, adv, gen, sk, bent, body: body && bodyShape(body), fight: fight && fightOf(fight), helm, limb, wear, ench, alt, nick, look, ink, up, ford, oath: oath && (oath.from ? { k: oath.k, to: oath.to, from: oath.from } : { k: oath.k, to: oath.to }), band, pow, know, guide, awe }; }
