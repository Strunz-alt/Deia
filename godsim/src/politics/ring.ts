import type { Sim } from '../sim/sim';
import type { Person, Settlement } from '../sim/state';
import { inMap } from '../world/world';
import { B } from '../world/biomes';

/**
 * El recinto de una ciudad. La muralla corre por el límite de su territorio: lo que es suyo queda adentro.
 * Los campamentos lejanos son suyos pero quedan afuera. No se guarda aparte; sale de la capa de dueños, así que crece o se achica con la frontera.
 */
export const inside = (sim: Sim, s: Settlement, p: { x: number; y: number }): boolean => sim.w.owner[sim.idx(p.x, p.y)] === s.id && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= span(s);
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
/** Pasos abiertos al enemigo: puertas y lienzos rotos, y los tramos donde una torre de asedio tendió su puente. */
export function openings(sim: Sim, s: Settlement): number[] {
  if (s.walls <= 0) return []; const l: number[] = []; for (const h of s.holes) if (h.hp <= 0) l.push(h.i); for (const m of sim.st.machines) if (m.dock >= 0 && m.army && s.ring.t.includes(m.dock)) l.push(m.dock); return l;
}
/** La muralla cierra el paso por todos lados. */
export const sealed = (sim: Sim, s: Settlement): boolean => s.walls > 0 && !openings(sim, s).length;
/** ¿Este tile queda junto a un paso abierto? */
export function through(sim: Sim, s: Settlement, i: number): boolean { const W = sim.w.w, x = i % W, y = (i / W) | 0; return openings(sim, s).some((o) => Math.max(Math.abs((o % W) - x), Math.abs(((o / W) | 0) - y)) <= 1); }
/** Vuelve a trazar la muralla de una ciudad. Se guarda para que el juego siga igual después de cargar. */
export function trace(sim: Sim, s: Settlement): void {
  const r = s.wallsMax > 0 ? ringOf(sim, s) : undefined; s.ring = r ? { t: r.tiles, g: [...r.gates] } : { t: [], g: [] }; if (s.holes.length) { const at = new Set(s.ring.t); s.holes = s.holes.filter((h) => at.has(h.i)); } maps.delete(sim);
}
const maps = new WeakMap<Sim, Int32Array>();
/** Para cada tile, de qué ciudad es la pared que lo ocupa: id por dos, más uno si es puerta; 0 si no hay. */
export function wallMap(sim: Sim): Int32Array {
  let m = maps.get(sim); if (!m) { maps.set(sim, (m = new Int32Array(sim.w.w * sim.w.h))); for (const s of sim.st.settlements) if (!s.dead) { for (const i of s.ring.t) m[i] = s.id * 2; for (const i of s.ring.g) m[i] = s.id * 2 + 1; } } return m;
}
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
export interface Ring { tiles: number[]; /** Tramos con puerta: donde un camino cruza el límite y en los cuatro rumbos, si no hay otra cerca. */ gates: Set<number> }
/** Traza la muralla. Entre dos ciudades amuralladas del mismo reino no hace falta una pared. */
export function ringOf(sim: Sim, s: Settlement): Ring {
  const w = sim.w, r = span(s), tiles: number[] = [], gates = new Set<number>(), dry = (b: number) => b > B.RIVER, home = new Set([sim.idx(s.x, s.y)]);
  for (const i of home) for (const [a, b] of AROUND.slice(0, 4)) { const u = (i % w.w) + a, v = ((i / w.w) | 0) + b; if (inMap(w, u, v) && inside(sim, s, { x: u, y: v })) home.add(sim.idx(u, v)); }
  for (let y = Math.max(0, s.y - r); y <= Math.min(w.h - 1, s.y + r); y++) for (let x = Math.max(0, s.x - r); x <= Math.min(w.w - 1, s.x + r); x++) {
    const i = sim.idx(x, y); if (!home.has(i) || !dry(w.biome[i])) continue; let edge = false, road = false;
    for (const [a, b] of AROUND) { const u = x + a, v = y + b; if (!inMap(w, u, v)) continue; const j = sim.idx(u, v), o = w.owner[j]; if (home.has(j)) continue; const q = o ? sim.sett(o) : undefined; if (q && q.kingdom === s.kingdom && q.walls > 0) continue; edge = true; if ((!a || !b) && w.road[i] && w.road[j]) road = true; }
    if (!edge) continue; tiles.push(i); if (road && ![...gates].some((g) => Math.max(Math.abs((g % w.w) - x), Math.abs(((g / w.w) | 0) - y)) <= 2)) gates.add(i);
  }
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { let g = -1; for (const i of tiles) { const x = i % w.w, y = (i / w.w) | 0; if ((a ? y === s.y && Math.sign(x - s.x) === a : x === s.x && Math.sign(y - s.y) === b) && (g < 0 || Math.abs(x - s.x) + Math.abs(y - s.y) > Math.abs((g % w.w) - s.x) + Math.abs(((g / w.w) | 0) - s.y))) g = i; } if (g >= 0 && ![...gates].some((q) => Math.max(Math.abs((q % w.w) - (g % w.w)), Math.abs(((q / w.w) | 0) - ((g / w.w) | 0))) <= 6)) gates.add(g); }
  return { tiles, gates };
}
