import { SPECIES } from '../entities/species';
import { spirit } from '../mind/memory';
import { span } from '../politics/ring';
import type { Sim } from '../sim/sim';
import { P, type Creature, type Person, type Settlement } from '../sim/state';
import { MYTHS, can } from './bestiary';

/**
 * Quién sale a pelear y contra qué. Contra una hueste, sólo quien vive de las armas: el vecino se refugia.
 * Contra una criatura hostil, cualquiera que pueda tenerse en pie, si entre todos alcanzan para vencerla.
 */
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** A cuántos pasos se ve venir una criatura en campo abierto. */
export const SIGHT = 8;
/** Hasta dónde salen los vecinos a buscarla, contado desde el borde del pueblo: a las menores las corren del monte; a las grandes se las espera en casa, que para ir a su guarida están los aventureros. */
export const reachOf = (c: Creature): number => (MYTHS[c.sp].rank >= 4 ? 1 : 8);
/** Vive de las armas: soldados, guardias y quien anda en una partida de aventureros. */
export const armed = (p: Person): boolean => p.job === 'soldado' || p.job === 'guardia' || p.party > 0;
export const hostile = (c: Creature): boolean => c.hp > 0 && !MYTHS[c.sp].good && !can(c.sp, 'mar');

const HOST = new WeakMap<Settlement, { t: number; v: boolean }>();
/** ¿Hay una hueste enemiga encima del pueblo? Se mira una vez por día. */
export function hostAt(sim: Sim, s: Settlement): boolean {
  const old = HOST.get(s); if (old?.t === sim.tick) return old.v; let v = false; const r = Math.max(14, span(s) + 6);
  for (const a of sim.st.armies) { if (!sim.atWar(a.kingdom, s.kingdom)) continue; const g = sim.person(a.general); if ((g && far(g, s) <= r) || (a.target === s.id && a.state === 'asedio')) { v = true; break; } }
  HOST.set(s, { t: sim.tick, v }); return v;
}
/** La criatura hostil más cercana a un punto. */
export function mobNear(sim: Sim, at: { x: number; y: number }, r: number): Creature | undefined { let b: Creature | undefined, bd = r + 1; for (const c of sim.st.creatures) { if (!hostile(c)) continue; const d = far(c, at); if (d < bd) { bd = d; b = c; } } return b; }

/** Cuántos vecinos sin oficio de armas hacen falta para igualar a esa criatura, por lo que aguanta y lo que pega; las que barren a varios piden el doble. */
export const menace = (c: Creature): number => { const d = MYTHS[c.sp]; return (Math.sqrt((c.hp * d.str) / (1 - d.hide)) / 32) * (can(c.sp, 'fuego') || can(c.sp, 'área') ? 1.8 : 1); };
/** Está en condiciones de pelear: adulto, sano, sin embarazo ni demasiados años. */
export const hale = (sim: Sim, p: Person): boolean => !p.dead && sim.adult(p) && p.hp > 45 && !p.preg && !p.sick && p.jail <= sim.tick && p.held <= sim.tick && sim.age(p) < SPECIES[p.sp].life * 0.82;

interface Odds { t: number; v: number; /** Gente que hace falta. */ need: number; /** La que ya salió. */ out: number }
const ODDS = new WeakMap<Creature, Odds>();
/** Cuentas contra una criatura y las que vienen con ella: qué hace falta, quién hay cerca y cuántos ya salieron. Se miran una vez por día. */
function odds(sim: Sim, c: Creature): Odds {
  const old = ODDS.get(c); if (old?.t === sim.tick) return old; let need = 0, n = 0, out = 0;
  for (const o of sim.st.creatures) if (hostile(o) && far(o, c) <= 6) need += menace(o); need = Math.max(0.3, need);
  sim.pgrid.near(c.x, c.y, 12, (p) => { if (p.army || !hale(sim, p)) return; const w = armed(p) ? 2 : 1; n += w; if (p.task?.k === 'defender' || p.party > 0) out += w; }); const v = { t: sim.tick, v: n / need, need, out }; ODDS.set(c, v); return v;
}
/** Vecinos en condiciones que hay cerca por cada uno que haría falta. */
export const oddsVs = (sim: Sim, c: Creature): number => odds(sim, c).v;
/** ¿Se anima? El valiente sale aun en desventaja; el miedoso espera a ser mayoría. En su propio pueblo cualquiera se anima más. */
export const dares = (sim: Sim, p: Person, c: Creature, home: boolean): boolean => hale(sim, p) && oddsVs(sim, c) * (home ? 1.35 : 1) >= 1.45 - (p.pers[P.COU] + spirit(p)) / 100;
/** Se suma si todavía hace falta: con el triple de lo necesario afuera, los demás siguen en lo suyo y no se amontona la ciudad entera. */
export function joins(sim: Sim, p: Person, c: Creature, home: boolean): boolean { const o = odds(sim, c); if ((!armed(p) && o.out >= o.need * 3 + 4) || !dares(sim, p, c, home)) return false; o.out++; return true; }
