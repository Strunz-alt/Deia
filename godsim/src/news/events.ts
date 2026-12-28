import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import type { EventType, HistEvent, Kingdom, Person } from '../sim/state';
import { quote } from './quotes';

/**
 * El registro de hechos (`st.events`) es uno solo. Acá se completa cada hecho en el momento en que ocurre:
 * a qué proceso pertenece, qué lo produjo, cuánto pesa, si alguien lo sabe y cómo se llamaban los implicados.
 */
export type Cat = 'politica' | 'diplomacia' | 'derecho' | 'militar' | 'economia' | 'religion' | 'cultura' | 'sociedad' | 'aventura' | 'mundo';
export const CATS: Record<Cat, [string, string]> = { politica: ['Política', 'reinos'], diplomacia: ['Diplomacia', 'alianza'], derecho: ['Derecho y justicia', 'normas'], militar: ['Guerra', 'guerras'], economia: ['Economía', 'oro'], religion: ['Religión', 'credos'], cultura: ['Cultura', 'cultura'], sociedad: ['Sociedad', 'poblacion'], aventura: ['Aventuras', 'aventura'], mundo: ['Naturaleza y prodigios', 'desastres'] };
const CAT: Record<EventType, Cat> = { linaje: 'sociedad', fundacion: 'sociedad', reino: 'politica', coronacion: 'politica', guerra: 'militar', batalla: 'militar', tratado: 'diplomacia', asesinato: 'politica', rebelion: 'politica', tecnologia: 'cultura', epidemia: 'sociedad', catastrofe: 'mundo', migracion: 'sociedad', caida: 'politica', extincion: 'mundo', religion: 'religion', cultura: 'cultura', muerte: 'sociedad', economia: 'economia', milagro: 'mundo', ley: 'derecho', justicia: 'derecho', magia: 'aventura', criatura: 'aventura' };
export const catOf = (e: HistEvent): Cat => (e.th?.[0] === 'r' ? 'sociedad' : CAT[e.type]);
export const LEVELS = ['', 'Menor', 'Regional', 'Importante', 'Extraordinaria'];

/** Lo que puede agregar quien registra un hecho. */
export interface Extra { x?: number; y?: number; who?: number[]; k?: number[]; set?: number; /** Proceso al que pertenece. */ th?: string; /** Hechos que lo causaron, comprobados por la mecánica. */ why?: number[]; /** Nadie lo sabe todavía. */ hid?: boolean; /** Bajas de cada bando: [reino, bajas, reino, bajas]. */ num?: number[]; lvl?: number; /** Quien lo conoce a fondo sabe que la versión pública es falsa. */ truth?: string }

/** Azar propio de la redacción: sale de los números del hecho y no toca el de la simulación. */
export const mix = (...n: number[]): number => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

const BASE = [0, 1, 2, 3, 3, 4];
export const levelOf = (e: HistEvent): number => e.lvl ?? BASE[Math.min(5, e.imp)];
/** Peso real: cuánta gente alcanza, cuánto perdió quien perdió, si cae un Estado entero. */
function weigh(sim: Sim, e: HistEvent, o: Extra): number {
  if (o.lvl) return o.lvl; let v = BASE[Math.min(5, e.imp)]; const l = e.k.map((id) => sim.king(id)).filter((k): k is Kingdom => !!k), pop = l.reduce((n, k) => n + k.pop, 0), all = Math.max(1, sim.st.people.length), share = pop / all;
  if (e.type === 'guerra' && e.imp === 5) v = l.length > 2 || (share > 0.6 && sim.livingKings().length > 3) ? 4 : 3;
  else if (e.type === 'caida' && e.imp <= 2) v = 1; else if (e.type === 'caida') v = Math.max(...l.map((k) => k.peak), 0) > 120 ? 4 : 3;
  else if (e.type === 'milagro' || e.type === 'catastrofe') v = Math.min(3, v);
  else if (e.num) { const lost = Math.max(e.num[1], e.num[3]), side = sim.king(e.num[1] >= e.num[3] ? e.num[0] : e.num[2]); v = side && lost > side.pop * 0.12 ? 4 : lost > 12 ? 3 : 2; }
  else if (v >= 3 && l.length && pop < 30 && all > 150) v--;
  if (e.imp === 3 && v === 3 && !e.num && l.length && pop < 80) v = 2;
  if (v < 3 && e.type !== 'ley' && e.type !== 'guerra' && e.type !== 'batalla' && e.type !== 'criatura' && !/^Nace /.test(e.s) && e.who.some((id) => { const p = sim.anyone(id); return p && (p.fame >= 60 || (p.title && e.type === 'muerte')); })) v++; return v;
}

