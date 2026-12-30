import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import type { Sim } from '../sim/sim';
import type { Person, Settlement } from '../sim/state';

/**
 * En qué anda la tropa cuando no hay campaña. Cada soldado tiene un turno que cambia cada docena de días: la puerta, el adarve, los caminos
 * o el patio. Sale de la fecha y de quién es, sin sorteos, así los relevos son parejos y se ven: unos llegan cuando otros se van.
 */
export type Turn = 'puerta' | 'muro' | 'camino' | 'patio';
const SHIFT = 12, ROUND: Turn[] = ['puerta', 'patio', 'muro', 'camino', 'patio', 'puerta', 'patio', 'camino'];
export const turnOf = (sim: Sim, p: Person): Turn => ROUND[(Math.floor((sim.tick + (p.id % 4) * 3) / SHIFT) + p.id) % ROUND.length];
export const TURNS: Record<Turn, string> = { puerta: 'guardia en la puerta', muro: 'ronda del muro', camino: 'patrulla de caminos', patio: 'práctica en el patio' };

/** El primer lugar libre yendo de una puerta o un tramo hacia el centro. */
function behind(sim: Sim, s: Settlement, i: number): number {
  const w = sim.w; let x = i % w.w, y = (i / w.w) | 0; for (let n = 0; n < 3; n++) { x += Math.sign(s.x - x); y += Math.sign(s.y - y); const j = sim.idx(x, y); if (walkable(w.biome[j]) && !w.bld[j] && !s.ring.t.includes(j)) return j; } return -1;
}
/** Salidas del pueblo que no tiene muro: donde el camino deja las casas. */
function exits(sim: Sim, s: Settlement): number[] { const w = sim.w, r = Math.max(5, s.radius - 1), l: number[] = []; for (let d = -r; d <= r; d++) for (const [x, y] of [[s.x + d, s.y - r], [s.x + d, s.y + r], [s.x - r, s.y + d], [s.x + r, s.y + d]]) if (inMap(w, x, y) && w.road[sim.idx(x, y)] && !w.bld[sim.idx(x, y)]) l.push(sim.idx(x, y)); return l; }
/** Dónde le toca estar hoy; -1 si ese puesto no existe en este pueblo. */
export function postFor(sim: Sim, s: Settlement, p: Person, t: Turn): number {
  const w = sim.w, spin = p.id + Math.floor(sim.tick / SHIFT);
  if (t === 'puerta') { const l = s.walls > 0 && s.ring.g.length ? s.ring.g : exits(sim, s); if (!l.length) return -1; const i = l[(p.id >> 1) % l.length]; return s.walls > 0 ? behind(sim, s, i) : i; }
  if (t === 'muro') { const l = s.walls > 0 ? s.ring.t : []; return l.length ? behind(sim, s, l[(spin * 7) % l.length]) : -1; }
  if (t === 'camino') { const R = s.radius + 5; for (let n = 0; n < 10; n++) { const a = (spin * 2.399 + n * 0.63) % 6.283, d = s.radius + 1 + ((spin + n) % 5); const x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d); if (d <= R && inMap(w, x, y) && walkable(w.biome[sim.idx(x, y)]) && w.road[sim.idx(x, y)]) return sim.idx(x, y); } return -1; }
  return -1;
}
/** Un lugar del patio: alrededor del cuartel o, sin cuartel, de la plaza. Cada uno el suyo entre los que están libres, en filas separadas. */
export function yardSpot(sim: Sim, p: Person, x: number, y: number): number {
  const w = sim.w, l: number[] = []; for (let r = 2; r <= 5 && l.length < 24; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || (dx + dy) & 1 || !inMap(w, x + dx, y + dy)) continue; const i = sim.idx(x + dx, y + dy); if (walkable(w.biome[i]) && !w.bld[i] && !w.crop[i] && !w.trees[i]) l.push(i); }
  return l.length ? l[(p.id * 7) % l.length] : sim.idx(x, y);
}
