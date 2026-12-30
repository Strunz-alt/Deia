import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { B, BIOMES, SEA_LEVEL } from './biomes';
import { landMask } from './coast';
import { enrich } from './deposits';
import { assure, rarities, reefs, volcanoes } from './habitats';
import { distances, patches } from './patches';
import { fitClimate, merge, provinces, shoreline, type BiomeMix } from './provinces';
import { HILL, MOUNT, PEAK, lakePlan, lakes, ranges, rivers } from './relief';
import { ORE, emptyWorld, settleTile, type WorldData } from './world';

export const SHAPES = { continentes: 'Continentes', pangea: 'Pangea', archipielago: 'Archipiélago' };
export type Shape = keyof typeof SHAPES;
export interface GenOptions { seed: number; w: number; h: number; shape: Shape; land: number; warmth: number; /** 0 poca, 1 normal, 2 mucha. */ variety?: number; /** Biomas apagados (0) o reforzados (2). */ mix?: BiomeMix }

/**
 * Genera un mundo a partir de la semilla, de lo grande a lo chico. Nada se decide casilla por casilla:
 * 1. la tierra firme, según la forma, ya limpia y con la proporción pedida (coast.ts);
 * 2. cordilleras, lagos y ríos (relief.ts);
 * 3. el clima, suave, y con él las provincias de cada bioma (provinces.ts);
 * 4. lo raro: volcanes, oasis, bosques encantados, yermos y arrecifes (habitats.ts);
 * 5. la costa en tramos largos, y se funden las manchas chicas con su vecino;
 * 6. altura, temperatura y humedad se acomodan a lo que quedó, y crecen pasto, árboles y minerales.
 */
