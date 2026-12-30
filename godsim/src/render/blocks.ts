import { hash2 } from '../core/rng';
import { B, isWater } from '../world/biomes';
import { abgr, mix } from './palette';
import type { Land } from './soil';

/**
 * Suelo de bloques: la casilla manda. Cada una es un cuadrado de ocho píxeles de color plano con una de tres variantes de marcas, y el relieve son bloques apilados con su pared a la vista.
 * `puros` deja la grilla entera, `recortados` le saca tres píxeles a cada esquina que sobresale y `relieve` hace bloques más altos, con cara al costado y sombra larga.
 */
export type Look = 'puros' | 'recortados' | 'relieve';
export const LOOK = ((import.meta.env?.VITE_SUELO as string) || '') as Look | '';
const T = 8, PAD = 16, INK = abgr('#191528'), FOAM = abgr('#f2fcff');
/** Altura de cada escalón, cara del costado y largo de la sombra, en píxeles. */
const FORM: Record<Look, { rise: number; side: number; cast: number; cut: number }> = { puros: { rise: 2, side: 1, cast: 1, cut: 0 }, recortados: { rise: 2, side: 1, cast: 1, cut: 2 }, relieve: { rise: 5, side: 2, cast: 3, cut: 0 } };

/** Tono, marca oscura y marca clara de cada bioma. */
export const FLAT: Record<number, [string, string, string]> = {
  [B.DEEP]: ['#2450a4', '#1f4794', '#2e5cb4'], [B.SEA]: ['#357bd0', '#2c6dc0', '#4a8ddc'], [B.LAKE]: ['#2f93cf', '#2684bf', '#4ba7de'], [B.RIVER]: ['#55b8ee', '#42a5de', '#7accf6'],
  [B.BEACH]: ['#f8e8a8', '#e6cf85', '#fff5c9'], [B.PLAINS]: ['#8fd04a', '#76b838', '#a9e063'], [B.SAVANNA]: ['#d9a834', '#c08f24', '#ebc058'], [B.FOREST]: ['#4c9c38', '#3c862b', '#62b14a'],
  [B.JUNGLE]: ['#16713a', '#0d5c2d', '#268a4c'], [B.DESERT]: ['#f3b765', '#de9d4a', '#ffcd86'], [B.TUNDRA]: ['#92bd9c', '#7aa585', '#abd2b4'], [B.TAIGA]: ['#3b7d72', '#2e695f', '#4f9387'],
  [B.SNOW]: ['#f3f8ff', '#d6e4f4', '#ffffff'], [B.SWAMP]: ['#5a6331', '#474f25', '#6f7a40'], [B.HILLS]: ['#a9a23e', '#918a30', '#c0b955'], [B.MOUNTAIN]: ['#8d8a96', '#75727f', '#a5a2ae'],
  [B.PEAK]: ['#c3d2ea', '#a6b8d6', '#deE8f8'], [B.VOLCANO]: ['#4a3341', '#382531', '#614655'], [B.LAVA]: ['#f4691f', '#d84a12', '#ffc53a'], [B.WASTE]: ['#a06c50', '#87573e', '#b88365'],
  [B.STEPPE]: ['#cdd274', '#b5ba5b', '#dfe48e'], [B.COLD]: ['#c9bda9', '#b0a38e', '#dcd2c1'], [B.REEF]: ['#3fd0c4', '#2fb8ad', '#6fe3d8'], [B.ASH]: ['#77656b', '#614f56', '#8e7b81'],
  [B.MAGIC]: ['#7d6bb5', '#69579f', '#9583cc'], [B.OASIS]: ['#37c47d', '#27a866', '#5dd998'], [B.CLIFF]: ['#a49a7c', '#8b8166', '#bbb193'],
};
const TONE = Object.fromEntries(Object.entries(FLAT).map(([k, v]) => [k, v.map(abgr)])) as Record<number, number[]>, COAST = abgr('#74cdf2');
const wall = (a: string, b: string): number[] => [abgr(a), abgr(b)], EARTH = wall('#a8703f', '#7f4f2a'), ROCK = wall('#6f6c7a', '#524f5d'), BASALT = wall('#33232d', '#241820'), SAND = wall('#d9b268', '#b98f49'), ICE = wall('#9db3d4', '#7d94b8');
const SNOWS = ['#eff6ff', '#cfdff0', '#ffffff'].map(abgr), ASHES = ['#4d4646', '#3a3436', '#5f5757'].map(abgr), RADS = ['#8be04e', '#5fb236', '#b2f27e'].map(abgr), CORS = ['#6b3a7d', '#4d2560', '#86509a'].map(abgr), CORAL = ['#f0788e', '#ffb07c', '#d58ae4'].map(abgr);
const FURROW = ['#b57c45', '#8f5c30'].map(abgr), WETROW = ['#94633a', '#734925'].map(abgr), PATH = ['#e3c285', '#bd9558'].map(abgr);

