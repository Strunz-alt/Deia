import { MONTH_TEMP, monthOf, seasonOf } from '../core/calendar';
import { hash2 } from '../core/rng';
import type { Sim } from '../sim/sim';
import { B, isWater } from '../world/biomes';
import { ORE } from '../world/world';
import { GROUND, abgr, mix } from './palette';
import { TREES } from './sprites';

export const TS = 8;
const G = Object.fromEntries(Object.entries(GROUND).map(([k, v]) => [k, v.map(abgr)])) as Record<number, number[]>;
const STAMPS = Object.fromEntries(Object.entries(TREES).map(([k, t]) => [k, t.rows.map((r) => [...r].map((c) => (t.pal[c] ? abgr(t.pal[c]) : 0)))])) as Record<string, number[][]>;
const SNOW = abgr('#eef3f6'), SOIL = abgr('#8f6a42'), SOIL2 = abgr('#7c5a37'), ROAD = abgr('#c4a878'), ROAD2 = abgr('#b09565'), FOAM = abgr('#bfe3ea'), ASH = abgr('#3a332f'), RADC = abgr('#7dff5a'), CORC = abgr('#4b1f5c'), WATER = abgr('#4f9fc0'), BRIDGE = abgr('#9c7444');
/** Desplazamiento suave y repetible con el que se deforman los bordes entre tiles: costas orgánicas en vez de cuadradas. */
const WN = 128, WARP = (() => {
  const L = 32, S = WN / L, lat = (x: number, y: number, k: number) => hash2(x % L, y % L, k), o = [new Int8Array(WN * WN), new Int8Array(WN * WN)];
  o.forEach((t, k) => { for (let y = 0; y < WN; y++) for (let x = 0; x < WN; x++) { const a = (x / S) | 0, b = (y / S) | 0, f = (x % S) / S, g = (y % S) / S, top = lat(a, b, 60 + k) * (1 - f) + lat(a + 1, b, 60 + k) * f, bot = lat(a, b + 1, 60 + k) * (1 - f) + lat(a + 1, b + 1, 60 + k) * f; t[y * WN + x] = Math.round((top * (1 - g) + bot * g - 0.5) * 9); } });
  return o;
})();
const ORECOL = [0, abgr('#b9b4ac'), abgr('#b5603c'), abgr('#26242a'), abgr('#ffd447')];

/**
 * Terreno pintado por software en un lienzo de 8 px por tile. Sólo se repintan los tiles que
 * la simulación marca como sucios; los cambios de estación se reparten en varios cuadros.
 */
export class Terrain {
  canvas: HTMLCanvasElement; private cx: CanvasRenderingContext2D; private img: ImageData; private px: Uint32Array;
  private W: number; private H: number; private sweep = 0; private month = -1;
  constructor(private sim: Sim) {
    this.W = sim.w.w; this.H = sim.w.h; this.canvas = document.createElement('canvas'); this.canvas.width = this.W * TS; this.canvas.height = this.H * TS;
    this.cx = this.canvas.getContext('2d')!; this.img = this.cx.createImageData(this.W * TS, this.H * TS); this.px = new Uint32Array(this.img.data.buffer); this.full();
  }
  full(): void { for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.tile(x, y); this.cx.putImageData(this.img, 0, 0); this.sim.dirty.clear(); this.sweep = this.H; this.month = monthOf(this.sim.tick); }

