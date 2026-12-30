import { fbm } from '../core/noise';
import { hash2, type Rng } from '../core/rng';
import { patches, sides } from './patches';

/** Altura del relieve, por escalones: 0 llano, 1 colina, 2 montaña, 3 cumbre. */
export const FLAT = 0, HILL = 1, MOUNT = 2, PEAK = 3;

/**
 * Cordilleras: una línea que serpentea tierra adentro. Cerca de la línea hay montaña, en su eje cumbres, alrededor colinas, y cada tanto un
 * paso donde sólo queda la colina.
 */
export function ranges(rng: Rng, land: Uint8Array, shore: Int16Array, W: number, H: number, seed: number): Uint8Array {
  const n = W * H, v = new Float32Array(n), out = new Uint8Array(n), inner: number[] = [], spine = new Uint8Array(n); let area = 0; for (let i = 0; i < n; i++) if (land[i]) { area++; if (shore[i] >= 7) inner.push(i); } if (!inner.length) return out;
  const near = (x: number, y: number, r: number) => { for (let b = -r; b <= r; b += 3) for (let a = -r; a <= r; a += 3) { const u = Math.round(x + a), z = Math.round(y + b); if (u >= 0 && z >= 0 && u < W && z < H && spine[z * W + u]) return true; } return false; };
  let left = Math.max(1, Math.round(area / 2700)); for (let t = 0; t < 160 && left > 0; t++) {
    const s = rng.pick(inner), want = rng.range(20, 52), line: [number, number, number, number][] = []; if (near(s % W, (s / W) | 0, 15)) continue;
    // Crece para los dos lados desde el medio.
    const dir = rng.float(0, 6.28); for (const turn of [0, Math.PI]) { let a = dir + turn, x = s % W, y = (s / W) | 0; const half: [number, number][] = []; for (let k = 0; k < want / 2; k++) { a += (rng.next() - 0.5) * 0.7; let ok = false; for (const d of [0, 0.5, -0.5, 1, -1]) { const u = x + Math.cos(a + d), z = y + Math.sin(a + d), i = Math.round(z) * W + Math.round(u); if (u > 2 && z > 2 && u < W - 3 && z < H - 3 && shore[i] >= 5) { x = u; y = z; a += d; ok = true; break; } } if (!ok) break; half.push([x, y]); } const l = half.map(([p, q]) => [p, q, 0, 0] as [number, number, number, number]); if (turn) line.unshift(...l.reverse()); else line.push(...l); }
    if (line.length < 13) continue; left--; let pass = rng.range(11, 17);
    line.forEach((p, k) => { const tip = Math.min(1, 0.45 + Math.min(k, line.length - 1 - k) / 7); p[2] = (1.7 + fbm(k / 5, t * 3.7, seed + 71, 2) * 4.6) * tip; if (k === pass && line.length - k > 9) { p[3] = 1; pass += rng.range(17, 25); } });
    const gaps = line.filter((p) => p[3]); for (const [x, y, w] of line) { spine[Math.round(y) * W + Math.round(x)] = 1; const R = Math.ceil(w * 2.1 + 1); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const u = Math.round(x) + a, z = Math.round(y) + b; if (u < 0 || z < 0 || u >= W || z >= H) continue; const i = z * W + u; if (!land[i]) continue; let q = 1 - Math.hypot(u - x, z - y) / (w * 2.1) + (fbm(u / 5, z / 5, seed + 73, 2) - 0.5) * 0.62; if (gaps.some((g) => Math.hypot(u - g[0], z - g[1]) < 2.6 + w * 0.35)) q = Math.min(q, 0.4); if (q > v[i]) v[i] = q; } }
  }
  for (let i = 0; i < n; i++) if (land[i] && shore[i] > 2) out[i] = v[i] > 0.88 ? PEAK : v[i] > 0.47 ? MOUNT : v[i] > 0.17 ? HILL : FLAT;
  return out;
}

