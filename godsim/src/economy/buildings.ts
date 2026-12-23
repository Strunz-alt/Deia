import { farmable, buildable } from '../world/biomes';
import { ORE, coastal, inMap } from '../world/world';
import type { Sim } from '../sim/sim';
import { R, type Building, type BuildingType, type Settlement } from '../sim/state';

export interface BuildingDef { name: string; cost: [number, number][]; need: number; hp: number; tech?: string; desc: string }
export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  casa: { name: 'Vivienda', cost: [[R.WOOD, 8]], need: 30, hp: 60, desc: 'Aloja 5, 8 o 12 personas según su nivel.' },
  almacen: { name: 'Almacén', cost: [[R.WOOD, 16], [R.STONE, 4]], need: 45, hp: 90, desc: 'Amplía la capacidad y acorta los acarreos.' },
  pozo: { name: 'Pozo', cost: [[R.STONE, 10]], need: 40, hp: 120, tech: 'construccion', desc: 'Agua dulce sin depender de ríos.' },
  herreria: { name: 'Herrería', cost: [[R.WOOD, 10], [R.STONE, 14]], need: 60, hp: 110, tech: 'metalurgia', desc: 'Convierte hierro y carbón en herramientas y armas.' },
  templo: { name: 'Templo', cost: [[R.WOOD, 12], [R.STONE, 20]], need: 90, hp: 150, desc: 'Centro del culto y trabajo de sacerdotes.' },
  mercado: { name: 'Mercado', cost: [[R.WOOD, 18], [R.STONE, 8]], need: 55, hp: 80, tech: 'comercio', desc: 'Base de los comerciantes.' },
  biblioteca: { name: 'Biblioteca', cost: [[R.WOOD, 14], [R.STONE, 10], [R.MATS, 10]], need: 90, hp: 100, tech: 'escritura', desc: 'Multiplica el trabajo de investigadores.' },
  cuartel: { name: 'Cuartel', cost: [[R.WOOD, 14], [R.STONE, 16]], need: 70, hp: 160, tech: 'arqueria', desc: 'Entrena soldados.' },
  puerto: { name: 'Puerto', cost: [[R.WOOD, 26], [R.MATS, 6]], need: 70, hp: 100, tech: 'navegacion', desc: 'Pesca y salida al mar.' },
  muralla: { name: 'Muralla', cost: [[R.STONE, 45], [R.MATS, 15]], need: 160, hp: 400, tech: 'fortificacion', desc: 'Los sitiadores deben derribarla antes de entrar.' },
  corral: { name: 'Corral', cost: [[R.WOOD, 14]], need: 35, hp: 60, tech: 'domesticacion', desc: 'Permite mantener ganado y monturas.' },
  palacio: { name: 'Palacio', cost: [[R.WOOD, 30], [R.STONE, 60], [R.MATS, 40], [R.GOLD, 15]], need: 260, hp: 300, tech: 'arquitectura', desc: 'Refuerza la legitimidad del gobierno.' },
};
export const HOUSE_CAP = [0, 5, 8, 12];

export const working = (b: Building) => b.prog < b.need;
export const buildingsOf = (sim: Sim, s: Settlement, type?: BuildingType): Building[] => {
  const out: Building[] = [];
  for (const id of s.bld) { const b = sim.buildings.get(id); if (b && (!type || b.type === type)) out.push(b); }
  return out;
};
export const hasBuilding = (sim: Sim, s: Settlement, type: BuildingType): Building | undefined => {
  for (const id of s.bld) { const b = sim.buildings.get(id); if (b && b.type === type && b.lvl > 0) return b; }
  return undefined;
};

/** Busca un solar libre en espiral desde el centro, dejando aire para calles. */
function findSite(sim: Sim, s: Settlement, type: BuildingType): number {
  const w = sim.w, max = Math.min(13, s.radius);
  for (let r = 1; r <= max; r++) {
    const opts: number[] = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || dx === 0 || dy === 0) continue;
      const x = s.x + dx, y = s.y + dy; if (!inMap(w, x, y)) continue;
      const i = sim.idx(x, y);
      if (w.owner[i] !== s.id || w.bld[i] || w.crop[i] || !buildable(w.biome[i]) || (w.ore[i] > ORE.STONE) || w.flood[i]) continue;
      if (type === 'puerto' && !coastal(w, x, y, 1)) continue;
      let adj = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inMap(w, x + a, y + b) && w.bld[sim.idx(x + a, y + b)]) adj++;
      if (adj <= 2) opts.push(i);
    }
    if (opts.length) return sim.rng.pick(opts);
  }
  return -1;
}

