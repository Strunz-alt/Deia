import { ROLE, baseRole } from './tables';
import type { Sim } from '../sim/sim';
import type { Army, Person } from '../sim/state';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';

/**
 * La hueste en marcha: una columna que va detrás del general por donde él pasó, unidad tras unidad y en filas parejas.
 * El rastro (`trail`) es parte del estado; los lugares se calculan una vez por día y no se guardan.
 */
type Spot = { x: number; y: number };
const KEEP = 48, ROW = 0.9, SPOTS = new WeakMap<Army, { t: number; m: Map<number, Spot> }>();
/** Cuántos van a la par: dos para una patrulla, hasta doce en una hueste grande. */
export const abreast = (n: number): number => Math.max(2, Math.min(12, Math.ceil(n / 14)));
/** Marchan formadas las huestes en camino y las que se retiran en orden. */
export const inColumn = (a: Army): boolean => !a.sea && !a.bat && (a.state === 'marcha' || a.state === 'golpe' || (a.state === 'retirada' && a.orderly));

/** Punto del rastro a `d` casillas detrás del general; si el rastro es corto, sigue derecho hacia atrás. */
function along(t: Spot[], d: number): Spot {
  for (let i = 0; i + 1 < t.length; i++) { const a = t[i], b = t[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y); if (d <= l) { const k = l ? d / l : 0; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; } d -= l; }
  const z = t[t.length - 1], y = t[Math.max(0, t.length - 4)], l = Math.hypot(z.x - y.x, z.y - y.y); return l ? { x: z.x + ((z.x - y.x) / l) * d, y: z.y + ((z.y - y.y) / l) * d } : { x: z.x - d, y: z.y };
}
/** Una hueste detenida varios días deja la columna y se junta alrededor de su general. */
const REST = 8, halted = (t: number[]): boolean => t.length >= REST && t.slice(-REST).every((i) => i === t[t.length - 1]);
/** Anota por dónde va el general. Es lo único que se guarda. */
export function trackDay(sim: Sim, a: Army, gen: Person): void {
  if (!inColumn(a)) { if (a.trail) delete a.trail; return; }
  const w = sim.w, now = sim.idx(gen.x, gen.y), t = (a.trail ??= []), last = t[t.length - 1]; if (halted(t) && last === now) return;
  if (last !== undefined && Math.max(Math.abs((last % w.w) - gen.x), Math.abs(((last / w.w) | 0) - gen.y)) > 4) t.length = 0; t.push(now); if (t.length > KEEP) t.splice(0, t.length - KEEP);
}
function lay(sim: Sim, a: Army): Map<number, Spot> {
  const w = sim.w, out = new Map<number, Spot>(), t = a.trail; if (!t?.length || !inColumn(a) || halted(t)) return out;
  const line: Spot[] = []; for (let i = t.length - 1; i >= 0; i--) line.push({ x: t[i] % w.w, y: (t[i] / w.w) | 0 });
  const end = line[line.length - 1], ok = (x: number, y: number) => { const X = Math.round(x), Y = Math.round(y), i = sim.idx(X, Y); return inMap(w, X, Y) && walkable(w.biome[i]) && !w.bld[i]; }, files = abreast(a.men.length), seen = new Set<number>([a.general]); let d = 1.2;
  const block = (ids: number[]) => { const l = ids.filter((id) => !seen.has(id) && sim.person(id)?.army === a.id && !sim.crews.has(id)); if (!l.length) return; for (const id of l) seen.add(id);
    for (let i = 0; i < l.length; i += files) { let c = along(line, d); if (!ok(c.x, c.y)) c = end; const f = along(line, Math.max(0, d - 2)), b = along(line, d + 2), q = Math.hypot(f.x - b.x, f.y - b.y) || 1, fx = (f.x - b.x) / q, fy = (f.y - b.y) / q, row = Math.min(files, l.length - i);
      for (let j = 0; j < row; j++) { const s = (j - (row - 1) / 2) * ROW, x = c.x - fy * s, y = c.y + fx * s; out.set(l[i + j], ok(x, y) ? { x, y } : c); }
      d += ROW; }
    d += 0.7; };
  // Quien explora va suelto y adelantado; después quien hostiga, la línea, los tiradores y al final obras y máquinas. Los jinetes cierran los costados.
  const mine = sim.st.units.filter((u) => u.army === a.id && !u.kind), h = line.length > 1 ? line[Math.min(3, line.length - 1)] : line[0], q = Math.hypot(line[0].x - h.x, line[0].y - h.y), fx = q ? (line[0].x - h.x) / q : 1, fy = q ? (line[0].y - h.y) / q : 0;
  for (const u of mine) if (baseRole(u.role) === 'exploradores') u.men.filter((id) => id !== a.general && sim.person(id)?.army === a.id).forEach((id, i, l) => { const s = (i - (l.length - 1) / 2) * 2.4, f = 4 + (i & 1) * 1.6, x = line[0].x + fx * f - fy * s, y = line[0].y + fy * f + fx * s; if (ok(x, y)) { seen.add(id); out.set(id, { x, y }); } });
  const side: number[] = []; for (const u of mine) if (ROLE[u.role]?.post === 'ala') side.push(...u.men.filter((id) => !seen.has(id) && sim.person(id)?.army === a.id && !sim.crews.has(id)));
  if (side.length < a.men.length * 0.6) side.forEach((id, i) => { const s = (i & 1 ? -1 : 1) * (files * ROW * 0.5 + 2 + ((i >> 1) % 2) * 1.3), c = along(line, 1.5 + (i >> 2) * 1.5), n = along(line, Math.max(0, (i >> 2) * 1.5)), l = Math.hypot(n.x - c.x, n.y - c.y) || 1, x = c.x - ((n.y - c.y) / l) * s, y = c.y + ((n.x - c.x) / l) * s; if (ok(x, y)) { seen.add(id); out.set(id, { x, y }); } });
  for (const post of ['van', 'ala', 'linea', 'atras']) for (const u of mine) if ((ROLE[u.role]?.post ?? 'linea') === post) block(u.men); block(a.men); return out;
}
/** Lugar de alguien en la columna, si va en una. Se reparte con la primera consulta de cada día. */
export function berth(sim: Sim, a: Army, id: number): Spot | undefined { let c = SPOTS.get(a); if (!c || c.t !== sim.tick) SPOTS.set(a, (c = { t: sim.tick, m: lay(sim, a) })); return c.m.get(id); }
/** Lo mismo para quien sólo mira: usa lo ya repartido y no calcula nada, así dibujar no puede cambiar la historia. */
export const berthSeen = (a: Army, id: number): Spot | undefined => SPOTS.get(a)?.m.get(id);
