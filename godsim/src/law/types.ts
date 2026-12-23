/** Estado del orden jurídico. Todo se guarda con la partida. */
export type Branch = 'constitucional' | 'penal' | 'civil' | 'tributaria' | 'imperial';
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
  /** Fin del mandato en curso, 0 si es vitalicio; fin de los poderes de emergencia. */ term: number; emergency: number; /** Sucesor designado. */ heir: number;
  stab: number; corr: number; trust: number; /** Capacidad administrativa y carga de las leyes vigentes. */ cap: number; load: number; gini: number; crime: number; impunity: number; evasion: number; /** Presión fiscal real, 0-1. */ burden: number;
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
  ev: number; tries: number; stage: Stage; guard: number; judge: number; how: string; yes: number; no: number; loss: number; pen: string[]; note: string; fine: number; ref: number; appealed: boolean;
}
export const blankFiscal = (): Fiscal => ({ due: 0, direct: {}, paid: {}, evaded: 0, stolen: 0, spent: {}, unpaid: 0 });
export const blankLegal = (): Legal => ({ laws: [], past: [], bills: [], done: [], inst: [], fac: [], hist: [], term: 0, emergency: 0, heir: 0, stab: 60, corr: 5, trust: 50, cap: 6, load: 0, gini: 0, crime: 0, impunity: 0, evasion: 0, burden: 0, fy: blankFiscal(), last: blankFiscal(), trib: 0, lastBill: 0, lastPlot: 0 });
/** Situación jurídica y bienes de una persona. `civ`: 0 forastero, 1 ciudadano, 2 noble, 3 liberto. */
export const blankCivic = () => ({ civ: 1, master: 0, grain: 0, inc: 0, due: 0, owe: [] as [number, number][], lots: [] as [number, number][], jail: 0, forced: 0, exiled: 0, held: 0, wives: [] as number[], tutor: 0, corvee: 0, unpaid: 0, loot: 0, record: 0, office: '' });
export const blankCivil = (nres: number) => ({ fisc: new Array<number>(nres).fill(0), tithe: 0, hoard: 0, parcels: [] as Parcel[], statute: null as string[] | null, status: 'propia' as 'propia' | 'provincia' | 'municipio', judges: [] as number[] });
