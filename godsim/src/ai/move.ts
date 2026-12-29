import { mineral } from '../entities/adapt';
import { gait } from '../entities/body';
import { SPECIES } from '../entities/species';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { R } from '../sim/state';
import { board, holder, shipStep } from '../sea/ships';
import { B, isDeepWater, walkable } from '../world/biomes';
import { crosses, findPath, stepCost, stride } from './path';
import { barred, hedge } from '../politics/ring';

/** Traza la ruta hacia un tile. Si está en otra masa de tierra exige navegación (o `sail`). */
export function goTo(sim: Sim, p: Person, x: number, y: number, sail = false): boolean {
  p.path = null; p.pi = 0; const step = stride(p.sp);
  if (p.x === x && p.y === y) return true;
  const reg = sim.regions(), a = reg[sim.idx(p.x, p.y)], b = reg[sim.idx(x, y)], own = crosses(p), sea = own ? !a || !b || a !== b : a !== b;
  if ((!b && !isDeepWater(sim.w.biome[sim.idx(x, y)])) || (sea && !sail && !own && !hasTech(sim.kingOf(p), 'navegacion'))) return false;
  const far = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 30;
  // Cruzar el mar pide un barco: se camina hasta donde está amarrado y se navega desde ahí. Quien ya está en el agua sin barco sólo puede buscar la costa.
  if (sea && a && !own) {
    const l = sim.sailing.get(holder(p)) ?? board(sim, p); if (!l?.length) return false; const q = l[0];
    if (reg[sim.idx(q.lx, q.ly)] === a && (q.lx !== p.x || q.ly !== p.y)) { const land = findPath(sim.w, p.x, p.y, q.lx, q.ly, false, step, 12000), trip = land && findPath(sim.w, q.lx, q.ly, x, y, true, step, 30000); if (land && trip) { p.path = [...land, ...trip]; return true; } }
  }
  const top = sea || far ? 30000 : 5000; p.path = findPath(sim.w, p.x, p.y, x, y, sea, step, top, hedge(sim, p, sim.idx(x, y)));
  // Si el rodeo por la puerta es demasiado largo para calcularlo, se busca el camino sin mirar los muros.
  if (!p.path && !p.army) p.path = findPath(sim.w, p.x, p.y, x, y, sea, step, top);
  return !!p.path;
}

function enter(sim: Sim, p: Person, i: number): void {
  const w = sim.w; if (sim.sailing.size) shipStep(sim, p, sim.idx(p.x, p.y), i); p.x = i % w.w; p.y = (i / w.w) | 0;
  if (w.traffic[i] < 60000 && !isDeepWater(w.biome[i])) {
    const t = ++w.traffic[i];
    // Los caminos nacen del uso repetido, no de un trazado previo.
    if (t > 70 && !w.road[i] && !w.crop[i] && !w.bld[i]) { const s = sim.setts.get(w.owner[i]); if (hasTech(s ? sim.king(s.kingdom) : sim.kingOf(p), 'construccion')) {
      if (w.biome[i] === B.RIVER) { if (!s || s.dead || s.stock[R.WOOD] < 26) return; s.stock[R.WOOD] -= 6; s.cons[R.WOOD] += 6; } // El puente cuesta tablones.
      w.road[i] = 1; w.berry[i] = 0; w.trees[i] = 0; sim.touch(i); } }
  }
}

/** Avanza por la ruta: 1 llegó, 0 en camino, -1 bloqueado. */
export function walk(sim: Sim, p: Person, factor = 1): number {
  if (!p.path) return 1;
  const w = sim.w, d = SPECIES[p.sp], age = sim.age(p), step = stride(p.sp);
  const sea = isDeepWater(w.biome[sim.idx(p.x, p.y)]);
  p.mp += d.speed * factor * (age < d.adult ? 0.8 : age > d.life * 0.8 ? 0.75 : 1) * (p.unit === 2 && p.army ? 1.5 : 1) * gait(sim, p);
  while (p.pi < p.path.length) {
    const i = p.path[p.pi], c = stepCost(w, i, sea || isDeepWater(w.biome[i]), step);
    if (c >= 99 || (p.army && barred(sim, p, i))) { p.path = null; p.mp = 0; return -1; }
    if (p.mp < c) return 0;
    p.mp -= c; p.pi++; enter(sim, p, i);
  }
  p.path = null; p.mp = 0; return 1;
}

/** Un paso directo hacia un punto, sin planificar. Devuelve false si está trabado. */
export function stepToward(sim: Sim, p: Person, x: number, y: number, factor = 1): boolean {
  const dx = Math.sign(x - p.x), dy = Math.sign(y - p.y); if (!dx && !dy) return true;
  const w = sim.w, d = SPECIES[p.sp], step = stride(p.sp), sea = crosses(p) || isDeepWater(w.biome[sim.idx(p.x, p.y)]);
  p.mp = Math.min(6, p.mp + d.speed * factor * (p.unit === 2 && p.army ? 1.5 : 1) * gait(sim, p));
  for (const [nx, ny] of [[p.x + dx, p.y + dy], [p.x + dx, p.y], [p.x, p.y + dy]]) {
    if ((nx === p.x && ny === p.y) || nx < 0 || ny < 0 || nx >= w.w || ny >= w.h) continue;
    const i = sim.idx(nx, ny), c = stepCost(w, i, sea, step); if (c >= 99 || (p.army && barred(sim, p, i))) continue;
    if (p.mp >= c) { p.mp -= c; enter(sim, p, i); }
    return true;
  }
  return false;
}

/** Seguir a un líder: pasos directos y, si se traba o se aleja, ruta completa. */
export function follow(sim: Sim, p: Person, lead: { x: number; y: number }, slack: number): void {
  if (p.path) { const end = p.path[p.path.length - 1], w = sim.w; if (Math.abs((end % w.w) - lead.x) < 8 && Math.abs(((end / w.w) | 0) - lead.y) < 8) { walk(sim, p, 1.15); return; } p.path = null; }
  const d = Math.max(Math.abs(p.x - lead.x), Math.abs(p.y - lead.y)); if (d <= slack) return;
  const seaLead = isDeepWater(sim.w.biome[sim.idx(lead.x, lead.y)]), here = isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]);
  if (seaLead || here) { // En una flota, el grupo navega junto a su líder.
    p.x = lead.x; p.y = lead.y; return;
  }
  if (d > 9 || !stepToward(sim, p, lead.x, lead.y, 1.1)) { if ((sim.tick + p.id) % 5 === 0 && walkable(sim.w.biome[sim.idx(lead.x, lead.y)])) goTo(sim, p, lead.x, lead.y, true); }
}

/** Víveres de un grupo en marcha: se come de las provisiones y se bebe en el camino. */
export function feedGroup(men: Person[], g: { food: number }, eat = 1): boolean {
  let ok = true;
  for (const p of men) { p.thirst = 0; if (p.hunger > 55 && !mineral(p)) { if (g.food >= eat) { g.food -= eat; p.hunger = Math.max(0, p.hunger - 60); } else ok = false; } }
  return ok;
}
