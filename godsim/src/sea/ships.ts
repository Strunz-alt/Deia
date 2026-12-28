import { hasBuilding, lacking, upgrade, working, buildingsOf, type Cost } from '../economy/buildings';
import { put, take } from '../economy/storage';
import { findPath, stride } from '../ai/path';
import { fullName, hurt } from '../entities/life';
import { hasTech } from '../politics/tech';
import { TPY } from '../core/calendar';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement, type Ship, type ShipKind } from '../sim/state';
import { isDeepWater } from '../world/biomes';
import { coastal, inMap } from '../world/world';
import { adopt, capOf, fund, countOf, portLevel, room, scrap } from './ports';
import { sail } from './crossing';
import { needs } from './demand';

/**
 * Barcos. Cada uno se arma en un astillero con madera, tablas y telas que alguien lleva hasta la grada,
 * tiene un puerto, se ocupa mientras viaja y puede hundirse. Sin barco libre nadie cruza el mar.
 */
export interface ShipDef { name: string; plural: string; fem: boolean; /** Personas que lleva. */ cap: number; hp: number; cost: Cost; need: number; tech: string; /** Costo por día de mar que cubre. */ pace: number; /** Mantenimiento de un mes. */ keep: Cost; /** Nivel de puerto que lo admite. */ port: number; desc: string }
export const SHIPS: Record<ShipKind, ShipDef> = {
  barca: { name: 'Barco pesquero', plural: 'pesqueros', fem: false, cap: 6, hp: 40, cost: [[R.WOOD, 14], [R.PLANKS, 6]], need: 45, tech: 'navegacion', pace: 1.2, keep: [[R.WOOD, 0.25]], port: 1, desc: 'Sale a los bancos de pesca cercanos a su puerto y vuelve con la captura.' },
  mercante: { name: 'Barco mercante', plural: 'mercantes', fem: false, cap: 24, hp: 90, cost: [[R.WOOD, 18], [R.PLANKS, 24], [R.CLOTH, 2]], need: 110, tech: 'navegacion', pace: 1.2, keep: [[R.WOOD, 0.45]], port: 1, desc: 'Lleva mercancías de puerto a puerto, más del doble que una caravana. También traslada colonos.' },
  galera: { name: 'Galera de guerra', plural: 'galeras', fem: true, cap: 36, hp: 170, cost: [[R.WOOD, 20], [R.PLANKS, 34], [R.CLOTH, 2], [R.INGOTS, 4]], need: 160, tech: 'armada', pace: 1.5, keep: [[R.WOOD, 0.8], [R.GOLD, 0.1]], port: 2, desc: 'Embiste, aborda, bloquea puertos y es la única que cruza ejércitos.' },
};
export const KINDS = Object.keys(SHIPS) as ShipKind[];
const NAMES = ['Gaviota', 'Aurora', 'Brava', 'Estrella', 'Tormenta', 'Fortuna', 'Marea', 'Golondrina', 'Esperanza', 'Loba', 'Sirena', 'Constancia', 'Centella', 'Peregrina', 'Alba', 'Audaz', 'Perla', 'Sombra', 'Victoria', 'Bruma'];
export const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Quién responde por el barco: la hueste, la expedición o flota, la partida, o la propia persona. */
export const holder = (p: Person): number => p.army || p.exp || (p.party > 0 ? p.party : 0) || p.id;
export const shipsOf = (sim: Sim, s: Settlement): Ship[] => sim.st.ships.filter((q) => q.set === s.id);
export const freeShips = (sim: Sim, s: Settlement, kind?: ShipKind): Ship[] => sim.st.ships.filter((q) => q.set === s.id && !q.use && !q.leg && (!kind || q.kind === kind));
export const blockaded = (sim: Sim, s: Settlement | undefined): boolean => !!s && s.sea.block > 0 && sim.tick - s.sea.block < 6;
/** Casilla de agua donde amarran los barcos y puerto que los atiende. */
export function pier(sim: Sim, s: Settlement): { x: number; y: number; lx: number; ly: number } | null {
  const b = hasBuilding(sim, s, 'puerto') ?? hasBuilding(sim, s, 'astillero'); if (!b) return null; const w = sim.w;
  for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = b.x + dx, y = b.y + dy; if (inMap(w, x, y) && isDeepWater(w.biome[sim.idx(x, y)])) return { x, y, lx: b.x, ly: b.y }; } return null;
}
/** Quien lo tenía deja de figurar como embarcado en el acto: si no, saldría al agua con un barco que ya no es suyo. */
export const free = (sim: Sim, q: Ship): void => { const l = sim.sailing.get(q.use)?.filter((o) => o !== q); if (l?.length) sim.sailing.set(q.use, l); else if (q.use) sim.sailing.delete(q.use); q.use = 0; };
/** Olvida el viaje. Se borran los campos en vez de vaciarlos: así la partida guardada queda idéntica a la que sigue en marcha. */
export function idle(q: Ship): void { delete q.leg; delete q.way; delete q.wi; delete q.mp; delete q.men; delete q.gear; }
export function dock(sim: Sim, q: Ship): void { free(sim, q); q.out = false; idle(q); const s = sim.sett(q.set), p = s && pier(sim, s); if (p) Object.assign(q, p); }
/** Echa un barco al agua si el puerto tiene amarra para él. */
export function launch(sim: Sim, s: Settlement, kind: ShipKind, quiet = false): Ship | null {
  if (room(sim, s, kind) <= 0) return null; const { rng } = sim, d = SHIPS[kind]; let name = rng.pick(NAMES); for (let i = 0; i < 6 && sim.st.ships.some((q) => q.name === name); i++) name = rng.pick(NAMES);
  const q: Ship = { id: sim.id(), kind, name, set: s.id, x: s.x, y: s.y, lx: s.x, ly: s.y, hp: d.hp, born: sim.tick, use: 0, out: false, trips: 0, gain: 0, fish: 0, wins: 0, idle: 0 }; sim.st.ships.push(q); dock(sim, q); s.sea.built++;
  if (!quiet) { const first = !sim.st.events.some((e) => e.set === s.id && e.s.startsWith(`${s.name} bota su primer`) && e.s.includes(d.name.toLowerCase())); if (first || kind === 'galera') sim.log('economia', `${s.name} bota ${first ? `su ${d.fem ? 'primera' : 'primer'} ` : d.fem ? 'una ' : 'un '}${d.name.toLowerCase()}, «${name}».`, first ? 2 : 1, { set: s.id, x: q.x, y: q.y }); } return q;
}
export const hold = (sim: Sim, id: number, l: Ship[]): Ship[] => { for (const q of l) { q.use = id; q.out = false; q.since = sim.tick; } sim.sailing.set(id, l); return l; };
export const capacity = (l: Ship[]): number => l.reduce((a, q) => a + SHIPS[q.kind].cap, 0);
/** Barcos civiles libres del reino en esa misma costa, del más grande al más chico. Las galeras son del ejército: no llevan colonos ni partidas. */
export function fleetAt(sim: Sim, k: Kingdom, reg: number): Ship[] {
  const R0 = sim.regions(), ok = new Set(sim.livingSetts(k.id).filter((s) => R0[sim.idx(s.x, s.y)] === reg && !blockaded(sim, s)).map((s) => s.id));
  return sim.st.ships.filter((q) => !q.use && !q.leg && q.kind !== 'galera' && ok.has(q.set)).sort((a, b) => SHIPS[b.kind].cap - SHIPS[a.kind].cap || a.id - b.id);
}
/** Aparta barcos para `n` personas a nombre de `id`. Null si no alcanzan. */
export function reserveShips(sim: Sim, id: number, l: Ship[], n: number): Ship[] | null { const out: Ship[] = []; let c = 0; for (const q of l) { if (c >= n) break; out.push(q); c += SHIPS[q.kind].cap; } return c >= n && out.length ? hold(sim, id, out) : null; }
/** ¿Tiene el reino con qué cruzar el mar? */
export const seaReach = (sim: Sim, k: Kingdom): boolean => hasTech(k, 'navegacion') && sim.st.ships.some((q) => sim.sett(q.set)?.kingdom === k.id);

