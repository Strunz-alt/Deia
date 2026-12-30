import { blankEdu } from '../lore/types';
import { blankTown } from '../econ/types';
import { blankMind } from '../juris/types';

/** Estado del orden jurídico. Todo se guarda con la partida. */
export type Branch = 'constitucional' | 'administrativa' | 'penal' | 'procesal' | 'civil' | 'laboral' | 'mercantil' | 'agraria' | 'tributaria' | 'economica' | 'internacional' | 'imperial';
/** Quién dicta las normas de una rama: el reino solo, los dos (la ciudad con autonomía puede apartarse) o cada ciudad, con la ley del reino como suplente. */
export type Seat = 'reino' | 'compartida' | 'ciudad';
/** Código de una rama. Mientras `done` es menor que 1 lo está redactando una comisión de juristas y no tiene efecto. */
export interface Code { b: Branch; name: string; t: number; by: number; done: number; /** Leyes que reúne. */ arts: string[]; /** Coherencia, 0-100: baja con cada ley suelta posterior. */ coh: number; ed: number }
export interface Principle { id: string; t: number; how: 'doctrina' | 'divina' }
/** Política económica en curso y cómo estaba todo al empezar, para poder comparar. */
export interface Plan { id: string; t: number; base: Record<string, number> }
/** Condiciones de trabajo de un pueblo (law/labour.ts). Todo se mide; nada se decreta. */
export interface Work { /** Horas por día. */ hours: number; /** Seguridad, 0-100. */ safe: number; /** Cansancio medio, 0-100. */ tired: number; /** Salario real: 1 alcanza justo para vivir. */ wage: number; /** Parte de los adultos que debe grano a la despensa. */ owe: number; /** Grano fiado en total. */ tab: number; /** Poder de compra, 1 es normal. */ spend: number; cond: number; anger: number; /** Fin de la huelga en curso; última; aumento conseguido. */ strike: number; last: number; raise: number; /** Accidentes de este año y del anterior; huelgas en total. */ hurt: number; hurt0: number; strikes: number; /** ¿La despensa fía? */ fiado: boolean; /** Jornadas perdidas por huelga. */ lost: number }
/** Uso repetido que, si arraiga, rige como ley donde nada está escrito. */
export interface Usage { id: string; v: number; t: number }
export type InstKind = 'corona' | 'senado' | 'asamblea' | 'magistrados' | 'tribunado' | 'ancianos' | 'sacerdotes' | 'administracion' | 'gobernadores' | 'funcionarios' | 'tribunales';
export const FACTIONS = ['aristocratas', 'campesinos', 'comerciantes', 'artesanos', 'militares', 'sacerdotes', 'esclavos', 'comunes', 'gobernantes'] as const;
export type FactionKind = (typeof FACTIONS)[number];

