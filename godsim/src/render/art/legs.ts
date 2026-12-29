import { unit } from './base';

/** Lo que hace falta saber de las piernas de un dibujo, leído del dibujo mismo: sirve igual para los de la hoja, los hechos por código y los cuadros que se agreguen. */
const FEET = new WeakMap<HTMLCanvasElement, [number, number]>(), LEGS = new WeakMap<HTMLCanvasElement, number>();
/** Centro del pie de atrás y del de adelante respecto del eje del cuerpo, en píxeles de mundo. */
export function feetOf(s: HTMLCanvasElement): [number, number] {
  let r = FEET.get(s); if (r) return r; const h = Math.min(2, s.height), d = s.getContext('2d')!.getImageData(0, s.height - h, s.width, h).data, runs: [number, number][] = []; let on = -1;
  for (let x = 0; x <= s.width; x++) { const full = x < s.width && d[((h - 1) * s.width + x) * 4 + 3] > 90; if (full && on < 0) on = x; if (!full && on >= 0) { runs.push([on, x]); on = -1; } }
  const mid = s.width / 2, u = unit(s), a = runs[0], b = runs.at(-1); r = !a || !b ? [0, 0] : [((a[0] + a[1]) / 2 - mid) * u, ((b[0] + b[1]) / 2 - mid) * u]; FEET.set(s, r); return r;
}
/** Filas del dibujo que son piernas: `part` del alto. */
export function legsOf(s: HTMLCanvasElement, part: number): number { let n = LEGS.get(s); if (n === undefined) LEGS.set(s, (n = Math.max(2, Math.round(s.height * part)))); return n; }
