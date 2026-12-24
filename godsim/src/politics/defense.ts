import { spirit } from '../mind/memory';
import { TPY } from '../core/calendar';
import { buildingsOf } from '../economy/buildings';
import { take } from '../economy/storage';
import { ranged } from '../entities/gear';
import { BITE, ENGINES } from '../siege/engines';
import { batteries, holdDay } from '../siege/machines';
import { gateHp } from '../siege/walls';
import { fullName, hurt } from '../entities/life';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Kingdom, type Person, type Settlement } from '../sim/state';
import { frontier, power, relOf } from './diplomacy';
import { sealed, span } from './ring';
import { muster, toll } from './war';

/**
 * Defensa de las ciudades. La muralla crece en tres etapas, la guarnición depende de lo que hay enfrente,
 * las torres tiran, los sitiados reparan de noche y las demás ciudades del reino mandan socorro.
 */
export const WALLS = ['Sin muralla', 'Empalizada', 'Muralla de piedra', 'Muralla con puertas fortificadas'];
export const wallHp = (lvl: number): number => [0, 350, 900, 1700][Math.min(3, lvl)];
export const wallLevel = (s: Settlement): number => (s.wallsMax >= 1700 ? 3 : s.wallsMax >= 900 ? 2 : s.wallsMax > 0 ? 1 : 0);
/** Lo que hace un hombre a mano en un día y cuánto llega a cada etapa: a la piedra casi no se le nota. Los zapadores saben dónde cavar. */
const HAND = 0.15, BARE = [1, 1, 0.25, 0.12], SAP = 1.4;
const near = (p: { x: number; y: number }, s: { x: number; y: number }, d: number) => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) < d;

/** Peligro que corre una ciudad, 0-1: vecinos hostiles, su fuerza frente a la propia y si hay guerra. */
export function threat(sim: Sim, s: Settlement, k: Kingdom): number {
  let t = 0; const mine = power(sim, k);
  for (const o of sim.livingKings()) {
    if (o === k || o.overlord === k.id || k.overlord === o.id) continue; const r = relOf(k, o.id), war = sim.atWar(k.id, o.id); if (!r.met || (r.ally && !war)) continue; const d = frontier(sim, k.id, o.id); if (d > 70 && !war) continue;
    const size = Math.min(1, power(sim, o) / Math.max(1, mine)), mood = war ? 1 : Math.max(0, (20 - r.op) / 100); t = Math.max(t, mood * (0.45 + size * 0.55) * (d > 40 ? 0.7 : 1));
  }
  if (sim.tick - s.alarm < TPY * 3) t = Math.max(t, 0.55); return Math.min(1, t);
}
/** Parte de los adultos que la ciudad quiere en armas en tiempo de paz. */
export const standing = (sim: Sim, s: Settlement, k: Kingdom): number => 0.035 + threat(sim, s, k) * 0.055 + (s.fort ? 0.06 : 0);
/** Parte de los soldados que se queda aunque el reino salga a la guerra. */
export const reserve = (s: Settlement): number => (s.fort ? 0.6 : 0.35);
/** Días que hay que ocupar la plaza, ya sin defensores, para quedarse con ella: una ciudad grande y leal no se entrega en dos semanas. */
export const holdDays = (s: Settlement): number => Math.round(14 + Math.min(60, s.pop * 0.18) + s.loyalty * 0.22);
/** Gente que hace falta adentro para ocuparla. */
export const holdMen = (s: Settlement): number => Math.max(3, Math.ceil(s.adults * 0.12));

