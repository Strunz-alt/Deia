import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import type { Person, Stars } from '../sim/state';

/**
 * Los más sobresalientes de cada oficio. Se anota cada intento real —una batalla mandada, una causa defendida, un proyecto presentado— y
 * el mínimo para destacarse sale de comparar: hay que lograr el doble que quien ejerce ese oficio en promedio, vivo o muerto.
 */
export type Craft = 'general' | 'abogado' | 'legislador';
export const CRAFTS: Record<Craft, { name: string; one: string; did: string; tries: string; floor: number; /** Parte de los intentos que tiene que salir bien. */ rate: number; honour: string }> = {
  general: { name: 'Generales', one: 'Un general', did: 'batallas ganadas', tries: 'batallas mandadas', floor: 3, rate: 0.55, honour: 'entre los grandes generales de su tiempo' },
  abogado: { name: 'Abogados', one: 'Un abogado', did: 'juicios ganados', tries: 'juicios', floor: 5, rate: 0.55, honour: 'entre los mejores abogados de su tiempo' },
  legislador: { name: 'Senadores y legisladores', one: 'Un legislador', did: 'leyes aprobadas', tries: 'proyectos presentados', floor: 3, rate: 0.5, honour: 'entre los grandes legisladores de su tiempo' },
};
export const blankStars = (): Stars => ({ general: {}, abogado: {}, legislador: {} });
const MANY = 300;

/** Promedio del oficio y mínimo para figurar. */
export function measure(sim: Sim, c: Craft): { n: number; avg: number; min: number } {
  const l = Object.values(sim.st.stars[c]), avg = l.length ? l.reduce((s, r) => s + r.w, 0) / l.length : 0; return { n: l.length, avg, min: Math.max(CRAFTS[c].floor, Math.ceil(avg * 2)) };
}
export const shines = (c: Craft, r: { n: number; w: number }, min: number): boolean => r.w >= min && r.w / r.n >= CRAFTS[c].rate;
/** Los que hoy superan el mínimo, de mayor a menor. */
export function best(sim: Sim, c: Craft): (Stars[Craft][number] & { id: number })[] { const { min } = measure(sim, c); return Object.entries(sim.st.stars[c]).map(([id, r]) => ({ ...r, id: +id })).filter((r) => shines(c, r, min)).sort((a, b) => b.w - a.w || b.w / b.n - a.w / a.n || a.id - b.id); }

/** Anota un resultado y, la primera vez que alguien pasa el mínimo, lo reconoce. `what` cuenta el logro. */
export function score(sim: Sim, c: Craft, p: Person | undefined, won: boolean, what: string): void {
  if (!p) return; const book = sim.st.stars[c], r = (book[p.id] ??= { name: fullName(p), k: 0, n: 0, w: 0, last: '', t: 0, top: 0 }); r.n++; r.k = sim.kingOf(p)?.id ?? r.k; if (won) { r.w++; r.last = what; r.t = sim.tick; }
  const ids = Object.keys(book); if (ids.length > MANY) { // Se olvida a los muertos que menos hicieron; nunca a quien llegó a destacarse.
    const out = ids.filter((id) => !book[+id].top && !sim.person(+id)).sort((a, b) => book[+a].w - book[+b].w || +a - +b)[0]; if (out) delete book[+out]; }
  if (!won || r.top || p.dead || !shines(c, r, measure(sim, c).min)) return; r.top = Math.max(1, sim.tick); p.fame += 6; const s = sim.sett(p.set);
  sim.bio(p, `Se cuenta ${CRAFTS[c].honour}: ${r.w} ${CRAFTS[c].did}.`); sim.log(c === 'general' ? 'batalla' : 'reino', `${fullName(p)} ya se cuenta ${CRAFTS[c].honour}: suma ${r.w} ${CRAFTS[c].did}, al menos el doble que el promedio.`, 2, { ...(s ? { set: s.id } : {}), k: r.k ? [r.k] : [], who: [p.id] });
}
