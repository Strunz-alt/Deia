import { buildingsOf, hasBuilding, lacking, upgrade, working, type Cost } from '../economy/buildings';
import { take } from '../economy/storage';
import { fullName, hurt } from '../entities/life';
import { hasTech } from '../politics/tech';
import { TPY } from '../core/calendar';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement, type Ship, type ShipKind } from '../sim/state';
import { isDeepWater } from '../world/biomes';
import { coastal, inMap } from '../world/world';

/**
 * Barcos. Cada uno se arma en un astillero con madera, tablas y telas que alguien lleva hasta la grada,
 * tiene un puerto, se ocupa mientras viaja y puede hundirse. Sin barco libre nadie cruza el mar.
 */
export interface ShipDef { name: string; plural: string; fem: boolean; /** Personas que lleva. */ cap: number; hp: number; cost: Cost; need: number; tech: string; desc: string }
export const SHIPS: Record<ShipKind, ShipDef> = {
  barca: { name: 'Barca', plural: 'barcas', fem: true, cap: 6, hp: 40, cost: [[R.WOOD, 14], [R.PLANKS, 6]], need: 45, tech: 'navegacion', desc: 'Pesca mar adentro y lleva hasta seis personas.' },
  mercante: { name: 'Barco mercante', plural: 'mercantes', fem: false, cap: 24, hp: 90, cost: [[R.WOOD, 18], [R.PLANKS, 24], [R.CLOTH, 2]], need: 110, tech: 'navegacion', desc: 'Carga más del doble que una caravana y traslada colonos y tropa.' },
  galera: { name: 'Galera de guerra', plural: 'galeras', fem: true, cap: 30, hp: 170, cost: [[R.WOOD, 20], [R.PLANKS, 34], [R.CLOTH, 2], [R.INGOTS, 4]], need: 160, tech: 'armada', desc: 'Embiste, aborda, bloquea puertos y escolta desembarcos.' },
};
export const KINDS = Object.keys(SHIPS) as ShipKind[];
const NAMES = ['Gaviota', 'Aurora', 'Brava', 'Estrella', 'Tormenta', 'Fortuna', 'Marea', 'Golondrina', 'Esperanza', 'Loba', 'Sirena', 'Constancia', 'Centella', 'Peregrina', 'Alba', 'Audaz', 'Perla', 'Sombra', 'Victoria', 'Bruma'];
export const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Quién responde por el barco: la hueste, la expedición o flota, la partida, o la propia persona. */
export const holder = (p: Person): number => p.army || p.exp || (p.party > 0 ? p.party : 0) || p.id;
export const shipsOf = (sim: Sim, s: Settlement): Ship[] => sim.st.ships.filter((q) => q.set === s.id);
export const freeShips = (sim: Sim, s: Settlement, kind?: ShipKind): Ship[] => sim.st.ships.filter((q) => q.set === s.id && !q.use && (!kind || q.kind === kind));
export const blockaded = (sim: Sim, s: Settlement | undefined): boolean => !!s && s.sea.block > 0 && sim.tick - s.sea.block < 6;
/** Casilla de agua donde amarran los barcos y puerto que los atiende. */
export function pier(sim: Sim, s: Settlement): { x: number; y: number; lx: number; ly: number } | null {
  const b = hasBuilding(sim, s, 'puerto') ?? hasBuilding(sim, s, 'astillero'); if (!b) return null; const w = sim.w;
  for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = b.x + dx, y = b.y + dy; if (inMap(w, x, y) && isDeepWater(w.biome[sim.idx(x, y)])) return { x, y, lx: b.x, ly: b.y }; } return null;
}
/** Quien lo tenía deja de figurar como embarcado en el acto: si no, saldría al agua con un barco que ya no es suyo. */
const free = (sim: Sim, q: Ship): void => { const l = sim.sailing.get(q.use)?.filter((o) => o !== q); if (l?.length) sim.sailing.set(q.use, l); else if (q.use) sim.sailing.delete(q.use); q.use = 0; };
function dock(sim: Sim, q: Ship): void { free(sim, q); q.out = false; const s = sim.sett(q.set), p = s && pier(sim, s); if (p) Object.assign(q, p); }
export function launch(sim: Sim, s: Settlement, kind: ShipKind, quiet = false): Ship {
  const { rng } = sim, d = SHIPS[kind]; let name = rng.pick(NAMES); for (let i = 0; i < 6 && sim.st.ships.some((q) => q.name === name); i++) name = rng.pick(NAMES);
  const q: Ship = { id: sim.id(), kind, name, set: s.id, x: s.x, y: s.y, lx: s.x, ly: s.y, hp: d.hp, born: sim.tick, use: 0, out: false }; sim.st.ships.push(q); dock(sim, q); s.sea.built++;
  if (!quiet) { const first = !sim.st.events.some((e) => e.set === s.id && e.s.startsWith(`${s.name} bota su primer`) && e.s.includes(d.name.toLowerCase())); if (first || kind === 'galera') sim.log('economia', `${s.name} bota ${first ? `su ${d.fem ? 'primera' : 'primer'} ` : d.fem ? 'una ' : 'un '}${d.name.toLowerCase()}, «${name}».`, first ? 2 : 1, { set: s.id, x: q.x, y: q.y }); } return q;
}
const hold = (sim: Sim, id: number, l: Ship[]): Ship[] => { for (const q of l) { q.use = id; q.out = false; q.since = sim.tick; } sim.sailing.set(id, l); return l; };
export const capacity = (l: Ship[]): number => l.reduce((a, q) => a + SHIPS[q.kind].cap, 0);
/** Barcos libres del reino en esa misma costa, del más grande al más chico. */
export function fleetAt(sim: Sim, k: Kingdom, reg: number): Ship[] {
  const R0 = sim.regions(), ok = new Set(sim.livingSetts(k.id).filter((s) => R0[sim.idx(s.x, s.y)] === reg && !blockaded(sim, s)).map((s) => s.id));
  return sim.st.ships.filter((q) => !q.use && ok.has(q.set)).sort((a, b) => SHIPS[b.kind].cap - SHIPS[a.kind].cap || a.id - b.id);
}
/** Aparta barcos para `n` personas a nombre de `id`. Null si no alcanzan. */
export function reserveShips(sim: Sim, id: number, l: Ship[], n: number): Ship[] | null { const out: Ship[] = []; let c = 0; for (const q of l) { if (c >= n) break; out.push(q); c += SHIPS[q.kind].cap; } return c >= n && out.length ? hold(sim, id, out) : null; }
/** ¿Tiene el reino con qué cruzar el mar? */
export const seaReach = (sim: Sim, k: Kingdom): boolean => hasTech(k, 'navegacion') && sim.st.ships.some((q) => sim.sett(q.set)?.kingdom === k.id);

