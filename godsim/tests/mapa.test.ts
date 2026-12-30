import { describe, expect, it } from 'vitest';
import { cradles, livable } from '../src/sim/genesis';
import { Sim } from '../src/sim/sim';
import { fromText, toText } from '../src/persistence/serialize';
import { B, climateBiome, climatic, isSalt, isWater } from '../src/world/biomes';
import { tidy } from '../src/world/coast';
import { GOAL, measure } from '../src/world/measure';
import { patches, sides } from '../src/world/patches';
import { ventsMonth } from '../src/world/volcano';
import { nearestFresh, type WorldData } from '../src/world/world';
import { SHAPES, generateWorld, type GenOptions, type Shape } from '../src/world/worldgen';

const opts = (seed: number, o: Partial<GenOptions> = {}): GenOptions => ({ seed, w: 192, h: 144, shape: 'continentes', land: 0.45, warmth: 0, ...o });
const FORMS = Object.keys(SHAPES) as Shape[], SEEDS = Array.from({ length: 20 }, (_, k) => 7 + k * 101);
/** Con regiones únicas incluidas: es el mapa que se juega. */
const maps = FORMS.map((shape) => [shape, SEEDS.map((seed) => { const sim = Sim.create(opts(seed, { shape })); return { sim, s: measure(sim.w) }; })] as const);

describe.each(maps)('mapa: %s', (shape, all) => {
  it('no tiene lagos chicos, charcos, islotes ni agua salpicada', () => {
    for (const { s } of all) { expect(Math.min(...s.lakes)).toBeGreaterThanOrEqual(GOAL.lake); expect(s.one).toBe(0); expect(s.inland).toBeLessThan(GOAL.inland); expect(s.lakes.length).toBeGreaterThanOrEqual(2); expect(s.islets).toBe(0); }
  });
  it('los ríos llegan al mar, y ninguno es un hilo suelto', () => { for (const { s } of all) { expect(s.lost).toBe(0); expect(s.rivers.length).toBeGreaterThanOrEqual(3); expect(s.rivers.length).toBeLessThanOrEqual(9); expect(Math.min(...s.rivers)).toBeGreaterThanOrEqual(10); } });
  it('los biomas son manchas grandes y variadas', () => { for (const { s } of all) { expect(s.crumbs).toBeLessThan(GOAL.crumbs); expect(s.kinds.length).toBeGreaterThanOrEqual(GOAL.kinds); } });
  it('tiene lo que un mundo templado no puede no tener', () => {
    const need = [[B.PLAINS], [B.FOREST], [B.DESERT, B.SAVANNA], [B.TAIGA, B.TUNDRA, B.SNOW, B.COLD], [B.SWAMP, B.JUNGLE], [B.MOUNTAIN]];
    for (const { s } of all) for (const g of need) expect(g.reduce((a, b) => a + (s.share[b] ?? 0), 0), `${g}`).toBeGreaterThan(0.01);
  });
  it('respeta la tierra pedida y la forma', () => {
    for (const { s } of all) { expect(Math.abs(s.land - 0.45)).toBeLessThan(0.02); const big = s.masses.filter((q) => q > 200).length; if (shape === 'pangea') expect(s.masses.length).toBe(1); if (shape === 'continentes') { expect(big).toBeGreaterThanOrEqual(2); expect(big).toBeLessThanOrEqual(5); } if (shape === 'archipielago') { expect(big).toBeGreaterThanOrEqual(8); expect(big).toBeLessThanOrEqual(20); } }
  });
  it('los pueblos nacen con agua y comida cerca', () => { for (const { sim } of all.slice(0, 8)) { const c = cradles(sim, [0, 1, 2, 3, 4, 5]); expect(c.length).toBe(6); for (const q of c) { expect(nearestFresh(sim.w, q.x, q.y, 9)).toBeGreaterThanOrEqual(0); expect(livable(sim, q.sp, q.x, q.y)).toBe(true); } } });
});