export const canAfford = (s: Settlement, cost: [number, number][]) => cost.every(([r, n]) => s.stock[r] >= n);
export function pay(s: Settlement, cost: [number, number][]): void { for (const [r, n] of cost) s.stock[r] -= n; }

/** Inicia una obra: descuenta materiales y deja el solar a la espera de constructores. */
export function planBuilding(sim: Sim, s: Settlement, type: BuildingType): Building | null {
  const def = BUILDINGS[type]; if (!canAfford(s, def.cost)) return null;
  const i = findSite(sim, s, type); if (i < 0) return null;
  pay(s, def.cost);
  const w = sim.w, b: Building = { id: sim.id(), type, x: i % w.w, y: (i / w.w) | 0, set: s.id, prog: 0, need: def.need, hp: def.hp, lvl: 0, born: sim.tick };
  sim.st.buildings.push(b); sim.buildings.set(b.id, b); s.bld.push(b.id);
  w.bld[i] = b.id; w.trees[i] = 0; w.road[i] = 0; sim.touch(i);
  return b;
}

export function finishBuilding(sim: Sim, b: Building): void {
  b.lvl++; b.hp = BUILDINGS[b.type].hp * b.lvl; sim.touch(sim.idx(b.x, b.y));
  const s = sim.sett(b.set); if (!s) return;
  if (b.type === 'muralla') { s.wallsMax = 220 * b.lvl; s.walls = s.wallsMax; sim.log('economia', `${s.name} ${b.lvl > 1 ? 'refuerza sus murallas' : 'termina sus murallas'}.`, 2, { set: s.id }); }
  else if (b.type === 'palacio') sim.log('economia', `Se inaugura el palacio de ${s.name}.`, 3, { set: s.id });
  else if (b.lvl === 1 && b.type !== 'casa' && buildingsOf(sim, s, b.type).length === 1) sim.log('economia', `${s.name} levanta su primer ${BUILDINGS[b.type].name.toLowerCase()}.`.replace('primer vivienda', 'primera vivienda').replace('primer herrería', 'primera herrería').replace('primer biblioteca', 'primera biblioteca'), 1, { set: s.id });
}

export function destroyBuilding(sim: Sim, b: Building): void {
  const st = sim.st, i = sim.idx(b.x, b.y), s = sim.setts.get(b.set);
  sim.buildings.delete(b.id); st.buildings = st.buildings.filter((q) => q !== b);
  if (st.w.bld[i] === b.id) st.w.bld[i] = 0;
  sim.touch(i);
  if (s) { s.bld = s.bld.filter((q) => q !== b.id); if (b.type === 'muralla') s.walls = s.wallsMax = 0; }
}
export function burnBuilding(sim: Sim, id: number, dmg: number, cause = 'fuego'): void {
  const b = sim.buildings.get(id); if (!b) { return; }
  b.hp -= b.lvl > 1 || b.type === 'muralla' ? dmg * 0.4 : dmg;
  if (b.hp <= 0) { destroyBuilding(sim, b); if (cause !== 'fuego') sim.fx.push({ k: 'humo', x: b.x, y: b.y }); }
}

/** Mejor tile para un campo nuevo: fértil, llano y cercano. */
export function findField(sim: Sim, s: Settlement): number {
  const w = sim.w; let best = -1, bs = 20;
  for (let dy = -s.radius; dy <= s.radius; dy++) for (let dx = -s.radius; dx <= s.radius; dx++) {
    const x = s.x + dx, y = s.y + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < 3 || !inMap(w, x, y)) continue;
    const i = sim.idx(x, y);
    if (w.owner[i] !== s.id || w.bld[i] || w.crop[i] || w.road[i] || !farmable(w.biome[i]) || w.ore[i]) continue;
    let nb = 0; if (x > 0 && w.crop[i - 1]) nb++; if (x < w.w - 1 && w.crop[i + 1]) nb++; if (y > 0 && w.crop[i - w.w]) nb++; if (y < w.h - 1 && w.crop[i + w.w]) nb++;
    const sc = w.fert[i] - d * 3.2 + nb * 7 - w.trees[i] / 12; if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
