import { claimLand, foundSettlement } from '../economy/expansion';
import { planWorks, setGoals } from '../economy/planning';
import { prebuilt } from '../economy/buildings';
import { survey } from '../economy/sources';
import { refreshStores } from '../economy/storage';
import { createPerson, marry } from '../entities/life';
import { familyName } from '../entities/names';
import { spawnAnimal } from '../ai/animals';
import { B, BIOMES, walkable } from '../world/biomes';
import { ORE, emptyWorld, settleTile } from '../world/world';
import { bushCap, fishCap } from '../world/deposits';
import { hash2 } from '../core/rng';
import { Sim } from './sim';
import { R, type BuildingType, type Settlement } from './state';

/** Distancia de cada pueblo al eje del brazo de mar. */
export const STRAIT = 21;
/** Técnicas con que arranca el valle: lo justo para que todos los oficios tengan sentido. */
const KNOWN = ['agricultura', 'construccion', 'domesticacion', 'almacenaje', 'metalurgia', 'comercio', 'arqueria'];

/**
 * Valle de prueba: un pueblo entre un bosque (oeste), un cerro con hierro, carbón, cobre y estaño
 * (nordeste), una cantera (este), un río con orillas de arcilla y tierra fértil (sur). Sirve
 * para ver el ciclo económico entero en un solo lugar.
 */
export function valley(n = 100, o: { seed?: number; name?: string; popCap?: number; /** Agranda el mapa sin sumar gente. */ room?: number; /** Un brazo de mar parte el valle en dos orillas espejadas; el pueblo queda en la del oeste. */ strait?: boolean } = {}): Sim {
  const big = Math.sqrt((n * (o.room ?? 1)) / 100), w = Math.min(288, Math.round(84 + 40 * (big - 1))), h = Math.min(224, Math.round(64 + 32 * (big - 1))), seed = o.seed ?? 4242, m = emptyWorld(w, h), mid = w >> 1, cx = o.strait ? mid - STRAIT : mid, cy = h >> 1;
  const rnd = (i: number, k: number) => hash2(i, seed + k), k = Math.max(1, Math.min(w / 84, h / 64));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = o.strait ? (Math.abs(x - mid) - STRAIT) / k : (x - cx) / k, dy = (y - cy) / k, river = Math.round(cy + 11 * k + Math.sin(x / (9 * k)) * 3 * k);
    let b: number = B.PLAINS, e = 130; if (dx < -9 + rnd(i, 1) * 3) b = B.FOREST; const hill = Math.hypot(dx - 23, dy + 18);
    if (hill < 8) { b = B.MOUNTAIN; e = 205; } else if (hill < 13 || Math.hypot(dx - 27, dy - 1) < 5) { b = B.HILLS; e = 176; }
    if (Math.abs(y - river) <= Math.max(1, k * 0.6)) { b = B.RIVER; e = 118; }
    if (o.strait) { const c = Math.abs(x - mid - Math.sin(y / 11) * 2); if (c < 9) { b = c < 5 ? B.DEEP : B.SEA; e = c < 5 ? 60 : 88; } else if (c < 10.5) { b = B.BEACH; e = 112; } }
    m.biome[i] = b; m.elev[i] = e; m.temp[i] = 14; m.moist[i] = 130; settleTile(m, i); m.fert[i] = b === B.PLAINS && dy > 3 ? 82 : b === B.PLAINS ? 58 : m.fert[i];
    m.grass[i] = b <= B.RIVER ? 0 : BIOMES[b].grass * 0.8; if (b === B.FOREST && rnd(i, 2) < 0.5) m.trees[i] = 120 + rnd(i, 3) * 100; else if (b === B.PLAINS && rnd(i, 2) < 0.03) m.trees[i] = 90 + rnd(i, 3) * 60;
    const v = rnd(i, 4), ore = (t: number, q: number) => { m.ore[i] = t; m.oreN[i] = q; m.trees[i] = 0; };
    if (b === B.MOUNTAIN || (b === B.HILLS && hill < 13)) { if (v < 0.16) ore(ORE.IRON, 200); else if (v < 0.28) ore(ORE.COAL, 200); else if (v < 0.33) ore(ORE.COPPER, 140); else if (v < 0.36) ore(ORE.TIN, 100); else if (v < 0.375) ore(ORE.GOLD, 80); else if (v < 0.5) ore(ORE.STONE, 230); }
    else if (b === B.HILLS) { if (v < 0.5) ore(ORE.STONE, 240); } else if (b > B.RIVER && Math.abs(y - river) <= Math.max(1, k * 0.6) + 1 && v < 0.25) ore(ORE.CLAY, 220);
  }
  for (let i = 0; i < w * h; i++) { m.fish[i] = fishCap(m.biome[i]); m.berry[i] = m.ore[i] ? 0 : bushCap(m, i); }
  const sim = Sim.create({ seed, w, h, shape: 'continentes', land: 0.5, warmth: 0, name: o.name ?? 'Valle de prueba', popCap: o.popCap ?? Math.max(600, n * 2) }, m);
  const s = populate(sim, cx, cy, n);
  for (let j = 0; j < 14 * k; j++) { const x = sim.rng.int(w), y = sim.rng.int(h), i = sim.idx(x, y); if (!walkable(m.biome[i]) || Math.hypot(x - cx, y - cy) < 12) continue; spawnAnimal(sim, m.biome[i] === B.FOREST ? sim.rng.pick([0, 1, 5]) : sim.rng.pick([0, 2, 3, 4, 10]), x, y); }
  sim.st.rng = sim.rng.s; sim.reindex(); s.scouted = 0; return sim;
}

