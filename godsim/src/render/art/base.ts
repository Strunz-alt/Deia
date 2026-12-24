/** Herramientas de dibujo del arte propio: mapas de texto, contorno y sombreado automáticos. Es el respaldo de cada dibujo de la hoja (`atlas.ts`). */
export type Pal = Record<string, string>;
export type Cx = CanvasRenderingContext2D;
/** Un píxel de arte mide 2/3 de píxel de mundo: figuras y casas tienen más detalle que el suelo. */
export const U = 2 / 3;
const cache = new Map<string, HTMLCanvasElement>();
export const memo = (k: string, f: () => HTMLCanvasElement) => { let c = cache.get(k); if (!c) cache.set(k, (c = f())); return c; };
export function canvas(w: number, h: number): [HTMLCanvasElement, Cx] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; }

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const blend = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** Aclara (t > 0) hacia crema u oscurece (t < 0) hacia un violeta profundo: las sombras nunca son gris puro. */
export const tone = (c: string, t: number) => (t > 0 ? blend(c, '#fff4d0', t) : blend(c, '#1c1030', -t));

export function paint(rows: string[], pal: Pal): HTMLCanvasElement {
  const [c, x] = canvas(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const k = pal[r[i]]; if (k) { x.fillStyle = k; x.fillRect(i, j, 1, 1); } } });
  return c;
}
/** Rodea la figura con un borde de un píxel, del tono oscuro de lo que tiene al lado. Agranda el lienzo un píxel por lado. */
export function outline(src: HTMLCanvasElement, k = 0.62): HTMLCanvasElement {
  const W = src.width + 2, H = src.height + 2, [c, x] = canvas(W, H); x.drawImage(src, 1, 1);
  const im = x.getImageData(0, 0, W, H), d = im.data, o = new Uint8ClampedArray(d), ink = [28, 16, 40];
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const p = (y * W + i) * 4; if (o[p + 3] > 90) continue;
    for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const u = i + a, v = y + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const q = (v * W + u) * 4; if (o[q + 3] < 200) continue; for (let n = 0; n < 3; n++) d[p + n] = o[q + n] + (ink[n] - o[q + n]) * k; d[p + 3] = 255; break; }
  }
  x.putImageData(im, 0, 0); return c;
}
/** Medida de cada figura en píxeles de mundo por píxel de arte. El arte fino mide la mitad que U. */
export const FINE = U / 2;
const UNIT = new WeakMap<HTMLCanvasElement, number>();
export const fine = (c: HTMLCanvasElement, u = FINE) => { UNIT.set(c, u); return c; };
export const unit = (c: HTMLCanvasElement): number => UNIT.get(c) ?? U;
/** Baja la saturación: colores de tela, piedra y tierra en vez de colores de juguete. */
export const muted = (c: string, t = 0.24) => { const [r, g, b] = rgb(c), l = r * 0.3 + g * 0.59 + b * 0.11; return '#' + [r, g, b].map((v) => Math.round(v + (l - v) * t).toString(16).padStart(2, '0')).join(''); };

/** Dobla la resolución redondeando las diagonales (regla Scale2x), y da luz arriba a la izquierda, sombra abajo a la derecha y grano. */
export function refine(src: HTMLCanvasElement, sober = 0.24): HTMLCanvasElement {
  const w = src.width, h = src.height, a = new Uint32Array(src.getContext('2d')!.getImageData(0, 0, w, h).data.buffer), [c, x] = canvas(w * 2, h * 2), im = x.createImageData(w * 2, h * 2), o = new Uint32Array(im.data.buffer), d = im.data, at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : a[j * w + i]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = at(i, j), n = at(i, j - 1), e = at(i + 1, j), s = at(i, j + 1), v = at(i - 1, j), k = j * 2 * w * 2 + i * 2;
    o[k] = v === n && v !== s && n !== e ? n : p; o[k + 1] = n === e && n !== v && e !== s ? e : p; o[k + w * 2] = v === s && v !== n && s !== e ? s : p; o[k + w * 2 + 1] = s === e && v !== s && n !== e ? e : p;
  }
  const full = Uint8Array.from({ length: w * h * 4 }, (_, i) => (d[i * 4 + 3] > 90 ? 1 : 0)), on = (i: number, j: number) => i >= 0 && j >= 0 && i < w * 2 && j < h * 2 && full[j * w * 2 + i];
  for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) {
    const q = (j * w * 2 + i) * 4; if (!full[q >> 2]) continue; const l = d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11;
    let m = 1 + (((i * 7 + j * 13 + i * j) % 5) - 2) * 0.018; if (!on(i, j - 1) || !on(i - 1, j)) m += 0.13; if (!on(i, j + 1) || !on(i + 1, j)) m -= 0.17; else if (!on(i, j + 2) || !on(i + 2, j)) m -= 0.08;
    for (let n = 0; n < 3; n++) d[q + n] = Math.min(255, (d[q + n] + (l - d[q + n]) * sober) * m);
  }
  x.putImageData(im, 0, 0); return c;
}
/** Mapa de texto → figura fina con sombra y contorno. */
export const inked = (rows: string[], pal: Pal, k = 0.62, sober = 0.24) => fine(outline(refine(paint(rows, pal), sober), k));
/** Recorta filas y columnas vacías sin mover el centro ni la base. */
export function trim(c: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = c, d = c.getContext('2d')!.getImageData(0, 0, w, h).data; let top = h, side = w; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]) { top = Math.min(top, j); side = Math.min(side, i, w - 1 - i); }
  if (top >= h) return c; const [t, x] = canvas(w - side * 2, h - top); x.drawImage(c, -side, -top); return t;
}
