import { MONTH_TEMP, monthOf } from '../core/calendar';
import { hash2 } from '../core/rng';
import type { Sim } from '../sim/sim';
import { B, isWater } from '../world/biomes';
import { STUMP, bushCap } from '../world/deposits';
import { ORE } from '../world/world';
import { canvas, tone } from './art/base';
import { cut, frames, raw } from './art/atlas';

/**
 * Suelo de cerca, a 24 píxeles por casilla, compuesto con las texturas de la hoja. Se arma por cuadros de 8×8 casillas a medida que
 * se miran y se guardan los últimos. De lejos alcanza el lienzo chico de `Terrain`, que siempre queda debajo.
 */
const T = 24, N = 8, SIDE = T * N, KEEP = 420;
const SOIL: Record<number, string> = { [B.DEEP]: 'oceano_profundo', [B.SEA]: 'mar_costero', [B.LAKE]: 'lago', [B.RIVER]: 'rio', [B.BEACH]: 'playa', [B.PLAINS]: 'llanura', [B.SAVANNA]: 'sabana', [B.FOREST]: 'bosque', [B.JUNGLE]: 'selva', [B.DESERT]: 'desierto', [B.TUNDRA]: 'tundra', [B.TAIGA]: 'taiga', [B.SNOW]: 'nieve', [B.SWAMP]: 'pantano', [B.HILLS]: 'colinas', [B.MOUNTAIN]: 'montana', [B.PEAK]: 'cumbre', [B.VOLCANO]: 'volcan', [B.LAVA]: 'lava', [B.WASTE]: 'yermo' };
const VEIN: Record<number, string> = { [ORE.STONE]: 'piedra', [ORE.IRON]: 'hierro', [ORE.COAL]: 'carbon', [ORE.GOLD]: 'oro', [ORE.COPPER]: 'cobre', [ORE.TIN]: 'estano', [ORE.CLAY]: 'arcilla', [ORE.PIT]: 'agotada' };
const GRASSY = new Set<number>([B.PLAINS, B.FOREST, B.SAVANNA, B.JUNGLE, B.TAIGA, B.SWAMP, B.HILLS]);
/** Roca de verdad: a su pie va el acantilado. */
const ROCKY = (b: number) => b === B.MOUNTAIN || b === B.PEAK || b === B.VOLCANO;
/** Ruido suave que se repite cada 384 píxeles: corre los límites entre suelos y reparte nieve, ceniza y manchas. */
const M = 384, wave = (k: number) => {
  const L = 32, S = M / L, t = new Float32Array(M * M), at = (x: number, y: number) => hash2(x % L, y % L, k);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const a = (x / S) | 0, b = (y / S) | 0, f = (x % S) / S, g = (y % S) / S, u = at(a, b) * (1 - f) + at(a + 1, b) * f, v = at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f; t[y * M + x] = u * (1 - g) + v * g; } return t;
};
let WX: Float32Array | null = null, WY: Float32Array, SPOT: Float32Array;
interface Chunk { c: HTMLCanvasElement; x: CanvasRenderingContext2D; seen: number; stale: boolean }

export class Ground {
  private chunks = new Map<number, Chunk>(); private cols: number; private n = 0; private out = new Uint32Array(SIDE * SIDE); private im = new ImageData(new Uint8ClampedArray(this.out.buffer), SIDE, SIDE);
  constructor(private sim: Sim, /** Árbol dibujado en cada casilla, para su sombra. */ private wood: { kind: Uint8Array; x: (i: number) => number; y: (i: number) => number }) { this.cols = Math.ceil(sim.w.w / N); if (!WX) { WX = wave(60); WY = wave(61); SPOT = wave(62); } }
  /** Algo cambió en una casilla. Los bordes dependen de sus vecinas, así que también se marca el cuadro de al lado. */
  touch(x: number, y: number): void { for (const [a, b] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const c = this.chunks.get(((y + b) >> 3) * this.cols + ((x + a) >> 3)); if (c) c.stale = true; } }
  all(): void { for (const c of this.chunks.values()) c.stale = true; }

  draw(cx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
    this.n++; let fresh = 0; const { w, h } = this.sim.w, t0 = performance.now(); cx.imageSmoothingEnabled = false;
    for (let b = Math.max(0, y0) >> 3; b <= Math.min(h - 1, y1) >> 3; b++) for (let a = Math.max(0, x0) >> 3; a <= Math.min(w - 1, x1) >> 3; a++) {
      const key = b * this.cols + a; let c = this.chunks.get(key);
      // Los cuadros nuevos tienen prioridad; los que sólo cambiaron se rehacen de a pocos por vez.
      if (!c || (c.stale && fresh < 5)) { if (performance.now() - t0 > (c ? 3 : 9)) { if (!c) continue; } else { if (!c) { const [q, x] = canvas(SIDE, SIDE); this.chunks.set(key, (c = { c: q, x, seen: 0, stale: false })); } this.build(c, a * N, b * N); c.stale = false; fresh++; } }
      c.seen = this.n; cx.drawImage(c.c, 0, 0, SIDE, SIDE, a * 64, b * 64, 64, 64);
    }
    if (this.chunks.size > KEEP) for (const [k, c] of [...this.chunks].sort((p, q) => p[1].seen - q[1].seen).slice(0, this.chunks.size - KEEP + 40)) if (c.seen !== this.n) this.chunks.delete(k);
  }

