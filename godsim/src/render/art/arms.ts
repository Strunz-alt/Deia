import type { Person } from '../../sim/state';
import { ARMS } from '../../entities/gear';

const INK = '#2f262b', WOOD = '#6d4f34', GOLD = '#c9a24a', METAL = ['#8f6b42', '#a9b0b8', '#d5dade'];
type Q = (x: number, y: number, w: number, h: number, c: string) => void;
/** Cada arma dibujada de pie, con el puño en (0,0) y hacia arriba. Contorno oscuro y dos tonos, como el resto. */
const DRAW: Record<string, (q: Q, m: string) => void> = {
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
};
/** Dibuja lo que alguien lleva en las manos. `sw` va de 0 (quieto) a 1 (en mitad del golpe). `k` es hacia dónde mira. */
export function drawArms(cx: CanvasRenderingContext2D, p: Person, x: number, y: number, k: number, sw: number, col: string): void {
  const a = ARMS[p.arm], q: Q = (X, Y, w, h, c) => { cx.fillStyle = c; cx.fillRect(X, Y, w, h); };
  if (p.shield) { const s = x - 2.4 * k; q(s - 1.4, y - 4.4, 2.8, 3.5, INK); q(s - 1.05, y - 4.05, 2.1, 2.4, col); q(s - 0.7, y - 1.65, 1.4, 0.5, col); q(s - 0.4, y - 3.4, 0.8, 1, GOLD); }
  cx.save(); cx.translate(x + 2.7 * k, y - 2.4); cx.scale(k * 0.74, 0.74); if (sw > 0 && a.reach < 3) cx.rotate(a.reach === 2 || a.id === 'lanza' || a.id === 'lanza_cab' ? 1.35 : -0.5 + sw * 2); DRAW[a.id](q, METAL[p.weapon]); cx.restore();
}