/** Funda un pueblo ya crecido: familias, viviendas y despensa, sin materiales de sobra. */
export function populate(sim: Sim, x: number, y: number, n: number, kingdom = 0): Settlement {
  const { rng, w } = sim, fams = Array.from({ length: Math.max(8, Math.round(n / 9)) }, () => familyName(rng, 0));
  const people = Array.from({ length: n }, (_, i) => { const kid = i % 10 < 3; return createPerson(sim, { sp: 0, x: x + rng.range(-3, 3), y: y + rng.range(-3, 3), sex: (i % 2) as 0 | 1, fam: rng.pick(fams), ageYears: kid ? 1 + rng.next() * 13 : 16 + rng.next() * rng.next() * 45 }); });
  const s = foundSettlement(sim, x, y, people.find((p) => sim.adult(p))!, kingdom); for (const p of people) { p.set = s.id; p.culture = s.culture; p.skills = p.skills.map((v) => v + (sim.adult(p) ? rng.int(14) : 0)); }
  const men = people.filter((p) => sim.adult(p) && p.sex), women = people.filter((p) => sim.adult(p) && !p.sex); for (let i = 0; i < Math.min(men.length, women.length) * 0.8; i++) marry(sim, men[i], women[i]);
  const king = sim.king(s.kingdom)!; if (!kingdom) { for (const t of KNOWN) king.techs[t] = 0; king.knowTotal = 900; }
  s.pop = n; s.adults = men.length + women.length; s.radius = Math.min(60, Math.round(4.5 + Math.sqrt(n) * 0.85)); claimLand(sim, s); sim.reindex();
  const add = (t: BuildingType, c: number, lvl = 1) => { for (let i = 0; i < c; i++) prebuilt(sim, s, t, lvl); };
  add('pozo', Math.ceil(n / 250)); add('granero', n > 400 ? 1 : Math.ceil(n / 130)); add('deposito', Math.ceil(n / 200)); add('almacen', Math.ceil(n / 250)); add('casa', Math.ceil(n / (n > 1500 ? 30 : n > 400 ? 21 : 13.5)), n > 1500 ? 3 : n > 400 ? 2 : 1);
  refreshStores(sim, s); s.stock[R.FOOD] = Math.min(s.cap[R.FOOD] * 0.7, n * 2); s.stock[R.WOOD] = 40 + n * 0.1; s.stock[R.STONE] = 25 + n * 0.1; s.stock[R.TOOLS] = 4 + n * 0.05; s.stock[R.WATER] = s.cap[R.WATER] * 0.6;
  survey(sim, s); setGoals(sim, s); for (let i = 0; i < 18; i++) planWorks(sim, s); for (const f of s.fields) w.crop[f] = 60 + rng.int(60);
  // En una ciudad los graneros van repartidos entre los campos, que recién ahora existen.
  if (n > 400) { add('granero', Math.ceil(n / 110)); add('pozo', Math.ceil(n / 400)); refreshStores(sim, s); s.stock[R.FOOD] = Math.min(s.cap[R.FOOD] * 0.9, n * 2.6); }
  return s;
}