/** Escalones: agua, llano, colina, montaña y cumbre. */
export const level = (b: number): number => (isWater(b) || b === B.LAVA ? 0 : b === B.HILLS || b === B.CLIFF ? 2 : b === B.MOUNTAIN || b === B.VOLCANO ? 3 : b === B.PEAK ? 4 : 1);
const wallOf = (b: number): number[] => (b === B.VOLCANO || b === B.ASH ? BASALT : b === B.PEAK || b === B.SNOW ? ICE : b === B.MOUNTAIN || b === B.CLIFF || b === B.COLD || b === B.TUNDRA ? ROCK : b === B.BEACH || b === B.DESERT ? SAND : EARTH);

/** Marcas de casilla: `d` oscura, `l` clara, `r` coral. Cada bioma usa dos, además de la casilla lisa. */
const M = {
  grass: ['........', '..d.....', '.d.d....', '........', '.....d..', '....d.d.', '........', '........'], tuft: ['........', '....l...', '...l.l..', '........', '........', '.d......', 'd.d.....', '........'],
  leaf: ['........', '.dd.....', '.dll....', '........', '.....dd.', '.....dll', '........', '........'], fern: ['........', '...d....', '.d.d.d..', '..ddd...', '........', '......l.', '.....lll', '........'],
  dune: ['........', '.lll....', '....ll..', '........', '........', '..ddd...', '.....dd.', '........'], grain: ['........', '..d.....', '........', '......l.', '........', '.l......', '.....d..', '........'],
  stone: ['........', '........', '..ll....', '..ldd...', '...dd...', '........', '........', '........'], stones: ['........', '.ll.....', '.dd.....', '........', '.....ll.', '.....ldd', '......dd', '........'],
  crack: ['........', '..d.....', '..dd....', '....d...', '....dd..', '......d.', '........', '........'], ledge: ['........', '.lllll..', '.ddddd..', '........', '........', '...llll.', '...dddd.', '........'],
  pool: ['........', '..dddd..', '.ddllddd', '..dddd..', '........', '........', '........', '........'], reed: ['........', '.l...l..', '.l.l.l..', '.d.d.d..', '........', '.....d..', '.....d..', '........'],
  drift: ['........', '........', '.dddd...', '.....dd.', '........', '...d....', '........', '........'], bloom: ['........', '..l.....', '.l.l....', '..l.....', '.....d..', '....d.d.', '.....d..', '........'],
  magma: ['........', '.lll....', '...ll...', '........', '....ddd.', '......d.', '........', '........'], coral: ['........', '..r.....', '.rrr....', '..r.....', '........', '.....rr.', '......r.', '........'],
}, DRESS: Record<number, (keyof typeof M)[]> = {
  [B.BEACH]: ['dune', 'grain'], [B.PLAINS]: ['grass', 'tuft'], [B.SAVANNA]: ['reed', 'grass'], [B.FOREST]: ['leaf', 'tuft'], [B.JUNGLE]: ['fern', 'leaf'], [B.DESERT]: ['dune', 'grain'], [B.TUNDRA]: ['stone', 'grass'], [B.TAIGA]: ['fern', 'grain'], [B.SNOW]: ['drift', 'drift'], [B.SWAMP]: ['pool', 'reed'], [B.HILLS]: ['tuft', 'stones'],
  [B.MOUNTAIN]: ['ledge', 'crack'], [B.PEAK]: ['drift', 'crack'], [B.VOLCANO]: ['crack', 'ledge'], [B.LAVA]: ['magma', 'magma'], [B.WASTE]: ['crack', 'stones'], [B.STEPPE]: ['grass', 'reed'], [B.COLD]: ['stones', 'crack'], [B.ASH]: ['crack', 'stone'], [B.MAGIC]: ['bloom', 'tuft'], [B.OASIS]: ['tuft', 'grass'], [B.CLIFF]: ['stones', 'crack'], [B.REEF]: ['coral', 'coral'],
};
/** Manchas de una casilla entera, parejas y de a varias: para nieve, ceniza y demás. */
const clump = (x: number, y: number, k: number): number => { const a = x >> 2, b = y >> 2, f = (x & 3) / 4, g = (y & 3) / 4; return (hash2(a, b, k) * (1 - f) + hash2(a + 1, b, k) * f) * (1 - g) + (hash2(a, b + 1, k) * (1 - f) + hash2(a + 1, b + 1, k) * f) * g; };