export function generateWorld(o: GenOptions): WorldData {
  const { w: W, h: H, seed } = o, n = W * H, w = emptyWorld(W, H), rng = new Rng(seed ^ 0x51ed27), variety = o.variety ?? 1, mixOf = o.mix ?? {}, isles = o.shape === 'archipielago';
  const area = o.land * n, plan = lakePlan(rng, area, isles), land = landMask(o, plan.reduce((a, b) => a + b, 0)), shore = distances(W, H, (i) => !land[i]), relief = ranges(rng, land, shore, W, H, seed), wet = new Uint8Array(n), big = area / 12400;
  const dig = () => lakes(rng, plan, land, shore, relief, W, H, seed, wet); if (!isles) dig();
  rivers(rng, land, relief, wet, W, H, seed, Math.max(3, Math.min(Math.round(8 * Math.max(1, big)), Math.round((isles ? 8 : 6) * big + rng.float(-1, 1.5)))), Math.round((isles ? 2 : 12) * big)); if (isles) dig();

  // Clima: manchones anchos. La latitud manda, la altura enfría y el mar humedece.
  for (let i = 0; i < n; i++) {
    const x = i % W, y = (i / W) | 0, lat = Math.abs((y / (H - 1)) * 2 - 1);
    w.temp[i] = Math.max(-40, Math.min(45, Math.round(29 - Math.pow(lat, 1.35) * 44 + (fbm(x / 34, y / 34, seed + 301, 2) - 0.5) * 24 + o.warmth)));
    w.moist[i] = Math.max(0, Math.min(255, Math.round((fbm(x / 31, y / 31, seed + 401, 2) - 0.5) * 400 + 114 + 26 * Math.exp(-shore[i] / 7))));
  }
  const field = provinces(w, land, (i) => !wet[i] && !relief[i] && shore[i] > 1, seed, variety, mixOf), away = distances(W, H, (i) => land[i] === 1);
  const flat = mixOf[B.HILLS] === 0, noMount = mixOf[B.MOUNTAIN] === 0;
  for (let i = 0; i < n; i++) {
    const x = i % W, y = (i / W) | 0;
    if (!land[i]) w.biome[i] = away[i] <= 3.4 + fbm(x / 17, y / 17, seed + 41, 2) * 8 - 1 ? B.SEA : B.DEEP;
    else w.biome[i] = wet[i] === 2 ? B.LAKE : wet[i] ? B.RIVER : relief[i] === PEAK && !noMount ? B.PEAK : relief[i] === MOUNT && !noMount ? B.MOUNTAIN : (relief[i] >= HILL || (mixOf[B.HILLS] === 2 && fbm(x / 12, y / 12, seed + 351, 2) > 0.62)) && !flat ? B.HILLS : field[i];
  }
  for (const p of patches(W, H, (i) => (w.biome[i] <= B.SEA ? w.biome[i] : -1))) if (p.t.length < 60 && p.v === B.DEEP) for (const i of p.t) w.biome[i] = B.SEA;
  merge(w); volcanoes(w, seed, shore, mixOf); merge(w); assure(w, seed, mixOf); rarities(w, seed, mixOf); shoreline(w, seed, mixOf); merge(w); reefs(w, seed, mixOf);

  for (let i = 0; i < n; i++) {
    const x = i % W, y = (i / W) | 0, b = w.biome[i], v = fbm(x / 9, y / 9, seed + 43, 2);
    fitClimate(w, i); if (b === B.MOUNTAIN || b === B.PEAK) w.temp[i] = Math.max(-40, w.temp[i] - (b === B.PEAK ? 16 : 9)); else if (b === B.HILLS) w.temp[i] = Math.max(-7, w.temp[i] - 3); else if (b === B.VOLCANO || b === B.ASH) w.temp[i] = Math.max(8, w.temp[i]);
    w.elev[i] = Math.round(b === B.DEEP ? Math.max(28, 82 - away[i] * 1.6) : b === B.SEA || b === B.REEF ? Math.max(87, 98 - away[i]) : b === B.LAKE || b === B.RIVER ? SEA_LEVEL + 3 : b === B.BEACH ? SEA_LEVEL + 3 + v * 6 : b === B.CLIFF ? SEA_LEVEL + 16 + v * 18 : b === B.HILLS ? 170 + v * 18 : b === B.MOUNTAIN ? 194 + v * 24 : b === B.PEAK ? 224 + v * 24 : b === B.VOLCANO ? 236 : Math.min(162, SEA_LEVEL + 6 + Math.min(18, shore[i]) * 1.5 + v * 26));
  }
  for (let i = 0; i < n; i++) {
    settleTile(w, i);
    const x = i % W, y = (i / W) | 0, def = BIOMES[w.biome[i]];
    const patch = fbm(x * 0.13, y * 0.13, seed + 555, 3);
    w.grass[i] = Math.round(def.grass * (0.5 + 0.5 * patch));
    w.trees[i] = def.trees >= 100 ? (rng.chance(patch > 0.56 ? 0.62 : patch > 0.42 ? 0.34 : 0.08) ? Math.round(def.trees * (0.55 + 0.45 * rng.next())) : 0) : (rng.chance(0.03) ? def.trees : 0);
    placeOre(w, i, rng, seed);
  }
  enrich(w, seed); w.base.set(w.biome);
  return w;
}

/** Vetas agrupadas por ruido: la piedra abunda; hierro, carbón y oro forman distritos. */
function placeOre(w: WorldData, i: number, rng: Rng, seed: number): void {
  const b = w.biome[i]; if (b !== B.HILLS && b !== B.MOUNTAIN && b !== B.TUNDRA && b !== B.DESERT && b !== B.COLD && b !== B.ASH && b !== B.CLIFF) return;
  const x = i % w.w, y = (i / w.w) | 0, rich = b === B.MOUNTAIN ? 1 : b === B.HILLS || b === B.ASH ? 0.7 : b === B.CLIFF ? 0.35 : b === B.COLD ? 0.2 : 0.12;
  if (!rng.chance(0.5 * rich)) return;
  const vein = (s: number) => fbm(x * 0.11, y * 0.11, seed + s, 2);
  const r = rng.next();
  let o: number = ORE.STONE, a = 160 + rng.int(95);
  if (vein(900) > 0.56 && r < 0.6) { o = ORE.IRON; a = 90 + rng.int(120); }
  else if (vein(950) > 0.56 && r < 0.6) { o = ORE.COAL; a = 110 + rng.int(120); }
  else if (vein(990) > 0.64 && r < 0.4) { o = ORE.GOLD; a = 40 + rng.int(70); }
  w.ore[i] = o; w.oreN[i] = a;
}
