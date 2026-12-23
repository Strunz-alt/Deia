import { mkTask } from '../ai/people';
import { goTo } from '../ai/move';
import { seasonOf } from '../core/calendar';
import { W, at, goBuild } from '../economy/jobs';
import { ORE_RES } from '../economy/sources';
import { working } from '../economy/buildings';
import { ANIMALS } from '../entities/species';
import { MYTHS } from '../myth/bestiary';
import type { Sim } from '../sim/sim';
import { R, type Person } from '../sim/state';
import { isFresh, isWater } from '../world/biomes';
import { inMap } from '../world/world';
import { isFoe } from './harm';
import { dist, no } from './me';
import { talk } from './meetings';
import { workAt } from './work';
import type { Avatar, Hit } from './types';

/** Lo que hace un toque en el mapa depende de qué haya ahí y del oficio. Si no hay nada especial, camina. */
export function touch(sim: Sim, p: Person, a: Avatar, c: { x: number; y: number; on: Hit; id: number }): string {
  const { w } = sim; if (!inMap(w, c.x, c.y)) return '';
  if (c.on === 'criatura') { const b = sim.st.creatures.find((q) => q.id === c.id); if (b && !MYTHS[b.sp].good) { a.foe = { on: 'criatura', id: b.id }; return `A la carga contra ${MYTHS[b.sp].name.toLowerCase()}.`; } }
  if (c.on === 'persona' && c.id !== p.id) { const q = sim.person(c.id); if (q) { if (isFoe(sim, p, q)) { a.foe = { on: 'persona', id: q.id }; return `Vas contra ${q.name}.`; } return p.army ? walkTo(a, q.x, q.y) : talk(sim, p, q); } }
  if (p.army) return walkTo(a, c.x, c.y);
  if (c.on === 'animal') { const b = sim.animals.get(c.id); if (b && !b.owner && (p.job === 'cazador' || p.job === 'pastor')) { const tame = p.job === 'pastor' && !!ANIMALS[b.sp].tame; p.task = mkTask('cazar', b.x, b.y, 70, b.id, tame ? 1 : 0); return `${tame ? 'Vas a amansar' : 'Tras la pista de'} ${ANIMALS[b.sp].name.toLowerCase()}.`; } }
  const i = sim.idx(c.x, c.y), mine = w.owner[i] === p.set && !!p.set, b = w.bld[i] ? sim.buildings.get(w.bld[i]) : undefined;
  if (b && b.set === p.set && working(b) && ['albañil', 'carpintero', 'ninguno'].includes(p.job)) { if (goBuild(sim, p, b)) return 'A la obra.'; }
  if (p.job === 'agricultor' && mine && (w.crop[i] >= 200 || (w.crop[i] === 1 && seasonOf(sim.tick) < 2)) && workAt(sim, p, i, w.crop[i] >= 200 ? W.HARVEST : W.SOW)) { a.loop = keep('campo'); return w.crop[i] >= 200 ? 'A cosechar.' : 'A sembrar.'; }
  if (p.job === 'leñador' && w.trees[i] >= 40 && workAt(sim, p, i, W.CHOP)) { a.loop = keep('talar'); return 'A hachar.'; }
  if (p.job === 'minero' && (ORE_RES[w.ore[i]] ?? -1) >= 0 && workAt(sim, p, i, W.MINE)) { a.loop = keep('picar', String(ORE_RES[w.ore[i]])); return 'A picar.'; }
  if (p.job === 'pescador' && isWater(w.biome[i]) && w.fish[i] > 24 && workAt(sim, p, i, W.FISH)) { a.loop = keep('pescar'); return 'A pescar.'; }
  if (sim.dropAt(c.x, c.y) && p.set && at(sim, p, i, W.PICK, 1)) return 'Vas a levantar lo que quedó en el suelo.'; if (w.berry[i] >= 30 && p.set && p.job === 'ninguno' && workAt(sim, p, i, W.GATHER)) return 'A juntar frutos.';
  return walkTo(a, c.x, c.y);
}
const keep = (a: string, v = ''): NonNullable<Avatar['loop']> => ({ a, args: { v, x: -1, y: -1, id: 0, on: '' }, again: false });
const walkTo = (a: Avatar, x: number, y: number): string => { a.goal = { x, y }; return ''; };

/** Come y bebe de lo que encuentra: lo que lleva encima, un arroyo, los frutos y hierbas del camino. */
export function feedNear(sim: Sim, p: Person): void {
  const { w } = sim; if (p.hunger > 62 && (p.carry === R.FOOD || p.carry === R.BREAD) && p.carryN >= 1) { p.carryN--; p.hunger = Math.max(0, p.hunger - 60); }
  if (p.thirst > 50) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(w, p.x + dx, p.y + dy) && isFresh(w.biome[sim.idx(p.x + dx, p.y + dy)])) { p.thirst = 0; return; }
  const i = sim.idx(p.x, p.y); if ((p.hunger > 78 || p.thirst > 85) && w.grass[i] > 30) { w.grass[i] -= 20; p.hunger = Math.max(0, p.hunger - 25); p.thirst = Math.max(0, p.thirst - 30); }
}
/** Camina hasta alguien con un propósito que se cumple al llegar (meetings.ts). */
export function goMeet(sim: Sim, p: Person, q: Person, purpose: number): string {
  if (q === p) return no('Ese sos vos.'); if (q.army && q.army !== p.army) return no(`${q.name} está en campaña.`); if (dist(p, q.x, q.y) > 60 || !goTo(sim, p, q.x, q.y)) return no(`No hay camino hasta ${q.name}.`);
  p.task = mkTask('socializar', q.x, q.y, 2, q.id, purpose); return '';
}