/** Barcos con que cuenta alguien para salir al mar ahora: los que ya tiene, o uno libre de su puerto. */
export function board(sim: Sim, p: Person): Ship[] | null {
  const id = holder(p), have = sim.sailing.get(id); if (have?.length) return have; const st = sim.st;
  const from = p.army ? st.armies.find((a) => a.id === p.army)?.from : p.party > 0 ? st.parties.find((a) => a.id === p.party)?.from : p.exp ? st.expeditions.find((e) => e.id === p.exp)?.from ?? st.fleets.find((f) => f.id === p.exp)?.from : p.set, s = sim.sett(from ?? 0), k = s && sim.king(s.kingdom); if (!s || !k || !hasTech(k, 'navegacion')) return null;
  const reg = sim.regions(), here = reg[sim.idx(p.x, p.y)]; if (here !== reg[sim.idx(s.x, s.y)]) return null;
  const n = p.army ? st.armies.find((a) => a.id === p.army)?.men.length ?? 1 : p.party > 0 ? st.parties.find((a) => a.id === p.party)?.men.length ?? 1 : 1;
  if (n > 1) return reserveShips(sim, id, fleetAt(sim, k, here), n); if (blockaded(sim, s)) return null;
  const pref: ShipKind[] = p.task?.k === 'comerciar' || p.job === 'comerciante' ? ['mercante', 'barca'] : ['barca', 'mercante']; for (const kind of pref) { const q = freeShips(sim, s, kind)[0]; if (q) return hold(sim, id, [q]); } return null;
}
/** Lo llama cada paso: el barco va con quien navega y espera donde desembarcó. */
export function shipStep(sim: Sim, p: Person, from: number, to: number): void {
  const wet = isDeepWater(sim.w.biome[to]), was = isDeepWater(sim.w.biome[from]); if (!wet && !was) return; const l = sim.sailing.get(holder(p)); if (!l) return; const W = sim.w.w;
  for (const q of l) { if (wet) { q.x = to % W; q.y = (to / W) | 0; q.out = true; } else { q.x = from % W; q.y = (from / W) | 0; q.lx = to % W; q.ly = (to / W) | 0; } }
}
const aboard = (sim: Sim, id: number): Person[] => sim.st.people.filter((p) => !p.dead && holder(p) === id && isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]));
/** El barco se va a pique. Quien no entra en los demás nada hasta la costa, si está cerca, o se ahoga. */
export function sink(sim: Sim, q: Ship, why: string): void {
  const st = sim.st, d = SHIPS[q.kind], id = q.use, men = id ? aboard(sim, id) : []; st.ships = st.ships.filter((o) => o !== q); const rest = (sim.sailing.get(id) ?? []).filter((o) => o !== q); if (id) sim.sailing.set(id, rest); const s = sim.sett(q.set); if (s) s.sea.lost++;
  let over = men.length - capacity(rest), dead = 0; const { rng, w } = sim;
  for (const p of [...men].reverse()) {
    if (over <= 0) break; over--; let spot = -1; for (let r = 1; r < 9 && spot < 0; r++) for (let dy = -r; dy <= r && spot < 0; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) { const x = q.x + dx, y = q.y + dy; if (inMap(w, x, y) && sim.regions()[sim.idx(x, y)]) { spot = sim.idx(x, y); break; } }
    if (spot >= 0 && rng.chance(0.6)) { p.x = spot % w.w; p.y = (spot / w.w) | 0; p.path = null; if (p.carry >= 0) { p.carry = -1; p.carryN = 0; } p.bag = []; sim.bio(p, `Sobrevivió al naufragio de la «${q.name}».`); } else { hurt(sim, p, 9999, 'un naufragio'); dead++; }
  }
  sim.log('catastrofe', `Se hunde «${q.name}», ${d.name.toLowerCase()} de ${sim.setts.get(q.set)?.name ?? 'puerto olvidado'}, ${why}${dead ? `, y mueren ${dead} ${dead === 1 ? 'persona' : 'personas'}` : ''}.`, dead > 4 ? 3 : dead ? 2 : 1, { x: q.x, y: q.y, set: q.set });
}
/** Un barco sin nadie vuelve al puerto propio más cercano; si no hay ninguno, se pierde. */
function rehome(sim: Sim, q: Ship): void {
  const home = sim.sett(q.set); if (home && pier(sim, home)) return dock(sim, q); const kid = sim.setts.get(q.set)?.kingdom; let b: Settlement | null = null, bd = 60;
  for (const s of sim.livingSetts(kid)) { const d = cheb(s.x, s.y, q.x, q.y); if (d < bd && pier(sim, s)) { bd = d; b = s; } } if (b) { q.set = b.id; dock(sim, q); } else sink(sim, q, 'sin puerto ni tripulación');
}
/** Un día en el mar: quién soltó su barco, qué le hizo el temporal y qué se repara. */
export function shipsDay(sim: Sim): void {
  const st = sim.st; if (!st.ships.length) return; const live = new Set<number>(); for (const a of st.armies) live.add(a.id); for (const e of st.expeditions) live.add(e.id); for (const f of st.fleets) live.add(f.id); for (const a of st.parties) live.add(a.id); const reg = sim.regions();
  for (const q of [...st.ships]) {
    const wet = q.use > 0 && q.out;
    if (q.use) {
      if (!live.has(q.use)) {
        const p = sim.person(q.use); if (!p || p.dead || holder(p) !== q.use) { rehome(sim, q); continue; } const s = sim.sett(q.set), t = sim.sett(p.set), here = reg[sim.idx(p.x, p.y)];
        // Pisa tierra a mitad de camino, una lengua de costa o un islote: si su ruta vuelve al agua, el barco lo sigue.
        if (here && p.path?.some((i, n) => n >= p.pi && isDeepWater(sim.w.biome[i]))) continue;
        if (here && t && s !== t && here === reg[sim.idx(t.x, t.y)] && p.task?.k !== 'migrar') { q.set = t.id; if (pier(sim, t)) dock(sim, q); else free(sim, q); continue; }
        if (here && s && here === reg[sim.idx(s.x, s.y)] && (q.out || !p.path)) { dock(sim, q); continue; }
      } else if (!q.out && sim.tick - (q.since ?? 0) > TPY * 2) { dock(sim, q); continue; }
    } else if (!sim.sett(q.set)) { rehome(sim, q); continue; }
    if (wet && isDeepWater(sim.w.biome[sim.idx(q.x, q.y)])) for (const t of st.storms) if ((t.kind === 'tormenta' || t.kind === 'tornado') && Math.hypot(t.x - q.x, t.y - q.y) < t.r && sim.rng.chance(0.25)) { q.hp -= t.kind === 'tornado' ? 22 : 7; break; }
    if (q.hp <= 0) { sink(sim, q, 'en un temporal'); continue; }
    if (!q.use && (sim.tick + q.id) % 10 === 0) { const s = sim.sett(q.set), max = SHIPS[q.kind].hp; if (s && !blockaded(sim, s)) { if (sim.rng.chance(0.3)) q.hp--; if (q.hp < max - 4 && s.stock[R.WOOD] > 24) { take(s, R.WOOD, 1); q.hp = Math.min(max, q.hp + 8); } } }
  }
}