/** Un hecho reciente que cumpla la condición, de atrás para adelante. */
function back(sim: Sim, days: number, f: (e: HistEvent) => boolean): HistEvent | undefined { const l = sim.st.events; for (let i = l.length - 1, n = 0; i >= 0 && n < 400 && sim.tick - l[i].t <= days; i--, n++) if (f(l[i])) return l[i]; return undefined; }
const meet = (a: number[], b: number[]) => a.some((x) => b.includes(x));

/** A qué proceso largo pertenece: la guerra en curso, la vida política de un reino. */
function thread(sim: Sim, e: HistEvent, o: Extra): string | undefined {
  if (o.th) return o.th;
  if (e.type === 'guerra' || e.type === 'batalla' || e.type === 'caida') { const l = sim.st.wars.filter((w) => (!w.end || w.end === sim.tick) && (e.k.length > 1 ? meet(w.a, e.k) && meet(w.d, e.k) : meet([...w.a, ...w.d], e.k))); if (l.length && (e.k.length > 1 || l.length === 1) && !(e.type === 'guerra' && e.k.length < 2)) return `g${l[l.length - 1].id}`; }
  if ((e.type === 'reino' || e.type === 'coronacion' || e.type === 'rebelion' || e.type === 'caida') && e.k.length) return `k${e.k[0]}`; return undefined;
}
/** Causas que la mecánica garantiza. Lo que sólo coincide en el tiempo no entra acá. */
function causes(sim: Sim, e: HistEvent, o: Extra): number[] {
  if (o.why) return o.why.filter(Boolean); const st = sim.st, out: (HistEvent | undefined)[] = [];
  if (e.type === 'coronacion') { const l = sim.king(e.k[0])?.rulers, prev = l && l.length > 1 ? l[l.length - 2].id : 0; if (prev) out.push(back(sim, 60, (q) => q.who.includes(prev) && (q.type === 'muerte' || (q.type === 'rebelion' && /Golpe|derroca|Triunfa/.test(q.s))))); }
  else if (e.th?.[0] === 'g') {
    const w = st.wars.find((q) => q.id === +e.th!.slice(1)), head = w && back(sim, sim.tick - w.start, (q) => q.th === e.th && q.t === w.start && q.imp === 5);
    if (!head) { if (w?.causeKey === 'independencia' || w?.causeKey === 'sucesion') out.push(back(sim, 12, (q) => q.type === 'rebelion' && meet(q.k, e.k))); else if (w?.causeKey === 'venganza') { const old = st.wars.filter((q) => q.end && q !== w && meet([...q.a, ...q.d], w.a) && meet([...q.a, ...q.d], w.d)).at(-1); if (old) out.push(back(sim, sim.tick - old.end + 1, (q) => q.th === `g${old.id}` && q.type === 'tratado')); } }
    else out.push((e.type === 'guerra' || e.type === 'caida') && e.set ? back(sim, TPY * 2, (q) => q.th === e.th && q.set === e.set && q.type === 'batalla') ?? head : e.type === 'caida' ? back(sim, 1, (q) => q.type === 'guerra' && meet(q.k, e.k)) ?? head : head);
  } else if (e.type === 'reino' && e.k.length > 1) out.push(back(sim, 12, (q) => q.type === 'rebelion' && q.k.includes(e.k[1])));
  return out.filter((q): q is HistEvent => !!q).map((q) => q.id);
}
const fall = (p: Person) => (p.title ? `${p.title} ` : '') + fullName(p);

