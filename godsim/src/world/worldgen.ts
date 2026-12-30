import { fbm, ridged } from '../core/noise';
import { Rng } from '../core/rng';
import { B, BIOMES, SEA_LEVEL, isWater } from './biomes';
import { habitats } from './habitats';
import { enrich } from './deposits';
import { ORE, classify, emptyWorld, settleTile, type WorldData } from './world';

export const SHAPES = { continentes: 'Continentes', pangea: 'Pangea', archipielago: 'Archipiélago' };
export type Shape = keyof typeof SHAPES;
export interface GenOptions { seed: number; w: number; h: number; shape: Shape; land: number; warmth: number }

/** Montículo binario mínimo de enteros con prioridad. */
class MinHeap {
  k: number[] = []; v: number[] = [];
  get size() { return this.k.length; }
  push(key: number, val: number) {
    const { k, v } = this; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop(): number {
    const { k, v } = this; const top = v[0], lk = k.pop()!, lv = v.pop()!; const n = k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; }
    return top;
  }
}

/**
 * Genera un mundo a partir de la semilla:
 * 1. elevación (ruido fractal deformado + cordilleras de cresta + máscara de continentes);
 * 2. nivel del mar por percentil, para garantizar la proporción de tierra pedida;
 * 3. temperatura por latitud y altura; humedad por ruido y cercanía al mar;
 * 4. inundación por prioridad desde el océano: da lagos y una red de ríos que siempre desemboca;
 * 5. biomas, vegetación, depósitos minerales y volcanes.
 */