/** Tamaño de cada lago que se va a cavar. */
export function lakePlan(rng: Rng, area: number, islands: boolean): number[] { const big = area / 12400, n = Math.max(2, Math.min(Math.round(8 * Math.max(1, big)), Math.round((islands ? 6.4 : 3.6) * big + rng.float(0, 2.4)))); return Array.from({ length: n }, () => Math.round(islands ? rng.float(20, 42) : rng.float(26, 60) * (rng.chance(0.25) ? 2 : 1))); }
/** Cava lagos compactos en tierra baja, lejos de la costa y de otras aguas; una isla sin agua dulce va primero. */
export function lakes(rng: Rng, plan: number[], land: Uint8Array, shore: Int16Array, relief: Uint8Array, W: number, H: number, seed: number, wet: Uint8Array): void {
  const n = W * H, at: number[] = [], low: number[] = []; for (let i = 0; i < n; i++) if (land[i] && shore[i] > 5 && relief[i] <= HILL) low.push(i); if (!low.length) return;
  const isle = new Int32Array(n); patches(W, H, (i) => (land[i] ? 1 : -1)).forEach((p, k) => { for (const i of p.t) isle[i] = k + 1; }); const served = new Set<number>(); for (let i = 0; i < n; i++) if (wet[i]) { served.add(isle[i]); if (i % 5 === 0) at.push(i); }
  for (const size of [...plan].sort((a, b) => b - a)) {
    const r = Math.sqrt(size / 3.14); let c = -1, top = -1e9; for (let t = 0; t < 160; t++) { const i = rng.pick(low); if (shore[i] < r + 3.5) continue; const x = i % W, y = (i / W) | 0, d = Math.min(60, ...at.map((j) => Math.hypot((j % W) - x, ((j / W) | 0) - y))); if (d < (served.has(isle[i]) ? 20 : 0)) continue; const s = d + (served.has(isle[i]) ? 0 : 90) - relief[i] * 12 + rng.next() * 12; if (s > top) { top = s; c = i; } } if (c < 0) continue; at.push(c); served.add(isle[c]);
    const cx = c % W, cy = (c / W) | 0, k = rng.float(0.75, 1.3), cand: [number, number][] = []; const R = Math.ceil(r * 2); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const x = cx + a, y = cy + b, i = y * W + x; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || shore[i] < 4 || relief[i] > HILL || wet[i]) continue; cand.push([Math.hypot(a * k, b / k) * (0.75 + fbm(x / 5, y / 5, seed + 211, 2) * 0.5), i]); }
    const got = new Set(cand.sort((p, q) => p[0] - q[0] || p[1] - q[1]).slice(0, size).map(([, i]) => i)), add: number[] = []; for (const [, i] of cand) if (!got.has(i)) { let m = 0; sides(i, W, H, (j) => { if (got.has(j)) m++; }); if (m >= 3) add.push(i); } for (const i of add) got.add(i);
    for (const i of [...got]) { let m = 0; sides(i, W, H, (j) => { if (got.has(j)) m++; }); if (m < 2) got.delete(i); } if (got.size >= 18) for (const i of got) { wet[i] = 2; relief[i] = FLAT; }
  }
}

/**
 * Ríos: cada casilla de tierra sabe por dónde bajaría hasta el mar (camino más barato, con meandros por ruido). De esos caminos se eligen unos
 * pocos, largos y separados; los demás no existen. `wet`: 1 río, 2 lago.
 */
