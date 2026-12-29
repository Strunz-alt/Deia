import { ANIMALS } from '../entities/species';
import type { Sim } from '../sim/sim';
import { R, type Building, type Person, type Settlement } from '../sim/state';
import { B, BIOMES, isDeepWater, isWater, walkable } from '../world/biomes';
import { ORE, inMap } from '../world/world';
import { CAMP_CAP, buildingsOf, planCamp } from './buildings';
import { full } from './storage';

/** Recurso que da cada mineral y viceversa. */
export const ORE_RES = [-1, R.STONE, R.IRON, R.COAL, R.GOLD, R.COPPER, R.TIN, R.CLAY, -1];
export const RES_ORE: Record<number, number> = { [R.STONE]: ORE.STONE, [R.IRON]: ORE.IRON, [R.COAL]: ORE.COAL, [R.GOLD]: ORE.GOLD, [R.COPPER]: ORE.COPPER, [R.TIN]: ORE.TIN, [R.CLAY]: ORE.CLAY };
/** Un árbol vale la pena desde este tamaño. */
const RIPE_TREE = 100, KEEP = 110;
/** Hasta dónde se trabaja saliendo a diario desde el pueblo; más allá hace falta un campamento. */
export const reach = (s: Settlement) => s.radius + 9;
export const cheb = (w: number, i: number, x: number, y: number) => Math.max(Math.abs((i % w) - x), Math.abs(((i / w) | 0) - y));

/** ¿Es tierra de alguien con quien se está en guerra, o ajena? 2 prohibido, 1 riesgoso, 0 libre. */
export function riskAt(sim: Sim, s: Settlement, i: number): number {
  const own = sim.w.owner[i], k = own && own !== s.id ? sim.setts.get(own)?.kingdom ?? 0 : 0;
  if (k && k !== s.kingdom) return sim.atWar(k, s.kingdom) ? 2 : 1;
  let r = 0; const x = i % sim.w.w, y = (i / sim.w.w) | 0;
  if (cheb(sim.w.w, i, s.x, s.y) > s.radius) sim.agrid.near(x, y, 5, (a) => { if (a.hp > 0 && !a.owner && ANIMALS[a.sp].dmg >= 14) { r = 1; return true; } });
  return r;
}

/** Orilla desde la que se pesca un tile de agua: el propio río, o la costa vecina. */
export function bankOf(sim: Sim, i: number, land = 0): number {
  const w = sim.w; if (walkable(w.biome[i])) return land && sim.regions()[i] !== land ? -1 : i;
  const x = i % w.w, y = (i / w.w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(w, x + dx, y + dy)) { const j = i + dy * w.w + dx; if (walkable(w.biome[j]) && !w.flood[j] && (!land || sim.regions()[j] === land)) return j; } return -1;
}

/**
 * Relevamiento mensual: una sola búsqueda por pueblo, en anillos crecientes, que todos sus
 * trabajadores comparten. Los minerales sólo entran si están a la vista del pueblo o si
 * algún explorador los encontró.
 */
