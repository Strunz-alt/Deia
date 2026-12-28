import { hasBuilding } from '../economy/buildings';
import { wallLevel } from '../politics/defense';
import { openings, rim, trace } from '../politics/ring';
import { KINDS, kindOfLevel, made, unitsOf } from './forts';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Settlement } from '../sim/state';
import { take } from '../economy/storage';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { ARIETE, BALISTA, CATAPULTA, ENGINES, TRABUQUETE, canMake, make } from './engines';

/** Las puertas y los tramos de la muralla se dañan por separado: por donde uno cede, se entra. */
export const gateHp = (lvl: number): number => KINDS[kindOfLevel(lvl)].gate;
export const partHp = (lvl: number): number => KINDS[kindOfLevel(lvl)].part;
export const isGate = (s: Settlement, i: number): boolean => s.ring.g.includes(i);
const spots = new WeakMap<number[], Map<number, number>>();
/** Lugar de un tile en la lista de tramos; -1 si no es del recinto. */
export function partAt(s: Settlement, i: number): number { let m = spots.get(s.ring.t); if (!m) spots.set(s.ring.t, (m = new Map(s.ring.t.map((q, n) => [q, n])))); return m.get(i) ?? -1; }
/** De qué es un tramo (siege/forts.ts); 0 si todavía no se levantó. */
export const kindAt = (s: Settlement, i: number): number => s.ring.k[partAt(s, i)] ?? 0;
/** Cuánto resiste ese tramo frente a la gente y las máquinas, 0-3. */
export const levelAt = (s: Settlement, i: number): number => KINDS[kindAt(s, i)].lvl;
export const fullHp = (s: Settlement, i: number): number => KINDS[kindAt(s, i)][isGate(s, i) ? 'gate' : 'part'];
export const hpAt = (s: Settlement, i: number): number => s.holes.find((h) => h.i === i)?.hp ?? fullHp(s, i);
const WINDS = ['este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste', 'norte', 'noreste'];
export const wind = (sim: Sim, s: Settlement, i: number): string => WINDS[(Math.round((Math.atan2(((i / sim.w.w) | 0) - s.y, (i % sim.w.w) - s.x) / Math.PI) * 4) + 8) % 8];
export const partName = (sim: Sim, s: Settlement, i: number): string => (isGate(s, i) ? `la puerta del ${wind(sim, s, i)}` : `un lienzo del ${wind(sim, s, i)}`);

