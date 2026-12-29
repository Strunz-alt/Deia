import { hash2 } from '../core/rng';
import { B, isWater } from '../world/biomes';
import { GROUND, abgr, mix } from './palette';

/**
 * Pintura del suelo a ocho píxeles por casilla: cada píxel se ve, sin bordes suavizados. Es a la manera de los juegos de dioses en píxeles: tonos planos, pocas marcas y bien dibujadas, y el relieve
 * en escalones con su pared a la vista. No usa texturas: cada bioma tiene cuatro tonos y unas pocas marcas repartidas.
 */
export const T = 8;
const PAD = 12, INK = abgr('#1c1a2e'), LIGHT = abgr('#fff6d2');
/** Tono de base, sombra, luz y marca de cada bioma. */
export const TONES: Record<number, [number, number, number, number]> = Object.fromEntries(Object.entries(GROUND).map(([k, [a, b, c]]) => [k, [abgr(a), abgr(b), abgr(c), mix(abgr(b), INK, 0.2)]]));
const FOAM = abgr('#e9fbff'), SHOAL = abgr('#6fcbf0'), WETSAND = abgr('#dcbd77');
const EARTH = [abgr('#9a6b40'), abgr('#7c5232'), abgr('#b98552')], ROCK = [abgr('#7d7b86'), abgr('#605e6b'), abgr('#9d9ba6')], BASALT = [abgr('#4a3740'), abgr('#38292f'), abgr('#65505a')];
const SNOWS = [abgr('#f3f8ff'), abgr('#d3e2f3')], ASHES = [abgr('#4d4646'), abgr('#3a3436')], RADS = [abgr('#8be04e'), abgr('#5fb236')], CORS = [abgr('#6b3a7d'), abgr('#4d2560')];
const EMBER = abgr('#ff8a3c'), GLOW = abgr('#b6fff0'), CORAL = ['#e8788a', '#f0a37c', '#c987d6', '#f3d38a'].map(abgr);
const SPROUT = [abgr('#6f8f3a'), abgr('#8fae4a')];
export const FIELD = [abgr('#b07f4e'), abgr('#8d6038'), abgr('#c4955f')], ROADS = [abgr('#d8b67c'), abgr('#b08a54'), abgr('#e9cd99')], MUD = [abgr('#9a6c42'), abgr('#7a5130'), abgr('#ae8052')];

/** Altura en píxeles de cada escalón: agua, llano, loma, montaña y cumbre. */
const RISE = [0, 2, 4, 7, 10];
export const step = (b: number): number => (isWater(b) || b === B.LAVA || b === B.BEACH ? 0 : b === B.HILLS || b === B.CLIFF ? 2 : b === B.MOUNTAIN || b === B.VOLCANO ? 3 : b === B.PEAK ? 4 : 1);
const wallOf = (b: number): number[] => (b === B.VOLCANO || b === B.ASH ? BASALT : b === B.CLIFF || b === B.HILLS || b === B.MOUNTAIN || b === B.PEAK || b === B.SNOW || b === B.TUNDRA ? ROCK : EARTH);