// ------------------------------------------------------------------ astillero
/** Qué barcos necesita un puerto hoy: los que piden sus pescadores, sus comerciantes y la guerra. */
export function wanted(sim: Sim, s: Settlement, k: Kingdom): [ShipKind, number, number][] {
  const l = shipsOf(sim, s), n = (t: ShipKind) => l.filter((q) => q.kind === t).length, reg = sim.regions(), here = reg[sim.idx(s.x, s.y)], over = sim.livingSetts().filter((t) => reg[sim.idx(t.x, t.y)] !== here && Math.hypot(t.x - s.x, t.y - s.y) < 110);
  const war = sim.st.wars.some((w) => !w.end && [...w.a, ...w.d].includes(k.id)), foes = sim.st.ships.some((q) => q.kind === 'galera' && sim.sett(q.set)?.kingdom !== k.id), P = s.pop;
  return [['barca', n('barca'), Math.min(8, 1 + Math.ceil((s.jobs.pescador ?? 0) * 0.6))], ['mercante', n('mercante'), P < 34 ? 0 : 1 + Math.min(3, Math.floor((s.jobs.comerciante ?? 0) / 3) + (over.length ? 1 : 0))], ['galera', n('galera'), !hasTech(k, 'armada') || P < 60 ? 0 : (over.some((t) => t.kingdom !== k.id) || foes ? 1 : 0) + (war ? 2 : 0) + (s.fort ? 1 : 0)]];
}
/** Mes del astillero: pone una quilla si el pueblo tiene con qué. */
export function yardMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  const y = buildingsOf(sim, s, 'astillero').find((b) => b.lvl > 0); if (!y || working(y) || sim.tick - s.alarm < 20) return; s.sea.slip = '';
  const want = s.sea.want && hasTech(k, SHIPS[s.sea.want].tech) ? s.sea.want : wanted(sim, s, k).filter(([, a, b]) => a < b).sort((a, b) => a[1] / a[2] - b[1] / b[2])[0]?.[0]; if (!want) return;
  const d = SHIPS[want]; if (lacking(sim, s, d.cost).length) return; upgrade(sim, y, d.cost, d.need); s.sea.slip = want; if (s.sea.want === want) s.sea.want = '';
}
/** Fin de una obra en la grada. */
export function shipReady(sim: Sim, s: Settlement): void { const kind = s.sea.slip; s.sea.slip = ''; if (kind) launch(sim, s, kind); }
export const canPort = (sim: Sim, s: Settlement): boolean => coastal(sim.w, s.x, s.y, s.radius);
/** Por qué no se puede encargar un barco, o ''. */
export function orderLock(sim: Sim, s: Settlement, kind: ShipKind): string { const k = sim.king(s.kingdom); return !canPort(sim, s) ? `${s.name} no tiene costa.` : !hasTech(k, SHIPS[kind].tech) ? `El reino todavía no conoce ${SHIPS[kind].tech === 'armada' ? 'la guerra naval' : 'la navegación'}.` : !hasBuilding(sim, s, 'astillero') ? 'Falta un astillero.' : ''; }
export const crewName = (p: Person | undefined): string => (p ? fullName(p) : 'nadie');
