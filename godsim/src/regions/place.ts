import { Rng } from '../core/rng';
import { M, MYTHS } from '../myth/bestiary';
import { fits, mythCall, spawnCreature } from '../myth/creatures';
import type { Sim } from '../sim/sim';
import type { Region, Saga } from '../sim/state';
import { B, isWater } from '../world/biomes';
import { ORE, inMap, settleTile } from '../world/world';
import { fitClimate, levelOf, merge } from '../world/provinces';
import { REGIONS, type RegionDef } from './data';

/** Coloca las regiones únicas de un mundo recién creado: pocas, separadas y sólo donde el terreno las admite. */
export function placeRegions(sim: Sim): void {
  const { w } = sim, rng = new Rng(sim.st.opts.seed ^ 0x51ed27), area = w.w * w.h; if (area < 7000) return; const want = Math.min(6, Math.max(1, Math.round(area / 7400))), kinds = REGIONS.slice(); for (let i = kinds.length - 1; i > 0; i--) { const j = rng.int(i + 1); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  for (const d of kinds) { if (sim.st.regions.length >= want) break; const at = seat(sim, d, rng); if (at) sim.st.regions.push(carve(sim, d, at[0], at[1], at[2], rng)); }
  // Lo que el borde de una región dejó cortado en pedacitos se funde con lo de al lado.
  for (const i of merge(w)) { w.elev[i] = levelOf(w.biome[i], w.elev[i]); fitClimate(w, i); settleTile(w, i); w.base[i] = w.biome[i]; }
}
const cheb = (a: number, b: number, c: number, d: number) => Math.max(Math.abs(a - c), Math.abs(b - d));
/** El mejor asiento entre muchos al azar. */
function seat(sim: Sim, d: RegionDef, rng: Rng): [number, number, number] | null {
  const { w } = sim; let best: [number, number, number] | null = null, bs = d.fit; for (let t = 0; t < 420; t++) {
    const r = rng.range(d.r[0], d.r[1]), x = r + 2 + rng.int(Math.max(1, w.w - 2 * r - 4)), y = r + 2 + rng.int(Math.max(1, w.h - 2 * r - 4)), b0 = w.biome[sim.idx(x, y)]; if (!d.on.includes(b0) || sim.st.regions.some((q) => cheb(q.x, q.y, x, y) < q.r + r + 8)) continue;
    let ok = 0, n = 0; for (let v = -r; v <= r; v += 2) for (let u = -r; u <= r; u += 2) if (u * u + v * v <= r * r) { n++; if (d.on.includes(w.biome[sim.idx(x + u, y + v)])) ok++; } const sc = ok / n + rng.next() * 0.06; if (sc > bs) { bs = sc; best = [x, y, r]; }
  } return best;
}
const noise = (rng: Rng) => { const a = rng.next() * 6.3, b = rng.next() * 6.3; return (t: number) => Math.sin(t * 3 + a) * 0.12 + Math.sin(t * 5 + b) * 0.08; };
/** Le da forma al terreno, con bordes irregulares pero un interior claro (una sierra es una sierra, un pantano es un pantano), y deja instalada a su criatura. */
export function carve(sim: Sim, d: RegionDef, x: number, y: number, r: number, rng: Rng): Region {
  const { w } = sim, st = sim.st, edge = noise(rng), t: number[] = [], put = (i: number, b: number) => { sim.setBiome(i, b); w.elev[i] = levelOf(b, w.elev[i]); fitClimate(w, i); if (isWater(b)) { w.trees[i] = 0; w.grass[i] = 0; w.berry[i] = 0; } };
  // La sierra corre a lo largo de una línea que serpentea por el medio de la región.
  const dir = rng.float(0, Math.PI), sway = rng.float(0, 6.28), along = (u: number, v: number) => u * Math.cos(dir) + v * Math.sin(dir), aside = (u: number, v: number) => Math.abs(v * Math.cos(dir) - u * Math.sin(dir) + Math.sin(along(u, v) / 3.4 + sway) * 1.5);
  for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
    if (!inMap(w, x + u, y + v)) continue; const q = Math.hypot(u, v) / r - edge(Math.atan2(v, u)); if (q > 1) continue; const i = sim.idx(x + u, y + v), b = w.biome[i]; if (d.id === 'abismo' ? !isWater(b) : isWater(b)) continue; t.push(i); const n = rng.next(), side = aside(u, v), far = Math.abs(along(u, v)) / r;
    if (d.id === 'ancestral') { put(i, B.MAGIC); w.trees[i] = n < 0.62 && u * u + v * v > 5 ? 150 + rng.int(100) : 10; w.fert[i] = Math.max(w.fert[i], 70); w.grass[i] = 180; }
    else if (d.id === 'hidra') { put(i, B.SWAMP); w.trees[i] = n > 0.75 ? 170 : 8; }
    else if (d.id === 'grifos') { put(i, side < 1.5 && far < 0.75 ? B.PEAK : side < r * 0.46 && q < 0.88 ? B.MOUNTAIN : B.HILLS); }
    else if (d.id === 'dragon') { put(i, side < 1.3 && far < 0.7 ? B.PEAK : side < r * 0.38 && q < 0.85 ? B.MOUNTAIN : q < 0.8 ? B.ASH : B.HILLS); w.trees[i] = 0; if (q < 0.7 && n > 0.9) { w.ore[i] = ORE.GOLD; w.oreN[i] = 60 + rng.int(60); } }
    else if (d.id === 'espejismos') { put(i, B.DESERT); w.trees[i] = 0; w.grass[i] = 0; w.berry[i] = 0; }
    else if (d.id === 'volcan') { const m = Math.hypot(u, v); put(i, m <= 1.5 ? B.VOLCANO : m <= Math.max(3.2, r * 0.48) ? B.MOUNTAIN : q < 0.86 ? B.ASH : B.HILLS); w.trees[i] = 0; w.fert[i] = Math.max(w.fert[i], 66); }
    else if (d.id === 'abismo') { put(i, B.DEEP); w.fish[i] = 200; }
    else { put(i, B.STEPPE); w.trees[i] = 0; w.grass[i] = 230; if (q > 0.35 && q < 0.7 && n < 0.09) { w.ore[i] = ORE.STONE; w.oreN[i] = 120; } }
  }
  // Una laguna negra o dos, enteras: nada de charcos sueltos.
  if (d.id === 'hidra') { const inn = new Set(t); for (const s of r > 7 ? [1, -1] : [0]) { const cx = x + Math.round(Math.cos(dir) * s * r * 0.45), cy = y + Math.round(Math.sin(dir) * s * r * 0.45), l: number[] = []; let ok = true; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const m = Math.hypot(u * 0.85, v * 1.1), i = sim.idx(cx + u, cy + v); if (m > 3.6) continue; if (!inMap(w, cx + u, cy + v) || !inn.has(i)) ok = false; else if (m <= 2.5) l.push(i); } if (ok) for (const i of l) { put(i, B.LAKE); w.fish[i] = 120; } } }
  const reg: Region = { id: sim.id(), kind: d.id, name: rng.pick(d.names), x, y, r, t, legend: rng.pick(d.legends), born: sim.tick, vit: 100, state: 'viva', lord: 0, stock: d.cap * 0.6, known: [], claim: 0, harm: {}, visits: 0, taken: 0, dead: 0, spot: 0, log: [] };
  if (d.id === 'espejismos') oasis(sim, reg, rng); if (d.id === 'volcan') { const c = sim.idx(x, y); if (w.biome[c] === B.VOLCANO) st.eco.vents.push({ i: c, press: 20 + rng.int(40), rate: 0.7, last: 0, n: 0, r: 3 }); }
  crownLord(sim, reg, d, rng); return reg;
}
/** El oasis de los espejismos: se va de donde estaba y aparece en otra parte. */
export function oasis(sim: Sim, g: Region, rng: { int(n: number): number }): void {
  const { w } = sim, around = (c: number, f: (i: number, d: number) => void) => { const x = c % w.w, y = (c / w.w) | 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (inMap(w, x + u, y + v) && u * u + v * v <= 5) f(sim.idx(x + u, y + v), u * u + v * v); };
  if (g.spot) around(g.spot, (i) => { if (w.biome[i] !== B.OASIS && w.biome[i] !== B.LAKE) return; if (w.bld[i] || w.crop[i]) return; sim.setBiome(i, B.DESERT); w.trees[i] = 0; w.grass[i] = 0; w.fish[i] = 0; });
  for (let k = 0; k < 40; k++) { const c = g.t[rng.int(g.t.length)]; let ok = c !== undefined && c !== g.spot; if (ok) around(c, (i) => { if (w.biome[i] !== B.DESERT || w.bld[i] || w.crop[i] || w.owner[i]) ok = false; }); if (!ok) continue; around(c, (i, d) => { sim.setBiome(i, B.OASIS); w.trees[i] = d > 2 ? 180 : 0; w.grass[i] = 170; }); g.spot = c; break; }
  sim.invalidateRegions();
}
/** Instala a la legendaria con su historia, su carácter y su guarida, y a los suyos alrededor. */
export function crownLord(sim: Sim, g: Region, d: RegionDef, rng: Rng): void {
  const sp = M[d.lord], hold = g.t.filter((i) => fits(sim, sp, i)); if (!hold.length) return; const near = (i: number) => cheb(i % sim.w.w, (i / sim.w.w) | 0, g.x, g.y), i = hold.reduce((a, b) => (near(b) < near(a) ? b : a));
  const c = spawnCreature(sim, sp, i % sim.w.w, (i / sim.w.w) | 0, { quiet: true }); c.name = mythCall(sim); const saga: Saga = { region: g.id, age: rng.range(120, 900), past: rng.pick(d.pasts), mood: rng.pick(d.moods), rep: 0, awake: false, ties: {}, log: [] }; c.saga = saga; g.lord = c.id;
  for (const id of d.kin) { const k = M[id]; if (k === undefined) continue; const n = Math.min(2, MYTHS[k].pack[1]); for (let q = 0; q < n; q++) { const l = g.t.filter((j) => fits(sim, k, j) && MYTHS[k].home.includes(sim.w.biome[j])); if (l.length) { const j = rng.pick(l), o = spawnCreature(sim, k, j % sim.w.w, (j / sim.w.w) | 0, { quiet: true }); if (MYTHS[k].rank >= 4 || id === d.lord) o.name = ''; } } if (d.kin.indexOf(id) >= 1) break; }
}
/** Por qué no se puede abrir esa región ahí, o ''. */
export function regionLock(sim: Sim, kind: RegionDef['id'], x: number, y: number): string {
  const d = REGIONS.find((q) => q.id === kind)!, r = d.r[0] + 1, { w } = sim; if (x < r + 1 || y < r + 1 || x > w.w - r - 2 || y > w.h - r - 2) return 'Está demasiado cerca del borde.'; if (sim.st.regions.some((g) => cheb(g.x, g.y, x, y) < g.r + r + 3)) return 'Ya hay otra región única pegada a ese lugar.'; if (sim.livingSetts().some((s) => cheb(s.x, s.y, x, y) < r + 7)) return 'Hay una ciudad demasiado cerca.';
  let wet = 0, n = 0; for (let v = -r; v <= r; v += 2) for (let u = -r; u <= r; u += 2) { n++; if (isWater(w.biome[sim.idx(x + u, y + v)])) wet++; } return kind === 'abismo' ? (wet < n * 0.85 ? 'Hace falta mar abierto.' : '') : wet > n * 0.3 ? 'Hace falta tierra firme.' : '';
}