/** Marcas chicas: `d` tono de marca, `s` sombra, `l` luz. */
const MARK = {
  tuft: ['d.d', '.d.'], blade: ['d', 'd'], tall: ['d.d', 'ddd'], lit: ['l.', '.l'], speck: ['ss'], dash: ['lll'], ripple: ['.ss', 's..'], long: ['.sss', 's...'], pebble: ['ls', 'sd'], leaf: ['ll', 'sd'], needle: ['d.d'], crack: ['d.', '.d'], spark: ['l'], puddle: ['.ss.', 'ssss'], chip: ['ld'], ember: ['e'], glow: ['.g.', 'g.g'],
};
type Mark = keyof typeof MARK;
/** Marcas de cada bioma y qué parte de las celdas de 12 px las lleva. */
const DRESS: Record<number, [number, Mark[]]> = {
  [B.BEACH]: [0.16, ['ripple', 'speck', 'speck', 'pebble']], [B.PLAINS]: [0.3, ['tuft', 'blade', 'lit', 'blade', 'speck']], [B.SAVANNA]: [0.34, ['tall', 'blade', 'speck', 'lit']], [B.FOREST]: [0.42, ['tuft', 'tall', 'leaf', 'lit', 'blade']],
  [B.JUNGLE]: [0.55, ['leaf', 'leaf', 'tall', 'tuft']], [B.DESERT]: [0.2, ['long', 'ripple', 'speck', 'pebble']], [B.TUNDRA]: [0.26, ['pebble', 'blade', 'speck', 'lit']], [B.TAIGA]: [0.38, ['needle', 'tuft', 'lit', 'speck']],
  [B.SNOW]: [0.12, ['long', 'spark', 'speck']], [B.SWAMP]: [0.42, ['puddle', 'tall', 'blade', 'puddle']], [B.HILLS]: [0.32, ['tuft', 'pebble', 'lit', 'blade']], [B.MOUNTAIN]: [0.38, ['crack', 'chip', 'pebble', 'speck']], [B.PEAK]: [0.2, ['crack', 'spark', 'long']],
  [B.VOLCANO]: [0.4, ['crack', 'chip', 'speck']], [B.LAVA]: [0.35, ['long', 'dash', 'spark']], [B.WASTE]: [0.3, ['crack', 'pebble', 'speck']],
  [B.STEPPE]: [0.36, ['blade', 'tall', 'blade', 'speck', 'lit']], [B.COLD]: [0.28, ['pebble', 'chip', 'crack', 'speck']], [B.ASH]: [0.4, ['crack', 'speck', 'chip', 'ember']], [B.MAGIC]: [0.5, ['leaf', 'glow', 'tuft', 'glow', 'tall']], [B.OASIS]: [0.42, ['tuft', 'tall', 'leaf', 'lit']], [B.CLIFF]: [0.36, ['chip', 'pebble', 'crack', 'blade']],
};

/** Ruido suave que se repite cada 384 puntos; cada píxel del suelo avanza tres. */
const M = 384, field = (k: number, S: number): Float32Array => {
  const L = M / S, t = new Float32Array(M * M), ease = (f: number) => f * f * (3 - 2 * f), at = (x: number, y: number) => hash2(x % L, y % L, k);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const a = (x / S) | 0, b = (y / S) | 0, f = ease((x % S) / S), g = ease((y % S) / S), u = at(a, b) * (1 - f) + at(a + 1, b) * f, v = at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f; t[y * M + x] = u * (1 - g) + v * g; } return t;
};
let WX: Float32Array, WY: Float32Array, FINE: Float32Array, SPOT: Float32Array | null = null;
const get = (t: Float32Array, x: number, y: number): number => t[((((y * 3) % M) + M) % M) * M + ((((x * 3) % M) + M) % M)];

const ready = (): void => { if (!SPOT) { WX = field(60, 24); WY = field(61, 24); FINE = field(63, 8); SPOT = field(62, 32); } };
const W4 = new Float32Array(4), I4 = new Int32Array(4);
/** Tile que se ve en un punto del mapa (en píxeles de ocho por tile). Gana el bioma que más pesa entre los cuatro centros vecinos: así las esquinas salen redondas, y el ruido les saca lo parejo. */
export function where(biome: Uint8Array, w: number, h: number, gx: number, gy: number): number {
  ready(); const m = ((((gy * 3) % M) + M) % M) * M + ((((gx * 3) % M) + M) % M), f = (FINE[m] - 0.5) * 2.4, u = (gx + 0.5 + (WX[m] - 0.5) * 6 + f) / T - 0.5, v = (gy + 0.5 + (WY[m] - 0.5) * 6 + f) / T - 0.5, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b;
  const x0 = a < 0 ? 0 : a >= w ? w - 1 : a, x1 = a + 1 < 0 ? 0 : a + 1 >= w ? w - 1 : a + 1, y0 = (b < 0 ? 0 : b >= h ? h - 1 : b) * w, y1 = (b + 1 < 0 ? 0 : b + 1 >= h ? h - 1 : b + 1) * w, A = y0 + x0, C = biome[A]; if (biome[y0 + x1] === C && biome[y1 + x0] === C && biome[y1 + x1] === C) return q < 0.5 ? (p < 0.5 ? A : y0 + x1) : p < 0.5 ? y1 + x0 : y1 + x1;
  I4[0] = A; I4[1] = y0 + x1; I4[2] = y1 + x0; I4[3] = y1 + x1; W4[0] = (1 - p) * (1 - q); W4[1] = p * (1 - q); W4[2] = (1 - p) * q; W4[3] = p * q; let best = 0, top = -1, own = -1;
  for (let k = 0; k < 4; k++) { const c = biome[I4[k]]; let s = c === B.RIVER ? 0.07 : 0; for (let j = 0; j < 4; j++) if (biome[I4[j]] === c) s += W4[j]; if (s > top + 1e-6 || (s > top - 1e-6 && W4[k] > own)) { top = s; own = W4[k]; best = I4[k]; } } return best;
}
/** Lo que el pintor necesita saber del mundo, tile por tile. */
export interface Land { w: number; h: number; biome: Uint8Array; /** Cuánto frío, ceniza, radiación y corrupción cubre cada tile, de 0 a 1. */ cold: (i: number) => number; ash: (i: number) => number; rad: (i: number) => number; cor: (i: number) => number; bare: (i: number) => boolean; road: (i: number) => boolean; crop: (i: number) => boolean; free: (i: number) => boolean }

