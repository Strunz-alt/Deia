import type { Sim } from '../sim/sim';
import type { Person, Ring, Settlement } from '../sim/state';
import { inMap, type WorldData } from '../world/world';
import { B, isWater } from '../world/biomes';
import { RISCO, kindOfLevel } from '../siege/forts';

/**
 * El recinto de una ciudad. La traza se decide una vez, al empezar la obra, por el límite que tenía entonces la ciudad: lo que crezca
 * después queda afuera, como arrabal, hasta que se levante un recinto mayor. Sin muro en pie, la ciudad es todo lo suyo salvo los campamentos lejanos.
 */
export const inside = (sim: Sim, s: Settlement, p: { x: number; y: number }): boolean => { const i = sim.idx(p.x, p.y); return sim.w.owner[i] === s.id && (s.walls > 0 && s.ring.a.length ? layers(sim).a[i] === s.id : Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= span(s)); };
/** Pasos en línea recta que faltan hasta el límite de la ciudad; 0 si ya está adentro. */
export function gap(sim: Sim, s: Settlement, p: { x: number; y: number }): number {
  let { x, y } = p, n = 0; while (!inside(sim, s, { x, y }) && (x !== s.x || y !== s.y)) { x += Math.sign(s.x - x); y += Math.sign(s.y - y); n++; } return n;
}
/** Distancia del centro al último tile propio en una dirección. */
export function rim(sim: Sim, s: Settlement, fx: number, fy: number): number {
  let far = 0; for (let d = 1; d <= Math.max(s.radius, s.reach ?? 0) + 2; d++) { const x = Math.round(s.x + fx * d), y = Math.round(s.y + fy * d); if (inMap(sim.w, x, y) && inside(sim, s, { x, y })) far = d; } return far;
}
/** Hasta dónde llega la ciudad, contada desde el centro. */
export const span = (s: Settlement): number => Math.max(s.radius, s.reach ?? 0) + 2;

/** ¿Una muralla enemiga cierra este tile a la gente de un reino? */
export function shut(sim: Sim, kid: number, i: number): Settlement | undefined { const o = sim.w.owner[i]; if (!o) return undefined; const s = sim.sett(o); return s && s.walls > 0 && s.kingdom !== kid && inside(sim, s, { x: i % sim.w.w, y: (i / sim.w.w) | 0 }) && sim.atWar(s.kingdom, kid) ? s : undefined; }
const side = (sim: Sim, p: Person): number => (p.army ? sim.st.armies.find((a) => a.id === p.army)?.kingdom ?? 0 : 0);
/** Un soldado no puede cruzar una muralla enemiga en pie, salvo por una brecha. Si ya estaba adentro, se mueve y puede salir. */
export function barred(sim: Sim, p: Person, i: number): Settlement | undefined {
  if (!p.army || !sim.w.owner[i]) return undefined; const s = sim.sett(sim.w.owner[i]); if (!s || s.walls <= 0) return undefined; const kid = side(sim, p), c = kid ? shut(sim, kid, i) : undefined; return c && !inside(sim, c, p) && !through(sim, c, i) ? c : undefined;
}

