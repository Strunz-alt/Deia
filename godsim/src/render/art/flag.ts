import type { Kingdom } from '../../sim/state';
import { INKS, flagOf, type Flag } from '../../politics/flag';
import { kcol } from '../palette';
import { canvas, fine, memo, outline, tone, type Cx } from './base';

/** Banderas de los reinos: un color de fondo, un diseño, un segundo color y una figura. Todo se dibuja; nada se carga. */
const FIG: [string, string[]][] = [
  ['Sin figura', []],
  ['Sol', ['....#....', '.#..#..#.', '..#####..', '..#####..', '#########', '..#####..', '..#####..', '.#..#..#.', '....#....']],
  ['Luna', ['...####..', '..##.....', '.##......', '.##......', '.##......', '.###.....', '..###..#.', '...#####.', '.....##..']],
  ['Estrella', ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.']],
  ['Corona', ['.........', '#...#...#', '##.###.##', '#########', '#########', '#########', '.........', '#########', '.........']],
  ['Espada', ['....#....', '....#....', '....#....', '....#....', '....#....', '....#....', '..#####..', '....#....', '....#....']],
  ['Torre', ['.#.#.#.#.', '.#######.', '..#####..', '..#####..', '..##.##..', '..#####..', '..##.##..', '.###.###.', '.###.###.']],
  ['Árbol', ['...###...', '.#######.', '.#######.', '#########', '.#######.', '...###...', '....#....', '....#....', '..#####..']],
  ['Águila', ['....#....', '#...##..#', '##.###.##', '#########', '#########', '.#######.', '...###...', '..#####..', '..#.#.#..']],
  ['Lobo', ['.#.....#.', '.##...##.', '.#######.', '##.###.##', '#########', '.#######.', '..#####..', '..##.##..', '...###...']],
  ['Llama', ['....#....', '....##...', '...###...', '..####.#.', '.##.####.', '.##..###.', '.##..###.', '..#####..', '...###...']],
  ['Ancla', ['....#....', '...#.#...', '....#....', '..#####..', '....#....', '#...#...#', '##..#..##', '.#######.', '...###...']],
];

/** Pinta el diseño en un rectángulo. */
export function design(x: Cx, w: number, h: number, base: string, f: Flag): void {
  const ink = INKS[f.c] ?? INKS[0], r = (a: number, b: number, c: number, d: number, col = ink) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(c)), Math.max(1, Math.round(d))); }; r(0, 0, w, h, base);
  const each = (on: (u: number, v: number) => boolean) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on((i + 0.5) / w, (j + 0.5) / h)) r(i, j, 1, 1); }; let light = f.p === 0, mid = w / 2;
  if (f.p === 1) r(w / 2, 0, w / 2, h); else if (f.p === 2) { r(0, h * 0.3, w, h * 0.4); } else if (f.p === 3) { r(0, h * 0.38, w, h * 0.24); r(w / 2 - h * 0.12, 0, h * 0.24, h); } else if (f.p === 4) { r(0, h * 0.38, w, h * 0.24); r(w * 0.28, 0, h * 0.24, h); }
  else if (f.p === 5) { r(0, h / 3, w, h / 3); } else if (f.p === 6) { r(w / 3, 0, w / 3, h); } else if (f.p === 7) each((u, v) => Math.abs(u - (1 - v)) < 0.17); else if (f.p === 8) { r(w / 2, 0, w / 2, h / 2); r(0, h / 2, w / 2, h / 2); } else if (f.p === 9) { const b = Math.max(1, Math.round(h * 0.14)); r(0, 0, w, b); r(0, h - b, w, b); r(0, 0, b, h); r(w - b, 0, b, h); light = true; } else if (f.p === 10) each((u, v) => Math.abs(u - v) < 0.11 || Math.abs(u - 1 + v) < 0.11); else if (f.p === 11) { each((u, v) => u < 0.5 - Math.abs(v - 0.5)); mid = w * 0.66; light = true; }
  const g = FIG[f.e]?.[1]; if (!g?.length) return; const s = Math.max(1, Math.floor((h * 0.72) / 9)), ox = Math.round(mid - (9 * s) / 2), oy = Math.round((h - 9 * s) / 2), body = light ? ink : base, rim = light ? tone(base, -0.55) : ink, at = (i: number, j: number) => g[j]?.[i] === '#';
  // Un filo del color contrario separa la figura del diseño.
  for (let j = -1; j <= 9; j++) for (let i = -1; i <= 9; i++) if (!at(i, j) && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) r(ox + i * s, oy + j * s, s, s, rim); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (at(i, j)) r(ox + i * s, oy + j * s, s, s, body);
}
const keyOf = (k: Kingdom) => { const f = flagOf(k); return `${kcol(k.color)}|${f.p}|${f.c}|${f.e}`; };
/** Tela extendida, sin mástil. */
export const cloth = (k: Kingdom, w = 27, h = 18): HTMLCanvasElement => memo(`fc${keyOf(k)}|${w}x${h}`, () => { const [c, x] = canvas(w, h); design(x, w, h, kcol(k.color), flagOf(k)); return outline(c, 0.8); });
export const plain = (color: string, f: Flag, w = 27, h = 18): HTMLCanvasElement => { const [c, x] = canvas(w, h); design(x, w, h, color, f); return outline(c, 0.8); };
/** Estandarte del pueblo, con mástil y al viento. */
export const standard = (k: Kingdom, frame: number): HTMLCanvasElement => memo(`fs${keyOf(k)}|${frame}`, () => {
  const w = 27, h = 18, H = 46, [s, sx] = canvas(w, h), [c, x] = canvas(w + 10, H + 3); design(sx, w, h, kcol(k.color), flagOf(k)); x.fillStyle = '#5b4030'; x.fillRect(4, 3, 3, H - 3); x.fillStyle = '#8f6a48'; x.fillRect(4, 3, 1, H - 3); x.fillStyle = '#ffd447'; x.fillRect(3, 0, 5, 3); x.fillStyle = '#a39c92'; x.fillRect(1, H, 9, 2);
  for (let i = 0; i < w; i++) { const a = Math.sin(i * 0.36 - (frame * Math.PI) / 2), dy = Math.round(a * 2 * Math.min(1, i / 7)) + 4; x.drawImage(s, i, 0, 1, h, 7 + i, dy, 1, h); if (Math.abs(a) > 0.4) { x.fillStyle = a > 0 ? 'rgba(255,248,220,.22)' : 'rgba(28,16,48,.24)'; x.fillRect(7 + i, dy, 1, h); } }
  return fine(outline(c, 0.7));
});
/** Escudo con el mismo diseño que la bandera. */
export function shield(k: Kingdom): HTMLCanvasElement {
  const [c, x] = canvas(22, 24); design(x, 22, 22, kcol(k.color), flagOf(k)); const im = x.getImageData(0, 0, 22, 24), half = (y: number) => (y < 12 ? 10 : 10 * Math.sqrt(Math.max(0, 1 - ((y - 12) / 11) ** 2))); for (let y = 0; y < 24; y++) for (let i = 0; i < 22; i++) if (Math.abs(i - 10.5) > half(y)) im.data[(y * 22 + i) * 4 + 3] = 0; else if (y > 21) for (let n = 0; n < 4; n++) im.data[(y * 22 + i) * 4 + n] = im.data[(21 * 22 + i) * 4 + n]; x.putImageData(im, 0, 0); return outline(c, 0.85);
}
