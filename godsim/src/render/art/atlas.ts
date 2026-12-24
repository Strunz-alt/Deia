import map from './atlas.json';
import png from './atlas.png?inline';
import { canvas, fine, tone } from './base';

/**
 * Los dibujos del juego. `scripts/atlas.py` junta los archivos de `art/sprites` en una sola hoja; acá se carga una vez y se recorta a pedido.
 * Si la hoja no está (en las pruebas) o falta un dibujo, `cut` devuelve null y cada figura vuelve al dibujo por código.
 */
const MAP = map as unknown as Record<string, [number, number, number, number, number]>;
let sheet: Uint32Array | null = null, wide = 0;
const cuts = new Map<string, HTMLCanvasElement>(), raws = new Map<string, Uint32Array>();

export async function loadAtlas(): Promise<void> {
  try {
    const im = new Image(); im.src = png; await im.decode(); const [, x] = canvas(im.width, im.height); x.drawImage(im, 0, 0);
    sheet = new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer); wide = im.width;
  } catch { sheet = null; /* Sin hoja, el arte por código alcanza para jugar. */ }
}
export const ready = (): boolean => !!sheet;
export const has = (name: string): boolean => !!sheet && name in MAP;
export const frames = (name: string): number => MAP[name]?.[4] ?? 0;
/** Nombre de archivo de una palabra del juego: minúsculas, sin tildes ni espacios. */
export const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '_');

/** Cambio de colores: pares [original, nuevo] en #rrggbb. */
export type Swap = readonly (readonly [string, string])[];
/** Los tres magentas de la hoja pasan a ser el color de cada reino. */
export const realm = (c: string): Swap => [['#ff66ff', tone(c, 0.28)], ['#ff00ff', c], ['#990099', tone(c, -0.38)]];
const num = (h: string) => { const n = parseInt(h.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

/** Píxeles de un cuadro, para componer suelos. */
export function raw(name: string, frame = 0): Uint32Array | null {
  const m = MAP[name]; if (!sheet || !m) return null; const [x, y, w, h, n] = m, f = ((frame % n) + n) % n, key = `${name}|${f}`; let r = raws.get(key);
  if (!r) { r = new Uint32Array(w * h); for (let j = 0; j < h; j++) r.set(sheet.subarray((y + j) * wide + x + f * w, (y + j) * wide + x + (f + 1) * w), j * w); raws.set(key, r); } return r;
}
/** Un cuadro como lienzo, con sus colores cambiados. Se guarda: pedirlo de nuevo no cuesta. */
export function cut(name: string, frame = 0, swap: Swap = []): HTMLCanvasElement | null {
  const m = MAP[name]; if (!sheet || !m) return null; const key = `${name}|${frame % m[4]}|${swap.map((s) => s[1]).join('')}`; let c = cuts.get(key); if (c) return c;
  const px = raw(name, frame)!, [k, x] = canvas(m[2], m[3]), im = x.createImageData(m[2], m[3]), o = new Uint32Array(im.data.buffer), s = new Map(swap.map(([a, b]) => [num(a), num(b)])); for (let i = 0; i < px.length; i++) o[i] = s.get(px[i]) ?? px[i];
  x.putImageData(im, 0, 0); cuts.set(key, (c = fine(k))); return c;
}
/** Cuadro que toca en un ciclo de `ms` por cuadro. */
export const at = (name: string, now: number, ms: number, shift = 0): number => (Math.floor(now / ms) + shift) % Math.max(1, frames(name));
/** Tira que se recorre una sola vez: `f` va de 0 a 1. */
export const once = (name: string, f: number): number => Math.min(frames(name) - 1, Math.floor(f * frames(name)));
