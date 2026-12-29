import { ANIMALS } from '../entities/species';
import { MYTHS } from '../myth/bestiary';
import type { Sim } from '../sim/sim';
import { B, BIOMES, isWater } from './biomes';
import { bushCap, fishCap } from './deposits';
import { WORN, eco } from './ecology';
import { ventWord } from './volcano';
import { ORE_NAMES, inMap } from './world';

/** Relevamiento de un lugar: todo sale de lo que hay de verdad en el mapa ahora mismo, no de lo que el bioma debería tener. */
export interface Survey { soil: string; air: string; res: string[]; fauna: string[]; peril: string[]; state: string; bad: boolean }
const top = (m: Map<string, number>, n: number): string[] => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
export function survey(sim: Sim, i: number, r = 13): Survey {
  const w = sim.w, x = i % w.w, y = (i / w.w) | 0, b = w.biome[i], e = eco(b), res = new Map<string, number>(), beasts = new Map<string, number>(), peril = new Map<string, number>(), add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  for (let v = -6; v <= 6; v += 2) for (let u = -6; u <= 6; u += 2) { if (!inMap(w, x + u, y + v)) continue; const j = sim.idx(x + u, y + v); if (w.oreN[j]) add(res, ORE_NAMES[w.ore[j]].toLowerCase(), 3); if (w.trees[j] >= 66) add(res, 'madera', 1); if (w.fish[j] > fishCap(w.biome[j]) * 0.4 && fishCap(w.biome[j])) add(res, 'pesca', 1); if (bushCap(w, j)) add(res, 'frutos', 1); if (w.grass[j] > 110) add(res, 'pasturas', 0.6); }
  if ((e.herb ?? 0) >= 0.6) add(res, 'hierbas curativas', 6);
  sim.agrid.near(x, y, r, (a) => { if (a.hp <= 0 || a.owner) return; const d = ANIMALS[a.sp]; add(beasts, d.plural.toLowerCase(), 1); if (d.dmg > 10) add(peril, d.plural.toLowerCase(), d.dmg); });
  for (const c of sim.st.creatures) if (c.hp > 0 && !MYTHS[c.sp].good && Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= r + 5) add(peril, c.name || MYTHS[c.sp].plural.toLowerCase(), 40 * MYTHS[c.sp].rank);
  const wear = w.wear[i], v = b === B.VOLCANO ? sim.st.eco.vents.find((o) => o.i === i) : undefined, was = w.base[i] !== b && !isWater(b) ? BIOMES[w.base[i]].name.toLowerCase() : '';
  const state = v ? `volcán ${ventWord(sim, v)}` : was ? `degradado: era ${was}` : wear > WORN[0] * 0.6 ? 'a punto de degradarse' : wear > 30 ? 'algo gastado' : w.fire[i] ? 'en llamas' : 'sano';
  return { soil: e.soil, air: e.air, res: top(res, 4), fauna: top(beasts, 4), peril: top(peril, 3), state, bad: !!was || wear > WORN[0] * 0.6 || !!(v && v.press > 80) };
}
/** Quién come a quién, entre las especies que hoy existen en el mundo. */
export function web(sim: Sim, sp: number): { prey: string[]; foes: string[] } {
  const d = ANIMALS[sp], live = (k: number) => k !== sp && sim.st.wildlife[k] > 0, share = (k: number) => ANIMALS[k].biomes.some((b) => d.biomes.includes(b)), hunts = (a: number, b: number) => ANIMALS[a].diet !== 'h' && ANIMALS[b].size <= ANIMALS[a].size + 1 && ANIMALS[b].diet !== 'c' && (ANIMALS[a].env !== 'aire' || ANIMALS[b].size < 2);
  const all = ANIMALS.map((_, k) => k).filter((k) => live(k) && share(k)); return { prey: all.filter((k) => hunts(sp, k)).map((k) => ANIMALS[k].plural.toLowerCase()), foes: all.filter((k) => hunts(k, sp)).map((k) => ANIMALS[k].plural.toLowerCase()) };
}
