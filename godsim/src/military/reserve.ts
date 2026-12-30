import { has } from '../law/legal';
import { arm } from '../entities/gear';
import { foodYears } from '../economy/labor';
import type { Sim } from '../sim/sim';
import { P, R, type Kingdom, type Person, type Settlement, type Unit } from '../sim/state';
import { drilled, fit, society, type Society } from './service';
import { SIZE } from './tables';
import { dissolve, enrol, living, note, raise } from './units';

/**
 * Reservistas: vecinos con otro oficio que figuran en una lista, practican algunos días por año, guardan su arma y tienen unidad.
 * `Person.res` es el día en que se anotaron. No cobran ni salen del reparto de oficios: siguen siendo agricultores o herreros
 * hasta que los llaman. Quien pasa a la tropa o a la guardia sale de la lista, así nadie figura dos veces.
 */
/** Parte de los aptos que cada sociedad tiene anotada. */
const SHARE: Record<Society, number> = { clan: 0.24, ciudadana: 0.22, senorial: 0.14, estatal: 0.16 };
export const reservist = (p: Person): boolean => !!p.res && !p.dead && p.job !== 'soldado' && p.job !== 'guardia';
export const reserveOfTown = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter(reservist);
/** Cuántos querría tener anotados este pueblo. */
export function reserveGoal(sim: Sim, k: Kingdom, s: Settlement, able: number): number {
  const v = sim.culture(s.culture)?.values ?? [], f = (SHARE[society(sim, k)] + (has(k, 'serv_militar') ? 0.06 : 0) + (has(k, 'instruccion') ? 0.04 : 0) + (v.includes('guerrera') || v.includes('belicosa') ? 0.05 : 0)) * (v.includes('mercantil') ? 0.6 : 1); return Math.floor(able * f);
}
const may = (sim: Sim, p: Person): boolean => fit(sim, p) && p.job !== 'soldado' && p.job !== 'guardia' && !p.office && !p.oath && !p.band && !p.party;

/** Mensual: altas, bajas, armas y unidad. */
export function reserveMonth(sim: Sim, k: Kingdom, s: Settlement): void {
  const m = sim.mem(s.id), list: Person[] = [], free: Person[] = []; let able = 0;
  for (const p of m) {
    if (p.dead) continue; if (p.job === 'soldado' || p.job === 'guardia') { if (p.res) quit(sim, p); continue; } if (p.army) { if (p.res) { list.push(p); able++; } continue; } const ok = may(sim, p);
    if (ok) able++; if (p.res) { if (!sim.adult(p) || p.master || p.band || p.oath || (!ok && sim.age(p) > 60 && !fit(sim, p) && p.hp > 55 && !p.sick && !p.preg)) quit(sim, p); else list.push(p); } else if (ok && p.pers[P.COU] > 28 && sim.st.player?.id !== p.id) free.push(p);
  }
  const goal = reserveGoal(sim, k, s, able), n = foodYears(s) > 0.2 ? Math.min(goal - list.length, 1 + Math.floor(able / 40)) : 0; // Se anotan de a poco.
  if (n > 0) { const v = (p: Person) => drilled(p) * 1.5 + p.pers[P.COU] * 0.5 + p.loyal * 0.2; free.sort((a, b) => v(b) - v(a) || a.id - b.id); for (const p of free.slice(0, n)) { p.res = Math.max(1, sim.tick); list.push(p); if (p.bio.length < 40) sim.bio(p, `Se anotó en la reserva de ${s.name}.`); } }
  else if (list.length > goal + 2 + goal * 0.25) { const p = list.filter((q) => !q.army).sort((a, b) => drilled(a) - drilled(b) || a.id - b.id)[0]; if (p) quit(sim, p); }
  // El arma propia sale del arsenal, de a una por mes y sólo con lo que sobra.
  if (s.stock[R.WEAPONS] >= Math.max(2, s.goal[R.WEAPONS] * 0.5)) { const p = list.find((q) => !q.weapon && !q.army); if (p) arm(sim, p, s, 'arma'); }
  // La unidad: se la forma cuando hay con quién, y cada quien vuelve a ella después de cada campaña.
  const U = living(sim, k.id).filter((u) => u.levy && u.corps === 'reserva' && u.set === s.id);
  for (const p of list) { if (p.army || sim.squad.get(p.id)) continue; let u: Unit | undefined = U.find((q) => !q.army && q.men.length < SIZE.cent); if (!u) { if (list.length < 4) break; u = raise(sim, k, 0, s, 'milicia', true); u.corps = 'reserva'; u.name = `Reserva de ${s.name}${U.length ? ` (${U.length + 1})` : ''}`; U.push(u); note(sim, u, 'Vecinos con oficio que practican y esperan el llamado.'); } enrol(sim, u, p); }
  for (const u of U) if (!u.army && !u.men.length) dissolve(sim, u, 'Se disuelve: ya no queda nadie en la lista.');
}
export function quit(sim: Sim, p: Person): void { p.res = 0; const u = sim.squad.get(p.id); if (u?.levy && !p.army) { u.men = u.men.filter((id) => id !== p.id); sim.squad.delete(p.id); } }
/** Qué parte del llamado sale en la primera tanda. Con la guerra en casa o larga, o si ya se perdió una hueste, van todos. */
export const FIRST = 0.65;
export const wave = (home: boolean, years: number, lost: boolean): number => (home || lost || years > 1 ? 1 : FIRST);
