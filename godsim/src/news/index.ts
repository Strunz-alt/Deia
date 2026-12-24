import { TPY, yearOf } from '../core/calendar';
import { prose } from '../history/prose';
import type { Sim } from '../sim/sim';
import type { HistEvent, Medium, News, State } from '../sim/state';
import { catOf, levelOf, nameIn, secret, type Cat } from './events';
import { reaches } from './press';

/** Índices de lectura. No se guardan: se rehacen sólo cuando hay hechos o noticias nuevas. */
export interface Index { ev: Map<number, HistEvent>; med: Map<number, Medium>; news: Map<number, News[]>; heirs: Map<number, number[]>; th: Map<string, HistEvent[]> }
const cache = new WeakMap<State, { key: string; ix: Index }>();
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
export function index(sim: Sim): Index {
  const st = sim.st, E = st.events, N = st.press.news, key = `${E.length}.${E[0]?.id ?? 0}.${E.at(-1)?.id ?? 0}.${N.length}.${N[0]?.id ?? 0}.${N.at(-1)?.id ?? 0}.${st.press.media.length}`, c = cache.get(st); if (c?.key === key) return c.ix;
  const ix: Index = { ev: new Map(), med: new Map(st.press.media.map((m) => [m.id, m])), news: new Map(), heirs: new Map(), th: new Map() };
  for (const e of E) { ix.ev.set(e.id, e); if (e.th) push(ix.th, e.th, e); for (const w of e.why ?? []) push(ix.heirs, w, e.id); } for (const n of N) push(ix.news, n.ev, n); cache.set(st, { key, ix }); return ix;
}
/** Por los ojos de quién se mira: 0 es todo. En automático, quien maneja a una persona sabe lo que sabe su reino. */
export const eyeOf = (sim: Sim): number => { const e = sim.st.press.eye; if (e >= 0) return e && !sim.king(e)?.dead ? e : 0; const p = sim.st.player && sim.person(sim.st.player.id); return p ? sim.kingOf(p)?.id ?? 0 : 0; };
/** ¿Ese reino sabe que pasó? Lo público de su tierra, o lo que publicó un medio que llega hasta ahí. */
export function knows(sim: Sim, eye: number, e: HistEvent): boolean {
  if (!eye) return true; if (secret(e)) return false; if (e.k.includes(eye) || sim.setts.get(e.set)?.kingdom === eye || (e.x < 0 && !e.k.length)) return true; const ix = index(sim); return !!ix.news.get(e.id)?.some((n) => { const m = ix.med.get(n.med); return !!m && reaches(m, eye); });
}
/** Noticias que alguien de ahí pudo leer. Las que hablan de un secreto se leen como rumor aunque el hecho no se conozca. */
export const readable = (sim: Sim, eye: number, n: News): boolean => { if (!eye) return true; const m = index(sim).med.get(n.med); return !!m && reaches(m, eye); };

// ------------------------------------------------------------------ cadenas
export const heirsOf = (sim: Sim, e: HistEvent): HistEvent[] => { const ix = index(sim); return (ix.heirs.get(e.id) ?? []).map((id) => ix.ev.get(id)).filter((q): q is HistEvent => !!q); };
export const causesOf = (sim: Sim, e: HistEvent): HistEvent[] => { const ix = index(sim); return (e.why ?? []).map((id) => ix.ev.get(id)).filter((q): q is HistEvent => !!q); };
/** De la causa más vieja a la última consecuencia, en orden: todo lo unido por causas comprobadas. */
export function chain(sim: Sim, e: HistEvent, max = 60): HistEvent[] {
  const out = new Map<number, HistEvent>([[e.id, e]]), up = [e], down = [e]; while (up.length && out.size < max) for (const c of causesOf(sim, up.pop()!)) if (!out.has(c.id)) { out.set(c.id, c); up.push(c); } while (down.length && out.size < max) for (const c of heirsOf(sim, down.pop()!)) if (!out.has(c.id)) { out.set(c.id, c); down.push(c); } return [...out.values()].sort((a, b) => a.t - b.t || a.id - b.id);
}
/** Otros hechos del mismo proceso. Que estén juntos no prueba que uno causara al otro. */
export const alongside = (sim: Sim, e: HistEvent): HistEvent[] => { const got = new Set(chain(sim, e).map((q) => q.id)); return e.th ? (index(sim).th.get(e.th) ?? []).filter((q) => !got.has(q.id)) : []; };

