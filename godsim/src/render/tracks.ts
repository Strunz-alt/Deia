import { crosses, stepCost, stride } from '../ai/path';
import { hash2 } from '../core/rng';
import { SPECIES } from '../entities/races';
import { MYTHS } from '../myth/bestiary';
import { SHIPS } from '../sea/ships';
import { ENGINES } from '../siege/engines';
import type { Sim } from '../sim/sim';
import type { Animal, Creature, Person, Machine, Ship } from '../sim/state';
import { isDeepWater, isWater, walkable } from '../world/biomes';
import { aligned } from './banners';
import { glide, meet, place, resting, still, trek, type Move, type Trek } from './motion';

/** Une el estado con motion.ts: al completarse un día, cada figura a la vista recibe su próxima cita. Sólo lee la simulación. */

/** Lo que se dibuja de un ser: su movimiento más hacia dónde mira y sus gestos. */
export interface Track extends Move { face: number; /** Corrimiento propio dentro de la casilla. */ ox: number; oy: number; /** Va embarcada. */ sea: boolean; /** Hacia dónde mira su fila, si está formada; -9 si no lo está. */ row: number }
type Being = { id: number; x: number; y: number };
const NONE: Trek = { path: null, pi: 0, into: 0, pace: 1 }, way: Trek = { path: null, pi: 0, into: 0, pace: 1 };
const sway = (id: number, a: number, k: number): number => (hash2(id, a) - 0.5) * k / 8;
const afloat = (sim: Sim, p: Person): boolean => isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]) && !crosses(p);
/** Días que tarda un animal en dar un paso (PACE en ai/animals.ts) y una criatura según su andar. */
const BEAST = 3, mythSpan = (c: Creature): number => (MYTHS[c.sp].speed > 1 ? 1 : 1.5);

const born = (m: Move, id: number, ox: number, oy: number, x: number, y: number): Track => { const q = m as Track; q.face = hash2(id, 3) > 0.5 ? 1 : -1; q.ox = ox; q.oy = oy; q.sea = false; q.row = -9; q.tx = x; q.ty = y; return q; };

/** Por dónde va alguien: la ruta, y cuánto de la próxima casilla ya caminó según los puntos de paso que juntó. */
function route(sim: Sim, p: Person): Trek {
  if (!p.path || p.pi >= p.path.length) return NONE; const { w } = sim, i = p.path[p.pi], c = stepCost(w, i, isDeepWater(w.biome[sim.idx(p.x, p.y)]) || isDeepWater(w.biome[i]), stride(p.sp));
  way.path = p.path; way.pi = p.pi; way.into = c < 99 ? Math.max(0, Math.min(0.98, p.mp / c)) : 0; way.pace = SPECIES[p.sp].speed * 0.9 / Math.min(c, 9); return way;
}
/** Se puede pasar por ahí al cortar camino. */
const opener = (sim: Sim) => { const { w } = sim, wall = new Set<number>(); for (const s of sim.st.settlements) if (!s.dead) for (const i of s.ring.t) wall.add(i); return (x: number, y: number): boolean => { if (x < 0 || y < 0 || x >= w.w || y >= w.h) return false; const i = y * w.w + x; return walkable(w.biome[i]) && !isWater(w.biome[i]) && !w.bld[i] && !wall.has(i); }; };

export class Tracks {
  private open: ((x: number, y: number) => boolean) | null = null;
  constructor(private sim: Sim) {}
  /** Empieza una tanda de citas: los muros pueden haber cambiado desde ayer. */
  day(): void { this.open = null; }

  person(p: Person, done: number, t: number): Track { const { sim } = this, r = p.army ? aligned(sim, p) : undefined, ox = sway(p.id, 5, 6), oy = sway(p.id, 6, 5), q = born(r ? still(r.x, r.y, t) : meet(p.x, p.y, ox, oy, route(sim, p), sim.w.w, done, t), p.id, ox, oy, p.x, p.y); q.sea = afloat(sim, p); q.row = r ? r.face : -9; return q; }
  /** `lead`: a qué velocidad va el general de su columna. */
  personDay(q: Track, p: Person, done: number, lead: number): void {
    const { sim } = this, r = p.army ? aligned(sim, p) : undefined, sea = afloat(sim, p), was = q.row; q.row = r ? r.face : -9;
    if (sea !== q.sea) { q.sea = sea; place(q, p.x + q.ox, p.y + q.oy); }
    else if (r) { const l = Math.hypot(r.x - q.nx[q.sure - 1], r.y - q.ny[q.sure - 1]); glide(q, r.x, r.y, done, 1, was > -9 && l < 1.8 ? lead : 0); }
    else if (p.path || q.path) { trek(q, p.x, p.y, q.ox, q.oy, route(sim, p), sim.w.w, done, this.open ??= opener(sim)); return; }
    else if (was > -9 || q.tx !== p.x || q.ty !== p.y || !resting(q)) glide(q, p.x + q.ox, p.y + q.oy, done, Math.max(0.6, Math.min(3, stepCost(sim.w, sim.idx(p.x, p.y), false, stride(p.sp)) / SPECIES[p.sp].speed / (p.unit === 2 && p.army ? 1.5 : 1))));
    q.tx = p.x; q.ty = p.y;
  }
  animal(a: Animal, t: number): Track { const ox = sway(a.id, 1, 6), oy = sway(a.id, 2, 5); return born(still(a.x + ox, a.y + oy, t), a.id, ox, oy, a.x, a.y); }
  being(c: Being, t: number): Track { return born(still(c.x, c.y, t), c.id, 0, 0, c.x, c.y); }
  private go(q: Track, c: Being, done: number, span: number): void { if (q.tx !== c.x || q.ty !== c.y || !resting(q)) glide(q, c.x + q.ox, c.y + q.oy, done, span); q.tx = c.x; q.ty = c.y; }
  animalDay(q: Track, a: Animal, done: number): void { this.go(q, a, done, BEAST); }
  mythDay(q: Track, c: Creature, done: number): void { this.go(q, c, done, mythSpan(c)); }
  /** Las máquinas van al paso de quienes las empujan: se mide cada cuánto avanzan. */
  engineDay(q: Track, m: Machine, done: number): void { const n = done - q.last; this.go(q, m, done, n > 0 && n < 6 ? n : ENGINES[m.e].slow); }
  ship(s: Ship, done: number, t: number): Track { return born(meet(s.x, s.y, 0, 0, this.course(s), this.sim.w.w, done, t), s.id, 0, 0, s.x, s.y); }
  shipDay(q: Track, s: Ship, done: number): void { trek(q, s.x, s.y, 0, 0, this.course(s), this.sim.w.w, done, () => true); }
  private course(s: Ship): Trek { if (!s.way || (s.wi ?? 0) >= s.way.length) return NONE; way.path = s.way; way.pi = s.wi ?? 0; way.into = Math.max(0, Math.min(0.98, (s.mp ?? 0) / 0.8)); way.pace = SHIPS[s.kind].pace / 0.8; return way; }
}
/** Lo movieron de un día para otro sin que caminara (un poder, una orden): aparece en su lugar nuevo. */
export function shifted(q: Track, c: Being): void { if (q.tx === c.x && q.ty === c.y) return; place(q, c.x + q.ox, c.y + q.oy); q.tx = c.x; q.ty = c.y; q.row = -9; }