// ------------------------------------------------------------------ puertas y brechas
/** Pasos abiertos al enemigo: tramos sin levantar, puertas y lienzos rotos, y los tramos donde una torre de asedio tendió su puente. */
export function openings(sim: Sim, s: Settlement): number[] {
  if (s.walls <= 0) return []; const l: number[] = []; for (const h of s.holes) if (h.hp <= 0) l.push(h.i); for (let n = 0; n < s.ring.t.length; n++) if (!s.ring.k[n]) l.push(s.ring.t[n]); for (const m of sim.st.machines) if (m.dock >= 0 && m.army && s.ring.t.includes(m.dock)) l.push(m.dock); return l;
}
/** La muralla cierra el paso por todos lados. */
export const sealed = (sim: Sim, s: Settlement): boolean => s.walls > 0 && !openings(sim, s).length;
/** ¿Este tile queda junto a un paso abierto? */
export function through(sim: Sim, s: Settlement, i: number): boolean { const W = sim.w.w, x = i % W, y = (i / W) | 0; return openings(sim, s).some((o) => Math.max(Math.abs((o % W) - x), Math.abs(((o / W) | 0) - y)) <= 1); }
/** Traza el recinto entero, ya levantado, de la clase que corresponde a la solidez que tiene la ciudad. Es lo que hacen la mano divina y las partidas viejas; una obra normal va por tramos. */
export function trace(sim: Sim, s: Settlement): void {
  s.ring = s.wallsMax > 0 ? layout(sim, s) : { t: [], g: [], k: [], y: [], a: [] }; const k = kindOfLevel(s.wallsMax >= 1700 ? 3 : s.wallsMax >= 900 ? 2 : 1); s.ring.k = s.ring.k.map((q) => q || k);
  if (s.holes.length) { const at = new Set(s.ring.t); s.holes = s.holes.filter((h) => at.has(h.i)); } redraw(sim);
}
/** Traza nueva sin levantar: sólo cierran los riscos. Con `max`, encierra nada más que el corazón de la ciudad. */
export function layout(sim: Sim, s: Settlement, max = 0): Ring { const r = ringOf(sim, s, max); return { t: r.tiles, g: [...r.gates], k: r.tiles.map((i) => (sim.w.biome[i] >= B.MOUNTAIN && sim.w.biome[i] <= B.PEAK ? RISCO : 0)), y: r.tiles.map(() => sim.tick), a: runs(homeOf(sim.w, s, max)) }; }
interface Layers { /** De qué ciudad es la pared de cada tile: id por dos, más uno si es puerta. */ m: Int32Array; /** Qué ciudad encierra cada tile. */ a: Int32Array; /** Tiles que ocupa un muro, una traza en obra o una ruina. */ busy: Uint8Array }
const maps = new WeakMap<Sim, Layers>();
/** Hay que llamarla cada vez que cambia un recinto. */
export const redraw = (sim: Sim): void => { maps.delete(sim); };
function layers(sim: Sim): Layers {
  let q = maps.get(sim); if (q) return q; const n = sim.w.w * sim.w.h; maps.set(sim, (q = { m: new Int32Array(n), a: new Int32Array(n), busy: new Uint8Array(n) }));
  for (const s of sim.st.settlements) {
    if (s.dead) continue; const r = s.ring, live = s.def.st === 'obra' || s.def.st === 'pausada'; for (let j = 0; j < r.t.length; j++) { if (r.k[j]) q.m[r.t[j]] = s.id * 2; if (r.k[j] || live) q.busy[r.t[j]] = 1; } for (const i of r.g) if (q.m[i]) q.m[i] = s.id * 2 + 1;
    for (let j = 0; j < r.a.length; j += 2) q.a.fill(s.id, r.a[j], r.a[j] + r.a[j + 1]); if (s.def.plan) for (const i of s.def.plan.t) q.busy[i] = 1; for (const o of s.def.old) q.busy[o.i] = 1;
  } return q;
}
/** Para cada tile, de qué ciudad es la pared que lo ocupa: id por dos, más uno si es puerta; 0 si no hay. */
export const wallMap = (sim: Sim): Int32Array => layers(sim).m;
/** ¿Lo ocupa un muro, su traza o sus ruinas? Ahí no se construye ni se siembra. */
export const walledTile = (sim: Sim, i: number): boolean => layers(sim).busy[i] > 0;
/** ¿Queda dentro del recinto trazado, esté o no en pie? */
export const enclosed = (sim: Sim, s: Settlement, i: number): boolean => layers(sim).a[i] === s.id;
const AROUND_WALL = 40;
/**
 * Costo extra de cada tile al planear un camino. La gente entra y sale por las puertas; las enemigas están cerradas, y a una ciudad
 * sitiada se entra por la brecha. De paso, una columna rodea las ciudades enemigas que no son su destino.
 */