describe('generación', () => {
  it('no deja istmos ni canales de una casilla', () => {
    const w = generateWorld(opts(5)), n = w.w * w.h, m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = isSalt(w.biome[i]) ? 0 : 1; const was = m.slice(); tidy(m, w.w, w.h); expect(m).toEqual(was);
  });
  it('lo raro aparece seguido, pero no en todos', () => { for (const b of [B.MAGIC, B.VOLCANO, B.WASTE]) { const k = SEEDS.filter((s) => (generateWorld(opts(s)).biome as Uint8Array).includes(b)).length; expect(k).toBeGreaterThan(4); expect(k).toBeLessThan(20); } });
  it('el clima de cada casilla coincide con su bioma', () => { const w = generateWorld(opts(9)); for (let i = 0; i < w.biome.length; i++) if (climatic(w.biome[i]) && w.biome[i] !== B.WASTE) expect(climateBiome(w.temp[i], w.moist[i])).toBe(w.biome[i]); });
  it('se puede apagar o reforzar un bioma, y pedir más o menos variedad', () => {
    const share = (w: WorldData, b: number) => w.biome.reduce((a, q) => a + (q === b ? 1 : 0), 0), sum = (mix: Record<number, number>, b: number) => SEEDS.slice(0, 5).reduce((a, s) => a + share(generateWorld(opts(s, { mix })), b), 0);
    for (const b of [B.DESERT, B.FOREST, B.SWAMP, B.SNOW]) { expect(sum({ [b]: 0 }, b)).toBe(0); expect(sum({ [b]: 2 }, b)).toBeGreaterThan(sum({}, b)); } for (const b of [B.MOUNTAIN, B.HILLS, B.VOLCANO, B.OASIS, B.MAGIC, B.REEF, B.BEACH, B.CLIFF]) expect(sum({ [b]: 0 }, b), `${b}`).toBe(0);
    const pieces = (variety: number) => SEEDS.slice(0, 5).reduce((a, s) => { const w = generateWorld(opts(s, { variety })); return a + patches(w.w, w.h, (i) => (isWater(w.biome[i]) ? -1 : w.biome[i])).length; }, 0); expect(pieces(0)).toBeLessThan(pieces(1)); expect(pieces(1)).toBeLessThan(pieces(2));
  });
  it('la misma semilla con las mismas opciones da el mismo mapa', () => { for (const shape of FORMS) { const a = generateWorld(opts(3, { shape, variety: 2 })), b = generateWorld(opts(3, { shape, variety: 2 })); expect(a).toEqual(b); } expect(generateWorld(opts(3)).biome).not.toEqual(generateWorld(opts(4)).biome); });
  it('un mapa mediano sale en menos de dos segundos', () => { const t = performance.now(); generateWorld(opts(12)); expect(performance.now() - t).toBeLessThan(2000); });
  it('un cráter es una montaña con una sola boca', () => {
    for (const seed of SEEDS) { const sim = Sim.create(opts(seed)); ventsMonth(sim); const craters = patches(sim.w.w, sim.w.h, (i) => (sim.w.biome[i] === B.VOLCANO ? 1 : -1)); expect(sim.st.eco.vents.length).toBe(craters.length); for (const c of craters) for (const i of c.t) sides(i, sim.w.w, sim.w.h, (j) => expect([B.VOLCANO, B.MOUNTAIN, B.PEAK, B.RIVER]).toContain(sim.w.biome[j])); }
  });
  it('una partida guardada conserva su terreno casilla por casilla', () => {
    const sim = Sim.create(opts(21)); for (const [i, b] of [[5000, B.LAKE], [5400, B.DESERT], [9000, B.SNOW]]) { sim.w.biome[i] = b; } const was = sim.w.biome.slice(), back = fromText(toText(sim)); expect(back.w.biome).toEqual(was); expect(back.w.elev).toEqual(sim.w.elev);
  });
  it('lo que se pinta a mano no se limpia solo', () => { const sim = Sim.create(opts(21)); const i = sim.w.biome.indexOf(B.PLAINS), x = i % sim.w.w, y = (i / sim.w.w) | 0; sim.send({ k: 'terreno', op: 'bioma', b: B.LAKE, x, y, r: 0 }); sim.flush(); for (let d = 0; d < 130; d++) sim.step(); expect(sim.w.biome[i]).toBe(B.LAKE); });
});