export function rivers(rng: Rng, land: Uint8Array, relief: Uint8Array, wet: Uint8Array, W: number, H: number, seed: number, mouths: number, feeders: number): void {
  const n = W * H, cost = new Float32Array(n).fill(1e9), to = new Int32Array(n).fill(-1), len = new Int32Array(n), heap: number[][] = []; let top = 0;
  // Cola por baldes: los costos son chicos y enteros.
  const put = (c: number, i: number) => { const k = Math.round(c); (heap[k] ??= []).push(i); };
  for (let i = 0; i < n; i++) if (!land[i]) { cost[i] = 0; let shore = false; sides(i, W, H, (j) => { if (land[j]) shore = true; }); if (shore) put(0, i); }
  for (; top < heap.length; top++) { const l = heap[top]; if (!l) continue; for (let q = 0; q < l.length; q++) { const i = l[q]; if (Math.round(cost[i]) !== top) continue; sides(i, W, H, (j) => { if (!land[j]) return; const c = Math.round(cost[i]) + (wet[j] === 2 ? 1 : 3 + Math.round(Math.max(0, fbm((j % W) / 7, ((j / W) | 0) / 7, seed + 601, 2) - 0.32) * 34) + Math.round(hash2(j, 61, seed) * 7) + [0, 5, 26, 90][relief[j]]); if (c < cost[j]) { cost[j] = c; to[j] = i; len[j] = len[i] + 1; put(c, j); } }); } }
  const near = new Uint8Array(n), stamp = (i: number, r: number) => { const x = i % W, y = (i / W) | 0; for (let b = Math.max(0, y - r); b <= Math.min(H - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(W - 1, x + r); a++) near[b * W + a] = 1; };
  const from: number[] = []; for (let i = 0; i < n; i++) { if (!land[i] || wet[i]) continue; let ok = relief[i] === MOUNT || relief[i] === HILL; if (!ok) sides(i, W, H, (j) => { if (wet[j] === 2) ok = true; }); if (ok || rng.chance(0.08)) from.push(i); }
  const starts = Array.from({ length: Math.min(1100, from.length) }, () => rng.pick(from)).map((i) => [len[i] * (relief[i] ? 1.25 : 1) * rng.float(0.8, 1.1), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);
  // Cada lago desagua: su salida es el primer candidato.
  const outs: number[] = []; { const done = new Uint8Array(n); for (let i = 0; i < n; i++) if (wet[i] === 2 && !done[i]) { let b = i; const l = [i]; done[i] = 1; for (let q = 0; q < l.length; q++) { if (cost[l[q]] < cost[b]) b = l[q]; sides(l[q], W, H, (j) => { if (wet[j] === 2 && !done[j]) { done[j] = 1; l.push(j); } }); } if (rng.chance(0.6)) outs.push(b); } }
  const lines: { t: number[] }[] = [], isle = new Int32Array(n), has = new Set<number>(); let sea = 0, fed = 0, masses = 0; for (const p of patches(W, H, (i) => (land[i] ? 1 : -1))) { masses++; for (const i of p.t) isle[i] = masses; }
  for (const again of [false, true])   for (const s of [...outs, ...starts]) {
    if (sea >= mouths && fed >= feeders) break; if (!again && has.has(isle[s])) continue; const t: number[] = []; let i = s, join = -1; while (i >= 0 && land[i]) { if (wet[i] === 1) { join = i; break; } t.push(i); i = to[i]; } const own = t.filter((q) => wet[q] !== 2); if (join < 0 ? sea >= mouths : fed >= feeders) continue;
    if (own.length < (join < 0 ? 13 : 12)) continue; const body = join < 0 ? t : t.slice(0, -10); if (body.filter((q) => near[q] && wet[q] !== 2).length > (join < 0 ? 0 : 2)) continue;
    for (const q of t) if (wet[q] !== 2) wet[q] = 1; for (const q of t) stamp(q, 5); lines.push({ t }); has.add(isle[s]); if (join < 0) sea++; else fed++;
  }
  // Se ensancha río abajo, según lo que lleva recorrido el más largo de los que trae.
  const flow = new Int32Array(n); for (const l of lines) { let i = l.t[0], c = 0; while (i >= 0 && land[i]) { flow[i] = Math.max(flow[i], ++c); i = to[i]; } }
  const wide: number[] = []; for (let i = 0; i < n; i++) if (wet[i] === 1 && flow[i] > 26) { const x = i % W, y = (i / W) | 0, r = flow[i] > 52 ? 2 : 1; for (let b = 0; b <= r; b++) for (let a = 0; a <= r; a++) if (x + a < W && y + b < H) wide.push((y + b) * W + x + a); } for (const i of wide) if (land[i] && !wet[i] && relief[i] < MOUNT) wet[i] = 1;
  for (let i = 0; i < n; i++) if (wet[i] === 1 && relief[i] === PEAK) relief[i] = MOUNT;
}