  update(): void {
    const m = monthOf(this.sim.tick); if (m !== this.month) { this.month = m; if (this.sweep >= this.H) this.sweep = 0; }
    if (this.sweep < this.H) { const a = this.sweep, b = Math.min(this.H, a + Math.ceil(this.H / 24)); for (let y = a; y < b; y++) for (let x = 0; x < this.W; x++) this.tile(x, y); this.cx.putImageData(this.img, 0, 0, 0, a * TS, this.W * TS, (b - a) * TS); this.sweep = b; }
    const d = this.sim.dirty; if (!d.size) return;
    if (d.size > this.W * this.H * 0.25) { this.full(); return; }
    let n = 0;
    for (const i of d) {
      const x = i % this.W, y = (i / this.W) | 0; d.delete(i);
      // Un árbol sobresale hacia el tile de arriba; el agua reacciona a sus vecinos.
      for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && a < this.W && b < this.H) { this.tile(a, b); this.cx.putImageData(this.img, 0, 0, a * TS, b * TS, TS, TS); }
      if (++n > 900) break;
    }
  }

  private treeKind(i: number, T: number): number[][] | null {
    const w = this.sim.w; if (w.trees[i] < 66 || w.bld[i] || w.crop[i]) return null; const b = w.biome[i], v = hash2(i, 3) < 0.72, season = seasonOf(this.sim.tick);
    if (w.corr[i] > 90 || w.rad[i] > 60) return STAMPS.dead;
    if (b === B.TAIGA || b === B.TUNDRA || b === B.MOUNTAIN || (b === B.HILLS && v)) return T < -1 ? STAMPS.pineW : STAMPS.pine;
    if (b === B.JUNGLE) return v ? STAMPS.jung : STAMPS.palm; if (b === B.SAVANNA) return STAMPS.acacia; if (b === B.DESERT) return STAMPS.palm;
    if (!v) return T < -1 ? STAMPS.pineW : STAMPS.pine;
    return T < -1 ? STAMPS.oakW : season === 2 && w.temp[i] < 19 ? STAMPS.oakA : STAMPS.oak;
  }

  /** Tile al que pertenece visualmente un píxel, tras deformar el borde. */
  private at(gx: number, gy: number): number {
    const k = ((gy & (WN - 1)) * WN) + (gx & (WN - 1)), x = Math.max(0, Math.min(this.W - 1, (gx + WARP[0][k]) >> 3)), y = Math.max(0, Math.min(this.H - 1, (gy + WARP[1][k]) >> 3)); return y * this.W + x;
  }

  private tile(tx: number, ty: number): void {
    const { sim, px, W } = this, w = sim.w, i = ty * W + tx, b = w.biome[i], [base, dark, light] = G[b], stride = W * TS, o0 = ty * TS * stride + tx * TS;
    const T = w.temp[i] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate, water = isWater(b), e = w.elev[i];
    const slope = tx > 0 && ty > 0 && !water ? Math.max(-1, Math.min(1, (e - w.elev[i - W - 1]) / 16)) : 0;
    const snowy = !water && b !== B.LAVA && b !== B.VOLCANO && T < -2 ? Math.min(0.92, (-2 - T) / 9) : 0, dryness = !water && w.grass[i] < 40 && (b === B.PLAINS || b === B.FOREST || b === B.SAVANNA) ? 0.3 : 0;
    let border = false; if (!w.crop[i] && !w.road[i]) for (let y = Math.max(0, ty - 1); y <= Math.min(this.H - 1, ty + 1) && !border; y++) for (let x = Math.max(0, tx - 1); x <= Math.min(W - 1, tx + 1); x++) if (w.biome[y * W + x] !== b) { border = true; break; }
    const wet = (x: number, y: number) => isWater(w.biome[this.at(x, y)]);
    const crop = w.crop[i], road = w.road[i], ore = w.oreN[i] ? w.ore[i] : ORE.NONE;
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const h = hash2(tx * TS + x, ty * TS + y, 7); let c = h < 0.13 ? dark : h > 0.89 ? light : base;
      if (border) {
        const gx = tx * TS + x, gy = ty * TS + y, j = this.at(gx, gy), eb = w.biome[j];
        if (eb !== b) {
          const g = G[eb]; c = h < 0.13 ? g[1] : h > 0.89 ? g[2] : g[0];
          if (isWater(eb)) { if (!water && (!wet(gx - 1, gy) || !wet(gx + 1, gy) || !wet(gx, gy - 1) || !wet(gx, gy + 1))) c = eb === B.RIVER ? g[2] : FOAM; }
          else { const Tj = w.temp[j] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate; if (eb !== B.LAVA && Tj < -2 && h < (-2 - Tj) / 8) c = mix(c, SNOW, 0.86); }
          px[o0 + y * stride + x] = c; continue;
        }
        if (water && (!wet(gx - 1, gy) || !wet(gx + 1, gy) || !wet(gx, gy - 1) || !wet(gx, gy + 1))) { px[o0 + y * stride + x] = b === B.RIVER ? light : FOAM; continue; }
      }
      if (water) { if (b === B.DEEP) c = h > 0.97 ? light : base; }
      else {
        if (dryness && h < 0.5) c = mix(c, SOIL, dryness);
        if (b === B.HILLS || b === B.MOUNTAIN || b === B.PEAK || b === B.VOLCANO) { // Relieve dibujado: una loma por tile.
          const cx = Math.abs(x - 3.5), top = b === B.HILLS ? 4 : 1, ridge = top + cx * (b === B.HILLS ? 0.75 : 1.35);
          if (y >= ridge) { c = x < 4 ? light : dark; if (h < 0.18) c = base; if (b === B.PEAK && y < ridge + 2.6) c = SNOW; if (b === B.VOLCANO && y < ridge + 1.6 && cx < 2) c = light; } else c = base;
        }
        if (slope > 0.2) c = mix(c, 0xffffffff, slope * 0.12); else if (slope < -0.2) c = mix(c, 0xff000000, -slope * 0.14);
        if (crop) {
          const row = y % 3, wild = c; c = row === 0 ? SOIL2 : SOIL; if (crop === 1 && h < 0.62) c = wild; // El barbecho se cubre de pasto.
          if (crop > 1 && row !== 0) { const g = Math.min(1, crop / 200), hh = hash2(tx * 8 + x, ty * 8 + ((y / 3) | 0), 5); if (hh < 0.35 + g * 0.6) c = crop >= 200 ? abgrC.ripe : g > 0.5 ? abgrC.mid : abgrC.young; }
        } else if (road) { if (b === B.RIVER) c = BRIDGE; else { const edge = (x === 0 || x === 7 || y === 0 || y === 7) && h < 0.6; if (!edge) c = h < 0.25 ? ROAD2 : ROAD; } }
        if (snowy && !(road && h < 0.5) && h < snowy * 1.15) c = mix(c, SNOW, 0.86);
        if (w.fire[i]) c = mix(c, ASH, 0.6);
        if (w.rad[i] > 12 && h < w.rad[i] / 420 + 0.05) c = mix(c, RADC, 0.65);
      }
      if (w.corr[i] > 8 && h < w.corr[i] / 190 + 0.1) c = mix(c, CORC, 0.78);
      if (w.flood[i] && !water) c = mix(c, WATER, 0.72);
      px[o0 + y * stride + x] = c;
    }
    if (road && b === B.RIVER) for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (y > 0 && y < 7) px[o0 + y * stride + x] = x % 3 === 0 ? SOIL2 : BRIDGE;
    if (ore && !crop && !road && !w.bld[i]) { const col = ORECOL[ore], n = ore === ORE.STONE ? 1 : 3; if (ore === ORE.STONE || hash2(i, 5, 23) < 0.6) for (let k = 0; k < n; k++) { const x = 1 + Math.floor(hash2(i, k, 21) * 5), y = 3 + Math.floor(hash2(i, k, 22) * 4); px[o0 + y * stride + x] = col; px[o0 + y * stride + x + 1] = ore === ORE.STONE ? dark : col; } }
    // Árbol propio y copa del árbol de abajo.
    this.stamp(this.treeKind(i, T), o0, 0, stride, i); if (ty + 1 < this.H) this.stamp(this.treeKind(i + W, T), o0, 1, stride, i + W);
  }
  private stamp(k: number[][] | null, o0: number, below: number, stride: number, seed: number): void {
    if (!k) return; const h = k.length, flip = hash2(seed, 9) > 0.5;
    for (let r = 0; r < h; r++) { const y = TS - h + r + below * TS; if (y < 0 || y >= TS) continue; for (let x = 0; x < TS; x++) { const c = k[r][flip ? 7 - x : x]; if (c) this.px[o0 + y * stride + x] = c; } }
  }
}
const abgrC = { ripe: abgr('#ecc94b'), mid: abgr('#a3b944'), young: abgr('#7fb04a') };
