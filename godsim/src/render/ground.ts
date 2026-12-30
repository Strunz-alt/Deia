import { MONTH_TEMP, monthOf } from '../core/calendar';
import { hash2 } from '../core/rng';
import type { Sim } from '../sim/sim';
import { B, isWater } from '../world/biomes';
import { STUMP, bushCap } from '../world/deposits';
import { ORE } from '../world/world';
import { canvas } from './art/base';
import { cut, frames } from './art/atlas';
import { LOOK, blocks, lane, plough } from './blocks';
import { T, paint, shadow, soaked, till, track, type Land } from './soil';

/**
 * Suelo de cerca, pintado por `soil.ts` a ocho píxeles por casilla; encima van plantas y yacimientos de la hoja. Se arma por cuadros de 8×8 casillas a medida que
 * se miran y se guardan los últimos. De lejos alcanza el lienzo chico de `Terrain`, que siempre queda debajo.
 */
/** Lado de un cuadro: `SIDE` para el suelo y `BIG` para lo que va encima, que se dibuja a 24 píxeles por casilla. */
const N = 8, SIDE = T * N, Q = 24, BIG = Q * N, KEEP = 420;
const VEIN: Record<number, string> = { [ORE.STONE]: 'piedra', [ORE.IRON]: 'hierro', [ORE.COAL]: 'carbon', [ORE.GOLD]: 'oro', [ORE.COPPER]: 'cobre', [ORE.TIN]: 'estano', [ORE.CLAY]: 'arcilla', [ORE.PIT]: 'agotada' };
const GRASSY = new Set<number>([B.PLAINS, B.FOREST, B.SAVANNA, B.JUNGLE, B.TAIGA, B.SWAMP, B.HILLS]);
interface Chunk { c: HTMLCanvasElement; x: CanvasRenderingContext2D; seen: number; stale: boolean }

export class Ground {
  private chunks = new Map<number, Chunk>(); private cols: number; private n = 0; private out = new Uint32Array(SIDE * SIDE); private im = new ImageData(new Uint8ClampedArray(this.out.buffer), SIDE, SIDE);
  constructor(private sim: Sim, /** Árbol dibujado en cada casilla, para su sombra. */ private wood: { kind: Uint8Array; x: (i: number) => number; y: (i: number) => number }) { this.cols = Math.ceil(sim.w.w / N); }
  /** Lo que se ve de un cuadro y cambia solo con los meses: nieve, pasto pelado y frutos. Si no cambió, no hay nada que repintar. */
  sign(a: number, b: number, mt: number): number { const w = this.sim.w; let n = 0; for (let y = b * N; y < Math.min(w.h, b * N + N); y++) for (let x = a * N; x < Math.min(w.w, a * N + N); x++) { const i = y * w.w + x, t = w.temp[i] + mt; if (t < -2) n += Math.min(9, Math.round(-2 - t)) * 64; if (w.grass[i] < 40) n += 5; if (w.berry[i] > 30) n += 7; } return n; }
  /** Pasa un cuadro al mapa de lejos: el suelo va píxel a píxel y sólo se achica lo que tiene encima. */
  shrink(to: CanvasRenderingContext2D, a: number, b: number): void { this.spare ??= (() => { const [c, x] = canvas(BIG, BIG); return { c, x, seen: 0, stale: false }; })(); this.build(this.spare, a * N, b * N, true); to.imageSmoothingEnabled = true; to.imageSmoothingQuality = 'high'; to.clearRect(a * 64, b * 64, 64, 64); to.drawImage(this.base[0], a * 64, b * 64); to.drawImage(this.spare.c, a * 64, b * 64, 64, 64); }
  private base = canvas(SIDE, SIDE); private spare: Chunk | null = null;
  stale(a: number, b: number): void { const c = this.chunks.get(b * this.cols + a); if (c) c.stale = true; }
  /** Algo cambió en una casilla. Los bordes dependen de sus vecinas, así que también se marca el cuadro de al lado. */
  touch(x: number, y: number): void { for (const [a, b] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const c = this.chunks.get(((y + b) >> 3) * this.cols + ((x + a) >> 3)); if (c) c.stale = true; } }
  all(): void { for (const c of this.chunks.values()) c.stale = true; }

