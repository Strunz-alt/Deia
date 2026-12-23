/** Herramientas de dibujo del arte propio: mapas de texto, contorno y sombreado automáticos. Nada se carga de archivos. */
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
export const inked = (rows: string[], pal: Pal, k?: number) => outline(paint(rows, pal), k);
