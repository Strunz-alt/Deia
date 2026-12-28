import { TPY } from '../core/calendar';
import { goTo, walk } from '../ai/move';
import { tell } from '../military/campaign';
import { inside } from '../politics/ring';
import { hasTech } from '../politics/tech';
import { fightStep } from '../politics/war';
import { trainOf } from '../siege/engines';
import type { Sim } from '../sim/sim';
import type { Army, Kingdom, Person, Settlement, Ship } from '../sim/state';
import { isDeepWater, walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { LEVY, portLevel } from './ports';
import { SHIPS, blockaded, cheb, freeShips, hold, pier, seaway, sendHome, waters } from './ships';

/**
 * Cruce de un ejército. La hueste camina hasta un puerto amigo de nivel 2 o más, sube de a tandas a las galeras, navega
 * y baja en una playa cerca de su objetivo. Si no entra toda, los barcos vuelven a buscar al resto.
 * Quien va a bordo tiene la posición de su barco y no pelea en tierra; si el barco se hunde, comparte su suerte.
 */
const PULL = 8, WAIT = 45;
const lab = (sim: Sim, x: number, y: number): number => sim.regions()[sim.idx(x, y)];
const friend = (sim: Sim, k: Kingdom, o: number): boolean => o === k.id || (!!k.rel[o]?.ally && !sim.atWar(k.id, o));
/** Puertos amigos que pueden embarcar tropa. */
const docks = (sim: Sim, k: Kingdom): Settlement[] => sim.livingSetts().filter((s) => friend(sim, k, s.kingdom) && portLevel(sim, s) >= LEVY && !blockaded(sim, s) && !!pier(sim, s));
const fit = (q: Ship): boolean => q.hp > SHIPS.galera.hp * 0.35;
export const cargo = (l: Ship[]): number => l.reduce((n, q) => n + SHIPS[q.kind].cap, 0);
/** Galeras con que un reino puede cruzar tropa desde esa tierra: hace falta un puerto que embarque y algún barco libre. */
export function lift(sim: Sim, k: Kingdom, reg: number): number {
  if (!hasTech(k, 'navegacion')) return 0; const l = docks(sim, k); if (!l.some((s) => lab(sim, s.x, s.y) === reg)) return 0; return cargo(l.flatMap((s) => freeShips(sim, s, 'galera')).filter(fit));
}
/** Playa de esa tierra y ese mar más cercana a un punto, fuera de las murallas. */
function beach(sim: Sim, x: number, y: number, reg: number, sea: number): { x: number; y: number; wx: number; wy: number } | null {
  const w = sim.w, W = waters(sim), town = sim.st.settlements.filter((s) => !s.dead && s.walls > 0 && cheb(s.x, s.y, x, y) < 40);
  for (let r = 0; r < 75; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : Math.max(1, 2 * r)) {
    const u = x + dx, v = y + dy; if (!inMap(w, u, v)) continue; const i = sim.idx(u, v); if (sim.regions()[i] !== reg || !walkable(w.biome[i]) || w.bld[i] || town.some((s) => inside(sim, s, { x: u, y: v }))) continue;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inMap(w, u + a, v + b) && W[sim.idx(u + a, v + b)] === sea) return { x: u, y: v, wx: u + a, wy: v + b };
  }
  return null;
}
/** Prepara el cruce de la hueste hacia un punto de otra tierra. Devuelve '' si quedó en marcha, o por qué no se puede. */
export function planCrossing(sim: Sim, a: Army, x: number, y: number): string {
  if (a.sea) return ''; const g = sim.person(a.general), k = sim.king(a.kingdom); if (!g || !k) return 'no hay quien mande'; const from = lab(sim, g.x, g.y), to = lab(sim, x, y); if (!from || !to || from === to) return 'no hay mar de por medio'; if (!hasTech(k, 'navegacion')) return 'el reino no conoce la navegación';
  const all = docks(sim, k), near = (s: Settlement) => cheb(s.x, s.y, g.x, g.y), here = all.filter((s) => lab(sim, s.x, s.y) === from).sort((p, q) => near(p) - near(q) || p.id - q.id)[0], home = all.filter((s) => lab(sim, s.x, s.y) === to).sort((p, q) => cheb(p.x, p.y, x, y) - cheb(q.x, q.y, x, y) || p.id - q.id)[0], base = sim.livingSetts(k.id).some((s) => lab(sim, s.x, s.y) === from);
  if (!here && base && a.state !== 'retirada') return 'ningún puerto propio de esta costa puede embarcar tropa'; const W = waters(sim), pool = all.flatMap((s) => freeShips(sim, s, 'galera')).filter(fit); if (!pool.length) return 'no hay galeras libres';
  for (const sea of new Set(pool.map((q) => W[sim.idx(q.x, q.y)]))) {
    const p0 = here && pier(sim, here), at = p0 ? { x: p0.lx, y: p0.ly, wx: p0.x, wy: p0.y } : beach(sim, g.x, g.y, from, sea); if (!at || W[sim.idx(at.wx, at.wy)] !== sea) continue;
    const p1 = home && a.state === 'retirada' ? pier(sim, home) : null, out = p1 && W[sim.idx(p1.x, p1.y)] === sea ? { x: p1.lx, y: p1.ly, wx: p1.x, wy: p1.y } : beach(sim, x, y, to, sea); if (!out) continue; const way = seaway(sim, at.wx, at.wy, out.wx, out.wy); if (!way) continue;
    const l: Ship[] = []; for (const q of pool.filter((o) => W[sim.idx(o.x, o.y)] === sea).sort((p, q) => cheb(p.x, p.y, at.wx, at.wy) - cheb(q.x, q.y, at.wx, at.wy) || p.id - q.id)) { if (l.length >= PULL || cargo(l) >= a.men.length) break; const r = seaway(sim, q.x, q.y, at.wx, at.wy); if (!r) continue; q.way = r; q.wi = 0; q.mp = 0; q.men = []; q.leg = r.length ? 'acude' : 'carga'; l.push(q); }
    if (!l.length) continue; hold(sim, a.id, l); for (const q of l) q.out = q.leg === 'acude';
    a.sea = { port: here?.id ?? 0, x: at.x, y: at.y, wx: at.wx, wy: at.wy, dx: out.x, dy: out.y, way, since: sim.tick, load: sim.tick, trips: 0, lost: 0 }; a.bat = null; a.battle = 0; for (const id of a.men) { const p = sim.person(id); if (p) p.path = null; }
    const n = l.length, dest = sim.livingSetts().filter((s) => lab(sim, s.x, s.y) === to).sort((p, q) => cheb(p.x, p.y, out.x, out.y) - cheb(q.x, q.y, out.x, out.y))[0]; tell(sim, a, `${here ? `Marchan al puerto de ${here.name}` : 'Van hacia la playa'} para embarcar en ${n} ${n === 1 ? 'galera' : 'galeras'}.`);
    sim.log('guerra', `Una hueste de ${k.name} ${here ? `se junta en el puerto de ${here.name}` : 'espera en la costa a sus barcos'} para cruzar el mar${dest ? ` hacia ${dest.name}` : ''}.`, 2, { x: at.x, y: at.y, set: here?.id, k: [k.id], who: [g.id] }); return '';
  }
  return 'no hay una ruta por mar';
}
export const convoy = (sim: Sim, a: Army): Ship[] => (sim.sailing.get(a.id) ?? []).filter((q) => q.leg);
/** Avanza un barco por su ruta. Verdadero si llegó. */
export function sail(sim: Sim, q: Ship, pace = SHIPS[q.kind].pace): boolean {
  const way = q.way ?? [], W = sim.w.w; q.mp = (q.mp ?? 0) + pace; q.out = true; while ((q.wi ?? 0) < way.length && q.mp >= 0.8) { q.mp -= 0.8; const i = way[q.wi!]; q.wi!++; q.x = i % W; q.y = (i / W) | 0; }
  if (q.men?.length) for (const id of q.men) { const p = sim.person(id); if (p) { p.x = q.x; p.y = q.y; } } if (q.gear) for (const m of sim.st.machines) if (q.gear.includes(m.id)) { m.x = q.x; m.y = q.y; } return (q.wi ?? 0) >= way.length;
}
/** Baja a tierra a la gente y las máquinas de un barco, cada cual en su casilla. */
function land(sim: Sim, a: Army, q: Ship): void {
  const c = a.sea!, w = sim.w, to = lab(sim, c.dx, c.dy), spots: number[] = []; for (let r = 0; r < 5 && spots.length < 24; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x += Math.abs(y) === r ? 1 : Math.max(1, 2 * r)) { const u = c.dx + x, v = c.dy + y; if (inMap(w, u, v) && lab(sim, u, v) === to && walkable(w.biome[sim.idx(u, v)])) spots.push(sim.idx(u, v)); }
  (q.men ?? []).forEach((id, n) => { const p = sim.person(id); if (!p) return; const i = spots[n % spots.length] ?? sim.idx(c.dx, c.dy); p.x = i % w.w; p.y = (i / w.w) | 0; p.path = null; p.charge = 0; }); for (const m of sim.st.machines) if (q.gear?.includes(m.id)) { m.x = c.dx; m.y = c.dy; m.work = Math.max(m.work, 6); m.crew = []; } q.men = []; q.gear = undefined; q.lx = c.dx; q.ly = c.dy;
}
/** Un día de cruce: cargar, navegar, desembarcar, volver por el resto. */
export function crossDay(sim: Sim, a: Army, k: Kingdom, men: Person[]): void {
  const c = a.sea!, to = lab(sim, c.dx, c.dy), l = convoy(sim, a), on = new Set<number>(); for (const q of l) { q.men = (q.men ?? []).filter((id) => { const p = sim.person(id); return !!p && !p.dead && p.army === a.id; }); for (const id of q.men) on.add(id); }
  const shore = men.filter((p) => !on.has(p.id) && lab(sim, p.x, p.y) !== to), prow = (p: Person) => (p.id === a.general ? 2 : sim.squad.get(p.id)?.role === 'marina' ? 1 : 0), done = men.length - on.size - shore.length;
  if (!l.length) { // Sin barcos no hay cruce: quien quedó en su tierra vuelve a casa y quien ya cruzó sigue la campaña.
    a.sea = null; a.since = sim.tick; if (done && shore.length && a.state !== 'retirada') { for (const p of shore) { p.army = 0; p.unit = 0; p.path = null; p.task = null; } tell(sim, a, `Sin barcos, ${shore.length} quedaron en la otra orilla.`); } else tell(sim, a, 'Se quedaron sin barcos para cruzar.'); return;
  }
  // En el primer barco van quien manda y la gente de cubierta: la playa hay que ganarla.
  shore.sort((p, q) => prow(q) - prow(p)); const dock = l.filter((q) => q.leg === 'carga'), cap = SHIPS.galera.cap;
  for (const q of dock) { const s = c.port ? sim.sett(c.port) : undefined; if (s && blockaded(sim, s)) continue; for (const p of shore) { if (q.men!.length >= cap) break; if (on.has(p.id) || cheb(p.x, p.y, c.x, c.y) > 1) continue; q.men!.push(p.id); on.add(p.id); p.x = q.x; p.y = q.y; p.path = null; p.charge = 0; } }
  const left = shore.filter((p) => !on.has(p.id)).length, late = sim.tick - c.load > WAIT;
  if (dock.length && (late || (!l.some((q) => q.leg === 'acude') && (!left || dock.every((q) => q.men!.length >= cap))))) {
    let n = 0; for (const q of dock) { if (!q.men!.length) { if (!left) sendHome(sim, q); continue; } if (!n) { const g = trainOf(sim, a).filter((m) => m.hp > 0 && cheb(m.x, m.y, c.x, c.y) < 25 && !l.some((o) => o.gear?.includes(m.id))); if (g.length) q.gear = g.map((m) => m.id); } n += q.men!.length; q.leg = 'ida'; q.way = c.way; q.wi = 0; q.mp = 0; }
    c.load = sim.tick; if (n) { c.trips++; tell(sim, a, `Zarpan con ${n} a bordo${left ? `; ${left} esperan el próximo viaje` : ''}.`); }
  }
  for (const q of l) {
    if (q.leg === 'acude' || q.leg === 'vuelta') { if (sail(sim, q)) { q.leg = 'carga'; q.out = false; c.load = sim.tick; } }
    else if (q.leg === 'ida' && sail(sim, q)) { const n = q.men!.length, first = !done && c.trips === 1; land(sim, a, q); if (first && !c.beached) { c.beached = true; const at = sim.sett(a.target); sim.log('guerra', a.state === 'retirada' ? `La hueste de ${k.name} vuelve a desembarcar en su tierra.` : `Tropas de ${k.name} desembarcan en la costa${at ? `, cerca de ${at.name}` : ''}.`, a.state === 'retirada' ? 1 : 3, { x: c.dx, y: c.dy, set: at?.id, k: [k.id, ...(at && a.state !== 'retirada' ? [at.kingdom] : [])], who: [a.general] }); } tell(sim, a, `Desembarcan ${n}.`); if (left) { q.leg = 'vuelta'; q.way = seaway(sim, q.x, q.y, c.wx, c.wy) ?? []; q.wi = 0; q.mp = 0; } else sendHome(sim, q); }
  }
  if (men.every((p) => lab(sim, p.x, p.y) === to)) { for (const q of convoy(sim, a)) sendHome(sim, q); a.sea = null; a.since = sim.tick; const g = sim.person(a.general); if (g) g.path = null; }
  else if (sim.tick - c.since > TPY * 1.5) { for (const q of convoy(sim, a)) if (!q.men?.length) sendHome(sim, q); if (!on.size) { a.sea = null; a.since = sim.tick; } }
}
/** El paso de un soldado durante el cruce. */
export function crossStep(sim: Sim, p: Person, a: Army): void {
  const c = a.sea!; if (isDeepWater(sim.w.biome[sim.idx(p.x, p.y)])) { p.path = null; return; } if (fightStep(sim, p, a.kingdom, 4)) return; if (lab(sim, p.x, p.y) === lab(sim, c.dx, c.dy) || cheb(p.x, p.y, c.x, c.y) <= 1) { p.path = null; return; }
  if (!p.path && !goTo(sim, p, c.x, c.y)) return; if (walk(sim, p, 0.8) < 0) p.path = null;
}
/** Tropa que se deshace del otro lado del mar: la recibe el pueblo más cercano que no esté en guerra con los suyos; si no hay, se entrega. */
export function maroon(sim: Sim, p: Person, k: Kingdom | undefined, home: Settlement | undefined): boolean {
  const here = lab(sim, p.x, p.y); if (!here || !home || here === lab(sim, home.x, home.y)) return false; const l = sim.livingSetts().filter((s) => lab(sim, s.x, s.y) === here).sort((a, b) => cheb(a.x, a.y, p.x, p.y) - cheb(b.x, b.y, p.x, p.y) || a.id - b.id), s = l.find((q) => !k || !sim.atWar(q.kingdom, k.id)) ?? l[0]; if (!s) return false;
  const foe = !!k && sim.atWar(s.kingdom, k.id); p.set = s.id; p.home = 0; p.path = null; p.task = null; p.office = ''; p.rank = 0; if (p.job !== 'gobernante') p.job = 'ninguno'; if (foe) { p.civ = 0; p.loyal = 20; } sim.bio(p, foe ? `Se entregó en ${s.name}: ningún barco vino a buscarlo.`.replace('buscarlo', p.sex ? 'buscarlo' : 'buscarla') : `Quedó del otro lado del mar y se instaló en ${s.name}.`); return true;
}
