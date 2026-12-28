import { hasBuilding } from '../economy/buildings';
import { wallLevel } from '../politics/defense';
import { openings, rim, trace } from '../politics/ring';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Settlement } from '../sim/state';
import { take } from '../economy/storage';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { ARIETE, BALISTA, CATAPULTA, ENGINES, TRABUQUETE, canMake, make } from './engines';

/** Las puertas y los tramos de la muralla se dañan por separado: por donde uno cede, se entra. */
export const gateHp = (lvl: number): number => [0, 130, 290, 480][lvl];
export const partHp = (lvl: number): number => [0, 170, 430, 760][lvl];
export const isGate = (s: Settlement, i: number): boolean => s.ring.g.includes(i);
export const fullHp = (s: Settlement, i: number): number => (isGate(s, i) ? gateHp : partHp)(wallLevel(s));
export const hpAt = (s: Settlement, i: number): number => s.holes.find((h) => h.i === i)?.hp ?? fullHp(s, i);
const WINDS = ['este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste', 'norte', 'noreste'];
export const wind = (sim: Sim, s: Settlement, i: number): string => WINDS[(Math.round((Math.atan2(((i / sim.w.w) | 0) - s.y, (i % sim.w.w) - s.x) / Math.PI) * 4) + 8) % 8];
export const partName = (sim: Sim, s: Settlement, i: number): string => (isGate(s, i) ? `la puerta del ${wind(sim, s, i)}` : `un lienzo del ${wind(sim, s, i)}`);

/** Traza lista para usar: se rehace una vez por mes y, si nunca se hizo, en el momento. */
export function ringNow(sim: Sim, s: Settlement): Settlement['ring'] { if (!s.ring.t.length && s.wallsMax > 0) trace(sim, s); return s.ring; }
/** La solidez de la muralla es la suma de sus tramos: lo que pierde o gana uno pesa en el total según cuántos sean. */
function share(s: Settlement, i: number, n: number): void { s.walls = Math.min(s.wallsMax, Math.max(1, s.walls + (n / fullHp(s, i) / Math.max(1, s.ring.t.length)) * s.wallsMax)); }
/** Vuelve a sumar los tramos. Cuando una ciudad cambia de manos conserva sus muros sanos y también sus brechas. */
export function tally(s: Settlement): void { if (!s.wallsMax) return; let lost = 0; for (const h of s.holes) lost += 1 - h.hp / fullHp(s, h.i); s.walls = Math.max(1, s.wallsMax * (1 - lost / Math.max(1, s.ring.t.length))); s.breached = s.holes.some((h) => h.hp <= 0); }
/** El tramo en pie más cercano a un punto; -1 si no hay. */
export function nearestPart(sim: Sim, s: Settlement, p: { x: number; y: number }): number { const W = sim.w.w, down = new Set(s.holes.filter((h) => h.hp <= 0).map((h) => h.i)); let b = -1, bd = 1e9; for (const i of ringNow(sim, s).t) { if (down.has(i)) continue; const d = Math.max(Math.abs((i % W) - p.x), Math.abs(((i / W) | 0) - p.y)); if (d < bd) { bd = d; b = i; } } return b; }
/** La plaza se rinde: abre todas las puertas y el resto del muro queda en pie. */
export function yieldGates(sim: Sim, s: Settlement): void { ringNow(sim, s); for (const g of s.ring.g) hitPart(sim, s, g, 1e9); if (!s.ring.g.length) { s.walls = 0; s.breached = true; } }
/** Daña un tramo. Devuelve true si en ese golpe se abrió la brecha. */
export function hitPart(sim: Sim, s: Settlement, i: number, dmg: number): boolean {
  if (s.walls <= 0 || dmg <= 0 || !s.ring.t.includes(i)) return false; let h = s.holes.find((q) => q.i === i); if (!h) s.holes.push((h = { i, hp: fullHp(s, i) })); if (h.hp <= 0) return false; share(s, i, -Math.min(h.hp, dmg)); h.hp = Math.max(0, h.hp - dmg); if (h.hp > 0) return false; if (s.holes.length === s.ring.t.length && s.holes.every((q) => q.hp <= 0)) s.walls = 0;
  sim.fx.push({ k: 'humo', x: i % sim.w.w, y: (i / sim.w.w) | 0 }); s.breached = true; return true;
}
/** Explosiones y catástrofes que dan sobre la muralla. */
export function blast(sim: Sim, x: number, y: number, r: number, dmg: number): void {
  for (const s of sim.livingSetts()) if (s.walls > 0 && Math.hypot(s.x - x, s.y - y) < r + s.radius + 14) for (const i of ringNow(sim, s).t) { const d = Math.hypot((i % sim.w.w) - x, ((i / sim.w.w) | 0) - y); if (d <= r) hitPart(sim, s, i, dmg * (1 - d / (r + 2))); }
}
/** Los sitiados apuntalan lo dañado y, si no hay enemigos encima, tapan la brecha con lo que tengan. */
export function shore(sim: Sim, s: Settlement, hands: number, foes: { x: number; y: number }[]): void {
  if (hands < 3 || sim.tick % 3 || !s.holes.length) return; const h = s.holes.filter((q) => q.hp > 0).sort((a, b) => a.hp - b.hp)[0];
  if (h) { const n = take(s, wallLevel(s) > 1 && s.stock[R.STONE] > 2 ? R.STONE : R.WOOD, Math.min(3, hands * 0.12)), top = fullHp(s, h.i) * 0.9; if (h.hp < top) { const was = h.hp; h.hp = Math.min(top, h.hp + n * 4); share(s, h.i, h.hp - was); } }
  const W = sim.w.w, gap = s.holes.find((q) => q.hp <= 0 && !foes.some((p) => Math.max(Math.abs(p.x - (q.i % W)), Math.abs(p.y - ((q.i / W) | 0))) <= 4)); if (!gap || hands < 6 || sim.tick % 9 || s.stock[R.WOOD] < 8) return;
  take(s, R.WOOD, 8); gap.hp = fullHp(s, gap.i) * 0.3; share(s, gap.i, gap.hp); sim.log('batalla', `Los defensores de ${s.name} tapan con maderas ${partName(sim, s, gap.i)}.`, 2, { set: s.id });
}
/** Un albañil descarga material: primero las brechas, después el resto del muro. */
export function mend(s: Settlement, n: number): void {
  const h = [...s.holes].sort((a, b) => a.hp - b.hp)[0]; if (h) { share(s, h.i, Math.min(n * 22, fullHp(s, h.i) - h.hp)); h.hp += n * 22; if (h.hp >= fullHp(s, h.i)) s.holes = s.holes.filter((q) => q !== h); } else s.walls = Math.min(s.wallsMax, s.walls + n * 7);
}

/** Lo de cada mes: volver a trazar la muralla y, si hay taller y peligro, montar una balista sobre una puerta. */
export function wallsMonth(sim: Sim, s: Settlement): void {
  if (s.wallsMax > 0 || s.ring.t.length) trace(sim, s); if (!s.wallsMax) s.holes = [];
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
export const breachText = (sim: Sim, s: Settlement): string[] => openings(sim, s).map((i) => partName(sim, s, i));
export const knowsForts = (sim: Sim, s: Settlement): boolean => hasTech(sim.king(s.kingdom), 'fortificacion');