const zone = new Int32Array((8 * T + PAD * 2) ** 2), lift = new Uint8Array(zone.length), deep = new Float32Array(14 * 14);
/** Pinta un cuadro de `n`×`n` tiles a partir de (tx0, ty0) en `out`, de `n`·8 píxeles de lado. */
export function paint(l: Land, tx0: number, ty0: number, n: number, out: Uint32Array): void {
  ready();
  const side = n * T, wide = side + PAD * 2, X0 = tx0 * T, Y0 = ty0 * T, { w, h, biome } = l, clampX = (x: number) => (x < 0 ? 0 : x >= w ? w - 1 : x), clampY = (y: number) => (y < 0 ? 0 : y >= h ? h - 1 : y);
  // A qué tile pertenece cada píxel: los límites se corren con ruido suave, así ninguna costa ni ningún bosque termina en línea recta.
  for (let y = 0; y < wide; y++) { const gy = Y0 + y - PAD; for (let x = 0; x < wide; x++) { const i = where(biome, w, h, X0 + x - PAD, gy), o = y * wide + x; zone[o] = i; lift[o] = step(biome[i]); } }
  // Distancia a tierra, para los escalones de color del agua.
  let sea = false; const D = n + 2; for (let b = 0; b < D; b++) for (let a = 0; a < D; a++) { const tx = clampX(tx0 + a - 1), ty = clampY(ty0 + b - 1); let d = 0; if (isWater(biome[ty * w + tx])) { sea = true; d = 6; for (let q = -5; q <= 5; q++) for (let p = -5; p <= 5; p++) { const r = Math.hypot(p, q); if (r < d && !isWater(biome[clampY(ty + q) * w + clampX(tx + p)])) d = r; } } deep[b * D + a] = d; }
  const near = new Int32Array(5), above = new Int32Array(5);
  for (let x = 0; x < side; x++) {
    near.fill(1e6); above.fill(-1e6); const px = x + PAD, gx = X0 + x;
    // Paredes: se recorre la columna de abajo hacia arriba, recordando dónde empieza cada escalón más bajo.
    for (let y = wide - 1; y >= PAD + side; y--) near[lift[y * wide + px]] = y;
    for (let y = PAD + side - 1; y >= PAD; y--) {
      const o = y * wide + px, i = zone[o], b = biome[i], t = lift[o], gy = Y0 + y - PAD, tone = TONES[b], q = (y - PAD) * side + x; near[t] = y; let c: number;
      if (isWater(b)) c = water(l, o, px, y, wide, b, gx, gy, sea ? depth(x, y - PAD, D) : 9);
      else {
        const grit = hash2(gx, gy, 88), s = get(SPOT!, (gx / 2) | 0, (gy / 2) | 0) * 0.65 + get(SPOT!, gx + 31, gy + 16) * 0.35 + (grit - 0.5) * 0.1, k = grit < 0.05 ? 1 : grit > 0.96 ? 2 : s < 0.36 ? 1 : s > 0.66 ? 2 : 0; // Tramado: los tonos se mezclan píxel a píxel.
        c = tone[k];
        const fine = get(FINE, gx + 6, gy + 2) * 0.4 + get(SPOT!, gx + 67, gy + 40) * 0.6; if (((b >= B.PLAINS && b <= B.HILLS) || b === B.STEPPE || b === B.MAGIC || b === B.OASIS || b === B.CLIFF) && l.bare(i) && fine > 0.52) c = mix(c, EARTH[2], 0.42);
        const cover = (v: number, p: number[]) => { if (v <= 0 || fine > v) return; c = fine > v - 0.035 ? p[1] : p[0]; }; cover(l.cold(i) * 1.5, SNOWS); cover(l.ash(i), ASHES); cover(l.rad(i), RADS); cover(l.cor(i), CORS);
        let wall = 0, tall = 0; for (let u = t - 1; u >= 0 && !wall; u--) { const k2 = near[u] - y, r = RISE[t] - RISE[u]; if (k2 > 0 && k2 <= r) { wall = k2; tall = r; } }
        if (wall) { const p = wallOf(b), v = hash2(gx, wall, 71); c = wall === 1 ? mix(p[1], INK, 0.4) : wall === tall ? mix(c, LIGHT, 0.3) : v < 0.28 ? p[1] : v > 0.8 ? p[2] : p[0]; if (tall > 3 && wall < tall * 0.45) c = mix(c, INK, 0.16); }
        else {
          const N = o - wide, S = o + wide; if (lift[N] < t) c = mix(c, LIGHT, 0.34); else if (lift[o - 1] < t || lift[o + 1] < t) c = mix(c, INK, 0.3); // Filo de arriba con luz; los costados, en sombra.
          else if (lift[S] === t && biome[zone[S]] !== b) c = tone[3]; else if (lift[N] === t && biome[zone[N]] !== b) c = mix(c, LIGHT, 0.12);
          if (b === B.BEACH) for (let r = 1; r < 2; r++) if (isWater(biome[zone[o + r * wide]]) || isWater(biome[zone[o - r * wide]]) || isWater(biome[zone[o + r]]) || isWater(biome[zone[o - r]])) { c = WETSAND; break; }
        }
      }
      out[q] = c;
    }
    // Sombra que cada escalón echa sobre lo que tiene al pie.
    for (let y = 0; y < PAD + side; y++) { const o = y * wide + px, t = lift[o]; above[t] = y; if (y < PAD) continue; for (let u = 4; u > t; u--) { const d = y - above[u], r = 1 + ((RISE[u] - RISE[t]) >> 2); if (d > 0 && d <= r) { const q = (y - PAD) * side + x; out[q] = mix(out[q], INK, 0.26); break; } } }
  }
  dress(l, tx0, ty0, n, side, out, wide);
}
function depth(x: number, y: number, D: number): number { const u = x / T + 0.5, v = y / T + 0.5, a = u | 0, b = v | 0, f = u - a, g = v - b, at = (p: number, q: number) => deep[Math.min(D - 1, q) * D + Math.min(D - 1, p)]; return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g; }
/** El agua va por escalones de color, de la espuma de la orilla al azul de mar adentro. */
function water(l: Land, o: number, _x: number, _y: number, wide: number, b: number, gx: number, gy: number, d: number): number {
  const dry = (r: number) => !isWater(l.biome[zone[o - r * wide]]) || !isWater(l.biome[zone[o + r * wide]]) || !isWater(l.biome[zone[o - r]]) || !isWater(l.biome[zone[o + r]]), t = TONES[b], n = get(SPOT!, gx, gy) + (hash2(gx, gy, 89) - 0.5) * 0.1, rim = Math.min(gx, gy, l.w * T - 1 - gx, l.h * T - 1 - gy) / T + (n - 0.5) * 3; if (dry(1)) return b === B.RIVER ? mix(t[2], FOAM, 0.55) : FOAM;
  if (b === B.RIVER) return dry(2) ? t[2] : n < 0.4 ? t[1] : t[0]; const v = d + (n - 0.5) * 0.9;
  if (rim < 1.6) return TONES[B.DEEP][0]; if (rim < 3 && d > 1.2) return TONES[B.DEEP][2]; // El mapa se pierde en mar abierto, sin corte.
  if (b === B.REEF) { const c = hash2(gx >> 1, gy >> 1, 92), m = get(SPOT!, gx + 90, gy + 13); return dry(1) ? SHOAL : m > 0.6 && c > 0.42 ? CORAL[Math.floor(hash2(gx >> 3, gy >> 3, 93) * CORAL.length)] : m > 0.52 ? t[2] : n < 0.4 ? t[1] : t[0]; }
  if (b === B.LAKE) return v < 1 ? mix(t[2], SHOAL, 0.6) : v < 2 ? t[2] : n < 0.38 ? t[1] : t[0];
  if (v < 1.15) return SHOAL; if (v < 2.1) return TONES[B.SEA][2]; if (v < 3.4) return TONES[B.SEA][0]; if (v < 4.6) return b === B.DEEP ? mix(TONES[B.SEA][1], t[2], 0.5) : TONES[B.SEA][1]; return n < 0.36 ? t[1] : n > 0.7 ? t[2] : t[0];
}
/** Marcas, peñascos y picos. */
function dress(l: Land, tx0: number, ty0: number, n: number, side: number, out: Uint32Array, wide: number): void {
  const G = 6, X0 = tx0 * T, Y0 = ty0 * T; for (let b = Math.floor(Y0 / G) - 1; b <= (Y0 + side) / G; b++) for (let a = Math.floor(X0 / G) - 1; a <= (X0 + side) / G; a++) {
    const x = a * G + Math.floor(hash2(a, b, 74) * 4) - X0, y = b * G + Math.floor(hash2(a, b, 75) * 4) - Y0, o = (y + 1 + PAD) * wide + x + 1 + PAD, i = zone[o]; if (i === undefined) continue; const k = l.biome[i], d = DRESS[k]; if (!d || hash2(a, b, 76) > d[0] || l.road(i) || l.crop(i) || l.cold(i) > 0.3 || l.ash(i) || l.cor(i) > 0.2) continue;
    if (biomeAt(l, x + 4, y + 1, wide) !== k || biomeAt(l, x - 1, y + 1, wide) !== k || biomeAt(l, x + 1, y + 5, wide) !== k) continue; const m = MARK[d[1][Math.floor(hash2(a, b, 77) * d[1].length)]], t = TONES[k]; m.forEach((r, q) => { for (let p = 0; p < r.length; p++) if (r[p] !== '.') dot(out, side, x + p, y + q, r[p] === 'd' ? t[3] : r[p] === 's' ? t[1] : r[p] === 'e' ? EMBER : r[p] === 'g' ? GLOW : t[2]); });
  }
  // Picos: uno por tile en la montaña, de tamaños distintos, con una cara al sol y la otra en sombra.
  for (let ty = ty0 - 1; ty <= ty0 + n + 1; ty++) for (let tx = tx0 - 1; tx <= tx0 + n; tx++) {
    if (tx < 0 || ty < 0 || tx >= l.w || ty >= l.h) continue; const i = ty * l.w + tx, b = l.biome[i], r = hash2(i, 78), c = b === B.PEAK ? 0.6 : b === B.MOUNTAIN || b === B.VOLCANO ? 0.42 : b === B.HILLS ? 0.16 : 0; if (r > c || !l.free(i) || (ty + 1 < l.h && step(l.biome[i + l.w]) < step(b))) continue;
    const big = 0.7 + hash2(i, 79) * 0.6, half = Math.round((b === B.HILLS ? 3 : 4) * big), hgt = Math.round((b === B.HILLS ? 3 : b === B.PEAK ? 8 : 6) * big), cx = (tx - tx0) * T + 4 + Math.round((hash2(i, 80) - 0.5) * 3), cy = (ty - ty0) * T + 6, t = TONES[b], p = b === B.VOLCANO ? BASALT : ROCK;
    for (let y = 0; y < hgt; y++) { const f = b === B.HILLS ? Math.sqrt(1 - (y / hgt) ** 2) : 1 - y / hgt, jag = Math.round((hash2(i, y >> 1, 81) - 0.5) * 2), e = Math.max(1, Math.round(half * f)); for (let x = -e; x <= e; x++) { const lit = x < jag, edge = x === -e || x === e; let c = b === B.HILLS ? (edge ? t[3] : lit ? t[2] : t[1]) : edge ? mix(p[1], INK, 0.45) : lit ? p[2] : p[1]; if (b !== B.HILLS && !edge && hash2(cx + x + i, y, 82) < 0.14) c = p[0]; if ((b === B.PEAK || l.cold(i) > 0.2) && y > hgt * (0.5 + hash2(i, x, 83) * 0.18) && !edge) c = lit ? SNOWS[0] : SNOWS[1]; dot(out, side, cx + x, cy - y, c); } }
    for (let x = -half; x <= half + 1; x++) shade(out, side, cx + x, cy + 1);
  }
}
const biomeAt = (l: Land, x: number, y: number, wide: number): number => { const a = x + PAD, b = y + PAD; return a < 0 || b < 0 || a >= wide || b >= wide ? -1 : l.biome[zone[b * wide + a]]; };
export const dot = (out: Uint32Array, side: number, x: number, y: number, c: number): void => { if (x >= 0 && y >= 0 && x < side && y < side) out[y * side + x] = c; };
/** ¿Ese píxel del último cuadro pintado quedó del lado del agua? */
export const soaked = (biome: Uint8Array, side: number, x: number, y: number): boolean => isWater(biome[zone[(y + PAD) * (side + PAD * 2) + x + PAD]]);
/** Sombra redonda de un árbol. */
export function shadow(out: Uint32Array, side: number, cx: number, cy: number): void { for (let y = -1; y <= 1; y++) for (let x = -4; x <= 4; x++) if ((x / 4.4) ** 2 + (y / 1.5) ** 2 < 1) shade(out, side, cx + x, cy + y); }
const shade = (out: Uint32Array, side: number, x: number, y: number): void => { if (x >= 0 && y >= 0 && x < side && y < side) out[y * side + x] = mix(out[y * side + x], INK, 0.28); };

