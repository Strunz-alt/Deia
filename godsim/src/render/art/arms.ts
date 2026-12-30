import { cut, realm } from './atlas';
import { FINE } from './base';
import type { Person } from '../../sim/state';
import { ARMS } from '../../entities/gear';

import { A, SUITS } from '../../entities/arsenal';
import { ARMORS } from '../../entities/arsenal';
import { lay } from '../stamp';
import { ARSENAL, dummy, forged, type Q } from './arsenal';

const INK = '#2f262b', WOOD = '#6d4f34', GOLD = '#c9a24a', METAL = ['#8f6b42', '#a9b0b8', '#d5dade'];
/** Cada arma dibujada de pie, con el puño en (0,0) y hacia arriba. Contorno oscuro y dos tonos, como el resto. */
const DRAW: Record<string, (q: Q, m: string) => void> = {
  ...ARSENAL,
  garrote: (q) => { q(-0.8, -5, 1.6, 6, INK); q(-0.45, -4.7, 0.9, 5.4, WOOD); q(-0.9, -5.2, 1.8, 2, WOOD); },
  lanza: (q, m) => { q(-0.55, -8.6, 1.1, 11, INK); q(-0.3, -7, 0.6, 9, WOOD); q(-0.9, -9.4, 1.8, 2.6, INK); q(-0.5, -9, 1, 2, m); },
  espada: (q, m) => { q(-0.85, -6.4, 1.7, 6, INK); q(-0.45, -6, 0.9, 5, m); q(-1.4, -1.4, 2.8, 0.8, GOLD); q(-0.35, -0.6, 0.7, 1.4, WOOD); },
  hacha: (q, m) => { q(-0.6, -6.2, 1.2, 7.6, INK); q(-0.3, -5.8, 0.6, 7, WOOD); q(-0.3, -6.4, 3, 3.4, INK); q(0.1, -6, 2.2, 2.6, m); },
  maza: (q, m) => { q(-0.55, -4.6, 1.1, 6, INK); q(-0.3, -4.2, 0.6, 5.4, WOOD); q(-1.5, -7, 3, 3, INK); q(-1.1, -6.6, 2.2, 2.2, m); q(-0.4, -7.5, 0.8, 0.8, m); },
  daga: (q, m) => { q(-0.7, -3.4, 1.4, 3.2, INK); q(-0.35, -3, 0.7, 2.6, m); q(-0.9, -0.6, 1.8, 0.6, GOLD); },
  pica: (q, m) => { q(-0.5, -13, 1, 15.6, INK); q(-0.25, -11.4, 0.5, 13.6, WOOD); q(-0.7, -13.8, 1.4, 2.4, m); },
  alabarda: (q, m) => { q(-0.55, -11, 1.1, 13.4, INK); q(-0.3, -9.6, 0.6, 11.6, WOOD); q(-0.5, -12.4, 1, 2.6, m); q(-0.3, -10, 3, 3.2, INK); q(0, -9.6, 2.3, 2.4, m); q(-1.6, -9, 1.2, 1, m); },
  arco: (q) => { q(0, -3.6, 0.8, 5.4, '#5a3a26'); q(-0.8, -4.2, 0.9, 1, '#5a3a26'); q(-0.8, 1.4, 0.9, 1, '#5a3a26'); q(-1, -3.4, 0.25, 5, '#efe6d2'); },
  ballesta: (q, m) => { q(-0.6, -1.6, 4.6, 1.2, WOOD); q(3, -3.6, 0.9, 5.2, INK); q(3.2, -3.2, 0.5, 4.4, m); },
  lanza_cab: (q, m) => { q(-0.7, -11, 1.4, 14, INK); q(-0.4, -9.4, 0.8, 12, '#8f3f3a'); q(-0.4, -7, 0.8, 2, '#fff'); q(-0.4, -4, 0.8, 2, '#fff'); q(-0.6, -12, 1.2, 2.2, m); q(-1.2, -0.6, 2.4, 1.2, GOLD); },
  baston: (q) => { q(-0.55, -7.6, 1.1, 10, INK); q(-0.3, -7.2, 0.6, 9.2, '#5b3f6a'); q(-1.3, -10, 2.6, 2.8, INK); q(-0.9, -9.6, 1.8, 2, '#7fe8ff'); q(-0.4, -9.2, 0.7, 0.7, '#fff'); },
  hacha_pico: (q, m) => { q(-0.6, -6.4, 1.2, 7.8, INK); q(-0.3, -6, 0.6, 7.2, WOOD); q(-1, -6.6, 5, 2, INK); q(-0.7, -6.2, 1.4, 1.2, GOLD); q(0.6, -6.1, 3, 1, m); },
  jopesh: (q, m) => { q(-0.7, -3, 1.4, 3.4, INK); q(-0.4, -2.8, 0.8, 2.6, m); q(0, -5.4, 2.2, 3, INK); q(0.6, -5.2, 1.2, 2.6, m); q(-0.6, -7.4, 2.4, 2.4, INK); q(-0.2, -7, 1.4, 1.8, m); q(-0.8, -0.6, 1.6, 0.6, GOLD); q(-0.35, 0, 0.7, 1.2, WOOD); },
  dori: (q, m) => { q(-0.5, -11, 1, 14, INK); q(-0.25, -9.6, 0.5, 12, WOOD); q(-1, -12.4, 2, 3, INK); q(-0.6, -12, 1.2, 2.2, m); q(-0.5, 2.4, 1, 1.4, GOLD); },
  xifos: (q, m) => { q(-1, -5, 2, 4.4, INK); q(-0.45, -4.8, 0.9, 1.2, m); q(-0.75, -3.8, 1.5, 1.8, m); q(-0.45, -2.2, 0.9, 1.2, m); q(-1.2, -0.9, 2.4, 0.6, '#8f3f3a'); q(-0.35, -0.4, 0.7, 1.2, WOOD); },
  gladio: (q, m) => { q(-1, -5.8, 2, 5, INK); q(-0.6, -5.2, 1.2, 4.2, m); q(-0.25, -5.9, 0.5, 0.8, m); q(-1.1, -1.1, 2.2, 0.7, WOOD); q(-0.35, -0.5, 0.7, 1.1, '#efe6d2'); q(-0.7, 0.6, 1.4, 1, GOLD); },
  gada: (q, m) => { q(-0.6, -4.6, 1.2, 6.2, INK); q(-0.3, -4.2, 0.6, 5.6, GOLD); q(-2, -8, 4, 3.8, INK); q(-1.6, -7.6, 3.2, 3, m); q(-1, -7.2, 1, 0.9, '#fff'); q(-0.4, -8.8, 0.8, 1, GOLD); },
  ge: (q, m) => { q(-0.5, -10.4, 1, 13, INK); q(-0.25, -10, 0.5, 12.4, '#8f3f3a'); q(-1.2, -9.8, 5.2, 1.8, INK); q(-0.8, -9.4, 4.4, 1, m); q(-0.3, -8.6, 0.9, 2, m); },
  honda: (q) => { q(-0.3, -5.4, 0.5, 5.6, '#c9a679'); q(0.9, -5, 0.5, 5, '#c9a679'); q(-0.5, -7, 2.2, 2, INK); q(-0.1, -6.6, 1.4, 1.2, '#b8b2a6'); },
  arco_recurvo: (q) => { q(0.2, -3.4, 1, 5, '#7a3f2a'); q(-0.6, -5, 1.1, 1.8, '#d9b879'); q(-1.2, -5.8, 0.9, 1.1, '#7a3f2a'); q(-0.6, 1.4, 1.1, 1.8, '#d9b879'); q(-1.2, 3, 0.9, 1, '#7a3f2a'); q(-1, -5, 0.25, 8.2, '#efe6d2'); },
  francisca: (q, m) => { q(-0.6, -5.2, 1.2, 6.4, INK); q(-0.3, -4.8, 0.6, 5.8, WOOD); q(-0.4, -7, 3.6, 2.4, INK); q(1.2, -7.6, 2.2, 4.4, INK); q(0, -6.4, 1.8, 1.4, m); q(1.6, -7.2, 1.4, 3.6, m); },
  macuahuitl: (q) => { q(-1.4, -7.6, 2.8, 6.8, INK); q(-0.8, -7.2, 1.6, 6, '#a8784a'); for (let i = 0; i < 3; i++) { q(-1.3, -6.9 + i * 2, 0.6, 1.4, '#3b4a56'); q(0.7, -6.9 + i * 2, 0.6, 1.4, '#3b4a56'); } q(-0.4, -0.9, 0.8, 2.2, WOOD); },
  tachi: (q, m) => { q(-0.7, -8.4, 2, 7.4, INK); q(1, -9.4, 1.6, 3, INK); q(-0.2, -7.6, 0.9, 6.2, m); q(0.5, -8.6, 0.9, 2.4, m); q(0.5, -7.4, 0.3, 5.2, '#ffffff'); q(-1.3, -1.4, 2.8, 0.7, '#e0b34a'); q(-0.5, -0.7, 1, 2.8, '#7a2430'); q(-0.5, 0.2, 1, 0.4, '#f0e2c0'); q(-0.5, 1.2, 1, 0.4, '#f0e2c0'); },
  yatagan: (q, m) => { q(-0.9, -4, 2, 3.4, INK); q(-0.1, -6.6, 2.2, 3.2, INK); q(-0.9, -7.6, 1.8, 1.8, INK); q(-0.4, -3.6, 1, 2.9, m); q(0.4, -6, 1.1, 2.6, m); q(-0.4, -7.1, 1, 1.4, m); q(-0.6, -0.8, 1.2, 1.8, '#f0e2c0'); q(-1.3, 0.8, 2.6, 0.9, '#f0e2c0'); },
  chaska: (q, m) => { q(-0.6, -5, 1.2, 6.4, INK); q(-0.3, -4.6, 0.6, 5.8, WOOD); q(-2.2, -6.9, 4.4, 1.7, INK); q(-0.85, -8.3, 1.7, 4.5, INK); q(-1.8, -6.5, 3.6, 0.9, m); q(-0.45, -7.9, 0.9, 3.7, m); q(-1.1, -7.2, 2.2, 2.3, m); q(-0.4, -6.4, 0.8, 0.8, INK); },
};
/** Las de cada raza se dibujan por lo que son: familia, peso, alcance y material. */
const drawOf = (id: string) => (DRAW[id] ??= forged(ARMS[A[id]]));
/** El arma sola, para las fichas. */
const shown = new Map<string, HTMLCanvasElement>();
export function armSprite(id: string): HTMLCanvasElement {
  const own = cut(`arma_${id}_ficha`); if (own) return own;
  const old = shown.get(id); if (old) return old;
  // La escala sale del propio dibujo: se mide primero y se centra después.
  let x0 = 99, y0 = 99, x1 = -99, y1 = -99; drawOf(id)((x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); }, METAL[2]);
  // Se dibuja grande y derecho, y se muestrea en diagonal: queda con los mismos píxeles limpios que las fichas de la hoja.
  const N = 40, K = 16, L = Math.max(x1 - x0, (y1 - y0)) + 1, big = document.createElement('canvas'); big.width = big.height = Math.ceil(L * K); const bx = big.getContext('2d', { willReadFrequently: true })!; bx.translate(big.width / 2 - ((x0 + x1) / 2) * K, big.height / 2 - ((y0 + y1) / 2) * K); bx.scale(K, K); drawOf(id)((x, y, w, h, col) => { bx.fillStyle = col; bx.fillRect(x, y, w, h); }, METAL[2]);
  const src = bx.getImageData(0, 0, big.width, big.height), c = document.createElement('canvas'); c.width = c.height = N; const cx = c.getContext('2d')!, im = cx.createImageData(N, N), sp = Math.max((x1 - x0 + y1 - y0) * 0.72, 6) * K / N, r = Math.SQRT1_2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i - N / 2 + 0.5) * sp, v = (j - N / 2 + 0.5) * sp, X = Math.floor(big.width / 2 + (u + v) * r), Y = Math.floor(big.height / 2 + (v - u) * r); if (X < 0 || Y < 0 || X >= big.width || Y >= big.height) continue; const q = (Y * big.width + X) * 4; if (src.data[q + 3] < 110) continue; for (let n = 0; n < 3; n++) im.data[(j * N + i) * 4 + n] = src.data[q + n]; im.data[(j * N + i) * 4 + 3] = 255; }
  cx.putImageData(im, 0, 0); shown.set(id, c); return c;
}
/** Una armadura sola, sobre un maniquí. */
export const suitSprite = (i: number): HTMLCanvasElement => { const k = 's' + i, old = shown.get(k); if (old) return old; const c = dummy(SUITS[i].look, SUITS[i].cls); shown.set(k, c); return c; };
/** Una de las comunes: cuero, malla o placas. */
export const commonSuit = (i: number): HTMLCanvasElement => { const k = 'c' + i, old = shown.get(k); if (old) return old; const c = dummy(ARMORS[i].look, ARMORS[i].cls); shown.set(k, c); return c; };
/** Cuánto baja el arma respecto del puño, en píxeles de mundo: el arco se toma del medio y las astas, a un tercio. */
const GRIP: Record<string, number> = { arco: 4, arco_recurvo: 4, ballesta: 3, lanza: 4, lanza_cab: 4, pica: 5, alabarda: 4, ge: 4, baston: 3.5, dori: 4 };
/** Dibuja lo que alguien lleva en las manos. `sw` va de 0 (quieto) a 1 (en mitad del golpe). `k` es hacia dónde mira. */
export function drawArms(cx: CanvasRenderingContext2D, p: Person, x: number, y: number, k: number, sw: number, col: string, big = 1, bare = false): void {
  const a = ARMS[p.arm], q: Q = (X, Y, w, h, c) => { cx.fillStyle = c; cx.fillRect(X, Y, w, h); };
  const own = cut('arma_' + a.id); if (p.shield && !bare) { const e = cut('escudo', 0, realm(col)); if (e) cx.drawImage(e, x - 2.6 * k - e.width * FINE / 2, y - 5.4, e.width * FINE, e.height * FINE); else { const s = x - 2.4 * k; q(s - 1.4, y - 4.4, 2.8, 3.5, INK); q(s - 1.05, y - 4.05, 2.1, 2.4, col); q(s - 0.7, y - 1.65, 1.4, 0.5, col); q(s - 0.4, y - 3.4, 0.8, 1, GOLD); } }
  if (own) { const w = own.width * FINE * big, h = own.height * FINE * big; lay(cx, own, x + 2.7 * k * big, y - 2.4 * big, k, sw > 0 && a.reach < 4 ? (a.kind === 'punta' ? 1.35 : -0.5 + sw * 2) : 0, -w / 2, -h + (GRIP[a.id] ?? 1) * big, w, h); return; }
  cx.save(); cx.translate(x + 2.7 * k * big, y - 2.4 * big); cx.scale(k * 0.74 * big, 0.74 * big); if (sw > 0 && a.reach < 4) cx.rotate(a.kind === 'punta' ? 1.35 : -0.5 + sw * 2); drawOf(a.id)(q, METAL[p.weapon]); cx.restore();
}