export function survey(sim: Sim, s: Settlement): void {
  const w = sim.w, reg = sim.regions(), home = reg[sim.idx(s.x, s.y)], near: Settlement['near'] = { trees: [], berries: [], fish: [] }, seen = new Set(s.ores), sight = s.radius + 4, max = Math.min(s.radius + 9, 64);
  const boats = buildingsOf(sim, s, 'puerto').filter((b) => b.lvl);
  const keep = Math.max(KEEP, s.pop >> 1);
  for (let r = 1; r <= max; r++) {
    if (r > sight && near.trees.length >= keep && near.berries.length >= keep && near.fish.length >= keep) break;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) {
      const x = s.x + dx, y = s.y + dy; if (!inMap(w, x, y)) continue; const i = sim.idx(x, y);
      if (isWater(w.biome[i]) && near.fish.length < keep && w.fish[i] > 24) { if (reg[i] === home || bankOf(sim, i, home) >= 0 || boats.some((b) => cheb(w.w, i, b.x, b.y) <= 9)) near.fish.push(i); }
      if (reg[i] !== home || w.bld[i] || w.flood[i]) continue;
      if (r <= sight && w.oreN[i] && !seen.has(i)) { seen.add(i); s.ores.push(i); }
      if (w.crop[i]) continue; const own = w.owner[i]; if (own && own !== s.id && sim.setts.get(own)?.kingdom !== s.kingdom) continue;
      if (w.trees[i] >= RIPE_TREE && near.trees.length < keep) near.trees.push(i); if (w.berry[i] >= 40 && w.rad[i] < 40 && near.berries.length < keep) near.berries.push(i);
    }
  }
  s.near = near;
  s.ores = s.ores.filter((i) => w.oreN[i] > 0 && ORE_RES[w.ore[i]] >= 0 && !w.bld[i]); const lots = 260 + s.pop / 10; if (s.ores.length > lots) { s.ores.sort((a, b) => cheb(w.w, a, s.x, s.y) - cheb(w.w, b, s.x, s.y) || a - b); s.ores.length = Math.floor(lots); }
}
/** Lo que un explorador ve desde donde está. */
export function discover(sim: Sim, s: Settlement, x: number, y: number): number {
  const w = sim.w, reg = sim.regions(), home = reg[sim.idx(s.x, s.y)]; let n = 0;
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { if (!inMap(w, x + dx, y + dy)) continue; const i = sim.idx(x + dx, y + dy); if (w.oreN[i] && reg[i] === home && !s.ores.includes(i)) { s.ores.push(i); n++; } }
  return n;
}

const camps = (sim: Sim, s: Settlement) => buildingsOf(sim, s, 'campamento').filter((b) => b.lvl);
export const campLoad = (b: Building) => b.inv.reduce((a, n) => a + n, 0);
/** Elige entre candidatos el mejor por cercanía, sin pisar objetivos ajenos. */
function best(sim: Sim, list: number[], p: Person, s: Settlement, ok: (i: number) => boolean, slots: number, camp?: Building): number {
  const w = sim.w, far = s.radius > 20 ? 0.3 : 0.7; let b = -1, bd = 1e9; const hx = camp?.x ?? s.x, hy = camp?.y ?? s.y;
  for (const i of list) { const near = cheb(w.w, i, p.x, p.y) + cheb(w.w, i, hx, hy) * far + BIOMES[w.biome[i]].cost * 1.5; if (near >= bd || !ok(i) || w.fire[i] || w.flood[i] || w.bld[i]) continue; const c = sim.claimed(i); if (c >= slots) continue; const d = near + c * 5 + ((i * 7 + p.id) % 5) * 0.6; if (d < bd) { bd = d; b = i; } }
  return b;
}
function around(sim: Sim, b: Building, r: number, ok: (i: number) => boolean): number[] {
  const out: number[] = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inMap(sim.w, b.x + dx, b.y + dy)) { const i = sim.idx(b.x + dx, b.y + dy); if (sim.regions()[i] && ok(i)) out.push(i); } return out;
}
const tree = (sim: Sim) => (i: number) => sim.w.trees[i] >= RIPE_TREE && !sim.w.crop[i];
export function findTree(sim: Sim, s: Settlement, p: Person): number {
  const ok = tree(sim); let i = best(sim, s.near.trees, p, s, ok, 1); if (i >= 0) return i;
  for (const b of camps(sim, s)) if (b.res === R.WOOD && campLoad(b) < CAMP_CAP && b.id !== s.escort) { i = best(sim, around(sim, b, 7, ok), p, s, ok, 1, b); if (i >= 0) return i; } return -1;
}
export function findBush(sim: Sim, s: Settlement, p: Person): number { return best(sim, s.near.berries, p, s, (i) => sim.w.berry[i] >= 30 && !sim.w.crop[i], 1); }
export function findShoal(sim: Sim, s: Settlement, p: Person): number { return best(sim, s.near.fish, p, s, (i) => sim.w.fish[i] > 24, 1); }
/** Yacimiento conocido de un recurso, a distancia de jornada o junto a un campamento. */
export function findOre(sim: Sim, s: Settlement, res: number, p?: Person): number {
  const w = sim.w, ore = RES_ORE[res], far = reach(s), cs = camps(sim, s).filter((b) => b.res === res && b.id !== s.escort && campLoad(b) < CAMP_CAP), ok = (i: number) => w.ore[i] === ore && w.oreN[i] > 0 && riskAt(sim, s, i) < 2;
  const list = s.ores.filter((i) => w.ore[i] === ore && (cheb(w.w, i, s.x, s.y) <= far || cs.some((b) => cheb(w.w, i, b.x, b.y) <= 5)));
  if (!p) return list.find(ok) ?? -1; const q = best(sim, list, p, s, ok, 3); return q;
}
export const knows = (sim: Sim, s: Settlement, res: number) => s.ores.some((i) => ORE_RES[sim.w.ore[i]] === res);