  draw(cx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
    this.n++; let fresh = 0; const { w, h } = this.sim.w, t0 = performance.now(); cx.imageSmoothingEnabled = false;
    for (let b = Math.max(0, y0) >> 3; b <= Math.min(h - 1, y1) >> 3; b++) for (let a = Math.max(0, x0) >> 3; a <= Math.min(w - 1, x1) >> 3; a++) {
      const key = b * this.cols + a; let c = this.chunks.get(key);
      // Los cuadros nuevos tienen prioridad; los que sólo cambiaron se rehacen de a pocos por vez.
      if (!c || (c.stale && fresh < 5)) { if (performance.now() - t0 > (c ? 3 : 9)) { if (!c) continue; } else { if (!c) { const [q, x] = canvas(BIG, BIG); this.chunks.set(key, (c = { c: q, x, seen: 0, stale: false })); } this.build(c, a * N, b * N); c.stale = false; fresh++; } }
      c.seen = this.n; cx.drawImage(c.c, 0, 0, BIG, BIG, a * 64, b * 64, 64, 64);
    }
    if (this.chunks.size > KEEP) for (const [k, c] of [...this.chunks].sort((p, q) => p[1].seen - q[1].seen).slice(0, this.chunks.size - KEEP + 40)) if (c.seen !== this.n) this.chunks.delete(k);
  }

