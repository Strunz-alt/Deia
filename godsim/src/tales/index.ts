import { TPY, yearOf } from '../core/calendar';
import { saying } from '../faith/read';
import type { Act } from '../faith/types';
import { prose } from '../history/prose';
import { mix } from '../news/events';
import type { Sim } from '../sim/sim';
import { PEOPLE } from './people';
import { WORLD } from './world';
import { count, finish, say, span, town, write } from './tell';
import { DONE, OPEN, blankTales, type Genre, type Seed, type Tale, type TaleKind } from './types';

/**
 * El narrador. Una vez por mes mira el mundo, sigue de dos a cuatro historias y las cierra cuando terminan.
 * Sólo escribe `st.tales`: no usa el azar ni los números de la simulación, y nada de ella lo lee.
 */
export const GENRES: Record<TaleKind, Genre> = { ...PEOPLE, ...WORLD };
export { blankTales };
const KINDS = Object.keys(GENRES) as TaleKind[];
/** Cuántas quiere tener abiertas. La cuarta sólo entra si vale mucho. */
const WANT = 3, SHUN = TPY * 20;

/** Lo que vale una historia posible: su conflicto, si toca a un favorito, si se enlaza con otra y si aporta variedad. */
export function worth(sim: Sim, k: TaleKind, s: Seed): number {
  const T = sim.st.tales, fav = s.who.some(([c, id]) => sim.st.favs.some((f) => !f.end && f.id === id && f.k === c)), linked = (t: Tale) => t.cast.some((c) => s.who.some(([q, id]) => q === c.k && id === c.id));
  const same = T.open.filter((t) => t.k === k).length, late = T.done.slice(-4).filter((t) => t.k === k).length, after = T.done.some((t) => sim.tick - t.end < TPY && linked(t)); return s.w + (fav ? 45 : 0) + (T.open.some(linked) ? 6 : 0) + (after ? 14 : 0) - same * 30 - late * 17 + mix(sim.st.opts.seed, yearOf(sim.tick), +s.key.replace(/\D/g, '').slice(0, 9)) * 8;
}
/** Las mejores historias que todavía no se cuentan. */
export function candidates(sim: Sim): { k: TaleKind; s: Seed; w: number }[] {
  const T = sim.st.tales, busy = new Set([...T.open.map((t) => t.key), ...T.skip.filter((q) => sim.tick - q.t < SHUN).map((q) => q.key), ...T.done.filter((t) => sim.tick - t.end < TPY * 10).map((t) => t.key)]);
  return KINDS.flatMap((k) => { let b: Seed | undefined; let bw = -1e9; for (const s of GENRES[k].seek(sim)) if (!busy.has(s.key)) { const w = worth(sim, k, s); if (w > bw) { b = s; bw = w; } } return b ? [{ k, s: b, w: bw }] : []; }).sort((a, b) => b.w - a.w);
}
function begin(sim: Sim, k: TaleKind, key: string): boolean { const T = sim.st.tales, t: Tale = { id: ++T.n, k, key, title: '', cast: [], stake: '', ask: '', ch: [], from: sim.tick, last: sim.tick, end: 0, pin: false, read: 0, n: 0, q: {} }; if (!GENRES[k].start(sim, t)) return false; t.title = prose(t.title); t.stake = prose(t.stake); for (const c of t.cast) c.r = prose(c.r); t.ask = prose(GENRES[k].ask(sim, t)); T.open.push(t); return true; }
/** Pasa a las terminadas, con su epílogo. */
function shelve(sim: Sim, t: Tale): void {
  const T = sim.st.tales, mine = t.ch.filter((c) => c.mine).length, s = `${GENRES[t.k].after(sim, t)}${mine ? ` Interviniste ${count(mine, 'vez', 'veces')} en esta historia.` : ''}`.trim(); if (s) { const end = t.end; t.end = 0; write(sim, t, s, { p: 3, g: 'epilogo' }); t.end = end; } T.open.splice(T.open.indexOf(t), 1); T.done.push(t); while (T.done.length > DONE) { const i = T.done.findIndex((q) => !q.pin); T.done.splice(Math.max(0, i), 1); }
}
/** Lo que hizo quien juega y tocó a esta historia: un giro, con lo que la gente entendió. */
function deed(sim: Sim, t: Tale, a: Act): void {
  const hit = t.cast.filter((c) => c.k === 'persona' && a.hit.includes(c.id)), place = t.cast.find((c) => c.k === 'asentamiento' && Math.hypot((sim.setts.get(c.id)?.x ?? -99) - a.x, (sim.setts.get(c.id)?.y ?? -99) - a.y) < 8 + a.r), read = a.reads.filter((r) => t.cast.some((c) => c.k === 'reino' && sim.setts.get(r.s)?.kingdom === c.id))[0]; if (!hit.length && !place && !(a.dead > 2 && read)) return;
  const r = (place && a.reads.find((q) => q.s === place.id)) ?? read ?? a.reads[0]; write(sim, t, `${a.name} por voluntad tuya${place ? ` en ${place.n}` : r ? ` cerca de ${town(sim, r.s)}` : ''}.${hit.length ? ` Alcanza a ${hit.map((c) => c.n).join(' y ')}.` : ''}${a.dead ? ` ${a.dead === 1 ? 'Muere una persona' : `Mueren ${a.dead}`}.` : ''}${r ? ` En ${r.sn}, ${saying(r)}.` : ''}`, { at: a, g: `acto:${a.id}`, mine: 1, sure: r && r.who !== 'dios' ? 'version' : undefined });
}
/** Mensual. */
export function talesMonth(sim: Sim): void {
  const T = sim.st.tales, l = sim.st.events; let i = l.length; while (i > 0 && l[i - 1].t > T.at) i--; const fresh = l.slice(i), acts = sim.st.god.acts.filter((a) => a.mine && a.done && a.id > T.act); T.at = sim.tick; if (acts.length) T.act = Math.max(...acts.map((a) => a.id));
  for (const t of [...T.open]) {
    const G = GENRES[t.k]; for (const a of acts) deed(sim, t, a); G.step(sim, t, fresh); if (!t.end && sim.tick - t.last > G.hush * TPY * (t.pin ? 3 : 1)) finish(sim, t, say(t, 9, [`En ${span(sim.tick - t.last)} no hubo nada nuevo que contar.`, `Hace ${span(sim.tick - t.last)} que no hay novedades.`]), { g: 'calla' }); if (t.end) shelve(sim, t); else { t.ask = prose(G.ask(sim, t)); for (const c of t.cast) c.r = prose(c.r); }
  }
  if (sim.tick < T.rest || T.open.length >= OPEN) return; const few = T.open.length < 2; if (!few && T.open.length >= WANT && sim.tick % 60 >= 10) return;
  const c = candidates(sim), floor = few ? 14 : T.open.length < WANT ? 30 : 62; for (const q of c) { if (q.w < floor) break; if (begin(sim, q.k, q.s.key)) { T.rest = sim.tick + (few ? 20 : 80); break; } }
}
export type TaleOp = 'fijar' | 'descartar' | 'otra' | 'leer';
/** Lo que pide quien juega: fijar, descartar, contar otra o marcar como leída. Queda en la bitácora y no toca el mundo. */
export function taleOrder(sim: Sim, op: TaleOp, id: number): void {
  const T = sim.st.tales, t = T.open.find((q) => q.id === id) ?? T.done.find((q) => q.id === id), drop = (q: Tale) => { T.open.splice(T.open.indexOf(q), 1); T.skip.push({ key: q.key, t: sim.tick }); if (T.skip.length > 60) T.skip.shift(); };
  if (op === 'leer') { for (const q of id ? [t] : [...T.open, ...T.done]) if (q) q.read = q.ch.length; } else if (op === 'fijar') { if (t) t.pin = !t.pin; } else if (op === 'descartar') { if (t && T.open.includes(t)) { drop(t); T.rest = sim.tick + 20; } }
  else { const c = candidates(sim).filter((q) => q.w > -40); if (!c.length) return; if (T.open.length >= OPEN) { const q = T.open.filter((v) => !v.pin).sort((a, b) => a.last - b.last || a.id - b.id)[0]; if (!q) return; drop(q); } for (const q of c) if (begin(sim, q.k, q.s.key)) break; }
}
/** Capítulos sin leer. */
export const unread = (t: Tale): number => Math.max(0, t.ch.length - t.read);
