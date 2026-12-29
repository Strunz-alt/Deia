import type { Sim } from '../sim/sim';
import type { Settlement } from '../sim/state';
import { B, BIOMES, isDeepWater, isSalt, isWater } from './biomes';
import { inMap } from './world';

/**
 * Lo que cada bioma le hace a quien vive o pasa por él. Es una tabla: para sumar un bioma alcanza con agregar su renglón acá y su `d(…)` en
 * `biomes.ts`. Los valores ausentes valen 0.
 */
export interface Eco {
  /** Cómo se describe en pantalla: tipo de suelo y clima. */ soil: string; air: string;
  /** Fiebres y aguas malas, 0-1. */ sick?: number; /** Cuánto tapa la vista, 0-1; en negativo, cuánto deja ver de lejos. */ hide?: number;
  /** Ración de más que pide una tropa en marcha. */ eat?: number; /** Trabajo de más que pide levantar un edificio. */ build?: number;
  /** Plantas que curan, 0-1. */ herb?: number; /** Qué tan quebrado es para marchar formado, 0-1. */ rough?: number;
  /** En qué se vuelve al gastarse: primer y segundo escalón. */ worn?: [number, number?];
}
const E = (soil: string, air: string, o: Partial<Eco> = {}): Eco => ({ soil, air, ...o });
export const ECO: Record<number, Eco> = {
  [B.DEEP]: E('fosas y agua sin luz', 'marítimo'), [B.SEA]: E('fondo de arena, aguas poco hondas', 'marítimo'), [B.REEF]: E('coral a flor de agua', 'tropical marítimo'),
  [B.LAKE]: E('agua dulce', 'templado por el agua'), [B.RIVER]: E('agua corriente', 'templado por el agua'), [B.BEACH]: E('arena de costa', 'marítimo', { rough: 0.3, hide: -0.1 }),
  [B.CLIFF]: E('roca y acantilado', 'marítimo y ventoso', { rough: 0.7, build: 0.1 }),
  [B.PLAINS]: E('tierra honda y pastos', 'templado', { hide: -0.1, worn: [B.STEPPE, B.DESERT] }), [B.STEPPE]: E('pasto ralo y viento', 'continental seco', { hide: -0.15, worn: [B.DESERT] }),
  [B.SAVANNA]: E('pradera con árboles sueltos', 'cálido, con estación seca', { hide: -0.12, eat: 0.05, worn: [B.DESERT] }),
  [B.FOREST]: E('suelo de hojas, monte cerrado', 'templado y húmedo', { hide: 0.3, herb: 0.6, worn: [B.PLAINS, B.STEPPE] }), [B.TAIGA]: E('pinar sobre suelo ácido', 'frío, de invierno largo', { hide: 0.25, herb: 0.25, eat: 0.1, build: 0.08, worn: [B.TUNDRA] }),
  [B.JUNGLE]: E('monte denso y barro', 'cálido y muy lluvioso', { sick: 0.75, hide: 0.45, herb: 1, eat: 0.15, build: 0.2, worn: [B.SAVANNA, B.DESERT] }),
  [B.SWAMP]: E('barro y agua quieta', 'húmedo', { sick: 1, hide: 0.2, herb: 0.7, eat: 0.12, build: 0.35, worn: [B.PLAINS] }),
  [B.DESERT]: E('arena y piedra', 'cálido y seco', { eat: 0.4, build: 0.1, hide: -0.12, rough: 0.3 }), [B.OASIS]: E('tierra regada por una vertiente', 'cálido y seco', { hide: 0.05, worn: [B.DESERT] }),
  [B.COLD]: E('pedregal helado', 'frío y seco', { eat: 0.3, build: 0.15, hide: -0.1, rough: 0.35 }), [B.TUNDRA]: E('musgo sobre suelo helado', 'polar', { eat: 0.22, build: 0.15, hide: -0.08 }),
  [B.SNOW]: E('hielo y nieve', 'polar', { eat: 0.35, build: 0.25, rough: 0.45 }), [B.HILLS]: E('lomas y piedra', 'fresco por la altura', { rough: 0.65, build: 0.06 }),
  [B.MOUNTAIN]: E('roca y ladera', 'frío por la altura', { rough: 1, eat: 0.2, build: 0.2 }), [B.PEAK]: E('roca desnuda', 'glacial'),
  [B.VOLCANO]: E('basalto y cráter', 'ardiente'), [B.LAVA]: E('roca fundida', 'ardiente'), [B.ASH]: E('ceniza y basalto, muy fértil al asentarse', 'cálido, con fumarolas', { rough: 0.5, sick: 0.15 }),
  [B.MAGIC]: E('raíces antiguas que brillan de noche', 'cambiante', { hide: 0.35, herb: 1, worn: [B.FOREST, B.PLAINS] }), [B.WASTE]: E('tierra muerta', 'áspero', { eat: 0.25, rough: 0.2 }),
};
export const eco = (b: number): Eco => ECO[b] ?? ECO[B.PLAINS];