  private build(ch: Chunk, tx0: number, ty0: number, far = false): void {
    const { sim: { w }, out, sim } = this, W = w.w, mt = MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate; out.fill(0);
    const land: Land = { w: W, h: w.h, biome: w.biome, cold: (i) => { const b = w.biome[i], t = w.temp[i] + mt; return t < -2 && !isWater(b) && b !== B.LAVA && b !== B.VOLCANO && b !== B.SNOW && b !== B.PEAK ? (-2 - t) / 9 : 0; }, ash: (i) => (w.fire[i] ? 0.8 : 0), rad: (i) => (w.rad[i] > 12 ? w.rad[i] / 260 + 0.12 : 0), cor: (i) => (w.corr[i] > 8 ? w.corr[i] / 170 + 0.12 : 0), bare: (i) => w.grass[i] < 40, road: (i) => !!w.road[i], crop: (i) => !!w.crop[i], free: (i) => !w.bld[i] && !w.road[i] && !w.crop[i] && !w.oreN[i] && w.ore[i] !== ORE.PIT && !this.wood.kind[i] };
    if (LOOK) blocks(land, tx0, ty0, N, out, LOOK); else paint(land, tx0, ty0, N, out);
    // Campos y caminos, unidos con los de al lado.
    for (let ty = ty0; ty < Math.min(w.h, ty0 + N); ty++) for (let tx = tx0; tx < Math.min(W, tx0 + N); tx++) {
      const i = ty * W + tx, bits = (f: (j: number) => boolean) => (ty > 0 && f(i - W) ? 1 : 0) | (tx < W - 1 && f(i + 1) ? 2 : 0) | (ty < w.h - 1 && f(i + W) ? 4 : 0) | (tx > 0 && f(i - 1) ? 8 : 0), X = (tx - tx0) * T, Y = (ty - ty0) * T;
      if (LOOK) { if (w.crop[i]) plough(out, SIDE, X, Y, bits((j) => !!w.crop[j]), w.moist[i] > 120); else if (w.road[i] && w.biome[i] !== B.RIVER) lane(out, SIDE, X, Y, bits((j) => !!w.road[j])); }
      else if (w.crop[i]) till(out, SIDE, X, Y, tx * T, ty * T, bits((j) => !!w.crop[j]), w.moist[i] > 120, (x, y) => soaked(w.biome, SIDE, x, y)); else if (w.road[i] && w.biome[i] !== B.RIVER) track(out, SIDE, X, Y, tx * T, ty * T, bits((j) => !!w.road[j]));
    }
    for (let ty = ty0; ty < Math.min(w.h, ty0 + N + 1); ty++) for (let tx = Math.max(0, tx0 - 1); tx < Math.min(W, tx0 + N + 1); tx++) { const i = ty * W + tx; if (this.wood.kind[i]) shadow(out, SIDE, this.wood.x(i) - tx0 * T, this.wood.y(i) - ty0 * T - 1); }
    this.base[1].putImageData(this.im, 0, 0); const x = ch.x; x.imageSmoothingEnabled = false; x.clearRect(0, 0, BIG, BIG); if (!far) x.drawImage(this.base[0], 0, 0, BIG, BIG);
    for (let ty = ty0; ty < Math.min(w.h, ty0 + N); ty++) for (let tx = tx0; tx < Math.min(w.w, tx0 + N); tx++) this.things(x, tx, ty, (tx - tx0) * Q, (ty - ty0) * Q, mt);
  }
  /** Lo que va encima: orillas, acantilados, labranza, caminos, yacimientos y plantas. */
  private things(x: CanvasRenderingContext2D, tx: number, ty: number, X: number, Y: number, mt: number): void {
    const { sim: { w }, wood } = this, W = w.w, i = ty * W + tx, b = w.biome[i], wet = isWater(b), v = hash2(i, 53), put = (n: string, f = 0, dx = 0, dy = 0) => { const c = cut(n, f); if (c) x.drawImage(c, X + dx, Y + dy); }, foot = (n: string, f: number, u: number, d: number) => { const c = cut(n, f); if (c) x.drawImage(c, X + Math.round(u - c.width / 2), Y + Math.round(d - c.height)); };
    const bits = (f: (j: number) => boolean) => (ty > 0 && f(i - W) ? 1 : 0) | (tx < W - 1 && f(i + 1) ? 2 : 0) | (ty < w.h - 1 && f(i + W) ? 4 : 0) | (tx > 0 && f(i - 1) ? 8 : 0);
    const crop = w.crop[i], road = w.road[i], ore = w.oreN[i] ? w.ore[i] : ORE.NONE;
    if (crop) { if (crop > 1) put('planta_cultivo', crop >= 200 ? 3 : crop > 110 ? 2 : crop > 45 ? 1 : 0); }
    else if (road && b === B.RIVER) { const flat = !!(bits((j) => !!w.road[j] || !isWater(w.biome[j])) & 10); for (let k = 0; k < 6; k++) { x.fillStyle = k & 1 ? '#8a6240' : '#9b7049'; if (flat) x.fillRect(X + k * 4, Y + 4, 4, 16); else x.fillRect(X + 4, Y + k * 4, 16, 4); x.fillStyle = '#5f4330'; if (flat) x.fillRect(X + k * 4 + 3, Y + 4, 1, 16); else x.fillRect(X + 4, Y + k * 4 + 3, 16, 1); } x.fillStyle = '#4b3424'; for (const e of [3, 20]) if (flat) x.fillRect(X, Y + e, Q, 2); else x.fillRect(X + e, Y, 2, Q); }
    if (w.flood[i] && !wet) { x.globalAlpha = 0.72; x.fillStyle = '#4fa6e2'; x.fillRect(X, Y, Q, Q); x.globalAlpha = 1; }
    if (crop || road || w.bld[i]) return;
    if (ore || w.ore[i] === ORE.PIT) { // La piedra se achica a medida que se la pica.
      const id = ore || ORE.PIT, c = cut('yacimiento_' + VEIN[id], v < 0.5 ? 0 : 1); if (c) { const s = id === ORE.PIT ? 1 : [0.55, 0.75, 0.9, 1][Math.min(3, w.oreN[i] >> 6)], q = Math.round(Q * s); x.drawImage(c, X + ((Q - q) >> 1), Y + Q - q, q, q); } return;
    }
    if (wood.kind[i] || wet) return; const u = LOOK ? 12 : 7 + Math.floor(hash2(i, 54) * 10), d = LOOK ? 21 : 12 + Math.floor(hash2(i, 55) * 11), warm = w.temp[i] + mt > 0;
    if (w.trees[i] > 0 && w.trees[i] < 66 && (b === B.FOREST || b === B.TAIGA || b === B.JUNGLE || w.trees[i] <= STUMP)) { foot('planta_tocon', 0, u, d); if (w.trees[i] > 28) foot('planta_brote', 0, u + 5, d + 1); }
    else if (w.berry[i] > 0 || bushCap(w, i)) foot('planta_arbusto', w.berry[i] > 30 ? 1 : 0, LOOK ? 12 : 9 + (u & 7), LOOK ? 21 : 15 + (d & 7));
    else if (b === B.SWAMP && v < 0.3) foot('planta_junco', i & 1, u, d); else if (b === B.DESERT && v < 0.05) foot('planta_cactus', i & 1, u, Math.max(20, d));
    else if (warm && GRASSY.has(b) && w.grass[i] > 60 && v < 0.06) { if (v < 0.06 && b !== B.SWAMP) foot('planta_flores', Math.floor(v * 999) & 3, u + 3, d - 1); }
  }
}
/** Brillo del agua, que se mueve. */
export function glint(cx: CanvasRenderingContext2D, x: number, y: number, now: number, i: number): void { const c = cut('olas', (Math.floor(now / 260) + i) % Math.max(1, frames('olas'))); if (c) cx.drawImage(c, x, y, 8, 8); }
