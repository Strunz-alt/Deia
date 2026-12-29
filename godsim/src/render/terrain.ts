import { MONTH_TEMP, monthOf, seasonOf } from '../core/calendar';
import { hash2 } from '../core/rng';
import type { Sim } from '../sim/sim';
import { B, isWater } from '../world/biomes';
import { STUMP, bushCap } from '../world/deposits';
import { ORE } from '../world/world';
import { GROUND, abgr, mix } from './palette';
import { ready } from './art/atlas';
import { Ground } from './ground';
import { where } from './soil';
import { TREE, unit, treeSprite } from './sprites';

export const TS = 8;
const G = Object.fromEntries(Object.entries(GROUND).map(([k, v]) => [k, v.map(abgr)])) as Record<number, number[]>;
const SNOW = abgr('#fbfdff'), SOIL = abgr('#a8743f'), SOIL2 = abgr('#935f31'), ROAD = abgr('#e0bd84'), ROAD2 = abgr('#d0ab70'), FOAM = abgr('#e6f8ff'), INK = abgr('#1c1030'), CREAM = abgr('#fff8dc'), ASH = abgr('#3a332f'), RADC = abgr('#7dff5a'), CORC = abgr('#4b1f5c'), WATER = abgr('#5bbcf2'), BRIDGE = abgr('#c58a45');
/** Desplazamiento suave y repetible con el que se deforman los bordes entre tiles: costas orgánicas en vez de cuadradas. */
const WN = 128, WARP = (() => {
  const L = 32, S = WN / L, lat = (x: number, y: number, k: number) => hash2(x % L, y % L, k), o = [new Int8Array(WN * WN), new Int8Array(WN * WN)];
  o.forEach((t, k) => { for (let y = 0; y < WN; y++) for (let x = 0; x < WN; x++) { const a = (x / S) | 0, b = (y / S) | 0, f = (x % S) / S, g = (y % S) / S, top = lat(a, b, 60 + k) * (1 - f) + lat(a + 1, b, 60 + k) * f, bot = lat(a, b + 1, 60 + k) * (1 - f) + lat(a + 1, b + 1, 60 + k) * f; t[y * WN + x] = Math.round((top * (1 - g) + bot * g - 0.5) * 9); } });
  return o;
})();
const ORECOL: Record<number, number> = { [ORE.STONE]: abgr('#e4e0ea'), [ORE.IRON]: abgr('#e0703c'), [ORE.COAL]: abgr('#26242a'), [ORE.GOLD]: abgr('#ffd447'), [ORE.COPPER]: abgr('#35c79c'), [ORE.TIN]: abgr('#dbe6f2'), [ORE.CLAY]: abgr('#e08d55') };
const ROCK = abgr('#a9a5b5'), ROCK2 = abgr('#6d687a'), PITC = abgr('#7a6358'), PIT2 = abgr('#54423c'), STUMPC = abgr('#c99a5c'), BARK = abgr('#7d5430'), LEAF = abgr('#3f9a3a'), LEAF2 = abgr('#6cc24a'), PETAL = ['#ffffff', '#ffe04a', '#ff7fae', '#a684f0'].map(abgr), FRUIT = abgr('#f0415f');

/** Altura visual de cada bioma: donde baja, se dibuja un borde de acantilado. */
const TIER = (b: number) => (isWater(b) || b === B.LAVA ? 0 : b === B.HILLS || b === B.CLIFF ? 2 : b === B.MOUNTAIN || b === B.VOLCANO ? 3 : b === B.PEAK ? 4 : 1);
const GRASSY = new Set<number>([B.PLAINS, B.FOREST, B.SAVANNA, B.JUNGLE, B.TAIGA, B.SWAMP, B.HILLS, B.STEPPE, B.MAGIC, B.OASIS]);
/** Pie de cada árbol, corrido del centro del tile para que el bosque no parezca una cuadrícula. */
export const treeX = (i: number, w: number) => (i % w) * TS + 4 + Math.round((hash2(i, 14) - 0.5) * 5), treeY = (i: number, w: number) => ((i / w) | 0) * TS + 7 + Math.round((hash2(i, 15) - 0.6) * 4), treeV = (i: number) => Math.floor(hash2(i, 16) * 3);

