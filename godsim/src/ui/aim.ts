import type { Pick } from '../render/renderer';
import type { Sim } from '../sim/sim';
import { inMap } from '../world/world';
import { RUINOUS } from './catalog';
import { aimAt, aimName, aimSpot, type Tool } from './tools';

/** Qué pasaría si se toca acá. Sólo pregunta: ninguna de estas funciones cambia el mundo. */
export interface Forecast { /** Por qué no se puede, o vacío. */ no: string; /** Sobre qué va a actuar. */ on: string; people: number; houses: number }

export function reach(sim: Sim, x: number, y: number, r: number): { people: number; houses: number } {
  let people = 0; const seen = new Set<number>(), w = sim.w; for (const p of sim.st.people) if (!p.dead && Math.hypot(p.x - x, p.y - y) <= r + 0.5) people++;
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) <= r + 0.4 && inMap(w, x + a, y + b)) { const id = w.bld[sim.idx(x + a, y + b)]; if (id) seen.add(id); } return { people, houses: seen.size };
}
/** `stroke`: hay un trazo en curso, y la herramienta ya eligió dónde empezó. */
export function forecast(sim: Sim, t: Tool, picked: number[], x: number, y: number, r: number, hit: Pick, stroke = false): Forecast {
  const none: Forecast = { no: '', on: '', people: 0, houses: 0 }; if (!inMap(sim.w, x, y)) return { ...none, no: 'Fuera del mapa.' };
  if (t.steps) {
    const st = t.steps[picked.length]; if (!st) return none; const id = aimAt(sim, st.aim, hit, x, y); if (!id) return { ...none, no: st.aim === 'persona' ? 'Ahí no hay nadie.' : st.aim === 'ciudad' ? 'Ahí no hay ninguna ciudad.' : 'Esa tierra no es de ningún reino.' };
    const on = st.aim === 'lugar' ? '' : aimName(sim, st.aim, id); if (picked.length + 1 < t.steps.length || !t.run) return { ...none, on }; const c = t.run(sim, [...picked, id]); return { ...none, on, no: typeof c === 'string' ? c : '' };
  }
  const n = reach(sim, x, y, r); if (t.grab) return { ...n, no: '', on: '' }; if (t.begin && !stroke) { const no = t.begin(sim, x, y); if (no) return { ...n, on: '', no }; }
  const c = t.cast!(sim, x, y, r, hit); return { ...n, on: '', no: typeof c === 'string' ? c : '' };
}
const some = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
/** Lo que queda dentro del círculo, en palabras. */
export const inside = (f: Forecast): string => [f.people ? some(f.people, 'persona', 'personas') : '', f.houses ? some(f.houses, 'edificio', 'edificios') : ''].filter(Boolean).join(' y ');
/** Hay que preguntar antes: arrasa y hay a quién. Los que se usan señalando piden permiso siempre. */
export const grave = (t: Tool, f: Forecast): boolean => RUINOUS.has(t.id) && !f.no && (!!t.steps || f.people + f.houses > 0);

/** Capitales o ciudades que sirven para el paso en curso. */
export function targets(sim: Sim, t: Tool, picked: number[]): { x: number; y: number }[] {
  const st = t.steps?.[picked.length]; if (!st || (st.aim !== 'reino' && st.aim !== 'ciudad')) return []; const last = picked.length + 1 === t.steps!.length, l = st.aim === 'reino' ? sim.livingKings() : sim.livingSetts();
  return l.filter((q) => !picked.includes(q.id) && (!last || !t.run || typeof t.run(sim, [...picked, q.id]) !== 'string')).map((q) => aimSpot(sim, st.aim, q.id)).filter((q): q is { x: number; y: number } => !!q);
}
