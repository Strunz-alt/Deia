import { B, isFresh, isSalt, isWater } from './biomes';
import { around, patches, sides } from './patches';
import type { WorldData } from './world';

/** Metas del mapa. Son las que revisa `npm run mapas` y las pruebas. */
export const GOAL = { lake: 15, inland: 12, crumbs: 0.05, crumb: 12, islet: 5, kinds: 10, share: 0.01 };
/** Lo que no se cuenta como mancha suelta: la costa es una franja, y el oasis y el volcán son chicos a propósito. */
const SMALL_OK = new Set<number>([B.BEACH, B.CLIFF, B.OASIS, B.VOLCANO, B.LAVA]);

export interface MapStats {
  /** Tierra firme, de 0 a 1 (los ríos cuentan como tierra). */ land: number;
  /** Cuerpos de agua separados, de cualquier clase, y cuántos son chicos o de una casilla. */ waters: number; tiny: number; one: number;
  /** Agua encerrada: lagos y mares interiores. */ lakes: number[]; inland: number;
  /** Casillas de cada río que llega al mar, afluentes incluidos, y cuántos no llegan a ninguna parte. */ rivers: number[]; lost: number;
  /** Tamaño de cada masa de tierra, de mayor a menor. */ masses: number[]; islets: number;
  /** Parte de la tierra en manchas chicas. */ crumbs: number; /** Biomas de tierra con presencia real. */ kinds: number[]; share: Record<number, number>;
  patches: Record<number, number[]>; /** Largo de los tramos de costa. */ coast: number[];
  /** Tierra habitable con agua dulce a mano. */ fresh: number;
}

export function measure(w: WorldData): MapStats {
  const { w: W, h: H, biome: b } = w, n = W * H, edge = (i: number) => i % W === 0 || i % W === W - 1 || i < W || i >= n - W;
  const water = patches(W, H, (i) => (isWater(b[i]) ? 1 : -1)), still = patches(W, H, (i) => (isWater(b[i]) && b[i] !== B.RIVER ? 1 : -1)), inland = still.filter((p) => !p.t.some(edge));
  const open = new Uint8Array(n); for (const p of still) for (const i of p.t) open[i] = 1;
  const rivers = patches(W, H, (i) => (b[i] === B.RIVER ? 1 : -1)), ends = rivers.map((p) => p.t.some((i) => { let ok = edge(i); sides(i, W, H, (j) => { if (open[j]) ok = true; }); return ok; }));
  // Un río que cruza un lago sigue siendo un río: se cuentan los que llegan al mar, con todo lo que les cae.
  const flows = patches(W, H, (i) => (b[i] === B.RIVER || (b[i] === B.LAKE && open[i]) ? 1 : -1)).filter((p) => p.t.some((i) => b[i] === B.RIVER) && p.t.some((i) => { let ok = false; sides(i, W, H, (j) => { if (isSalt(b[j])) ok = true; }); return ok; }));
  const land = patches(W, H, (i) => (isWater(b[i]) && b[i] !== B.RIVER ? -1 : 1)).map((p) => p.t.length).sort((a, q) => q - a), total = Math.max(1, land.reduce((a, q) => a + q, 0));
  const kinds = patches(W, H, (i) => (isWater(b[i]) ? -1 : b[i])), per: Record<number, number[]> = {}, share: Record<number, number> = {}; let crumbs = 0;
  for (const p of kinds) { (per[p.v] ??= []).push(p.t.length); share[p.v] = (share[p.v] ?? 0) + p.t.length / total; if (p.t.length <= GOAL.crumb && !SMALL_OK.has(p.v)) crumbs += p.t.length; }
  const R = 9; let dry = 0, all = 0; const col = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += isFresh(b[y * W + x]) ? 1 : 0; col[(y + 1) * (W + 1) + x + 1] = col[y * (W + 1) + x + 1] + r; }
  for (let i = 0; i < n; i++) { if (isWater(b[i]) || b[i] === B.PEAK || b[i] === B.MOUNTAIN || b[i] === B.SNOW) continue; all++; const x = i % W, y = (i / W) | 0, x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(W, x + R + 1), y1 = Math.min(H, y + R + 1), C = W + 1; if (col[y1 * C + x1] - col[y0 * C + x1] - col[y1 * C + x0] + col[y0 * C + x0] < 1) dry++; }
  return {
    land: total / n, waters: water.length, tiny: water.filter((p) => p.t.length <= GOAL.crumb).length, one: water.filter((p) => p.t.length === 1).length,
    lakes: inland.map((p) => p.t.length).sort((a, q) => q - a), inland: inland.length, rivers: flows.map((p) => p.t.filter((i) => b[i] === B.RIVER).length).sort((a, q) => q - a), lost: ends.filter((e) => !e).length,
    masses: land, islets: land.filter((q) => q <= GOAL.islet).length, crumbs: crumbs / total, kinds: Object.keys(share).map(Number).filter((k) => share[k] >= GOAL.share).sort((a, q) => share[q] - share[a]), share, patches: per,
    coast: patches(W, H, (i) => (b[i] === B.BEACH || b[i] === B.CLIFF ? b[i] : -1), around).map((p) => p.t.length), fresh: 1 - dry / Math.max(1, all),
  };
}