export function generateWorld(o: GenOptions): WorldData {
  const { w: W, h: H, seed } = o;
  const w = emptyWorld(W, H), n = W * H, rng = new Rng(seed ^ 0x51ed27);
  const raw = new Float32Array(n);
  const scale = o.shape === 'archipielago' ? 15 : o.shape === 'pangea' ? 5 : 7;
  const f = scale / Math.max(W, H);
  const asp = Math.max(W, H);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = fbm(x * f * 1.7, y * f * 1.7, seed + 11, 3) - 0.5, wy = fbm(x * f * 1.7, y * f * 1.7, seed + 29, 3) - 0.5;
    const nx = x * f + wx * 1.3, ny = y * f + wy * 1.3;
    let e = fbm(nx, ny, seed, 6);
    const dx = (x / (W - 1)) * 2 - 1, dy = (y / (H - 1)) * 2 - 1;
    if (o.shape === 'pangea') e = e * 0.7 + 0.45 * (1 - Math.min(1, Math.sqrt(dx * dx + dy * dy)));
    const edge = Math.max(Math.abs(dx), Math.abs(dy));
    if (edge > 0.82) e -= ((edge - 0.82) / 0.18) ** 2 * 0.45;
    const r = ridged(nx * 1.15 + 5, ny * 1.15 - 3, seed + 77, 4);
    raw[y * W + x] = e + Math.max(0, r - 0.62) * 0.55;
  }

  const sorted = Float32Array.from(raw).sort();
  const sea = sorted[Math.min(n - 1, Math.floor(n * (1 - o.land)))], lo = sorted[0], hi = sorted[Math.floor(n * 0.999)];
  for (let i = 0; i < n; i++) {
    const v = raw[i];
    if (v < sea) w.elev[i] = Math.max(20, Math.round(SEA_LEVEL - 1 - ((sea - v) / (sea - lo)) * 75));
    else {
      const t = Math.min(1, (v - sea) / (hi - sea));
      w.elev[i] = Math.round(SEA_LEVEL + 2 + Math.pow(t, 1.25) * 150);
    }
  }

  // Océano = agua conectada al borde del mapa. Lo demás bajo el nivel del mar es lago.
  const ocean = new Uint8Array(n), q: number[] = [];
  const seaAt = (i: number) => w.elev[i] < SEA_LEVEL;
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (seaAt(y * W + x) && !ocean[y * W + x]) { ocean[y * W + x] = 1; q.push(y * W + x); }
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (seaAt(y * W + x) && !ocean[y * W + x]) { ocean[y * W + x] = 1; q.push(y * W + x); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of D4) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (!ocean[j] && seaAt(j)) { ocean[j] = 1; q.push(j); } }
  }

  // Distancia al mar (BFS) para la humedad.
  const dist = new Int16Array(n).fill(999); const dq: number[] = [];
  for (let i = 0; i < n; i++) if (seaAt(i)) { dist[i] = 0; dq.push(i); }
  for (let qi = 0; qi < dq.length; qi++) {
    const i = dq[qi], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of D4) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; dq.push(j); } }
  }

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, lat = Math.abs((y / (H - 1)) * 2 - 1);
    const high = Math.max(0, w.elev[i] - 150);
    const t = 29 - Math.pow(lat, 1.35) * 44 - high * 0.2 + (fbm(x * f * 2, y * f * 2, seed + 301, 3) - 0.5) * 13 + o.warmth;
    w.temp[i] = Math.max(-40, Math.min(45, Math.round(t)));
    const m = fbm(x * f * 1.8, y * f * 1.8, seed + 401, 4);
    w.moist[i] = Math.max(0, Math.min(255, Math.round((m - 0.5) * 430 + 118 + 38 * Math.exp(-dist[i] / (asp * 0.045)))));
  }

  // Inundación por prioridad: nivel de llenado, dirección de drenaje y caudal acumulado.
  const fill = new Float32Array(n), to = new Int32Array(n).fill(-1), seen = new Uint8Array(n), order: number[] = [];
  const heap = new MinHeap();
  for (let i = 0; i < n; i++) if (ocean[i]) { seen[i] = 1; fill[i] = w.elev[i]; heap.push(w.elev[i], i); }
  if (!heap.size) { seen[0] = 1; heap.push(w.elev[0], 0); }
  while (heap.size) {
    const i = heap.pop(); order.push(i);
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of D4) {
      const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const j = b * W + a; if (seen[j]) continue;
      seen[j] = 1; to[j] = i;
      fill[j] = Math.max(fill[i], w.elev[j] + raw[j] * 0.8);
      heap.push(fill[j], j);
    }
  }
  const flow = new Float32Array(n);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]; if (ocean[i]) continue;
    flow[i] += w.moist[i] / 128 + (w.elev[i] > 185 ? 1.2 : 0);
    if (to[i] >= 0) flow[to[i]] += flow[i];
  }

  const riverMin = Math.max(38, n / 520);
  for (let i = 0; i < n; i++) {
    let b = classify(w, i);
    if (!ocean[i]) {
      if (seaAt(i)) { w.elev[i] = SEA_LEVEL; b = B.LAKE; }
      else if (fill[i] - w.elev[i] > 4.5 && w.elev[i] < 190) b = B.LAKE;
      else if (flow[i] > riverMin && b !== B.PEAK) b = B.RIVER;
      else if (dist[i] === 1 && w.elev[i] < SEA_LEVEL + 12 && w.temp[i] > -4) b = B.BEACH;
    }
    w.biome[i] = b;
  }
  // Riberas más húmedas.
  for (let i = 0; i < n; i++) if (w.biome[i] === B.RIVER || w.biome[i] === B.LAKE) {
    const x = i % W, y = (i / W) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const j = b * W + a; if (!isWater(w.biome[j]) && w.moist[j] < 215) w.moist[j] = Math.min(215, w.moist[j] + 9);
    }
  }
  for (let i = 0; i < n; i++) if (!isWater(w.biome[i]) && w.biome[i] !== B.BEACH) w.biome[i] = classify(w, i);

  // Volcanes: unos pocos, sobre montañas.
  const mts: number[] = [];
  for (let i = 0; i < n; i++) if (w.biome[i] === B.MOUNTAIN || w.biome[i] === B.PEAK) mts.push(i);
  const nv = mts.length ? Math.min(5, 1 + Math.floor(n / 26000)) : 0;
  for (let k = 0; k < nv; k++) w.biome[rng.pick(mts)] = B.VOLCANO;
  habitats(w, seed, dist);

  for (let i = 0; i < n; i++) {
    settleTile(w, i);
    const x = i % W, y = (i / W) | 0, def = BIOMES[w.biome[i]];
    const patch = fbm(x * 0.13, y * 0.13, seed + 555, 3);
    w.grass[i] = Math.round(def.grass * (0.5 + 0.5 * patch));
    w.trees[i] = def.trees >= 100 ? (rng.chance(patch > 0.56 ? 0.62 : patch > 0.42 ? 0.34 : 0.08) ? Math.round(def.trees * (0.55 + 0.45 * rng.next())) : 0) : (rng.chance(0.03) ? def.trees : 0);
    placeOre(w, i, rng, seed);
  }
  enrich(w, seed); w.base.set(w.biome);
  return w;
}

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Vetas agrupadas por ruido: la piedra abunda; hierro, carbón y oro forman distritos. */
function placeOre(w: WorldData, i: number, rng: Rng, seed: number): void {
  const b = w.biome[i]; if (b !== B.HILLS && b !== B.MOUNTAIN && b !== B.TUNDRA && b !== B.DESERT && b !== B.COLD && b !== B.ASH && b !== B.CLIFF) return;
  const x = i % w.w, y = (i / w.w) | 0, rich = b === B.MOUNTAIN ? 1 : b === B.HILLS || b === B.ASH ? 0.7 : b === B.CLIFF ? 0.35 : b === B.COLD ? 0.2 : 0.12;
  if (!rng.chance(0.5 * rich)) return;
  const vein = (s: number) => fbm(x * 0.11, y * 0.11, seed + s, 2);
  const r = rng.next();
  let o: number = ORE.STONE, a = 160 + rng.int(95);
  if (vein(900) > 0.56 && r < 0.6) { o = ORE.IRON; a = 90 + rng.int(120); }
  else if (vein(950) > 0.56 && r < 0.6) { o = ORE.COAL; a = 110 + rng.int(120); }
  else if (vein(990) > 0.64 && r < 0.4) { o = ORE.GOLD; a = 40 + rng.int(70); }
  w.ore[i] = o; w.oreN[i] = a;
}
