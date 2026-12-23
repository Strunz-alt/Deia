import { hash2 } from './rng';

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Ruido de valor interpolado en [0, 1]. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = smooth(x - xi), v = smooth(y - yi);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Suma fractal de octavas, normalizada a [0, 1]. */
export function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let sum = 0, amp = 0.5, freq = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + o * 1013);
    tot += amp; amp *= 0.5; freq *= 2;
  }
  return sum / tot;
}

/** Ruido de crestas: cordilleras alargadas en lugar de manchas. */
export function ridged(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0, amp = 0.5, freq = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq, seed + o * 733) * 2 - 1);
    sum += amp * n * n; tot += amp; amp *= 0.5; freq *= 2;
  }
  return sum / tot;
}