const wide = 8 * T + PAD * 2, zone = new Int32Array(wide * wide), lift = new Uint8Array(wide * wide);
export function blocks(l: Land, tx0: number, ty0: number, n: number, out: Uint32Array, look: Look): void {
  const side = n * T, F = FORM[look], { w, h, biome } = l, at = (x: number, y: number) => (y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x);
  for (let ty = -2; ty < n + 2; ty++) for (let tx = -2; tx < n + 2; tx++) {
    const X = tx0 + tx, Y = ty0 + ty, i = at(X, Y), b = biome[i], u = level(b), N = at(X, Y - 1), S = at(X, Y + 1), W = at(X - 1, Y), E = at(X + 1, Y); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      let j = i; if (F.cut) { const v = y < 4 ? N : S, o = x < 4 ? W : E, c = Math.min(x, 7 - x) + Math.min(y, 7 - y); if (c < F.cut && biome[v] !== b && biome[v] === biome[o] && biome[at(X + (x < 4 ? -1 : 1), Y + (y < 4 ? -1 : 1))] === biome[v]) j = v; }
      const o = (ty * T + y + PAD) * wide + tx * T + x + PAD; zone[o] = j; lift[o] = j === i ? u : level(biome[j]);
    }
  }
  for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
    const X = tx0 + tx, Y = ty0 + ty; if (X >= w || Y >= h) continue;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const o = (ty * T + y + PAD) * wide + tx * T + x + PAD, i = zone[o], t = lift[o], q = (ty * T + y) * side + tx * T + x, b = biome[i];
      let c = top(l, i, x, y);
      // Pared: la cara que mira al sur ocupa las últimas filas del bloque alto; la del este, sus últimas columnas.
      let k = 0, u = t; for (let r = 1; r <= 14 && !k; r++) { const v = lift[o + r * wide]; if (v < t && r <= (t - v) * F.rise) { k = r; u = v; } }
      if (k) { const p = wallOf(b); c = k === 1 ? mix(p[1], INK, 0.35) : p[(k - 1) % F.rise === 0 ? 1 : 0]; if (k === (t - u) * F.rise) c = mix(TONE[b][2], c, 0.15); }
      else if (t) {
        let e = 0; for (let r = 1; r <= F.side && !e; r++) if (lift[o + r] < t) e = r; if (e) c = wallOf(b)[1]; else if (lift[o - wide] < t || lift[o - 1] < t) c = TONE[b][2];
        else { let s = 0; for (let r = 1; r <= F.cast && !s; r++) if (lift[o - r * wide] > t || lift[o - r] > t) s = r; if (s) c = mix(c, INK, 0.3); else if (biome[zone[o + wide]] !== b || biome[zone[o + 1]] !== b) c = mix(TONE[b][1], INK, 0.12); }
      } else if (isWater(b)) { let s = 0; const dry = (p: number) => !isWater(biome[zone[p]]); if (dry(o - wide) || dry(o + wide) || dry(o - 1) || dry(o + 1)) c = FOAM; else if (look === 'relieve') { for (let r = 2; r <= 3 && !s; r++) if (dry(o - r * wide)) s = r; if (s) c = mix(c, INK, 0.22); } }
      out[q] = c;
    }
  }
}
/** Color de la cara de arriba de un bloque. */
function top(l: Land, i: number, x: number, y: number): number {
  const { w, h, biome } = l, b = biome[i], X = i % w, Y = (i / w) | 0, v = hash2(i, 91);
  if (isWater(b) && b !== B.REEF) {
    if (b === B.RIVER) return TONE[b][0]; let near = false; for (let q = -1; q <= 1 && !near; q++) for (let p = -1; p <= 1; p++) { const a = X + p, e = Y + q; if (a >= 0 && e >= 0 && a < w && e < h && !isWater(biome[e * w + a])) { near = true; break; } }
    return near ? COAST : TONE[b][0];
  }
  const f = l.cor(i) > clump(X, Y, 93) ? CORS : l.rad(i) > clump(X, Y, 94) ? RADS : l.ash(i) > clump(X, Y, 95) ? ASHES : l.cold(i) * 1.5 > clump(X, Y, 96) ? SNOWS : TONE[b], m = v < 0.62 ? null : M[f === SNOWS ? 'drift' : DRESS[b][v < 0.82 ? 0 : 1]], c = m?.[y][x] ?? '.';
  return c === 'd' ? f[1] : c === 'l' ? f[2] : c === 'r' ? CORAL[Math.floor(v * 97) % 3] : f === TONE[b] && l.bare(i) && (b === B.PLAINS || b === B.FOREST || b === B.SAVANNA || b === B.STEPPE) && x > 1 && x < 6 && y > 2 && y < 6 ? mix(f[0], EARTH[0], 0.45) : f[0];
}
/** Camino recto, de cuatro píxeles, unido a los vecinos. `bits`: norte, este, sur, oeste. */
export function lane(out: Uint32Array, side: number, X: number, Y: number, bits: number): void {
  const on = (x: number, y: number) => (x >= 2 && x < 6 && y >= 2 && y < 6) || (x >= 2 && x < 6 && ((bits & 1 && y < 2) || (bits & 4 && y > 5))) || (y >= 2 && y < 6 && ((bits & 8 && x < 2) || (bits & 2 && x > 5)));
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { if (!on(x, y)) continue; const edge = !on(x, y + 1) && y < 7; out[(Y + y) * side + X + x] = edge ? PATH[1] : PATH[0]; }
}
/** Campo labrado: la casilla entera, en surcos rectos, con borde sólo donde termina. */
export function plough(out: Uint32Array, side: number, X: number, Y: number, bits: number, wet: boolean): void { const p = wet ? WETROW : FURROW; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) out[(Y + y) * side + X + x] = (y & 3) === 3 || (x === 0 && !(bits & 8)) || (x === 7 && !(bits & 2)) || (y === 0 && !(bits & 1)) ? p[1] : p[0]; }
/** Espuma y olas: cuatro cuadros. La espuma deja huecos que corren por la orilla y mar adentro hay rayas cortas que avanzan de a un píxel. */
export function swell(cx: CanvasRenderingContext2D, l: { w: number; h: number; biome: Uint8Array }, x: number, y: number, f: number): void {
  const { w, h, biome } = l, i = y * w + x, b = biome[i], dry = (a: number, e: number) => a >= 0 && e >= 0 && a < w && e < h && !isWater(biome[e * w + a]), X = x * T, Y = y * T, k = ((x * 5 + y * 3) >> 0) + f * 2;
  cx.fillStyle = b === B.RIVER ? FLAT[b][0] : '#74cdf2'; if (dry(x, y - 1)) cx.fillRect(X + (k & 7), Y, 2, 1); if (dry(x, y + 1)) cx.fillRect(X + (k & 7), Y + 7, 2, 1); if (dry(x - 1, y)) cx.fillRect(X, Y + (k & 7), 1, 2); if (dry(x + 1, y)) cx.fillRect(X + 7, Y + (k & 7), 1, 2);
  if (hash2(i, 97) < 0.22) { cx.fillStyle = FLAT[b][2]; const a = 1 + Math.floor(hash2(i, 98) * 2) + (f < 3 ? f : 1), e = 2 + Math.floor(hash2(i, 99) * 4); cx.fillRect(X + a, Y + e, 3, 1); }
}
