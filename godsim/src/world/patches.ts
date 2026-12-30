/** Manchas del mapa: grupos de casillas pegadas por un lado que comparten algo. Lo usan la generación, la medición y las pruebas. */
export interface Patch { /** Valor que comparten. */ v: number; t: number[] }
/** Casillas pegadas por un lado (no en diagonal). */
export const sides = (i: number, w: number, h: number, f: (j: number) => void): void => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < w * (h - 1)) f(i + w); };
/** Las ocho de alrededor. */
export const around = (i: number, w: number, h: number, f: (j: number) => void): void => { const x = i % w, y = (i / w) | 0; for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) if (a !== x || b !== y) f(b * w + a); };

/** Parte el mapa en manchas según `key`. Las casillas con clave negativa no cuentan. */
export function patches(w: number, h: number, key: (i: number) => number, near = sides): Patch[] {
  const n = w * h, seen = new Uint8Array(n), out: Patch[] = [];
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue; seen[s] = 1; const v = key(s); if (v < 0) continue; const t = [s];
    for (let q = 0; q < t.length; q++) near(t[q], w, h, (j) => { if (!seen[j] && key(j) === v) { seen[j] = 1; t.push(j); } });
    out.push({ v, t });
  }
  return out;
}
/** Pasos hasta la casilla más cercana que cumple `from`, caminando por los lados. */
export function distances(w: number, h: number, from: (i: number) => boolean, pass: (i: number) => boolean = () => true): Int16Array {
  const n = w * h, d = new Int16Array(n).fill(999), q: number[] = []; for (let i = 0; i < n; i++) if (from(i)) { d[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) sides(q[k], w, h, (j) => { if (d[j] > d[q[k]] + 1 && pass(j)) { d[j] = d[q[k]] + 1; q.push(j); } });
  return d;
}