/** Un día de sitio: golpes a la muralla, tiros desde las torres, reparaciones y pedido de socorro. */
export function siegeDay(sim: Sim, a: Army, t: Settlement, close: Person[]): void {
  const { rng } = sim, k = sim.king(t.kingdom); if (!k) return; const lvl = wallLevel(t), inside = sim.mem(t.id).filter((p) => !p.dead && p.task?.k === 'defender' && near(p, t, t.walls > 0 ? span(t) : 7));
  if (t.walls > 0) {
    // En la muralla no entran todos a la vez, y los de arriba estorban. Las máquinas golpean aparte (siege/machines.ts).
    const melee = close.filter((p) => !ranged(p)).length, hands = Math.min(melee, 24 + melee * 0.25), miners = close.filter((p) => sim.squad.get(p.id)?.role === 'zapadores').length; if (sealed(sim, t)) t.walls = Math.max(0, t.walls - (hands * HAND * BARE[lvl] + miners * SAP * BITE.wall[lvl]) / (1 + (inside.length / Math.max(6, close.length)) * 0.8));
    holdDay(sim, t, inside, close);
    if (inside.length > 2 && t.walls > 0 && t.walls < t.wallsMax * 0.9 && sim.tick % 3 === 0) { const r = lvl > 1 ? R.STONE : R.WOOD, n = take(t, r, Math.min(3, inside.length * 0.12)); t.walls = Math.min(t.wallsMax, t.walls + n * 5); }
  }
  const towers = buildingsOf(sim, t, 'torre').filter((b) => b.lvl > 0), posts = towers.length + (t.walls > 0 ? Math.max(0, lvl - 1) : 0);
  const busy = t.walls > 0 ? batteries(sim, t, inside, towers) : 0;
  if (posts > busy && inside.length && close.length && sim.tick % 2 === 0) { const crew = [...inside].sort((x, y) => y.skills[S.COMBAT] - x.skills[S.COMBAT] || x.id - y.id); for (let i = busy; i < Math.min(posts, crew.length); i++) { const v = rng.pick(close), p = crew[i], b = towers[i] ?? t; if (v.dead) continue; sim.fx.push({ k: 'flecha', x: b.x, y: b.y, x2: v.x, y2: v.y }); if (rng.chance(0.4 + p.skills[S.COMBAT] / 300)) { hurt(sim, v, rng.float(12, 26), 'un tiro desde la muralla', p.id); if (v.dead) toll(sim, p, v); } } }
  if ((sim.tick - a.since) % 15 === 5) callAid(sim, t, k, a);
}
/** Las otras ciudades del reino, y los aliados que ya están en la guerra, juntan una hueste para romper el sitio. */
export function callAid(sim: Sim, t: Settlement, k: Kingdom, foe: Army): void {
  const w = sim.st.wars.find((q) => q.id === foe.war); if (!w || w.end) return; const side = w.a.includes(k.id) ? w.a : w.d;
  for (const id of [k.id, ...side.filter((q) => q !== k.id)]) { const o = sim.king(id); if (!o || o.dead || sim.st.armies.some((a) => a.aid === t.id && a.kingdom === id)) continue; if (!sim.rng.chance(o === k ? 0.8 : 0.3)) continue; muster(sim, o, w, w.a.includes(k.id) ? w.d : w.a, t); }
}
/** Hueste de socorro en camino: sigue a los sitiadores y vuelve cuando el cerco se rompe. */
export function aidStep(sim: Sim, a: Army, gen: Person): 'sigue' | 'vuelve' {
  const t = sim.sett(a.aid!); if (!t || t.dead) return 'vuelve'; const foe = sim.st.armies.find((q) => q.target === t.id && q.state === 'asedio' && sim.atWar(q.kingdom, a.kingdom));
  if (!foe) { if (near(gen, t, 14) && sim.tick - a.since > 3) sim.log('batalla', `La hueste de socorro de ${fullName(gen)} libera ${t.name}: el sitio se levanta.`, 3, { set: t.id, k: [a.kingdom], who: [gen.id] }); return 'vuelve'; }
  const g = sim.person(foe.general); if (g && a.post && !near(g, a.post, 3)) { a.post = { x: g.x, y: g.y }; gen.path = null; } return 'sigue';
}

export interface Muster { wall: number; soldiers: number; guards: number; militia: number; towers: number; armed: number; /** Mayor hueste que podría mandar hoy el vecino más peligroso. */ foe: number; foeName: string; danger: number; /** Días que aguantaría la muralla golpeada a mano por esa hueste, y su puerta contra un ariete bien servido. */ days: number; daysRam: number }
/** Cuentas de la plaza, para la interfaz. */
export function defenses(sim: Sim, s: Settlement, k: Kingdom): Muster {
  const l = sim.mem(s.id).filter((p) => !p.dead && !p.army), soldiers = l.filter((p) => p.job === 'soldado').length, guards = l.filter((p) => p.job === 'guardia').length, militia = l.filter((p) => p.job !== 'soldado' && p.job !== 'guardia' && stands(sim, p, s)).length; let foe = 0, foeName = '';
  for (const o of sim.livingKings()) { const r = relOf(k, o.id); if (o === k || !r.met || r.ally || o.overlord === k.id) continue; const n = Math.min(240, 90 + Math.floor(o.pop / 10), Math.round(sim.livingSetts(o.id).reduce((a, q) => a + q.adults, 0) * 0.18)); if (n > foe && (frontier(sim, k.id, o.id) < 70 || sim.atWar(k.id, o.id))) { foe = n; foeName = o.name; } }
  const lvl = wallLevel(s), rate = ((Math.min(foe, 24 + foe * 0.25) * HAND * BARE[lvl]) / (1 + ((soldiers + guards + militia) / Math.max(6, foe)) * 0.8)) || 1, ram = (ENGINES[1].gate * BITE.gate[lvl]) / ENGINES[1].every; return { wall: lvl, soldiers, guards, militia, towers: buildingsOf(sim, s, 'torre').filter((b) => b.lvl > 0).length, armed: l.filter((p) => p.weapon && (p.job === 'soldado' || p.job === 'guardia')).length, foe, foeName, danger: threat(sim, s, k), days: foe ? Math.round(s.walls / rate) : 0, daysRam: s.walls > 0 ? Math.round(Math.min(gateHp(lvl), ...s.holes.filter((h) => s.ring.g.includes(h.i)).map((h) => h.hp)) / ram) : 0 };
}
/** ¿Sale a defender su ciudad? Soldados y guardias siempre; el resto, según su coraje y cuánto la quiere. */
export const stands = (sim: Sim, p: Person, s: Settlement): boolean => sim.adult(p) && p.hp > 40 && (p.job === 'soldado' || p.job === 'guardia' || p.pers[P.COU] + spirit(p) > 52 - (p.loyal - 50) * 0.25 - (s.walls > 0 ? 6 : 0));