/** Barcos con que cuenta alguien para salir al mar ahora: los que ya tiene, o uno libre de su puerto. */
export function board(sim: Sim, p: Person): Ship[] | null {
  const id = holder(p), have = sim.sailing.get(id); if (have?.length) return have; const st = sim.st; if (p.army) return null; // Los ejércitos cruzan con sea/crossing.ts.
  const from = p.party > 0 ? st.parties.find((a) => a.id === p.party)?.from : p.exp ? st.expeditions.find((e) => e.id === p.exp)?.from ?? st.fleets.find((f) => f.id === p.exp)?.from : p.set, s = sim.sett(from ?? 0), k = s && sim.king(s.kingdom); if (!s || !k || !hasTech(k, 'navegacion')) return null;
  const reg = sim.regions(), here = reg[sim.idx(p.x, p.y)]; if (here !== reg[sim.idx(s.x, s.y)]) return null;
  const n = p.party > 0 ? st.parties.find((a) => a.id === p.party)?.men.length ?? 1 : 1;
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
  if (!SHIPS[q.kind].fem) why = why.replace(/^(embestid|incendiad)a/, '$1o'); else why = why.replace(/^(hundid|podrid)o/, '$1a');
  const st = sim.st, d = SHIPS[q.kind], id = q.use, men = q.men ? q.men.map((o) => sim.person(o)).filter((p): p is Person => !!p && !p.dead) : id ? aboard(sim, id) : []; if (q.gear) for (const m of st.machines) if (q.gear.includes(m.id)) m.hp = -1; st.ships = st.ships.filter((o) => o !== q); const rest = (sim.sailing.get(id) ?? []).filter((o) => o !== q); if (id) sim.sailing.set(id, rest); const s = sim.sett(q.set); if (s) s.sea.lost++;
  const mates = q.men ? rest.filter((o) => o.men && o.out && cheb(o.x, o.y, q.x, q.y) <= 3) : []; let over = men.length - (q.men ? mates.reduce((n, o) => n + Math.max(0, SHIPS[o.kind].cap - o.men!.length), 0) : capacity(rest)), dead = 0; const { rng, w } = sim;
  for (const p of [...men].reverse()) {
    if (over <= 0) break; over--; let spot = -1; for (let r = 1; r < 9 && spot < 0; r++) for (let dy = -r; dy <= r && spot < 0; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) { const x = q.x + dx, y = q.y + dy; if (inMap(w, x, y) && sim.regions()[sim.idx(x, y)]) { spot = sim.idx(x, y); break; } }
    if (spot >= 0 && rng.chance(0.6)) { p.x = spot % w.w; p.y = (spot / w.w) | 0; p.path = null; if (p.carry >= 0) { p.carry = -1; p.carryN = 0; } p.bag = []; sim.bio(p, `Sobrevivió al naufragio de la «${q.name}».`); } else { hurt(sim, p, 9999, 'un naufragio'); dead++; }
  }
  // Los barcos que iban al lado recogen a los que entran.
  if (q.men) for (const p of men) if (!p.dead && isDeepWater(w.biome[sim.idx(p.x, p.y)])) { const o = mates.find((m) => m.men!.length < SHIPS[m.kind].cap); if (o) { o.men!.push(p.id); p.x = o.x; p.y = o.y; } }
  { const a = st.armies.find((o) => o.id === id); if (a) { a.morale -= 8 + dead * 0.4; if (a.sea) a.sea.lost += dead; } }
  sim.log('catastrofe', `Se hunde «${q.name}», ${d.name.toLowerCase()} de ${sim.setts.get(q.set)?.name ?? 'puerto olvidado'}, ${why}${dead ? `, y mueren ${dead} ${dead === 1 ? 'persona' : 'personas'}` : ''}.`, dead > 4 ? 3 : dead ? 2 : 1, { x: q.x, y: q.y, set: q.set });
}
/** Un barco sin nadie vuelve al puerto propio más cercano con amarra; si no hay ninguno, se pierde. */
function rehome(sim: Sim, q: Ship): void { const kid = sim.setts.get(q.set)?.kingdom ?? 0; if (adopt(sim, q, kid) && pier(sim, sim.sett(q.set)!)) return q.out ? sendHome(sim, q) : dock(sim, q); sink(sim, q, 'sin puerto ni tripulación'); }
/** Suelta el barco y lo manda a su puerto con sus marineros. Si no hay ruta, se lo da por amarrado. */
export function sendHome(sim: Sim, q: Ship): void {
  free(sim, q); delete q.men; delete q.gear; const s = sim.sett(q.set), p = s && pier(sim, s); if (!p) { if (adopt(sim, q, sim.setts.get(q.set)?.kingdom ?? 0) && pier(sim, sim.sett(q.set)!)) sendHome(sim, q); else sink(sim, q, 'sin puerto adonde volver'); return; }
  const r = isDeepWater(sim.w.biome[sim.idx(q.x, q.y)]) ? seaway(sim, q.x, q.y, p.x, p.y) : null; if (!r?.length) return dock(sim, q); q.leg = 'regreso'; q.way = r; q.wi = 0; q.mp = 0; q.out = true;
}
/** Mares separados: etiqueta de cada casilla de agua navegable. */
const SEAS = new WeakMap<Int32Array, Int32Array>();
export function waters(sim: Sim): Int32Array {
  const key = sim.regions(), c = SEAS.get(key); if (c) return c; const w = sim.w, W = w.w, N = W * w.h, out = new Int32Array(N), stack: number[] = []; let n = 0;
  for (let i = 0; i < N; i++) { if (out[i] || !isDeepWater(w.biome[i])) continue; out[i] = ++n; stack.push(i); while (stack.length) { const j = stack.pop()!, x = j % W, y = (j / W) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= W || v >= w.h) continue; const m = v * W + u; if (!out[m] && isDeepWater(w.biome[m])) { out[m] = n; stack.push(m); } } } }
  SEAS.set(key, out); return out;
}
/** Ruta sólo por agua entre dos casillas de agua. */
export function seaway(sim: Sim, x: number, y: number, u: number, v: number): number[] | null {
  if (x === u && y === v) return []; const W = waters(sim), a = W[sim.idx(x, y)]; if (!a || a !== W[sim.idx(u, v)]) return null; return findPath(sim.w, x, y, u, v, true, 1, 60000, (i) => (W[i] ? 0 : 1e6));
}
/** Paga un mes de mantenimiento. Sin madera sirven tablas; la paga de las galeras la completan la ciudad y el reino. */
function upkeep(sim: Sim, s: Settlement, keep: Cost): boolean {
  const k = sim.king(s.kingdom); let ok = true; for (const [r, n] of keep) { if (r === R.GOLD && k) fund(s, k, n); const alt = r === R.WOOD && s.stock[r] < n ? R.PLANKS : r, m = alt === r ? n : n * 0.5; if (s.stock[alt] < m) ok = false; else s.cons[alt] += take(s, alt, m); } return ok;
}
/** Un día en el mar: quién soltó su barco, qué le hizo el temporal y qué se repara. */
export function shipsDay(sim: Sim): void {
  const st = sim.st; if (!st.ships.length) return; const live = new Set<number>(); for (const a of st.armies) live.add(a.id); for (const e of st.expeditions) live.add(e.id); for (const f of st.fleets) live.add(f.id); for (const a of st.parties) live.add(a.id); const reg = sim.regions();
  for (const q of [...st.ships]) {
    const wet = (q.use > 0 || !!q.leg) && q.out;
    if (q.leg === 'regreso') { if (!sim.sett(q.set)) { rehome(sim, q); continue; } if (sail(sim, q)) dock(sim, q); }
    else if (q.leg) { if (!live.has(q.use)) { sendHome(sim, q); continue; } }
    else if (q.use) {
      if (!live.has(q.use)) {
        const p = sim.person(q.use); if (!p || p.dead || holder(p) !== q.use) { rehome(sim, q); continue; } const s = sim.sett(q.set), t = sim.sett(p.set), here = reg[sim.idx(p.x, p.y)];
        // Pisa tierra a mitad de camino, una lengua de costa o un islote: si su ruta vuelve al agua, el barco lo sigue.
        if (here && p.path?.some((i, n) => n >= p.pi && isDeepWater(sim.w.biome[i]))) continue;
        if (here && t && s !== t && here === reg[sim.idx(t.x, t.y)] && p.task?.k !== 'migrar') { sendHome(sim, q); continue; }
        if (here && s && here === reg[sim.idx(s.x, s.y)] && (q.out || !p.path) && !coasting(p)) { q.trips++; dock(sim, q); continue; }
      } else if (!q.out && sim.tick - (q.since ?? 0) > TPY * 2) { dock(sim, q); continue; }
    } else if (!sim.sett(q.set)) { rehome(sim, q); continue; }
    if (wet && isDeepWater(sim.w.biome[sim.idx(q.x, q.y)])) for (const t of st.storms) if ((t.kind === 'tormenta' || t.kind === 'tornado') && Math.hypot(t.x - q.x, t.y - q.y) < t.r && sim.rng.chance(0.25)) { q.hp -= t.kind === 'tornado' ? 22 : 7; break; }
    if (q.hp <= 0) { sink(sim, q, 'en un temporal'); continue; }
    if ((sim.tick + q.id) % 30 === 0) { const s = sim.sett(q.set), keep = SHIPS[q.kind].keep; if (s) { if (upkeep(sim, s, keep)) q.idle = 0; else if (++q.idle > 1) { q.hp -= SHIPS[q.kind].hp * 0.03; if (q.hp <= 0) { sink(sim, q, 'podrido por falta de mantenimiento'); continue; } } } }
    if (!q.use && !q.leg && (sim.tick + q.id) % 10 === 0) { const s = sim.sett(q.set), max = SHIPS[q.kind].hp; if (s && !blockaded(sim, s) && q.hp < max - 4 && s.stock[R.WOOD] > 3) { take(s, R.WOOD, 1); q.hp = Math.min(max, q.hp + 6 + 3 * portLevel(sim, s)); } }
  }
}