// ------------------------------------------------------------------ búsqueda
export interface Query { text: string; cat: Cat | ''; min: number; k: number; set: number; who: number; org: number; from: number; to: number; fav: boolean }
export const anyQuery = (): Query => ({ text: '', cat: '', min: 1, k: 0, set: 0, who: 0, org: 0, from: 0, to: 0, fav: false });
export function matches(sim: Sim, q: Query, e: HistEvent, text = q.text.trim().toLowerCase()): boolean {
  const y = yearOf(e.t); if (levelOf(e) < q.min || (q.cat && catOf(e) !== q.cat) || (q.k && !e.k.includes(q.k)) || (q.set && e.set !== q.set) || (q.who && !e.who.includes(q.who)) || (q.from && y < q.from) || (q.to && y > q.to) || (q.fav && !e.fav)) return false;
  if (q.org) { const o = sim.st.orgs.find((v) => v.id === q.org); if (!o || !e.s.includes(o.name)) return false; } return !text || e.s.toLowerCase().includes(text) || Object.values(e.nm ?? {}).some((n) => n.toLowerCase().includes(text));
}
/** Hechos que cumplen el filtro y que ese reino conoce, del más nuevo al más viejo. */
export function search(sim: Sim, q: Query, max = 1e9): HistEvent[] { const out: HistEvent[] = [], eye = eyeOf(sim), l = sim.st.events, t = q.text.trim().toLowerCase(); for (let i = l.length - 1; i >= 0 && out.length < max; i--) if (matches(sim, q, l[i], t) && knows(sim, eye, l[i])) out.push(l[i]); return out; }

// ------------------------------------------------------------------ crónicas de largo aliento
export interface Saga { th: string; title: string; icon: string; from: number; to: number; open: boolean; events: HistEvent[]; intro: string }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
function sagaName(sim: Sim, th: string, l: HistEvent[]): [string, string, boolean, string] {
  const id = parseInt(th.slice(1), 10), a = l[0], sn = a.set ? nameIn(sim, a, 's', a.set) : 'un lugar perdido', st = sim.st;
  switch (th[0]) {
    case 'g': { const w = st.wars.find((q) => q.id === id), name = w?.name ?? /Estalla la (.+?)\. La causa/.exec(a.s)?.[1] ?? 'Una guerra'; return [name, 'guerras', !!w && !w.end, w ? `Empezó por ${w.cause}. ${w.end ? `Terminó con ${w.lossA + w.lossD} caídos.` : `Lleva ${w.lossA + w.lossD} caídos y sigue.`}` : '']; }
    case 'c': return [`La conjura de ${nameIn(sim, a, 'p', id)}`, 'golpe', st.kingdoms.some((k) => k.mil.plot?.head === id), '']; case 'a': return [`La muerte de ${nameIn(sim, a, 'p', id)}`, 'normas', st.cases.some((c) => c.victim === id && c.stage !== 'cerrado' && c.stage !== 'impune'), ''];
    case 'r': return [`La revuelta de ${sn}`, 'golpe', sim.setts.get(id)?.riot?.t === +th.split('-')[1], '']; case 'p': { const d = st.diseases.find((q) => q.id === id); return [d ? cap(d.name) : 'Una epidemia', 'desastres', !!d && !d.end, d ? `Enfermaron ${d.cases} y murieron ${d.deaths}.` : '']; }
    case 'f': return [`Los creyentes de ${sim.religion(id)?.name ?? 'una fe olvidada'}`, 'credos', !sim.religion(id)?.dead, '']; case 'e': return [`Las penurias de ${sn}`, 'oro', !!sim.setts.get(id)?.crises.length, '']; case 'm': return [`Historia de «${st.press.media.find((m) => m.id === id)?.name ?? 'un medio'}»`, 'cronica', true, ''];
    default: { const k = sim.king(id); return [`Quienes mandaron en ${k?.name ?? nameIn(sim, a, 'k', id)}`, 'reinos', !!k && !k.dead, k ? `${k.rulers.length} ${k.rulers.length === 1 ? 'persona gobernó' : 'personas gobernaron'}.` : '']; }
  }
}
/** Agrupa procesos largos. Sólo cuenta hechos registrados, en su orden. */
export function sagas(sim: Sim, eye = eyeOf(sim)): Saga[] {
  const out: Saga[] = []; for (const [th, all] of index(sim).th) { const l = all.filter((e) => knows(sim, eye, e)); if (l.length < 3 || !l.some((e) => levelOf(e) >= 2)) continue; const [title, icon, open, intro] = sagaName(sim, th, l); out.push({ th, title: prose(title), icon, open, intro: prose(intro), from: l[0].t, to: l.at(-1)!.t, events: l }); }
  return out.sort((a, b) => +b.open - +a.open || b.to - a.to);
}

// ------------------------------------------------------------------ resúmenes
export interface Digest { from: number; to: number; n: number; top: HistEvent[]; cats: [Cat, number][]; pop: [number, number] | null }
export function digest(sim: Sim, from: number, to = sim.tick, max = 6): Digest {
  const eye = eyeOf(sim), l = sim.st.events, cats = new Map<Cat, number>(), in_: HistEvent[] = []; for (let i = l.length - 1; i >= 0 && l[i].t >= from; i--) if (l[i].t <= to && knows(sim, eye, l[i])) { in_.push(l[i]); const c = catOf(l[i]); cats.set(c, (cats.get(c) ?? 0) + 1); }
  const r = sim.st.stats.filter((s) => s[0] >= yearOf(from) && s[0] <= yearOf(to)); return { from, to, n: in_.length, top: in_.sort((a, b) => levelOf(b) - levelOf(a) || b.imp - a.imp || b.t - a.t).slice(0, max), cats: [...cats].sort((a, b) => b[1] - a[1]), pop: r.length > 1 ? [r[0][1], r.at(-1)![1]] : null };
}
export const YEAR = TPY;
