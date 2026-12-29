import { TPY } from '../core/calendar';
import { fullName } from '../entities/life';
import { prose } from '../history/prose';
import { mix, secret } from '../news/events';
import type { Sim } from '../sim/sim';
import type { HistEvent, Kingdom, Person } from '../sim/state';
import { CHAPTERS, type Cast, type CastKind, type Chapter, type Tale } from './types';

/** Herramientas para escribir: elegir palabras sin tocar el azar del mundo, anotar un capítulo una sola vez y cerrar. */
export const say = (t: Tale, n: number, l: string[]): string => l[Math.floor(mix(t.id, n, l.length) * l.length)];
export const up = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
export const g = (p: Person, m: string, f: string): string => (p.sex ? m : f);
export const and = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '');
export const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
export const span = (d: number): string => (d >= TPY ? count(Math.round(d / TPY), 'año', 'años') : d >= 10 ? count(Math.round(d / 10), 'mes', 'meses') : count(Math.max(1, d), 'día', 'días'));
export const age = (sim: Sim, p: Person): string => count(Math.floor(((p.dead || sim.tick) - p.born) / TPY), 'año', 'años');
export const town = (sim: Sim, id: number): string => sim.setts.get(id)?.name ?? 'los caminos';
export const seat = (sim: Sim, k: Kingdom | undefined): { x: number; y: number } | undefined => { const s = k && sim.setts.get(k.capital); return s && { x: s.x, y: s.y }; };
/** Cómo murió, dicho en una frase. */
export const died = (sim: Sim, p: Person): string => `${fullName(p)} muere a los ${age(sim, p)}${p.cause ? `, por ${p.cause}` : ''}`;
/** Qué es `b` de `a`, si hay lazo. */
export function bond(a: Person, b: Person): string {
  const w = (m: string, f: string) => g(b, m, f); if (a.children.includes(b.id)) return w('hijo', 'hija'); if (a.mother === b.id || a.father === b.id) return w('padre', 'madre'); if (a.spouse === b.id || b.spouse === a.id) return 'pareja';
  if ((a.mother && a.mother === b.mother) || (a.father && a.father === b.father)) return w('hermano', 'hermana'); return a.house && a.house === b.house ? 'pariente' : '';
}
export const person = (sim: Sim, id: number): Person | undefined => sim.anyone(id);
export const who = (t: Tale, n: number): Cast | undefined => t.cast[n];
export const cast = (k: CastKind, id: number, n: string, r: string): Cast => ({ k, id, n, r });
export const pc = (p: Person, r: string): Cast => cast('persona', p.id, fullName(p), r);
/** Suma a alguien al elenco o le cambia el papel. */
export function join(t: Tale, c: Cast): void { const o = t.cast.find((q) => q.k === c.k && q.id === c.id); if (o) { o.r = c.r; o.n = c.n; } else if (t.cast.length < 8) t.cast.push(c); }
/** La misma frase con otros nombres y otros números es la misma frase. */
export const sig = (s: string): string => s.replace(/[A-ZÁÉÍÓÚÑ][\p{L}'’-]*/gu, '').replace(/[\d.,:;«»()]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);

type Opt = Partial<Pick<Chapter, 'p' | 'sure' | 'mine'>> & { g?: string; ev?: HistEvent; at?: { x: number; y: number } };
/** A quien ya se presentó alcanza con nombrarlo por el nombre de pila, si en la historia no hay otro igual. */
function short(t: Tale, s: string): string { const l = t.cast.filter((c) => c.k === 'persona'), first = (n: string) => n.split(' ')[0]; for (const c of l) if (c.n.includes(' ') && t.ch.some((q) => q.s.includes(c.n)) && !l.some((q) => q !== c && first(q.n) === first(c.n))) s = s.replaceAll(c.n, first(c.n)); return s; }
/** Anota un capítulo. Devuelve falso si ya se contó. Lo que en el mundo es secreto se dice como tal; quien mira con los ojos de un reino no lo ve (recap.ts). */
export function write(sim: Sim, t: Tale, s: string, o: Opt = {}): boolean {
  const id = o.g ?? sig(s); if (t.end || t.ch.some((c) => c.g === id)) return false; const at = o.at ?? (o.ev && o.ev.x >= 0 ? o.ev : undefined);
  const c: Chapter = { t: sim.tick, s: short(t, prose(up(s))) + (o.ev && secret(o.ev) ? ' Nadie más lo sabe.' : ''), p: o.p ?? (t.ch.length ? 1 : 0), g: id, x: at ? Math.round(at.x) : -1, y: at ? Math.round(at.y) : -1, ev: o.ev?.id ?? 0 }; if (o.sure) c.sure = o.sure; if (o.mine) c.mine = 1; t.ch.push(c); t.last = sim.tick;
  if (t.ch.length > CHAPTERS) { const i = t.ch.findIndex((q, n) => n > 0 && !q.mine); t.ch.splice(i > 0 ? i : 1, 1); } return true;
}
/** Desenlace: la historia no admite más capítulos que su epílogo. */
export function finish(sim: Sim, t: Tale, s: string, o: Opt = {}): void { if (t.end) return; write(sim, t, s, { ...o, p: 2, g: o.g ?? 'fin' }); t.end = sim.tick; t.ask = ''; }