/** Campamento donde dejar una carga: sólo si está bastante más cerca que el pueblo y le queda lugar. */
export function campFor(sim: Sim, s: Settlement, p: Person, r: number): Building | undefined {
  let bst: Building | undefined, bd = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)) * 0.6;
  for (const b of camps(sim, s)) { if (b.res !== r || campLoad(b) >= CAMP_CAP) continue; const d = Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y)); if (d < bd) { bd = d; bst = b; } } return bst;
}
/** Campamento con carga suficiente para que valga la pena ir con la carretilla. */
export function campToEmpty(sim: Sim, s: Settlement): Building | undefined {
  let b: Building | undefined, bn = 14; for (const c of camps(sim, s)) { if (c.id === s.escort || sim.claimed(sim.idx(c.x, c.y)) > 1) continue; const n = campLoad(c), r = c.res; if (n > bn && !full(s, r)) { bn = n; b = c; } } return b;
}

/** Distancia a la veta conocida más cercana de un recurso. */
export const oreDistance = (sim: Sim, s: Settlement, res: number): number => { let d = 999; for (const i of s.ores) if (ORE_RES[sim.w.ore[i]] === res) d = Math.min(d, cheb(sim.w.w, i, s.x, s.y)); return d; };
/**
 * Cuando una fuente falta cerca pero se conoce otra más lejos, abre un puesto de extracción.
 * Devuelve true si comenzó la obra.
 */
export function outpost(sim: Sim, s: Settlement, res: number): boolean {
  const w = sim.w, all = buildingsOf(sim, s, 'campamento'); if (all.length >= 1 + Math.floor(s.pop / 70) + (res === R.WOOD && !all.some((b) => b.res === res) ? 1 : 0) || all.some((b) => b.res === res && b.lvl === 0)) return false;
  const reg = sim.regions(), home = reg[sim.idx(s.x, s.y)], lim = 34; let bi = -1, bs = 0;
  const value = (i: number): number => {
    if (reg[i] !== home || w.bld[i] || w.biome[i] === B.RIVER || isDeepWater(w.biome[i]) || w.flood[i] || w.crop[i]) return 0; const own = w.owner[i]; if (own && own !== s.id) return 0;
    let v = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { if (!inMap(w, (i % w.w) + dx, ((i / w.w) | 0) + dy)) continue; const j = i + dy * w.w + dx; if (res === R.WOOD ? w.trees[j] >= RIPE_TREE : w.ore[j] === RES_ORE[res] && w.oreN[j]) v += res === R.WOOD ? 1 : w.oreN[j] / 40; }
    return v < 6 ? 0 : v * 2 + 40 - cheb(w.w, i, s.x, s.y) * 1.4 - riskAt(sim, s, i) * 15 - BIOMES[w.biome[i]].cost * 2;
  };
  const tryAt = (i: number) => { const d = cheb(w.w, i, s.x, s.y); if (d < Math.max(12, s.radius) || d > lim + s.radius || all.some((b) => b.res === res && cheb(w.w, i, b.x, b.y) < 8)) return; const v = value(i); if (v > bs) { bs = v; bi = i; } };
  if (res === R.WOOD) for (let k = 0; k < 60; k++) { const x = s.x + sim.rng.range(-lim - s.radius, lim + s.radius), y = s.y + sim.rng.range(-lim - s.radius, lim + s.radius); if (inMap(w, x, y)) tryAt(sim.idx(x, y)); }
  else for (const i of s.ores) if (ORE_RES[w.ore[i]] === res) for (const j of [i, i + 1, i - 1, i + w.w, i - w.w]) if (j >= 0 && j < w.ore.length && !w.oreN[j]) tryAt(j);
  return bi >= 0 && !!planCamp(sim, s, bi, res);
}
