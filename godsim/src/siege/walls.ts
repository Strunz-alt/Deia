import { hasBuilding } from '../economy/buildings';
import { wallLevel } from '../politics/defense';
import { openings, rim, trace } from '../politics/ring';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, type Settlement } from '../sim/state';
import { take } from '../economy/storage';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { BALISTA, ENGINES, canMake, make } from './engines';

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
/** Daña un tramo. Devuelve true si en ese golpe se abrió la brecha. */
export function hitPart(sim: Sim, s: Settlement, i: number, dmg: number): boolean {
  if (s.walls <= 0) return false; let h = s.holes.find((q) => q.i === i); if (!h) s.holes.push((h = { i, hp: fullHp(s, i) })); if (h.hp <= 0) return false; h.hp = Math.max(0, h.hp - dmg); if (h.hp > 0) return false;
  sim.fx.push({ k: 'humo', x: i % sim.w.w, y: (i / sim.w.w) | 0 }); s.breached = true; return true;
}
/** Explosiones y catástrofes que dan sobre la muralla. */
export function blast(sim: Sim, x: number, y: number, r: number, dmg: number): void {
  for (const s of sim.livingSetts()) if (s.walls > 0 && Math.hypot(s.x - x, s.y - y) < r + s.radius + 14) for (const i of ringNow(sim, s).t) { const d = Math.hypot((i % sim.w.w) - x, ((i / sim.w.w) | 0) - y); if (d <= r) hitPart(sim, s, i, dmg * (1 - d / (r + 2))); }
}
/** Los sitiados apuntalan lo dañado y, si no hay enemigos encima, tapan la brecha con lo que tengan. */
export function shore(sim: Sim, s: Settlement, hands: number, foes: { x: number; y: number }[]): void {
  if (hands < 3 || sim.tick % 3 || !s.holes.length) return; const h = s.holes.filter((q) => q.hp > 0).sort((a, b) => a.hp - b.hp)[0];
  if (h) { const n = take(s, R.WOOD, Math.min(3, hands * 0.12)), top = fullHp(s, h.i) * 0.9; if (h.hp < top) h.hp = Math.min(top, h.hp + n * 3); }
  const W = sim.w.w, gap = s.holes.find((q) => q.hp <= 0 && !foes.some((p) => Math.max(Math.abs(p.x - (q.i % W)), Math.abs(p.y - ((q.i / W) | 0))) <= 4)); if (!gap || hands < 6 || sim.tick % 9 || s.stock[R.WOOD] < 8) return;
  take(s, R.WOOD, 8); gap.hp = fullHp(s, gap.i) * 0.3; sim.log('batalla', `Los defensores de ${s.name} tapan con maderas ${partName(sim, s, gap.i)}.`, 2, { set: s.id });
}
/** Un albañil descarga material: primero las brechas, después el resto del muro. */
export function mend(s: Settlement, n: number): void {
  const h = [...s.holes].sort((a, b) => a.hp - b.hp)[0]; if (h) { h.hp += n * 22; if (h.hp >= fullHp(s, h.i)) s.holes = s.holes.filter((q) => q !== h); } s.walls = Math.min(s.wallsMax, s.walls + n * 7);
}

/** Lo de cada mes: volver a trazar la muralla y, si hay taller y peligro, montar una balista sobre una puerta. */
export function wallsMonth(sim: Sim, s: Settlement): void {
  if (s.wallsMax > 0 || s.ring.t.length) trace(sim, s); if (!s.wallsMax) s.holes = [];
  for (const m of sim.st.machines) if (m.set === s.id && m.work > 0 && sim.tick - s.alarm > 14) m.work = Math.max(0, m.work - 6 - sim.mem(s.id).filter((p) => !p.dead && !p.army && (p.job === 'soldado' || p.job === 'guardia')).length);
  const k = sim.king(s.kingdom); if (!k || turretLock(sim, s) || s.stock[R.PLANKS] < ENGINES[BALISTA].planks * 2.5) return; if (s.fort || (sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))) && sim.rng.chance(0.3))) turret(sim, s);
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
