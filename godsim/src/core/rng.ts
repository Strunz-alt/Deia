/**
 * Generador pseudoaleatorio (mulberry32). Todo su estado es un entero de 32 bits,
 * de modo que se guarda con la partida y la simulación continúa idéntica al cargar.
 * La simulación NUNCA debe usar Math.random ni la hora del sistema.
 */
export class Rng {
  constructor(public s: number) { this.s = s >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Entero en [0, n). */
  int(n: number): number { return Math.floor(this.next() * n); }
  /** Entero en [a, b]. */
  range(a: number, b: number): number { return a + this.int(b - a + 1); }
  float(a: number, b: number): number { return a + this.next() * (b - a); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[this.int(arr.length)]; }
  /** Campana aproximada en torno a 0, rango [-1, 1]. */
  bell(): number { return (this.next() + this.next() + this.next()) / 1.5 - 1; }
}

/** Convierte cualquier texto en semilla numérica (FNV-1a). */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Hash entero de coordenadas: variación visual estable y ruido. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