/** Camino de tierra: une los centros de los tiles vecinos con un trazo de borde irregular. `bits`: norte, este, sur, oeste. */
export function track(out: Uint32Array, side: number, X: number, Y: number, gx: number, gy: number, bits: number, p = ROADS): void {
  const inside = (x: number, y: number): number => { const r = 2.6 + (get(FINE, gx + x, gy + y) - 0.5) * 1.4, u = x - 3.5, v = y - 3.5; let d = Math.hypot(u, v) - 0.4; if (bits & 1 && v < 0) d = Math.min(d, Math.abs(u)); if (bits & 4 && v > 0) d = Math.min(d, Math.abs(u)); if (bits & 2 && u > 0) d = Math.min(d, Math.abs(v)); if (bits & 8 && u < 0) d = Math.min(d, Math.abs(v)); return r - d; };
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = inside(x, y); if (d <= 0) continue; const n = get(SPOT!, gx + x, gy + y); dot(out, side, X + x, Y + y, d < 0.55 ? p[1] : n > 0.68 ? p[2] : hash2(gx + x, gy + y, 84) < 0.06 ? p[1] : p[0]); }
}
/** Tierra labrada: surcos parejos y un borde de tierra revuelta donde termina el campo. */
export function till(out: Uint32Array, side: number, X: number, Y: number, gx: number, gy: number, bits: number, wet: boolean, skip: (x: number, y: number) => boolean = () => false): void {
  const p = wet ? MUD : FIELD; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const j = get(FINE, gx + x, gy + y) > 0.6 ? 1 : 0, n = bits & 1 ? 99 : y, e = bits & 2 ? 99 : T - 1 - x, s = bits & 4 ? 99 : T - 1 - y, o = bits & 8 ? 99 : x, d = Math.min(n, e, s, o), corner = Math.min(n + e, n + o, s + e, s + o); if (d < j || corner < j + 1 || skip(X + x, Y + y)) continue;
    // Surcos de cuatro píxeles, con terrones y brotes sobre el lomo.
    const r = (gy + y) & 3, h = hash2(gx + x, gy + y, 85); dot(out, side, X + x, Y + y, d === j ? p[1] : r === 3 ? mix(p[0], p[1], h < 0.15 ? 0.3 : 0.8) : r === 0 && h < 0.16 ? SPROUT[h < 0.08 ? 0 : 1] : r === 0 ? mix(p[0], p[2], 0.7) : h < 0.07 ? mix(p[0], p[1], 0.5) : h > 0.94 ? p[2] : p[0]);
  }
}