/** Traza lista para usar: se rehace una vez por mes y, si nunca se hizo, en el momento. */
export function ringNow(sim: Sim, s: Settlement): Settlement['ring'] { if (!s.ring.t.length && s.wallsMax > 0) trace(sim, s); return s.ring; }
/** Suma los tramos: la solidez del recinto es la de lo que está en pie sobre lo que haría falta para cerrarlo. */
export function tally(s: Settlement): void {
  const { t, k } = s.ring; if (!t.length) { s.walls = s.wallsMax = 0; s.breached = false; return; } const n = [0, 0, 0, 0, 0, 0], left = new Map(s.holes.map((h) => [h.i, h.hp])); let sum = 0, work = 0, up = false;
  for (let j = 0; j < t.length; j++) { n[k[j]]++; if (!k[j]) continue; const h = left.get(t[j]), v = h === undefined ? 1 : h / fullHp(s, t[j]); sum += v; if (made(k[j])) { work++; if (v > 0) up = true; } }
  if (!work) { s.walls = s.wallsMax = 0; s.breached = false; return; } let b = 1; for (let q = 1; q < 5; q++) if (n[q] >= n[b]) b = q;
  s.wallsMax = [0, 350, 900, 1700][KINDS[b].lvl]; s.walls = up ? Math.max(1, (s.wallsMax * sum) / t.length) : 0; s.breached = s.holes.some((h) => h.hp <= 0);
}
/** Lo que más hay en el recinto. */
export function mainKind(s: Settlement): number { const n = [0, 0, 0, 0, 0, 0]; for (const k of s.ring.k) n[k]++; let b = 0; for (let q = 1; q < 5; q++) if (n[q] && n[q] >= (b ? n[b] : 1)) b = q; return b; }
/** El tramo en pie más cercano a un punto; -1 si no hay. */
export function nearestPart(sim: Sim, s: Settlement, p: { x: number; y: number }): number { const W = sim.w.w, down = new Set(s.holes.filter((h) => h.hp <= 0).map((h) => h.i)); let b = -1, bd = 1e9; for (const i of ringNow(sim, s).t) { if (down.has(i)) continue; const d = Math.max(Math.abs((i % W) - p.x), Math.abs(((i / W) | 0) - p.y)); if (d < bd && kindAt(s, i)) { bd = d; b = i; } } return b; }
/** La plaza se rinde: abre todas las puertas y el resto del muro queda en pie. */
export function yieldGates(sim: Sim, s: Settlement): void { ringNow(sim, s); for (const g of s.ring.g) hitPart(sim, s, g, 1e9); if (!s.ring.g.length) { s.walls = 0; s.breached = true; } }
/** Daña un tramo. Devuelve true si en ese golpe se abrió la brecha. */
export function hitPart(sim: Sim, s: Settlement, i: number, dmg: number): boolean {
  if (s.walls <= 0 || dmg <= 0 || !kindAt(s, i)) return false; let h = s.holes.find((q) => q.i === i); if (!h) s.holes.push((h = { i, hp: fullHp(s, i) })); if (h.hp <= 0) return false; h.hp = Math.max(0, h.hp - dmg); tally(s); if (h.hp > 0) return false;
  sim.fx.push({ k: 'humo', x: i % sim.w.w, y: (i / sim.w.w) | 0 }); s.breached = true; return true;
}
/** Explosiones y catástrofes que dan sobre la muralla. */
export function blast(sim: Sim, x: number, y: number, r: number, dmg: number): void {
  for (const s of sim.livingSetts()) if (s.walls > 0 && Math.hypot(s.x - x, s.y - y) < r + s.radius + 14) for (const i of ringNow(sim, s).t) { const d = Math.hypot((i % sim.w.w) - x, ((i / sim.w.w) | 0) - y); if (d <= r) hitPart(sim, s, i, dmg * (1 - d / (r + 2))); }
}
/** Los sitiados apuntalan lo dañado y, si no hay enemigos encima, tapan la brecha con lo que tengan. */
export function shore(sim: Sim, s: Settlement, hands: number, foes: { x: number; y: number }[]): void {
  if (hands < 3 || sim.tick % 3 || !s.holes.length) return; const h = s.holes.filter((q) => q.hp > 0).sort((a, b) => a.hp - b.hp)[0];
  if (h) { const n = take(s, wallLevel(s) > 1 && s.stock[R.STONE] > 2 ? R.STONE : R.WOOD, Math.min(3, hands * 0.12)), top = fullHp(s, h.i) * 0.9; if (h.hp < top) { h.hp = Math.min(top, h.hp + n * 4); tally(s); } }
  const W = sim.w.w, gap = s.holes.find((q) => q.hp <= 0 && !foes.some((p) => Math.max(Math.abs(p.x - (q.i % W)), Math.abs(p.y - ((q.i / W) | 0))) <= 4)); if (!gap || hands < 6 || sim.tick % 9 || s.stock[R.WOOD] < 8) return;
  take(s, R.WOOD, 8); gap.hp = fullHp(s, gap.i) * 0.3; tally(s); sim.log('batalla', `Los defensores de ${s.name} tapan con maderas ${partName(sim, s, gap.i)}.`, 2, { set: s.id });
}
/** Un albañil descarga material en un tramo dañado; sin decir cuál, en el peor. Con el enemigo cerca sólo se apuntala. */
export function mend(s: Settlement, n: number, i = -1, calm = false): void {
  const h = i < 0 ? [...s.holes].sort((a, b) => a.hp - b.hp)[0] : s.holes.find((q) => q.i === i); if (!h) return; const top = fullHp(s, h.i); h.hp += calm ? (n / Math.max(0.6, unitsOf(kindAt(s, h.i)))) * top : n * 22; if (h.hp >= top) s.holes = s.holes.filter((q) => q !== h); tally(s);
}

