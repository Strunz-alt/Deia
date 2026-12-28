import { monthOf } from '../core/calendar';
import { hasBuilding } from '../economy/buildings';
import type { Sim } from '../sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { inventMonth, trackMonth } from './finds';
import { census, know, learnMonth, lore, reads } from './learn';
import { itinerant } from './realm';
import { scriptorium } from './tomes';

/** Un mes de saberes en una ciudad: se aprende, se cuenta quién sabe qué, llegan maestros, se copia y a veces a alguien se le ocurre algo. */
export function eduMonth(sim: Sim, s: Settlement, k: Kingdom, m: Person[], adults: Person[]): void {
  const e = s.edu, was = e.n; learnMonth(sim, s, k, m, adults); itinerant(sim, s, k); e.n = census(m).n; trackMonth(sim, s, k, was); inventMonth(sim, s, k, adults); scriptorium(sim, s, k);
  let r = 0; for (const p of adults) if (!p.dead && reads(p)) r++; e.lit = Math.round((r / Math.max(1, adults.length)) * 1000) / 10; if (monthOf(sim.tick) === 0) e.kids = 0;
}
/** Una lección. En la escuela, los chicos que fueron aprenden a leer; en la universidad, además, quienes ya leen avanzan en lo que su maestro domina. */
export function lesson(sim: Sim, p: Person, s: Settlement): void {
  const v = lore(p, 'escritura'), uni = hasBuilding(sim, s, 'universidad'); let n = 0;
  for (const q of sim.mem(s.id)) {
    if (q.dead || q === p || n >= 14) continue; const kid = !sim.adult(q), near = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <= 5; if (!near || (kid && q.task?.k !== 'pasear')) continue;
    if (kid) { n++; q.skills[S.LORE] = Math.min(100, q.skills[S.LORE] + (sim.rng.chance(0.4) ? 1 : 0)); if (lore(q, 'escritura') < v * 0.8) know(q, 'escritura', lore(q, 'escritura') + 2.6 * (0.6 + v / 160)); s.edu.kids++; }
    else if (uni && reads(q)) { n++; for (const id in p.know) if (q.know?.[id] !== undefined && q.know[id] < p.know[id] - 5) know(q, id, q.know[id] + 1.2); }
  }
}
export * from './learn';
