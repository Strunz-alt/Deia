import { hasTech } from '../politics/tech';
import { ANIMALS } from '../entities/species';
import { SCARCE, onLand, wildNow } from '../ai/animals';
import type { Sim } from '../sim/sim';
import { R, type Animal, type Settlement } from '../sim/state';
import { mountCap } from './jobs';

/** De dónde salen los caballos de un pueblo: de las manadas libres, aunque haya que ir a buscarlas a varios días, de la cría y de la compra a quien le sobran. */
export const FAR = 60;
const mount = (a: Animal): boolean => ANIMALS[a.sp].tame === 'montura';
export const horsesOf = (sim: Sim, s: Settlement): Animal[] => sim.herd(s.id).filter((a) => a.hp > 0 && mount(a));
/** La montura libre más cercana a la que se llega a pie, si la especie aguanta que se lleven una. */
export function wildHorse(sim: Sim, s: Settlement, reach = FAR): Animal | undefined {
  const reg = sim.regions(), home = reg[sim.idx(s.x, s.y)], n = wildNow(sim).n; let best: Animal | undefined, bd = reach;
  for (const a of sim.st.animals) { if (a.owner || a.hp <= 0 || !mount(a) || n[a.sp] <= SCARCE || !onLand(sim, a) || reg[sim.idx(a.x, a.y)] !== home) continue; const d = Math.max(Math.abs(a.x - s.x), Math.abs(a.y - s.y)); if (d < bd) { bd = d; best = a; } }
  return best;
}
/** ¿Vale la pena un establo? Sí, si hay de dónde traer caballos. */
export const horseLand = (sim: Sim, s: Settlement): boolean => !!wildHorse(sim, s) || !!seller(sim, s);
/** Quien cría de más se los vende a quien tiene lugar: dentro del reino, o a otro con el que se comercia. Siempre se guarda con qué seguir criando. */
function seller(sim: Sim, s: Settlement): Settlement | undefined {
  const k = sim.king(s.kingdom), reg = sim.regions(); let best: Settlement | undefined, bd = 90; if (!k) return;
  for (const o of sim.livingSetts()) { if (o === s || (o.kingdom !== k.id && (!k.rel[o.kingdom]?.trade || sim.atWar(k.id, o.kingdom))) || reg[sim.idx(o.x, o.y)] !== reg[sim.idx(s.x, s.y)] || horsesOf(sim, o).length < 6) continue; const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
export const HORSE_PRICE = 3;
export function horsesMonth(sim: Sim, s: Settlement): void {
  const room = mountCap(sim, s); if (!room || !hasTech(sim.king(s.kingdom), 'domesticacion')) return; const own = horsesOf(sim, s); if (own.length >= Math.min(room, 4) || !sim.rng.chance(0.25)) return;
  const o = seller(sim, s); if (!o) return; const same = o.kingdom === s.kingdom, need = own.length === 1 ? 1 - own[0].sex : -1, l = horsesOf(sim, o).filter((a) => !a.rider && (need < 0 || a.sex === need)).sort((a, b) => b.born - a.born || a.id - b.id), a = l[0]; if (!a) return;
  if (!same) { if (s.stock[R.GOLD] < HORSE_PRICE * 2) return; s.stock[R.GOLD] -= HORSE_PRICE; o.stock[R.GOLD] += HORSE_PRICE; } a.owner = s.id; // El animal camina solo hasta su nuevo establo.
}