/** Lo de cada mes: si hay taller y peligro, montar una balista sobre una puerta. La obra y el desgaste van en siege/fortify.ts. */
export function wallsMonth(sim: Sim, s: Settlement): void {
  if (s.wallsMax > 0 && !s.ring.t.length) trace(sim, s);
  for (const m of sim.st.machines) if (m.set === s.id && m.work > 0 && sim.tick - s.alarm > 14) m.work = Math.max(0, m.work - 6 - sim.mem(s.id).filter((p) => !p.dead && !p.army && (p.job === 'soldado' || p.job === 'guardia')).length);
  arsenalMonth(sim, s); const k = sim.king(s.kingdom); if (!k || turretLock(sim, s) || s.stock[R.PLANKS] < ENGINES[BALISTA].planks * 2.5) return; if (s.fort || (sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))) && sim.rng.chance(0.3))) turret(sim, s);
}
/** Cuántas máquinas de sitio caben listas en los talleres de una ciudad: depende de su tamaño y de que haya dónde armarlas. */
export const yardRoom = (sim: Sim, s: Settlement): number => (hasBuilding(sim, s, 'cuartel') || hasBuilding(sim, s, 'taller') ? Math.min(4, 1 + Math.floor(s.pop / 150)) : 0);
/** En guerra contra gente amurallada, las ciudades con tablones de sobra arman máquinas y las guardan para la próxima hueste. */
function arsenalMonth(sim: Sim, s: Settlement): void {
  const k = sim.king(s.kingdom), n = s.yard.reduce((a, b) => a + (b ?? 0), 0); if (!k || n >= yardRoom(sim, s) || s.hungry > 15 || sim.tick - s.alarm < 20) return;
  const foes = sim.st.wars.filter((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))).flatMap((w) => (w.a.includes(k.id) ? w.d : w.a)); if (!foes.length || !sim.livingSetts().some((t) => foes.includes(t.kingdom) && t.walls > 0)) return;
  const e = [TRABUQUETE, CATAPULTA, ARIETE].find((q) => canMake(k, q) && (q === ARIETE || (s.yard[ARIETE] ?? 0) > 0) && s.stock[R.PLANKS] >= ENGINES[q].planks * 1.5); if (!e || !sim.rng.chance(0.6)) return;
  take(s, R.PLANKS, ENGINES[e].planks); while (s.yard.length <= e) s.yard.push(0); s.yard[e]++; if (n === 0) sim.log('economia', `Los talleres de ${s.name} arman ${ENGINES[e].fem ? 'una' : 'un'} ${ENGINES[e].name.toLowerCase()} para la guerra.`, 1, { set: s.id });
}
export const turrets = (sim: Sim, s: Settlement) => sim.st.machines.filter((m) => m.set === s.id);
/** Por qué no se puede montar otra balista; '' si se puede. */
export function turretLock(sim: Sim, s: Settlement): string {
  const lvl = wallLevel(s); return lvl < 2 ? 'hace falta una muralla de piedra' : !canMake(sim.king(s.kingdom), BALISTA) ? 'el reino no conoce la ingeniería' : !hasBuilding(sim, s, 'cuartel') ? 'hace falta un cuartel' : turrets(sim, s).length >= lvl ? 'ya no entra otra en la muralla' : s.stock[R.PLANKS] < ENGINES[BALISTA].planks ? `faltan tablones: pide ${ENGINES[BALISTA].planks}` : '';
}
export function turret(sim: Sim, s: Settlement): void {
  if (turretLock(sim, s)) return; const W = sim.w.w, mine = turrets(sim, s), g = [...ringNow(sim, s).g].sort((a, b) => far(b) - far(a) || a - b)[0]; function far(i: number): number { return Math.min(99, ...mine.map((m) => Math.max(Math.abs(m.x - (i % W)), Math.abs(m.y - ((i / W) | 0))))); } if (g === undefined) return;
  take(s, R.PLANKS, ENGINES[BALISTA].planks); const x = g % W, y = (g / W) | 0, u = x + Math.sign(s.x - x), v = y + Math.sign(s.y - y), ok = inMap(sim.w, u, v) && walkable(sim.w.biome[sim.idx(u, v)]); make(sim, BALISTA, s.kingdom, ok ? u : x, ok ? v : y, { set: s.id, work: ENGINES[BALISTA].work });
  sim.log('economia', `${s.name} monta una balista junto a ${partName(sim, s, g)}.`, 1, { set: s.id, x, y });
}
/** Hacia dónde mira la defensa: la brecha o el tramo que están atacando, contados desde el centro. */
export const reachOf = (sim: Sim, s: Settlement, fx: number, fy: number): number => Math.max(2, rim(sim, s, fx, fy) - 1);
/** Por dónde se puede entrar, en pocas palabras: los pasos iguales van juntos. */
export function breachText(sim: Sim, s: Settlement): string[] { const n = new Map<string, number>(); for (const i of openings(sim, s)) { const t = partName(sim, s, i); n.set(t, (n.get(t) ?? 0) + 1); } const l = [...n].map(([t, c]) => (c > 1 ? `${c} ${/puerta/.test(t) ? 'puertas' : 'tramos'} del ${t.split(' del ')[1]}` : t)); return l; }
export const knowsForts = (sim: Sim, s: Settlement): boolean => hasTech(sim.king(s.kingdom), 'fortificacion');