/**
 * Terreno pintado por software en un lienzo de 8 px por tile. Sólo se repintan los tiles que
 * la simulación marca como sucios; los cambios de estación se reparten en varios cuadros.
 */
export class Terrain {
  /** Suelo, y aparte los árboles: de cerca los dibuja el renderizador uno por uno para que se muevan. */
  canvas: HTMLCanvasElement; wood: HTMLCanvasElement; kind: Uint8Array; felled: { i: number; kind: number }[] = []; sprouted: number[] = [];
  private wx: CanvasRenderingContext2D; private cx: CanvasRenderingContext2D; private img: ImageData; private px: Uint32Array;
  private W: number; private H: number; private sweep = 0; private month = -1;
  /** Suelo de cerca; sólo existe si se cargó la hoja de dibujos. */ ground: Ground | null = null;
  constructor(private sim: Sim) {
    this.W = sim.w.w; this.H = sim.w.h; this.canvas = document.createElement('canvas'); this.canvas.width = this.W * TS; this.canvas.height = this.H * TS;
    this.kind = new Uint8Array(this.W * this.H); this.wood = document.createElement('canvas'); this.wood.width = this.canvas.width; this.wood.height = this.canvas.height; this.wx = this.wood.getContext('2d')!;
    this.cx = this.canvas.getContext('2d')!; this.img = this.cx.createImageData(this.W * TS, this.H * TS); this.px = new Uint32Array(this.img.data.buffer); if (ready()) this.ground = new Ground(sim, { kind: this.kind, x: (i) => treeX(i, this.W), y: (i) => treeY(i, this.W) }); this.full();
  }
  /** Cuadros del mapa de lejos que falta pasar por el pintor de cerca, y los que ya pasaron. */
  private queue = new Set<number>(); private fine = new Set<number>(); private signs: number[] = [];
  private get cols(): number { return Math.ceil(this.W / 8); }
  /** Repasa de a poco, sin trabar el juego. `mt` cambia cada mes: sólo se repintan los cuadros donde se nota. */
  private refine(): void { const g = this.ground; if (!g || !this.queue.size) return; const t = performance.now(); for (const k of this.queue) { this.queue.delete(k); g.shrink(this.cx, k % this.cols, (k / this.cols) | 0); this.fine.add(k); if (performance.now() - t > 4) break; } }
  private months(all: boolean): void { const g = this.ground; if (!g) return; const mt = MONTH_TEMP[monthOf(this.sim.tick)] + this.sim.st.climate; for (let b = 0; b < Math.ceil(this.H / 8); b++) for (let a = 0; a < this.cols; a++) { const k = b * this.cols + a, s = g.sign(a, b, mt); if (all || s !== this.signs[k]) { this.signs[k] = s; this.queue.add(k); g.stale(a, b); } } }
  /** Bioma con que se pintó cada tile. */
  private land!: Uint8Array;
  full(): void { this.ground?.all(); this.waves.clear(); this.land = Uint8Array.from(this.sim.w.biome); for (let i = 0; i < this.kind.length; i++) this.kind[i] = this.treeKind(i); for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.tile(x, y); this.cx.putImageData(this.img, 0, 0); this.plant(0, 0, this.W, this.H); this.sim.dirty.clear(); this.sweep = this.H; this.month = monthOf(this.sim.tick); this.fine.clear(); this.months(true); }

