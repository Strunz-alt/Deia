import { TPY, yearOf } from '../core/calendar';
import { digest, eyeOf, knows } from '../news/index';
import type { Sim } from '../sim/sim';
import { span } from './tell';
import type { Cast, Chapter, Tale } from './types';

/** Resumen para quien vuelve: de tres a cinco puntos, corto, con el lugar de cada cosa. Parte de las historias y completa con `digest()`. */
export interface Point { b: string; s: string; tale: number; ev: number; x: number; y: number }
export interface Recap { title: 'Hasta ahora' | 'Mientras tanto'; when: string; points: Point[]; who: Cast[]; /** Lo que está por decidirse, y de qué historia. */ ask: string; tale: number }
/** Quien mira con los ojos de un reino no lee lo que ese reino no sabe. */
export function seen(sim: Sim, t: Tale): Chapter[] { const eye = eyeOf(sim); return eye ? t.ch.filter((c) => { const e = c.ev && sim.st.events.find((q) => q.id === c.ev); return !e || knows(sim, eye, e); }) : t.ch; }
/** Las primeras frases que entran. */
export function brief(s: string, max = 135): string { const l = s.split(/(?<=\.) /); let out = l[0]; for (const q of l.slice(1)) if (out.length + q.length < max) out += ` ${q}`; else break; return out; }
const place = (sim: Sim, t: Tale, c: Chapter): { x: number; y: number } => { if (c.x >= 0) return c; for (const q of t.cast) { const s = q.k === 'asentamiento' ? sim.setts.get(q.id) : q.k === 'reino' ? sim.setts.get(sim.king(q.id)?.capital ?? 0) : undefined; if (s) return s; } return { x: -1, y: -1 }; };
function pointOf(sim: Sim, t: Tale, c: Chapter): Point { const { x, y } = place(sim, t, c); return { b: t.title, s: brief(c.s), tale: t.id, ev: 0, x, y }; }
/** Rellena con los hechos más grandes que ninguna historia contó. */
function fill(sim: Sim, l: Point[], from: number, want: number): void { const told = new Set([...sim.st.tales.open, ...sim.st.tales.done].flatMap((t) => t.ch.map((c) => c.ev))); for (const e of digest(sim, from, sim.tick, 12).top) { if (l.length >= want) break; if (!told.has(e.id) && !l.some((p) => p.s === brief(e.s))) l.push({ b: `Año ${yearOf(e.t)}`, s: brief(e.s), tale: 0, ev: e.id, x: e.x, y: e.y }); } }
function closing(sim: Sim, r: Omit<Recap, 'who' | 'ask' | 'tale'>): Recap {
  const open = sim.st.tales.open.filter((t) => t.ask && seen(sim, t).length), hot = [...open].sort((a, b) => +b.pin - +a.pin || b.last - a.last)[0], who: Cast[] = []; for (const p of r.points) { const t = open.find((q) => q.id === p.tale); for (const c of t?.cast.filter((q) => q.k === 'persona' || q.k === 'criatura').slice(0, 2) ?? []) if (who.length < 5 && !who.some((q) => q.k === c.k && q.id === c.id)) who.push(c); }
  return { ...r, who, ask: hot?.ask ?? '', tale: hot?.id ?? 0 };
}
/** Al abrir una partida: en qué quedó cada historia. */
export function soFar(sim: Sim): Recap { const l = [...sim.st.tales.open].sort((a, b) => +b.pin - +a.pin || b.last - a.last).flatMap((t) => { const c = seen(sim, t).at(-1); return c ? [pointOf(sim, t, c)] : []; }).slice(0, 4); fill(sim, l, sim.tick - TPY * 10, 3); return closing(sim, { title: 'Hasta ahora', when: `Año ${sim.year}`, points: l }); }
/** Después de avanzar rápido o de estar lejos: qué cambió desde `from`. */
export function meanwhile(sim: Sim, from: number): Recap {
  const T = sim.st.tales, l = [...T.done, ...T.open].flatMap((t) => { const ch = seen(sim, t), c = ch.filter((q) => q.t > from && q.p !== 3 && q.g !== 'calla').at(-1); return c ? [{ t, c, w: (t.pin ? 50 : 0) + (t.end ? 12 : 0) + ch.filter((q) => q.t > from).length }] : []; }).sort((a, b) => b.w - a.w || b.c.t - a.c.t).slice(0, 4).map(({ t, c }) => pointOf(sim, t, c)); fill(sim, l, from, Math.max(3, Math.min(5, l.length + 1)));
  const pop = digest(sim, from, sim.tick, 1).pop; return closing(sim, { title: 'Mientras tanto', when: `Pasaron ${span(sim.tick - from)}${pop ? `. De ${pop[0]} habitantes a ${pop[1]}` : ''}`, points: l });
}