/** Lo que rodea a un pueblo, promediado: de acá salen sus fiebres, sus hierbas y lo que cuesta construir. */
export interface Land { sick: number; herb: number; build: number; main: number; mix: [number, number][] }
const LANDS = new WeakMap<Sim, { t: number; m: Map<number, Land> }>();
export function landOf(sim: Sim, s: Settlement): Land {
  let c = LANDS.get(sim); if (!c || c.t !== sim.tick) LANDS.set(sim, (c = { t: sim.tick, m: new Map() })); let l = c.m.get(s.id); if (l) return l;
  const w = sim.w, r = Math.min(16, s.radius + 2), n: Record<number, number> = {}; let all = 0, dry = 0, sick = 0, herb = 0, build = 0;
  for (let v = -r; v <= r; v += 2) for (let u = -r; u <= r; u += 2) { const x = s.x + u, y = s.y + v; if (!inMap(w, x, y)) continue; const b = w.biome[sim.idx(x, y)], e = eco(b); n[b] = (n[b] ?? 0) + 1; all++; if (isWater(b)) continue; dry++; sick += e.sick ?? 0; herb += e.herb ?? 0; build += e.build ?? 0; }
  const mix = Object.entries(n).map(([b, q]) => [+b, q / Math.max(1, all)] as [number, number]).sort((a, b) => b[1] - a[1]); dry = Math.max(1, dry);
  l = { sick: sick / dry, herb: herb / dry, build: build / dry, main: (mix.find(([b]) => !isWater(b)) ?? mix[0] ?? [B.PLAINS])[0], mix }; c.m.set(s.id, l); return l;
}

// ------------------------------------------------------------------ desgaste y recuperación
/** Con este desgaste el suelo baja un escalón, y al llegar al segundo, otro. Se recupera recién cuando baja `EASE` más. */
export const WORN = [110, 210], EASE = 45;
/** Lo que queda de un lugar con cierto desgaste. En tierra fría, lo que sería arena es desierto frío. */
export function wornTo(base: number, wear: number, temp: number): number {
  const l = eco(base).worn; if (!l || wear < WORN[0]) return base; const b = wear >= WORN[1] && l[1] !== undefined ? l[1] : l[0]; return b === B.DESERT && temp < 13 ? B.COLD : b;
}
export type Cause = 'sequia' | 'tala' | 'fuego' | 'pastoreo';
const WHY: Record<Cause, string> = { sequia: 'la sequía', tala: 'el hacha', fuego: 'el fuego', pastoreo: 'el exceso de ganado' };
/** Gasta el suelo. No toca agua ni roca. */
export function wear(sim: Sim, i: number, n: number): void { const w = sim.w; if (eco(w.base[i]).worn) w.wear[i] = Math.min(255, w.wear[i] + n); }
/** Tala: la mayor parte del daño es donde cayó el árbol y un poco alrededor. */
export function felled(sim: Sim, i: number): void { const w = sim.w, x = i % w.w, y = (i / w.w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inMap(w, x + a, y + b)) wear(sim, sim.idx(x + a, y + b), a || b ? 6 : 34); }

/** Paso de un lugar (cada 60 días): se gasta por lo que le pasa, descansa si no, y cambia de bioma cuando cruza un escalón. */
export function strainTile(sim: Sim, i: number, dry: boolean, wet: boolean, warm: boolean): void {
  const w = sim.w, base = w.base[i], e = eco(base); if (!e.worn) return; const def = BIOMES[w.biome[i]], bare = warm && !dry && def.grass > 60 && w.grass[i] < def.grass * 0.07, was = w.wear[i];
  if (dry) w.wear[i] = Math.min(255, was + 13); else if (bare) w.wear[i] = Math.min(255, was + 4); else if (was) w.wear[i] = Math.max(0, was - (wet ? 7 : 2));
  if (!was && !w.wear[i]) return; const now = w.biome[i], goal = wornTo(base, w.wear[i], w.temp[i]); if (goal === now) return;
  const down = rungOf(base, goal, w.temp[i]) > rungOf(base, now, w.temp[i]); if (!down && wornTo(base, w.wear[i] + EASE, w.temp[i]) !== goal) return; if (!down && w.trees[i] < 1 && BIOMES[goal].trees > 100 && !seeded(sim, i)) return;
  sim.setBiome(i, goal, true); const s = w.owner[i]; if (!s) return;
  const t = (sim.st.eco.near[s] ??= { down: 0, up: 0, to: goal, why: 'sequia' }); if (down) { t.down++; t.to = goal; t.why = dry ? 'sequia' : bare ? 'pastoreo' : w.trees[i] || BIOMES[base].trees > 100 ? 'tala' : 'sequia'; } else t.up++;
}
const rungOf = (base: number, b: number, temp: number): number => (b === base ? 0 : b === wornTo(base, WORN[0], temp) ? 1 : 2);
/** Un bosque sólo vuelve si hay árboles cerca que lo siembren. */
const seeded = (sim: Sim, i: number): boolean => { const w = sim.w, x = i % w.w, y = (i / w.w) | 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (inMap(w, x + a, y + b) && w.trees[sim.idx(x + a, y + b)] > 60) return true; return false; };

/** Lo que cambió en el año alrededor de cada pueblo se cuenta una sola vez, con su causa. */
export function ecoYear(sim: Sim): void {
  const near = sim.st.eco.near; for (const s of sim.livingSetts()) { const t = near[s.id]; if (!t) continue;
    if (t.down >= 10 && t.down > t.up * 2) sim.log('catastrofe', `Las tierras de ${s.name} se empobrecen: ${WHY[t.why as Cause]} convirtió una parte en ${BIOMES[t.to].name.toLowerCase()}.`, t.down > 30 ? 3 : 2, { set: s.id, k: [s.kingdom] });
    else if (t.up >= 10 && t.up > t.down * 2) sim.log('catastrofe', `La tierra se recupera alrededor de ${s.name}: vuelve el verde a lugares que se habían perdido.`, 2, { set: s.id, k: [s.kingdom] }); }
  sim.st.eco.near = {};
}
/** Nombre del medio en que vive algo, para las fichas. */
export const medium = (b: number): string => (isSalt(b) ? 'mar' : isDeepWater(b) ? 'lago' : isWater(b) ? 'río' : 'tierra');