  update(): void {
    const { W, H } = this, m = monthOf(this.sim.tick); if (m !== this.month) { this.month = m; if (this.sweep >= H) this.sweep = 0; }
    if (this.sweep < H) {
      const a = this.sweep, b = Math.min(H, a + Math.ceil(H / 24)); let changed = false;
      for (let y = a; y < b; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = this.treeKind(i); if (k !== this.kind[i]) { this.kind[i] = k; changed = true; if (this.ground) { this.ground.touch(x, y); this.queue.add((y >> 3) * this.cols + (x >> 3)); } } if (!this.ground) this.tile(x, y); }
      if (!this.ground) this.cx.putImageData(this.img, 0, 0, 0, a * TS, W * TS, (b - a) * TS); if (changed) this.plant(0, a - 2, W, b + 1); this.sweep = b; if (b >= H) this.months(false);
    }
    const d = this.sim.dirty; if (!d.size) { this.refine(); return; }
    if (d.size > W * H * 0.25) { this.full(); return; }
    let n = 0;
    for (const i of d) {
      const x = i % W, y = (i / W) | 0, k = this.treeKind(i), was = this.kind[i]; d.delete(i); this.ground?.touch(x, y);
      if (k !== was) { this.kind[i] = k; if (!k && this.felled.length < 40) this.felled.push({ i, kind: was }); if (!was && this.sprouted.length < 40) this.sprouted.push(i); this.plant(x - 1, y - 2, x + 2, y + 1); }
      // El agua y los acantilados reaccionan a sus vecinos, pero sólo si cambió el bioma: lo demás se repinta en su lugar.
      const v = this.sim.w.biome[i], e = v === this.land[i] ? 0 : 1; this.land[i] = v;
      for (let b = y - e; b <= y + e; b++) for (let a = x - e; a <= x + e; a++) if (a >= 0 && b >= 0 && a < W && b < H) { if (e) this.waves.delete(b * W + a); const q = (b >> 3) * this.cols + (a >> 3); if (this.ground) this.queue.add(q); if (this.fine.has(q)) continue; this.tile(a, b); this.cx.putImageData(this.img, 0, 0, a * TS, b * TS, TS, TS); }
      if (++n > 900) break;
    }
    this.refine();
  }
  /** Redibuja los árboles que asoman en un rectángulo de tiles. */
  private plant(x0: number, y0: number, x1: number, y1: number): void {
    const { wx, W, H } = this; wx.save(); wx.beginPath(); wx.rect(x0 * TS, y0 * TS, (x1 - x0) * TS, (y1 - y0) * TS); wx.clip(); wx.clearRect(x0 * TS, y0 * TS, (x1 - x0) * TS, (y1 - y0) * TS); wx.imageSmoothingEnabled = true;
    for (let y = Math.max(0, y0 - 1); y < Math.min(H, y1 + 3); y++) for (let x = Math.max(0, x0 - 2); x < Math.min(W, x1 + 2); x++) { const i = y * W + x, k = this.kind[i]; if (!k) continue; const s = treeSprite(k, treeV(i)), w = s.width * unit(s), h = s.height * unit(s); wx.drawImage(s, treeX(i, W) - w / 2, treeY(i, W) - h, w, h); }
    wx.restore();
  }

  private treeKind(i: number): number {
    const w = this.sim.w; if (w.trees[i] < 66 || w.bld[i] || w.crop[i]) return TREE.NONE; const b = w.biome[i], v = hash2(i, 3) < 0.72, season = seasonOf(this.sim.tick), T = w.temp[i] + MONTH_TEMP[monthOf(this.sim.tick)] + this.sim.st.climate;
    if (w.corr[i] > 90 || w.rad[i] > 60) return TREE.DEAD; const pine = T < -1 ? TREE.PINE_W : TREE.PINE;
    if (b === B.TAIGA || b === B.TUNDRA || b === B.MOUNTAIN || (b === B.HILLS && v)) return pine;
    if (b === B.JUNGLE) return v ? TREE.JUNGLE : TREE.PALM; if (b === B.SAVANNA) return TREE.ACACIA; if (b === B.DESERT || b === B.OASIS) return TREE.PALM; if (b === B.MAGIC) return v ? TREE.MAGIC : TREE.MAGIC_B; if (b === B.ASH) return v ? TREE.DEAD : pine; if (b === B.COLD || b === B.CLIFF) return pine;
    if (!v) return pine; return T < -1 ? TREE.OAK_W : season === 2 && w.temp[i] < 19 ? TREE.OAK_A : TREE.OAK;
  }