export function hedge(sim: Sim, p: Person, goal: number): (i: number) => number {
  const kid = side(sim, p), { owner } = sim.w, aim = owner[goal], m = wallMap(sim), war = kid > 0 && sim.st.wars.some((w) => !w.end && (w.a.includes(kid) || w.d.includes(kid))), seen = new Map<number, { up: boolean; foe: boolean; open: Set<number> }>(), W = sim.w.w;
  const look = (id: number) => { let v = seen.get(id); if (!v) { const s = sim.sett(id), up = !!s && s.walls > 0, open = new Set<number>(); if (up) for (const o of openings(sim, s!)) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) open.add(o + a + b * W); seen.set(id, (v = { up, foe: war && !!s && sim.atWar(s.kingdom, kid), open })); } return v; };
  return (i) => {
    let c = 0; const v = m[i]; if (v && i !== goal) { const q = look(v >> 1); if (q.up && !q.open.has(i) && (q.foe ? q.open.size > 0 || v >> 1 !== aim : !(v & 1))) c = AROUND_WALL; }
    if (war && !c) { const o = owner[i]; if (o && o !== aim) { const q = look(o); if (q.up && q.foe && shut(sim, kid, i)) c = 6; } } return c;
  };
}

/** Con las diagonales, la pared no deja huecos en las esquinas. */
const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
/** Lo que la ciudad encierra: sus tiles, unidos por tierra o agua propia con la plaza. */
export function homeOf(w: WorldData, s: Settlement, max = 0): Set<number> {
  const home = new Set([s.y * w.w + s.x]), far = max || span(s);
  for (const i of home) for (const [a, b] of AROUND.slice(0, 4)) { const u = (i % w.w) + a, v = ((i / w.w) | 0) + b; if (inMap(w, u, v) && w.owner[v * w.w + u] === s.id && Math.max(Math.abs(u - s.x), Math.abs(v - s.y)) <= far && !(max && Math.abs(u - s.x) === far && Math.abs(v - s.y) === far)) home.add(v * w.w + u); } return home;
}
/** Un conjunto de tiles como pares [desde, cuántos]. */
export function runs(l: Set<number>): number[] { const o: number[] = []; for (const i of [...l].sort((a, b) => a - b)) if (o.length && o[o.length - 2] + o[o.length - 1] === i) o[o.length - 1]++; else o.push(i, 1); return o; }
export interface Track { tiles: number[]; /** Tramos con puerta: donde un camino cruza el límite y en los cuatro rumbos, si no hay otra cerca. */ gates: Set<number> }
/** Por dónde corre el muro: la orilla de lo que encierra. */
export function ringOf(sim: Sim, s: Settlement, max = 0): Track {
  const w = sim.w, r = span(s), tiles: number[] = [], gates = new Set<number>(), dry = (b: number) => !isWater(b), home = homeOf(w, s, max);
  for (let y = Math.max(0, s.y - r); y <= Math.min(w.h - 1, s.y + r); y++) for (let x = Math.max(0, s.x - r); x <= Math.min(w.w - 1, s.x + r); x++) {
    const i = sim.idx(x, y); if (!home.has(i) || !dry(w.biome[i])) continue; let edge = false, road = false;
    for (const [a, b] of AROUND) { const u = x + a, v = y + b; if (!inMap(w, u, v)) continue; const j = sim.idx(u, v); if (home.has(j)) continue; edge = true; if ((!a || !b) && w.road[i] && w.road[j]) road = true; }
    if (!edge) continue; tiles.push(i); if (road && ![...gates].some((g) => Math.max(Math.abs((g % w.w) - x), Math.abs(((g / w.w) | 0) - y)) <= 2)) gates.add(i);
  }
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { let g = -1; for (const i of tiles) { const x = i % w.w, y = (i / w.w) | 0; if ((a ? y === s.y && Math.sign(x - s.x) === a : x === s.x && Math.sign(y - s.y) === b) && (g < 0 || Math.abs(x - s.x) + Math.abs(y - s.y) > Math.abs((g % w.w) - s.x) + Math.abs(((g / w.w) | 0) - s.y))) g = i; } if (g >= 0 && ![...gates].some((q) => Math.max(Math.abs((q % w.w) - (g % w.w)), Math.abs(((q / w.w) | 0) - ((g / w.w) | 0))) <= 6)) gates.add(g); }
  return { tiles, gates };
}