// ------------------------------------------------------------------ astillero
/** Mes del puerto: lo que sobra se muda o se desguaza, y el astillero pone una quilla si hay amarra y con qué. */
export function yardMonth(sim: Sim, s: Settlement, k: Kingdom): void {
  crowd(sim, s); const y = buildingsOf(sim, s, 'astillero').find((b) => b.lvl > 0); if (!y || working(y) || sim.tick - s.alarm < 20) return; s.sea.slip = '';
  if (s.sea.want && orderLock(sim, s, s.sea.want)) s.sea.want = ''; const list: ShipKind[] = s.sea.want ? [s.sea.want] : needs(sim, s, k).filter((n) => n.have < n.want && room(sim, s, n.kind) > 0).map((n) => n.kind); if (!list.length) return;
  // Se arma lo más urgente. Si falta material para eso, sólo se adelanta algo que no use lo mismo que se está juntando.
  const want = list.find((q, i) => !lacking(sim, s, SHIPS[q].cost).length && (i === 0 || list[0] !== 'galera')); if (!want) return; upgrade(sim, y, SHIPS[want].cost, SHIPS[want].need); s.sea.slip = want; if (s.sea.want === want) s.sea.want = '';
}
/** Un puerto que perdió nivel no conserva más barcos que los que admite. */
export function crowd(sim: Sim, s: Settlement): void { for (const kind of KINDS) { let n = countOf(sim, s, kind) - capOf(sim, s, kind); if (n <= 0) continue; for (const q of freeShips(sim, s, kind)) { if (n-- <= 0) break; const o = sim.livingSetts(s.kingdom).find((t) => t !== s && room(sim, t, kind) > 0 && pier(sim, t)); if (o) { q.set = o.id; sendHome(sim, q); } else scrap(sim, q, SHIPS[kind].cost, s); } } }
/** Ruta de un mercader de puerto a puerto: a pie hasta el muelle, por agua entre los dos y a pie hasta la plaza. */
export function voyage(sim: Sim, p: Person, from: Settlement, to: Settlement): boolean {
  const a = pier(sim, from), b = pier(sim, to); if (!a || !b) return false; const c = stride(p.sp), l = sim.sailing.get(p.id) ?? board(sim, p); if (!l?.length) return false;
  const go = findPath(sim.w, p.x, p.y, a.lx, a.ly, false, c, 12000), way = go && seaway(sim, a.x, a.y, b.x, b.y), end = way && findPath(sim.w, b.lx, b.ly, to.x, to.y, false, c, 12000); if (!go || !way || !end) return false;
  p.path = [...go, sim.idx(a.x, a.y), ...way, sim.idx(b.lx, b.ly), ...end]; p.pi = 0; return true;
}
/** Viaje de comercio por la costa, entre dos puertos de la misma tierra: el barco espera a que cierre el negocio. */
export const coasting = (p: Person): boolean => p.task?.k === 'comerciar' && !!p.task.sea;
/** Fin de una obra en la grada. */
export function shipReady(sim: Sim, s: Settlement): void { const kind = s.sea.slip; s.sea.slip = ''; if (kind && !launch(sim, s, kind)) for (const [r, n] of SHIPS[kind].cost) put(sim, s, r, n * 0.5, s.x, s.y, false); }
export const canPort = (sim: Sim, s: Settlement): boolean => coastal(sim.w, s.x, s.y, s.radius);
/** Por qué no se puede encargar un barco, o ''. */
export function orderLock(sim: Sim, s: Settlement, kind: ShipKind): string { const k = sim.king(s.kingdom); return !canPort(sim, s) ? `${s.name} no tiene costa.` : !hasTech(k, SHIPS[kind].tech) ? `El reino todavía no conoce ${SHIPS[kind].tech === 'armada' ? 'la guerra naval' : 'la navegación'}.` : !portLevel(sim, s) ? 'Falta un puerto.' : !hasBuilding(sim, s, 'astillero') ? 'Falta un astillero.' : portLevel(sim, s) < SHIPS[kind].port ? `Hace falta un puerto de nivel ${SHIPS[kind].port}.` : room(sim, s, kind) <= 0 ? `No queda amarra: este puerto admite ${capOf(sim, s, kind)}.` : ''; }
export const crewName = (p: Person | undefined): string => (p ? fullName(p) : 'nadie');