  /** Olas de la orilla: por cada tile costero visible, tres cuadros de espuma en un atlas que se llena a pedido. */
  private waves = new Map<number, number>(); private atlas: HTMLCanvasElement | null = null; private ax!: CanvasRenderingContext2D; private slot = 0; private fresh = 0;
  surf(cx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, now: number): void {
    const { W, sim: { w } } = this; if (!this.atlas) { this.atlas = document.createElement('canvas'); this.atlas.width = 64 * 32; this.atlas.height = 64 * 8; this.ax = this.atlas.getContext('2d')!; } this.fresh = 0; const t = now / 520;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, b = w.biome[i]; if (b === B.DEEP || b === B.RIVER) continue; let s = this.waves.get(i);
      if (s === undefined) { if (this.fresh > 90) continue; s = this.foam(x, y); this.waves.set(i, s); }
      if (s < 0) continue; const f = Math.floor(t + hash2(x >> 2, y >> 2, 8) * 4) & 3; cx.drawImage(this.atlas, (s & 63) * 32 + f * 8, (s >> 6) * 8, 8, 8, x * TS, y * TS, TS, TS);
    }
  }
  private foam(tx: number, ty: number): number {
    const { sim: { w }, W, H } = this; let shore = false, wet0 = false; for (let y = Math.max(0, ty - 1); y <= Math.min(H - 1, ty + 1); y++) for (let x = Math.max(0, tx - 1); x <= Math.min(W - 1, tx + 1); x++) { if (isWater(w.biome[y * W + x])) wet0 = true; else shore = true; }
    if (!shore || !wet0) return -1; this.fresh++; if (this.slot >= 4096) { this.slot = 0; this.waves.clear(); } const s = this.slot++, im = this.ax.createImageData(32, 8), o = new Uint32Array(im.data.buffer);
    const land = (a: number, b: number) => !isWater(w.biome[this.at(a, b)]);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const gx = tx * 8 + x, gy = ty * 8 + y; if (land(gx, gy)) continue; let d = 9; for (let r = 1; r < 6 && d > 8; r++) for (let k = -r; k <= r; k++) { const m = r - Math.abs(k); if (land(gx + k, gy + m) || land(gx + k, gy - m)) { d = r; break; } } for (let f = 0; f < 4; f++) if (d === 5 - f && hash2(gx >> 1, gy >> 1, 9) < 0.8) o[y * 32 + f * 8 + x] = ((70 + f * 45) << 24 | (FOAM & 0xffffff)) >>> 0; }
    this.ax.putImageData(im, (s & 63) * 32, (s >> 6) * 8); return s;
  }

  /** Tile al que pertenece visualmente un píxel, tras deformar el borde. */
  private at(gx: number, gy: number): number {
    return where(this.sim.w.biome, this.W, this.H, gx, gy);
  }

  private tile(tx: number, ty: number): void {
    const { sim, px, W } = this, w = sim.w, i = ty * W + tx, b = w.biome[i], stride = W * TS, o0 = ty * TS * stride + tx * TS, mt = MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate, X0 = tx * TS, Y0 = ty * TS;
    const water = isWater(b), e = w.elev[i], slope = tx > 0 && ty > 0 && !water ? Math.max(-1, Math.min(1, (e - w.elev[i - W - 1]) / 16)) : 0, crop = w.crop[i], road = w.road[i], ore = w.oreN[i] ? w.ore[i] : ORE.NONE;
    let border = false; if (!crop && !road) for (let y = Math.max(0, ty - 1); y <= Math.min(this.H - 1, ty + 1) && !border; y++) for (let x = Math.max(0, tx - 1); x <= Math.min(W - 1, tx + 1); x++) if (w.biome[y * W + x] !== b) { border = true; break; }
    const bump = !water && !border && !ore && hash2(i, 4) < (b === B.HILLS ? 0.3 : b === B.MOUNTAIN || b === B.PEAK ? 0.55 : b === B.VOLCANO ? 0.4 : 0) ? (b === B.HILLS ? 1 : 2) : 0, bx = 2.5 + hash2(i, 6) * 2;
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const gx = X0 + x, gy = Y0 + y, j = border ? this.at(gx, gy) : i, eb = w.biome[j], g = G[eb], wet = isWater(eb), h = hash2(gx, gy, 7);
      // Manchas grandes de tono plano y apenas algún píxel suelto: superficies limpias, no ruido.
      const n = WARP[0][(((gy * 2 + 37) & (WN - 1)) * WN) + ((gx * 2 + 11) & (WN - 1))] + (h - 0.5) * 0.25; let c = n > 2.1 ? g[2] : n < -2.1 ? g[1] : g[0];
      if (wet) {
        if (border) { const near = (r: number) => !isWater(w.biome[this.at(gx - r, gy)]) || !isWater(w.biome[this.at(gx + r, gy)]) || !isWater(w.biome[this.at(gx, gy - r)]) || !isWater(w.biome[this.at(gx, gy + r)]); if (near(1)) c = eb === B.RIVER ? mix(g[2], FOAM, 0.35) : FOAM; else if (near(3)) c = mix(g[2], FOAM, 0.3); }
      } else {
        const T = w.temp[j] + mt, cold = eb !== B.LAVA && eb !== B.VOLCANO && T < -2 ? (-2 - T) / 9 : 0;
        if (w.grass[j] < 40 && (eb === B.PLAINS || eb === B.FOREST || eb === B.SAVANNA) && n < 0.4) c = mix(c, SOIL, 0.13);
        if (bump) { // Lomas y peñascos sueltos, con cara iluminada y cara en sombra.
          const dx = x - bx, top = bump === 1 ? 3.5 + dx * dx * 0.32 : 0.5 + Math.abs(dx) * 1.5; if (y >= top && y < 7) { c = dx < 0 ? g[2] : g[1]; if (y - 1 < top) c = mix(g[2], CREAM, 0.35); if (b === B.PEAK && y < top + 2.4) c = SNOW; if (b === B.VOLCANO && Math.abs(dx) < 1 && y > 2) c = G[B.LAVA][y & 1 ? 2 : 0]; } else if (y === 7 && Math.abs(dx) < 3.4) c = mix(g[1], INK, 0.3);
        }
        if (slope > 0.2) c = mix(c, CREAM, slope * 0.1); else if (slope < -0.2) c = mix(c, INK, -slope * 0.12);
        if (crop) {
          const row = y & 3, wild = c; c = row === 3 ? SOIL2 : SOIL; if (crop === 1 && h < 0.62) c = wild; // El barbecho se cubre de pasto.
          if (crop > 1 && row !== 3) { const q = Math.min(1, crop / 200), hh = hash2(gx, gy >> 2, 5); if (hh < 0.4 + q * 0.6 && (row > 0 || q > 0.4)) c = crop >= 200 ? (row === 0 ? abgrC.ear : x & 1 ? abgrC.ripe : abgrC.stalk) : q > 0.5 ? (row === 0 ? abgrC.mid : abgrC.leaf) : abgrC.young; }
        } else if (road) { if (b !== B.RIVER) { const edge = (x === 0 || x === 7 || y === 0 || y === 7) && h < 0.55; if (!edge) c = h > 0.93 ? mix(ROAD, CREAM, 0.5) : n < -0.8 ? ROAD2 : ROAD; } }
        if (cold && !(road && h < 0.5) && (n + 4.5) / 9 * 0.88 + h * 0.12 < cold * 1.5) c = mix(c, SNOW, 0.9);
        if (border) { // Donde el terreno baja hacia el sur se ve la pared; donde baja hacia el norte, el filo con luz.
          const t = TIER(eb); let drop = 0; for (let k = 1; k <= Math.min(4, t + 1) && !drop; k++) { const u = TIER(w.biome[this.at(gx, gy + k)]); if (u < t && k <= t - u + 1) drop = k; }
          if (drop) c = mix(mix(g[1], INK, t > 1 ? 0.34 : 0.26), INK, drop === 1 ? 0.24 : 0); else if (TIER(w.biome[this.at(gx, gy - 1)]) < t) c = mix(c, CREAM, 0.4);
        }
        if (w.fire[j]) c = mix(c, ASH, 0.6);
        if (w.rad[j] > 12 && h < w.rad[j] / 420 + 0.05) c = mix(c, RADC, 0.65);
      }
      if (w.corr[j] > 8 && h < w.corr[j] / 190 + 0.1) c = mix(c, CORC, 0.78);
      if (w.flood[j] && !wet) c = mix(c, WATER, 0.72);
      px[o0 + y * stride + x] = c;
    }
    if (this.kind[i]) { const cx = treeX(i, W) - X0, cy = treeY(i, W) - Y0; for (let y = cy - 2; y <= cy; y++) for (let x = cx - 4; x < cx + 5; x++) if (x >= 0 && y >= 0 && x < TS && y < TS && ((x - cx) / 4.5) ** 2 + ((y - cy + 0.6) / 1.7) ** 2 < 1) { const o = o0 + y * stride + x; px[o] = mix(px[o], INK, 0.26); } }
    if (road && b === B.RIVER) for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (y > 0 && y < 7) px[o0 + y * stride + x] = y === 1 || y === 6 ? mix(BRIDGE, INK, 0.4) : x % 3 === 0 ? SOIL2 : BRIDGE;
    if (!crop && !road && !w.bld[i]) {
      const dot = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < TS && y < TS) px[o0 + y * stride + x] = c; };
      if (ore) { // La roca se achica a medida que se la pica; las motas de color dicen qué mineral es.
        const big = Math.min(3, 1 + (w.oreN[i] >> 6)), cx = 3 + Math.floor(hash2(i, 0, 21) * 2), col = ORECOL[ore] ?? ROCK;
        for (let y = -big; y <= 1; y++) { const half = big + 1 - Math.max(0, -y - 1); for (let x = -half; x < half; x++) dot(cx + x, 6 + y, y === 1 ? ROCK2 : ore === ORE.CLAY ? (x + y & 1 ? col : mix(col, 0xff000000, 0.12)) : y === -big || x === -half ? mix(ROCK, 0xffffffff, 0.25) : ROCK); }
        if (ore !== ORE.CLAY) for (let k = 0; k < big + 2; k++) { const x = cx - big + Math.floor(hash2(i, k, 22) * big * 2), y = 6 - Math.floor(hash2(i, k, 23) * big); dot(x, y, col); if (ore !== ORE.STONE) dot(x + 1, y, col); }
      } else if (w.ore[i] === ORE.PIT) { for (let y = 3; y < 7; y++) for (let x = y === 3 || y === 6 ? 2 : 1; x < (y === 3 || y === 6 ? 6 : 7); x++) dot(x, y, y < 5 ? PIT2 : PITC); }
      else if (w.trees[i] > 0 && w.trees[i] < 66 && (b === B.FOREST || b === B.TAIGA || b === B.JUNGLE || w.trees[i] <= STUMP)) { // Tocón; con los años, un brote.
        dot(3, 5, STUMPC); dot(4, 5, STUMPC); dot(3, 6, BARK); dot(4, 6, BARK); if (w.trees[i] > 28) { dot(5, 4, LEAF2); dot(5, 3, LEAF); dot(6, 3, LEAF2); dot(5, 5, LEAF); }
      } else if (w.berry[i] > 0 || bushCap(w, i)) { // Arbusto: los frutos se ven, y se ven faltar.
        const x0 = 2 + Math.floor(hash2(i, 1, 31) * 2); for (let y = 4; y < 7; y++) for (let x = 0; x < 4; x++) if (!(y === 4 && (x === 0 || x === 3))) dot(x0 + x, y, y === 6 || x === 3 ? LEAF : LEAF2); for (let k = 0; k < Math.ceil(w.berry[i] / 45); k++) dot(x0 + Math.floor(hash2(i, k, 32) * 4), 4 + Math.floor(hash2(i, k, 33) * 3), FRUIT);
      } else if (!border && !this.kind[i] && w.temp[i] + mt > 0) { // Matas, flores y piedritas sueltas.
        const q = hash2(i, 41), x = 1 + Math.floor(hash2(i, 42) * 5), y = 2 + Math.floor(hash2(i, 43) * 5), g = G[b];
        if (GRASSY.has(b) && w.grass[i] > 60 && q < 0.42) { const l = mix(g[1], INK, 0.16); dot(x, y, l); dot(x + 2, y, l); dot(x + 1, y + 1, l); if (q < 0.09 && b !== B.SWAMP) { dot(x + 1, y - 1, PETAL[Math.floor(q * 999) & 3]); dot(x + 1, y, l); } }
        else if ((b === B.DESERT || b === B.BEACH) && q < 0.12) { dot(x, y, ROCK); dot(x + 1, y, ROCK2); } else if (b === B.DESERT && q < 0.3) { dot(x, y, g[1]); dot(x + 1, y, g[1]); dot(x + 2, y, g[2]); }
      }
    }
  }
}
const abgrC = { ear: abgr('#fff0a0'), ripe: abgr('#ffcb3d'), stalk: abgr('#dfa42e'), mid: abgr('#c6d84e'), leaf: abgr('#86c43c'), young: abgr('#8fd14f') };