/** Completa un hecho recién registrado. Todo queda guardado en él: borrar después a una persona o un reino no lo rompe. */
export function enrich(sim: Sim, e: HistEvent, o: Extra): void {
  if (o.num) e.num = o.num; e.th = thread(sim, e, o); const why = causes(sim, e, o); if (why.length) e.why = why; if (o.hid) e.pub = -1; if (o.truth) e.truth = o.truth;
  const nm: Record<string, string> = {}; for (const id of e.who) { const p = sim.anyone(id); if (p) nm[`p${id}`] = fall(p); } for (const id of e.k) { const k = sim.king(id); if (k) nm[`k${id}`] = k.name; } if (e.set) { const s = sim.setts.get(e.set); if (s) nm[`s${e.set}`] = s.name; } e.nm = nm;
  e.lvl = weigh(sim, e, o); if (e.lvl === 4) for (const id of why) { const c = back(sim, TPY * 40, (q) => q.id === id); if (c && levelOf(c) < 3) c.lvl = 3; } // Lo que trajo consecuencias enormes resulta ser importante.
  if (e.lvl >= 3 && !o.hid) quote(sim, e);
}
/** Un secreto sale a la luz. */
export function reveal(sim: Sim, id: number): void { const e = back(sim, TPY * 60, (q) => q.id === id); if (e?.pub === -1) e.pub = sim.tick; }
export const secret = (e: HistEvent): boolean => e.pub === -1;
/** Nombre guardado de un implicado; si el hecho es de una partida vieja, el que tenga hoy. */
export function nameIn(sim: Sim, e: HistEvent, k: 'p' | 'k' | 's', id: number): string { const n = e.nm?.[k + id]; if (n) return n; if (k === 'p') { const p = sim.anyone(id); return p ? fullName(p) : 'alguien que la historia olvidó'; } return (k === 'k' ? sim.king(id)?.name : sim.setts.get(id)?.name) ?? 'un lugar perdido'; }

/** Qué podría pasar después. Es una conjetura y así se presenta siempre. */
export function maybe(e: HistEvent): string[] {
  const l: string[] = [], s = e.s; if (e.type === 'guerra' && e.imp === 5) l.push('Levas, impuestos de guerra y rutas cortadas mientras dure.'); if (e.type === 'guerra' && e.imp === 4) l.push('Una revuelta de la población conquistada o un intento de recuperarla.');
  if (e.type === 'batalla' && e.num) l.push('Que el derrotado revise su manera de pelear, si vuelve a perder contra el mismo enemigo.'); if (e.type === 'coronacion') l.push('Cambios de leyes y de alianzas, según a quién escuche.'); if (e.type === 'rebelion') l.push(/Fracasa|aplasta|rechaza/.test(s) ? 'Juicios, castigos y rencores entre quienes participaron.' : 'Que otras plazas tomen partido y el reino se parta.');
  if (e.type === 'epidemia' && /Estalla|llega/.test(s)) l.push('Contagio a las ciudades con las que comercia.'); if (e.type === 'catastrofe' && /sequía/i.test(s)) l.push('Malas cosechas, precios altos y familias que se mudan.'); if (e.type === 'ley') l.push('Que un tribunal la discuta o que otra mayoría la derogue.'); if (e.type === 'tratado' && /Termina/.test(s)) l.push('Que el rencor de quien perdió prepare otra guerra.');
  if (e.type === 'economia' && e.lvl! >= 2 && /[Cc]risis|[Hh]ambre|[Hh]uelga|sin /.test(s)) l.push('Descontento, mudanzas y menos impuestos para el tesoro.'); if (e.type === 'criatura' && /guarida|domina/.test(s)) l.push('Ataques a los caminos y a las aldeas cercanas.'); return l;
}
/** Identificador del último hecho que cumple la condición, 0 si no hay: para anotar causas desde otros sistemas. */
export const lastOf = (sim: Sim, days: number, f: (e: HistEvent) => boolean): number => back(sim, days, f)?.id ?? 0;
export const nameAny = (sim: Sim, id: number): string => { const p = sim.anyone(id); return p ? fullName(p) : 'alguien que nadie recuerda'; };