  private build(ch: Chunk, tx0: number, ty0: number): void {
    const { sim: { w }, out, sim } = this, mt = MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate; out.fill(0);
    for (let ty = ty0; ty < Math.min(w.h, ty0 + N); ty++) for (let tx = tx0; tx < Math.min(w.w, tx0 + N); tx++) this.soil(tx, ty, (ty - ty0) * T * SIDE + (tx - tx0) * T, mt);
    const x = ch.x; x.putImageData(this.im, 0, 0);
    for (let ty = ty0; ty < Math.min(w.h, ty0 + N); ty++) for (let tx = tx0; tx < Math.min(w.w, tx0 + N); tx++) this.things(x, tx, ty, (tx - tx0) * T, (ty - ty0) * T, mt);
  }
  /** Textura de una casilla. Entre dos suelos de tierra el límite se deforma; entre tierra y agua queda recto, porque encima va la orilla. */
  private soil(tx: number, ty: number, o: number, mt: number): void {
    const { sim: { w }, out } = this, W = w.w, i = ty * W + tx, b = w.biome[i], wet = isWater(b), steep = ROCKY(b), near: number[] = [i]; let mixed = false;
    // Con quién comparte límite: vecinas de tierra del mismo escalón.
    const nb = (x: number, y: number): number => { if (x < 0 || y < 0 || x >= W || y >= w.h) return i; const j = y * W + x, q = w.biome[j]; return isWater(q) !== wet || ROCKY(q) !== steep || (wet && q !== b && (q === B.RIVER || b === B.RIVER)) ? i : j; };
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const j = nb(tx + x, ty + y); near[(y + 1) * 3 + x + 1] = j; if (j !== i && (w.biome[j] !== b || w.corr[j] !== w.corr[i] || w.rad[j] !== w.rad[i])) mixed = true; }
    const tex = near.map((j) => raw('suelo_' + SOIL[w.biome[j]], Math.floor(hash2(j, 51) * 4))!), snow = raw('nieve_encima', Math.floor(hash2(i, 52) * 4))!, ash = raw('ceniza', i & 1)!, rad = raw('radiacion', i & 1)!, cor = raw('corrupcion', i & 1)!, gx0 = (tx * T) % M, gy0 = (ty * T) % M;
    const cold = near.map((j) => { const q = w.biome[j], t = w.temp[j] + mt; return !isWater(q) && q !== B.LAVA && q !== B.VOLCANO && q !== B.SNOW && q !== B.PEAK && t < -2 ? (-2 - t) / 9 : 0; }), dirty = near.some((j) => cold[near.indexOf(j)] || w.corr[j] > 8 || w.rad[j] > 12 || w.fire[j]);
    for (let y = 0; y < T; y++) { const r = ((gy0 + y) % M) * M, q = o + y * SIDE; for (let x = 0; x < T; x++) {
      const m = r + ((gx0 + x) % M); let k = 4; if (mixed) { const u = x + (WX![m] - 0.5) * 26, v = y + (WY[m] - 0.5) * 26; k = (v < 0 ? 0 : v >= T ? 6 : 3) + (u < 0 ? 0 : u >= T ? 2 : 1); }
      let c = tex[k][y * T + x]; if (dirty) { const j = near[k], n = SPOT[m] * 0.9 + (((x * 7 + y * 13) % 10) / 100); if (cold[k] && n < cold[k] * 1.6) c = snow[y * T + x] || c; if (w.fire[j] && n < 0.75) c = ash[y * T + x]; if (w.rad[j] > 12 && n < w.rad[j] / 260 + 0.12) c = rad[y * T + x]; if (w.corr[j] > 8 && n < w.corr[j] / 170 + 0.12) c = cor[y * T + x]; }
      out[q + x] = c;
    } }
  }
  /** Lo que va encima: orillas, acantilados, labranza, caminos, yacimientos y plantas. */
  private things(x: CanvasRenderingContext2D, tx: number, ty: number, X: number, Y: number, mt: number): void {
    const { sim: { w }, wood } = this, W = w.w, i = ty * W + tx, b = w.biome[i], wet = isWater(b), v = hash2(i, 53), put = (n: string, f = 0, dx = 0, dy = 0) => { const c = cut(n, f); if (c) x.drawImage(c, X + dx, Y + dy); }, foot = (n: string, f: number, u: number, d: number) => { const c = cut(n, f); if (c) x.drawImage(c, X + Math.round(u - c.width / 2), Y + Math.round(d - c.height)); };
    const bits = (f: (j: number) => boolean) => (ty > 0 && f(i - W) ? 1 : 0) | (tx < W - 1 && f(i + 1) ? 2 : 0) | (ty < w.h - 1 && f(i + W) ? 4 : 0) | (tx > 0 && f(i - 1) ? 8 : 0);
    if (wet) { const s = bits((j) => !isWater(w.biome[j])); if (s) put('borde_costa', s); } else if (!ROCKY(b) && b !== B.LAVA) { const s = bits((j) => ROCKY(w.biome[j])); if (s) put('borde_acantilado', s); }
    const crop = w.crop[i], road = w.road[i], ore = w.oreN[i] ? w.ore[i] : ORE.NONE;
    if (crop) { put('labranza', w.moist[i] > 120 ? 1 : 0); if (crop > 1) put('planta_cultivo', crop >= 200 ? 3 : crop > 110 ? 2 : crop > 45 ? 1 : 0); }
    else if (road && b === B.RIVER) { const flat = !!(bits((j) => !!w.road[j] || !isWater(w.biome[j])) & 10); for (let k = 0; k < 6; k++) { x.fillStyle = k & 1 ? '#8a6240' : '#9b7049'; if (flat) x.fillRect(X + k * 4, Y + 4, 4, 16); else x.fillRect(X + 4, Y + k * 4, 16, 4); x.fillStyle = '#5f4330'; if (flat) x.fillRect(X + k * 4 + 3, Y + 4, 1, 16); else x.fillRect(X + 4, Y + k * 4 + 3, 16, 1); } x.fillStyle = '#4b3424'; for (const e of [3, 20]) if (flat) x.fillRect(X, Y + e, T, 2); else x.fillRect(X + e, Y, 2, T); }
    else if (road) put('camino', bits((j) => !!w.road[j]));
    if (w.flood[i] && !wet) { x.globalAlpha = 0.72; put('suelo_rio', i & 3); x.globalAlpha = 1; }
    if (wood.kind[i]) { x.fillStyle = 'rgba(28,16,40,.24)'; x.beginPath(); x.ellipse(X + (wood.x(i) - tx * 8) * 3, Y + (wood.y(i) - ty * 8) * 3 - 1, 13, 4.5, 0, 0, 7); x.fill(); }
    if (crop || road || w.bld[i]) return;
    if (ore || w.ore[i] === ORE.PIT) { // La piedra se achica a medida que se la pica.
      const id = ore || ORE.PIT, c = cut('yacimiento_' + VEIN[id], v < 0.5 ? 0 : 1); if (c) { const s = id === ORE.PIT ? 1 : [0.55, 0.75, 0.9, 1][Math.min(3, w.oreN[i] >> 6)], q = Math.round(T * s); x.drawImage(c, X + ((T - q) >> 1), Y + T - q, q, q); } return;
    }
    if (wood.kind[i] || wet) return; const u = 7 + Math.floor(hash2(i, 54) * 10), d = 12 + Math.floor(hash2(i, 55) * 11), warm = w.temp[i] + mt > 0;
    if (w.trees[i] > 0 && w.trees[i] < 66 && (b === B.FOREST || b === B.TAIGA || b === B.JUNGLE || w.trees[i] <= STUMP)) { foot('planta_tocon', 0, u, d); if (w.trees[i] > 28) foot('planta_brote', 0, u + 5, d + 1); }
    else if (w.berry[i] > 0 || bushCap(w, i)) foot('planta_arbusto', w.berry[i] > 30 ? 1 : 0, 9 + (u & 7), 15 + (d & 7));
    else if (b === B.SWAMP && v < 0.3) foot('planta_junco', i & 1, u, d); else if (b === B.DESERT && v < 0.05) foot('planta_cactus', i & 1, u, Math.max(20, d));
    else if (warm && GRASSY.has(b) && w.grass[i] > 60 && v < 0.42) { foot('planta_pasto', Math.floor(v * 99) % 3, u, d); if (v < 0.08 && b !== B.SWAMP) foot('planta_flores', Math.floor(v * 999) & 3, u + 3, d - 1); }
  }
}
/** Brillo del agua, que se mueve. */
export function glint(cx: CanvasRenderingContext2D, x: number, y: number, now: number, i: number): void { const c = cut('olas', (Math.floor(now / 260) + i) % Math.max(1, frames('olas'))); if (c) cx.drawImage(c, x, y, 8, 8); }
/** Color medio de cada textura, para que el mapa de lejos no cambie de tono al acercarse. */
export function average(b: number): [string, string, string] | null {
  const l = [0, 1, 2, 3].map((f) => raw('suelo_' + SOIL[b], f)); if (!l[0]) return null; let r = 0, g = 0, u = 0, n = 0; for (const t of l) for (const c of t!) { r += c & 255; g += (c >> 8) & 255; u += (c >> 16) & 255; n++; }
  const hex = '#' + [r, g, u].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join(''); return [hex, tone(hex, -0.06), tone(hex, 0.08)];
}