/** Una ley vigente o suspendida en un reino concreto. Lo que dice y a quién toca está en el catálogo. */
export interface LawRec { id: string; t: number; by: number; /** Autoridad que la aprobó. */ auth: string; /** Tasa, plazo o cupo, si la ley lo tiene. */ p: number; /** Grupos exceptuados. */ ex: FactionKind[]; amended: number; /** Desde cuándo está suspendida; 0 si rige. */ off: number }
export interface OldLaw extends LawRec { end: number; how: string }
export type BillOp = 'sancion' | 'derogacion' | 'reforma' | 'suspension' | 'restitucion';
/** Proyecto en trámite: recorre las instituciones de `path`, y cada una vota de verdad. */
export interface Bill { id: number; law: string; op: BillOp; p: number; ex: FactionKind[]; by: number; fac: FactionKind; why: string; t: number; due: number; path: InstKind[]; step: number; votes: { i: InstKind; yes: number; no: number }[]; end: number; res: '' | 'aprobada' | 'rechazada' | 'vetada' }
export interface Institution { k: InstKind; t: number; members: number[]; head: number; /** Sueldos y gastos que recibió en el último año, en medidas de grano. */ funds: number; infl: number }
export interface Faction { k: FactionKind; n: number; wealth: number; leader: number; infl: number; /** 0-100: cuánto apoya al gobierno. */ support: number; /** Ley que quiere y ley que rechaza. */ want: string; hate: string; /** Avance de una conjura, 0-100. */ plot: number }
export interface LegalFact { t: number; k: 'ley' | 'gobierno' | 'juicio' | 'crisis' | 'revuelta'; s: string }
/** Cuentas de un año fiscal, en medidas de grano. */
export interface Fiscal { due: number; /** Lo exigido por cada impuesto personal; lo cobrado se reparte en esa proporción. */ direct: Record<string, number>; paid: Record<string, number>; evaded: number; stolen: number; spent: Record<string, number>; unpaid: number }
export interface Legal {
  laws: LawRec[]; past: OldLaw[]; bills: Bill[]; done: Bill[]; inst: Institution[]; fac: Faction[]; hist: LegalFact[];
  /** Fin del mandato en curso, 0 si es vitalicio; fin de los poderes de emergencia. */ term: number; emergency: number; /** Sucesor designado. */ heir: number; /** 1 si al sucesor lo eligió el jugador: vale con cualquier regla de sucesión. */ heirFix: number;
  stab: number; corr: number; trust: number; /** Capacidad administrativa y carga de las leyes vigentes. */ cap: number; load: number; gini: number; crime: number; impunity: number; evasion: number; /** Presión fiscal real, 0-1. */ burden: number;
  /** Códigos, principios reconocidos, peso de cada corriente jurídica y qué suele resolverse en cada delito. */ codes: Code[]; prin: Principle[]; jur: Record<string, number>; prec: Record<string, { n: number; g: number }>;
  /** Quién legisla en cada rama; las que fijó el jugador; última redistribución. */ comp: Partial<Record<Branch, Seat>>; compFix: Branch[]; compT: number;
  /** Leyes comunes con rango constitucional, y normas de ciudad anuladas por chocar con una superior. */ consti: string[]; struck: { t: number; set: number; id: string; rank: number; by: string }[];
  /** Historia del pensamiento jurídico (juris/). */ mind: import('../juris/types').Mind;
  plan: Plan | null; /** Nivel de precios, 1 es normal. */ infl: number;
  fy: Fiscal; last: Fiscal; /** Tributo pendiente con el señor. */ trib: number; /** Último proyecto oficial. */ lastBill: number; lastPlot: number;
}
/** Un bloque de 4×4 casillas con dueño: >0 persona, 0 comunal, -1 Estado, -2 templo. */
export interface Parcel { b: number; k: 'campo' | 'mina' | 'bosque'; o: number; t: number; /** Origen del título. */ by: string }
/** Deuda registrada. Las cantidades son medidas de grano. */
export interface Debt { id: number; set: number; from: number; to: number; sum: number; rate: number; t: number; due: number; missed: number; /** Prueba del contrato, 0-100. */ proof: number; why: string; suit: number }

export type CrimeId = string;
export type Stage = 'oculto' | 'denunciado' | 'juicio' | 'apelacion' | 'condena' | 'cerrado' | 'impune';
export interface Case {
  id: number; set: number; k: number; crime: CrimeId; t: number; at: number; x: number; y: number;
  /** Autor real, que la justicia puede no descubrir. */ author: number; victim: number; suspect: number; accuser: number; wit: number[];
  ev: number; tries: number; stage: Stage; guard: number; judge: number; how: string; yes: number; no: number; loss: number; pen: string[]; note: string; fine: number; ref: number; appealed: boolean; /** Hecho secreto del registro que esta causa puede aclarar. */ fact?: number; /** Quién se quedó con la causa: un fuero (juris/types.ts) o los jueces del reino. */ forum?: string; /** Abogados: el de la defensa y el de quien acusa; 0 si no hubo. */ law?: [number, number];
}

/** Ordenanza de una ciudad. `ok`: este mes hubo fondos para cumplirla; sin fondos no tiene efecto. */
export interface Ordinance { id: string; t: number; by: number; yes: number; no: number; p: number; how: 'concejo' | 'divina'; ok: boolean }
/** Norma civil propia que se aparta de la del reino: `on` la adopta, si no la excluye. */
export interface Fuero { on: boolean; t: number; how: 'concejo' | 'divina'; yes: number; no: number; /** Tasa o plazo, si la norma lo tiene. */ p?: number }
/** Gobierno propio de una ciudad (law/city.ts). El alcalde y los jueces siguen en `mayor` y `judges`. */
export interface City {
  council: number[]; /** Tesorero y alguacil, que designa el concejo. */ clerk: number; chief: number;
  /** Arcas municipales: grano y oro. */ chest: number; coin: number;
  ord: Ordinance[]; /** Se reemplaza entero al cambiar: de su identidad depende la memoria de `under`. */ fuero: Readonly<Record<string, Fuero>>; /** Costumbres arraigadas. */ rooted: readonly string[];
  /** Autonomía frente al reino, 0-100, y la que fijó el jugador (-1 si la decide la política). */ auto: number; charter: number;
  /** Apoyo de los vecinos a su gobierno; próxima elección; última; hasta cuándo está intervenida tras una conquista. */ support: number; term: number; voted: number; held: number;
  /** Cuentas del ejercicio en curso y del anterior, en medidas de grano. */ inc: Record<string, number>; out: Record<string, number>; inc0: Record<string, number>; out0: Record<string, number>;
  /** Mes en que la ciudad pagó el sueldo de su alcalde. */ paid: number; hist: { t: number; s: string }[];
}
export const blankCity = (): City => ({ council: [], clerk: 0, chief: 0, chest: 0, coin: 0, ord: [], fuero: {}, rooted: [], auto: 45, charter: -1, support: 55, term: 0, voted: 0, held: 0, inc: {}, out: {}, inc0: {}, out0: {}, paid: 0, hist: [] });
/** ¿La ciudad tiene en marcha y con fondos esta ordenanza? */
export const ruled = (s: { city: City }, id: string): boolean => s.city.ord.some((o) => o.id === id && o.ok);
export const blankFiscal = (): Fiscal => ({ due: 0, direct: {}, paid: {}, evaded: 0, stolen: 0, spent: {}, unpaid: 0 });
export const blankLegal = (): Legal => ({ laws: [], past: [], bills: [], done: [], inst: [], fac: [], hist: [], term: 0, emergency: 0, heir: 0, heirFix: 0, stab: 60, corr: 5, trust: 50, cap: 6, load: 0, gini: 0, crime: 0, impunity: 0, evasion: 0, burden: 0, fy: blankFiscal(), last: blankFiscal(), trib: 0, lastBill: 0, lastPlot: 0, codes: [], prin: [], jur: {}, prec: {}, comp: {}, compFix: [], compT: 0, consti: [], struck: [], mind: blankMind(), plan: null, infl: 1 });
/** Revuelta en curso de una ciudad (politics/revolt.ts). `in`: quienes participan; `heat`: 0 se disuelve, 100 asalta el poder. */
/** Una revuelta terminada. `met`: cuántos la enfrentaron en el asalto; `win`: ganó el pueblo; sin definir si no hubo asalto. `owed`: ya se le reclamó a quien ganó. */
export interface PastRiot { t: number; end: number; cause: string; foe: string; n: number; dead: number; res: string; hurt?: number; met?: number; win?: boolean; lead?: number; owed?: boolean; left?: string }
export interface Riot { t: number; cause: string; foe: string; /** Persona señalada, si hay una. */ who: number; lead: number; heat: number; in: number[]; /** Toque de queda. */ curfew: number; dead: number; tried: { t: number; id: string; s: string; d: number }[] }
export const blankWork = (): Work => ({ hours: 11, safe: 35, tired: 20, wage: 1, owe: 0, tab: 0, spend: 1, cond: 55, anger: 10, strike: 0, last: 0, raise: 1, hurt: 0, hurt0: 0, strikes: 0, fiado: false, lost: 0 });
/** Situación jurídica y bienes de una persona. `civ`: 0 forastero, 1 ciudadano, 2 noble, 3 liberto. */
export const blankCivic = () => ({ civ: 1, master: 0, grain: 0, inc: 0, due: 0, owe: [] as [number, number][], lots: [] as [number, number][], jail: 0, forced: 0, exiled: 0, held: 0, wives: [] as number[], tutor: 0, corvee: 0, unpaid: 0, loot: 0, record: 0, office: '', fix: '' as import('../sim/state').Job | '', rank: 0, boss: 0, rankFix: 0, tire: 20, tab: 0, res: 0 });
export const blankRing = (): import('../sim/state').Ring => ({ t: [], g: [], k: [], y: [], a: [] });
export const blankDef = (): import('../sim/state').DefState => ({ st: 'ninguna', k: 0, since: 0, why: '', works: [], plan: null, old: [], moat: 0, dig: false, hits: 0, hit: -999, low: 0, idle: 0, ruler: 0, trade: 0, done: 0, fear: 0, priv: 0, plea: -999, tax: 0, fund: 0, left: 0, said: -9999, order: false, keep: false, quarry: false, told: false });
export const blankCivil = (nres: number) => ({ edu: blankEdu(), eco: blankTown(nres), thought: '', juris: '', work: blankWork(), usage: [] as Usage[], fisc: new Array<number>(nres).fill(0), tithe: 0, hoard: 0, parcels: [] as Parcel[], statute: null as string[] | null, breached: false, fort: false, ring: blankRing(), def: blankDef(), holes: [] as { i: number; hp: number }[], sally: null as { m: number; men: number[]; t: number } | null, quit: null as import('../sim/state').Secession | null, riot: null as Riot | null, riots: [] as PastRiot[], unrest: 0, status: 'propia' as 'propia' | 'provincia' | 'municipio', judges: [] as number[], city: blankCity() });
